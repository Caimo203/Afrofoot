import express from 'express';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { fileURLToPath } from 'url';
import {
  connectEspnMatchOnServer,
  startAutonomousSyncScheduler,
  syncRoomExtraWindows,
  syncRoomMainMatch,
  syncRoomMultiplex,
  syncRoomStandings,
} from './server/liveSyncEngine.ts';
import type {
  ManagedRoom,
  SyncEngineCallbacks,
  SyncHealth,
} from './server/liveSyncEngine.ts';
import type { BroadcastState } from './src/types/broadcast.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === 'production';

const MAX_ROOMS = 50;
const MAX_CLIENTS_PER_ROOM = 40;
const MAX_AUDIO_BYTES = 5_000_000; // 5 MB max per custom sound clip

const PERSIST_DIR = path.join(os.tmpdir(), 'afrofoot-regie-persist');
const STATE_STORE_FILE = path.join(PERSIST_DIR, 'rooms-state.json');
const SOUNDS_DIR = path.join(PERSIST_DIR, 'sounds');

const ALLOWED_SOUND_ACTIONS = new Set([
  'goal',
  'foul',
  'corner',
  'shot_on_target',
  'yellow_card',
  'red_card',
  'offside',
  'var',
  'penalty',
  'kickoff',
  'substitution',
]);

const ALLOWED_AUDIO_MIMES = new Set([
  'audio/mpeg',
  'audio/mp3',
  'audio/wav',
  'audio/x-wav',
  'audio/wave',
  'audio/ogg',
  'audio/opus',
  'audio/webm',
  'audio/mp4',
  'audio/x-m4a',
  'audio/m4a',
  'audio/aac',
  'audio/flac',
]);

interface StoredSoundClip {
  buffer: Buffer;
  mimeType: string;
  updatedAt: number;
}

interface RoomEntry extends ManagedRoom {
  adminClients: Set<express.Response>;
  overlayClients: Set<express.Response>;
  sounds: Map<string, StoredSoundClip>;
}

const rooms = new Map<string, RoomEntry>();

function defaultSyncHealth(): SyncHealth {
  return {
    mode: 'manual',
    isSyncing: false,
    lastAttemptAt: null,
    lastOkAt: null,
    lastChangeAt: null,
    consecutiveErrors: 0,
    lastError: null,
    nextSyncInMs: null,
  };
}

function ensurePersistDirs(): void {
  try {
    fs.mkdirSync(SOUNDS_DIR, { recursive: true });
  } catch {
    // Ignore disk permission issues in restricted environments
  }
}

function sanitizeRoomId(raw: unknown): string {
  const s = typeof raw === 'string' ? raw.trim() : '';
  if (/^[a-zA-Z0-9_-]{1,40}$/.test(s)) return s;
  return 'live';
}

function isValidSoundKey(key: string): boolean {
  if (ALLOWED_SOUND_ACTIONS.has(key)) return true;
  return /^pad_[a-zA-Z0-9_-]{3,40}$/.test(key);
}

function getOrCreateRoom(roomId: string): RoomEntry {
  let entry = rooms.get(roomId);
  if (entry) return entry;

  if (rooms.size >= MAX_ROOMS) {
    let oldestKey: string | null = null;
    let oldestTime = Infinity;
    for (const [k, v] of rooms.entries()) {
      const totalClients = v.adminClients.size + v.overlayClients.size;
      if (totalClients === 0 && v.updatedAt < oldestTime) {
        oldestTime = v.updatedAt;
        oldestKey = k;
      }
    }
    if (oldestKey) rooms.delete(oldestKey);
  }

  entry = {
    roomId,
    state: null,
    seq: 0,
    updatedAt: Date.now(),
    syncHealth: defaultSyncHealth(),
    syncLogs: [],
    nextMainSyncAt: 0,
    nextStandingsSyncAt: 0,
    nextMultiplexSyncAt: 0,
    nextExtraWindowsSyncAt: 0,
    lastMainStandingsFetchAt: 0,
    inFlightMain: false,
    inFlightStandings: false,
    inFlightMultiplex: false,
    inFlightExtra: false,
    adminClients: new Set(),
    overlayClients: new Set(),
    sounds: new Map(),
  };
  rooms.set(roomId, entry);
  return entry;
}

function broadcastSseEvent(room: RoomEntry, eventName: string, payload: unknown): void {
  const frame = `event: ${eventName}\ndata: ${JSON.stringify(payload)}\n\n`;
  for (const client of room.overlayClients) {
    try {
      client.write(frame);
    } catch {
      room.overlayClients.delete(client);
    }
  }
  for (const client of room.adminClients) {
    try {
      client.write(frame);
    } catch {
      room.adminClients.delete(client);
    }
  }
}

function broadcastPresence(room: RoomEntry): void {
  broadcastSseEvent(room, 'presence', {
    room: room.roomId,
    overlayClients: room.overlayClients.size,
    adminClients: room.adminClients.size,
  });
}

let persistTimer: NodeJS.Timeout | null = null;

function schedulePersistRooms(): void {
  if (persistTimer) return;
  persistTimer = setTimeout(() => {
    persistTimer = null;
    try {
      ensurePersistDirs();
      const snapshot: Record<
        string,
        { state: BroadcastState; seq: number; updatedAt: number }
      > = {};
      for (const [roomId, entry] of rooms.entries()) {
        if (entry.state) {
          snapshot[roomId] = {
            state: entry.state,
            seq: entry.seq,
            updatedAt: entry.updatedAt,
          };
        }
      }
      // Atomic write via temp file + rename so state snapshot is never corrupted
      const tmpFile = `${STATE_STORE_FILE}.tmp`;
      fs.writeFileSync(tmpFile, JSON.stringify(snapshot), 'utf8');
      fs.renameSync(tmpFile, STATE_STORE_FILE);
    } catch {
      // Non-fatal persistence error
    }
  }, 250);
}

function soundDiskPath(roomId: string, soundKey: string): string {
  return path.join(SOUNDS_DIR, `${roomId}__${soundKey}.json`);
}

function saveSoundToDisk(roomId: string, soundKey: string, clip: StoredSoundClip): void {
  try {
    ensurePersistDirs();
    fs.writeFileSync(
      soundDiskPath(roomId, soundKey),
      JSON.stringify({
        mimeType: clip.mimeType,
        updatedAt: clip.updatedAt,
        base64: clip.buffer.toString('base64'),
      }),
      'utf8'
    );
  } catch {
    // Non-fatal
  }
}

function loadSoundFromDisk(roomId: string, soundKey: string): StoredSoundClip | null {
  try {
    const file = soundDiskPath(roomId, soundKey);
    if (!fs.existsSync(file)) return null;
    const raw = JSON.parse(fs.readFileSync(file, 'utf8')) as {
      mimeType?: string;
      updatedAt?: number;
      base64?: string;
    };
    if (!raw.mimeType || !raw.base64) return null;
    return {
      mimeType: raw.mimeType,
      updatedAt: raw.updatedAt || Date.now(),
      buffer: Buffer.from(raw.base64, 'base64'),
    };
  } catch {
    return null;
  }
}

function isValidBroadcastState(payload: unknown): payload is BroadcastState {
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
    return false;
  }
  const obj = payload as Record<string, unknown>;
  return (
    typeof obj.version === 'number' &&
    typeof obj.homeTeam === 'object' &&
    obj.homeTeam !== null &&
    typeof obj.awayTeam === 'object' &&
    obj.awayTeam !== null
  );
}

function stripPrivateClientFields(rawState: BroadcastState): BroadcastState {
  const cloned = { ...rawState };
  if (cloned.apiSync && typeof cloned.apiSync === 'object') {
    cloned.apiSync = {
      ...cloned.apiSync,
      apiFootballKey: '',
    };
  }
  return cloned;
}

function hydratePersistedRooms(): void {
  try {
    if (!fs.existsSync(STATE_STORE_FILE)) return;
    const raw = JSON.parse(fs.readFileSync(STATE_STORE_FILE, 'utf8')) as Record<
      string,
      { state: unknown; seq?: number; updatedAt?: number }
    >;
    if (!raw || typeof raw !== 'object') return;
    for (const [rawId, entry] of Object.entries(raw)) {
      const roomId = sanitizeRoomId(rawId);
      if (entry && isValidBroadcastState(entry.state)) {
        const room = getOrCreateRoom(roomId);
        room.state = entry.state;
        room.seq = typeof entry.seq === 'number' && entry.seq >= 1 ? entry.seq : 1;
        room.updatedAt = entry.updatedAt || Date.now();
        // Immediately resume autonomous ESPN sync on boot even before any browser opens!
        if (
          entry.state.apiSync?.provider === 'espn' &&
          entry.state.apiSync.connectedFixtureId &&
          entry.state.apiSync.autoSyncEnabled &&
          entry.state.period !== 'Terminé'
        ) {
          room.syncHealth.mode = 'server-auto';
          room.nextMainSyncAt = Date.now() + 1500;
        }
      }
    }
  } catch {
    // Ignore corrupt snapshot
  }
}

function commitRoomState(
  room: RoomEntry,
  nextState: BroadcastState,
  reason: string
): void {
  const sanitized = stripPrivateClientFields(nextState);
  room.seq += 1;
  room.state = sanitized;
  room.updatedAt = sanitized.updatedAt || Date.now();
  schedulePersistRooms();
  broadcastSseEvent(room, 'state', {
    room: room.roomId,
    seq: room.seq,
    state: sanitized,
    reason,
    serverTime: Date.now(),
  });
}

const syncCallbacks: SyncEngineCallbacks = {
  getRooms: () => rooms.values(),
  commitServerUpdate: (managedRoom, nextState, reason) => {
    commitRoomState(managedRoom as RoomEntry, nextState, reason);
  },
  emitSyncLog: (managedRoom, line) => {
    const room = managedRoom as RoomEntry;
    room.syncLogs = [line, ...room.syncLogs.slice(0, 24)];
    broadcastSseEvent(room, 'sync_log', { line, logs: room.syncLogs });
  },
  emitSyncHealth: (managedRoom) => {
    const room = managedRoom as RoomEntry;
    broadcastSseEvent(room, 'sync_health', { health: room.syncHealth });
  },
};

async function startServer() {
  hydratePersistedRooms();

  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '8mb' }));

  // Allow cross-origin Overlay browser sources (OBS Studio, TikTok LIVE Studio, published URLs)
  app.use('/api', (req, res, next) => {
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, DELETE, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
    if (req.method === 'OPTIONS') {
      res.status(204).end();
      return;
    }
    next();
  });

  // Authoritative status endpoint (supports both /api/live/status & legacy /api/status)
  const handleStatus: express.RequestHandler = (req, res) => {
    const roomId = sanitizeRoomId(req.query.room);
    const room = rooms.get(roomId);
    res.setHeader('Cache-Control', 'no-store');
    res.json({
      ok: true,
      room: roomId,
      seq: room ? room.seq : 0,
      overlayClients: room ? room.overlayClients.size : 0,
      adminClients: room ? room.adminClients.size : 0,
      hasState: Boolean(room?.state),
      updatedAt: room?.updatedAt || null,
      syncHealth: room ? room.syncHealth : defaultSyncHealth(),
    });
  };
  app.get('/api/status', handleStatus);
  app.get('/api/live/status', handleStatus);

  // Authoritative state pull endpoint
  const handleGetState: express.RequestHandler = (req, res) => {
    const roomId = sanitizeRoomId(req.query.room);
    const room = rooms.get(roomId);
    res.setHeader('Cache-Control', 'no-store');
    res.json({
      room: roomId,
      seq: room ? room.seq : 0,
      state: room?.state || null,
      overlayClients: room ? room.overlayClients.size : 0,
      adminClients: room ? room.adminClients.size : 0,
      syncHealth: room ? room.syncHealth : defaultSyncHealth(),
      syncLogs: room ? room.syncLogs : [],
      serverTime: Date.now(),
    });
  };
  app.get('/api/state', handleGetState);
  app.get('/api/live/state', handleGetState);

  // Authoritative state push endpoint (from Régie manual edits)
  const handlePostState: express.RequestHandler = (req, res) => {
    const roomId = sanitizeRoomId(req.query.room);
    const body = req.body as { state?: unknown; reason?: string } | undefined;
    const candidate = body?.state;

    if (!isValidBroadcastState(candidate)) {
      res.status(400).json({ error: 'Invalid broadcast state payload' });
      return;
    }

    const room = getOrCreateRoom(roomId);
    const prevFixtureId = room.state?.apiSync?.connectedFixtureId;
    const prevAutoEnabled = room.state?.apiSync?.autoSyncEnabled;

    // Merge server-owned processedEventKeys if client sends same fixture so background server alerts never duplicate!
    const merged: BroadcastState = { ...candidate };
    if (
      room.state &&
      prevFixtureId &&
      candidate.apiSync?.connectedFixtureId === prevFixtureId &&
      Array.isArray(room.state.apiSync?.processedEventKeys) &&
      room.state.apiSync.processedEventKeys.length >
        (candidate.apiSync?.processedEventKeys?.length || 0)
    ) {
      const unionKeys = Array.from(
        new Set([
          ...room.state.apiSync.processedEventKeys,
          ...(candidate.apiSync.processedEventKeys || []),
        ])
      );
      merged.apiSync = {
        ...candidate.apiSync,
        processedEventKeys: unionKeys,
      };
    }

    // Update autonomous scheduler timing immediately if user connected/changed match, toggled auto-sync, or adjusted interval
    const prevInterval = room.state?.apiSync?.syncIntervalSeconds;
    const nextFixtureId = merged.apiSync?.connectedFixtureId;
    const nextAutoEnabled = Boolean(merged.apiSync?.autoSyncEnabled);
    const nextInterval = merged.apiSync?.syncIntervalSeconds;
    if (
      nextFixtureId !== prevFixtureId ||
      nextAutoEnabled !== prevAutoEnabled ||
      nextInterval !== prevInterval
    ) {
      room.nextMainSyncAt = nextAutoEnabled ? Date.now() + 80 : Date.now() + 10_000;
      if (nextFixtureId !== prevFixtureId) {
        room.lastMainStandingsFetchAt = 0;
      }
    }

    if (merged.apiSync?.provider === 'espn' && nextFixtureId && nextAutoEnabled && merged.period !== 'Terminé') {
      room.syncHealth.mode = 'server-auto';
    } else if (merged.period === 'Terminé') {
      room.syncHealth.mode = 'stopped';
    } else {
      room.syncHealth.mode = 'manual';
    }

    commitRoomState(room, merged, body?.reason || 'admin-edit');

    res.json({
      ok: true,
      seq: room.seq,
      overlayClients: room.overlayClients.size,
      adminClients: room.adminClients.size,
      syncHealth: room.syncHealth,
      serverTime: Date.now(),
    });
  };
  app.post('/api/state', handlePostState);
  app.post('/api/live/state', handlePostState);

  // Direct Server-Side Match Connect (fetches full match, sets authoritative state, starts autonomous polling immediately)
  app.post('/api/live/connect', async (req, res) => {
    const roomId = sanitizeRoomId(req.query.room);
    const body = req.body as { fixtureId?: string; leagueSlug?: string } | undefined;
    const fixtureId = String(body?.fixtureId || '').trim();
    const leagueSlug = body?.leagueSlug ? String(body.leagueSlug).trim() : undefined;

    if (!fixtureId || !/^[a-zA-Z0-9_-]{1,40}$/.test(fixtureId)) {
      res.status(400).json({ error: 'Identifiant de match invalide' });
      return;
    }

    const room = getOrCreateRoom(roomId);
    if (!room.state) {
      res.status(409).json({ error: 'Salle non initialisée, ouvrez la régie d’abord.' });
      return;
    }

    try {
      const nextState = await connectEspnMatchOnServer(room, fixtureId, leagueSlug, syncCallbacks);
      res.json({
        ok: true,
        seq: room.seq,
        state: nextState,
        syncHealth: room.syncHealth,
        syncLogs: room.syncLogs,
        serverTime: Date.now(),
      });
    } catch (err) {
      res.status(502).json({
        ok: false,
        error: err instanceof Error ? err.message : 'Échec de connexion ESPN sur le serveur',
      });
    }
  });

  // Force immediate authoritative server sync (main match + standings + multiplex + extra windows)
  app.post('/api/live/sync-now', async (req, res) => {
    const roomId = sanitizeRoomId(req.query.room);
    const room = getOrCreateRoom(roomId);
    if (!room.state) {
      res.status(404).json({ ok: false, error: 'Aucun état actif' });
      return;
    }
    const result = await syncRoomMainMatch(room, syncCallbacks, true);
    void syncRoomStandings(room, syncCallbacks);
    void syncRoomMultiplex(room, syncCallbacks);
    void syncRoomExtraWindows(room, syncCallbacks);
    res.json({
      ok: true,
      changed: result.changed,
      summary: result.summary,
      seq: room.seq,
      state: room.state,
      syncHealth: room.syncHealth,
      syncLogs: room.syncLogs,
      serverTime: Date.now(),
    });
  });

  // Upload custom sound clip (up to 5MB)
  app.post('/api/sounds/:action', (req, res) => {
    const roomId = sanitizeRoomId(req.query.room);
    const action = String(req.params.action || '');
    if (!isValidSoundKey(action)) {
      res.status(400).json({ error: 'Identifiant audio invalide' });
      return;
    }
    const body = req.body as { dataUrl?: unknown } | undefined;
    const dataUrl = typeof body?.dataUrl === 'string' ? body.dataUrl : '';
    const match = dataUrl.match(
      /^data:(audio\/[a-z0-9.+-]+)(?:;[^,]*)?;base64,([A-Za-z0-9+/=]+)$/i
    );
    if (!match) {
      res
        .status(400)
        .json({ error: 'Format audio invalide (MP3, WAV, OGG, M4A, WebM requis)' });
      return;
    }
    const mimeType = match[1].toLowerCase();
    if (!ALLOWED_AUDIO_MIMES.has(mimeType)) {
      res.status(400).json({ error: `Type audio non supporté (${mimeType})` });
      return;
    }
    const buffer = Buffer.from(match[2], 'base64');
    if (buffer.length === 0 || buffer.length > MAX_AUDIO_BYTES) {
      res.status(413).json({ error: 'Fichier audio trop lourd (maximum 5 Mo)' });
      return;
    }
    const room = getOrCreateRoom(roomId);
    const updatedAt = Date.now();
    const clip: StoredSoundClip = { buffer, mimeType, updatedAt };
    room.sounds.set(action, clip);
    saveSoundToDisk(roomId, action, clip);
    const url = `/api/sounds/${encodeURIComponent(action)}?room=${encodeURIComponent(
      roomId
    )}&v=${updatedAt}`;
    res.json({ ok: true, url, updatedAt });
  });

  // Stream uploaded custom sound clip
  app.get('/api/sounds/:action', (req, res) => {
    const roomId = sanitizeRoomId(req.query.room);
    const action = String(req.params.action || '');
    if (!isValidSoundKey(action)) {
      res.status(404).end();
      return;
    }
    const room = getOrCreateRoom(roomId);
    let clip = room.sounds.get(action);
    if (!clip) {
      const diskClip = loadSoundFromDisk(roomId, action);
      if (diskClip) {
        room.sounds.set(action, diskClip);
        clip = diskClip;
      }
    }
    if (!clip) {
      res.status(404).end();
      return;
    }
    res.setHeader('Content-Type', clip.mimeType);
    res.setHeader('Cache-Control', 'public, max-age=3600');
    res.send(clip.buffer);
  });

  // Delete custom sound clip
  app.delete('/api/sounds/:action', (req, res) => {
    const roomId = sanitizeRoomId(req.query.room);
    const action = String(req.params.action || '');
    if (!isValidSoundKey(action)) {
      res.status(400).json({ error: 'Identifiant audio invalide' });
      return;
    }
    const room = rooms.get(roomId);
    room?.sounds.delete(action);
    try {
      const file = soundDiskPath(roomId, action);
      if (fs.existsSync(file)) fs.unlinkSync(file);
    } catch {
      // ignore
    }
    res.json({ ok: true });
  });

  // Real-time Server-Sent Events stream for BOTH Régie and OBS/TikTok Browser Sources
  const handleStream: express.RequestHandler = (req, res) => {
    const roomId = sanitizeRoomId(req.query.room);
    const role = req.query.role === 'admin' ? 'admin' : 'overlay';
    const room = getOrCreateRoom(roomId);
    const totalClients = room.adminClients.size + room.overlayClients.size;

    if (totalClients >= MAX_CLIENTS_PER_ROOM) {
      res.status(429).json({ error: 'Too many connections on this room' });
      return;
    }

    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.setHeader('X-Accel-Buffering', 'no');
    res.socket?.setNoDelay(true);
    res.flushHeaders?.();

    const targetSet = role === 'admin' ? room.adminClients : room.overlayClients;
    targetSet.add(res);

    // Send authoritative init snapshot immediately
    res.write(
      `event: init\ndata: ${JSON.stringify({
        room: roomId,
        seq: room.seq,
        state: room.state,
        syncHealth: room.syncHealth,
        syncLogs: room.syncLogs,
        overlayClients: room.overlayClients.size,
        adminClients: room.adminClients.size,
        serverTime: Date.now(),
      })}\n\n`
    );

    // Legacy event compatibility for any already-open older overlay tab
    if (room.state && req.path === '/api/stream') {
      res.write(
        `event: state\ndata: ${JSON.stringify({
          room: roomId,
          seq: room.seq,
          state: room.state,
          serverTime: Date.now(),
        })}\n\n`
      );
    }

    broadcastPresence(room);

    const heartbeat = setInterval(() => {
      try {
        res.write(`: ping ${Date.now()}\n\n`);
      } catch {
        clearInterval(heartbeat);
        targetSet.delete(res);
        broadcastPresence(room);
      }
    }, 15_000);

    req.on('close', () => {
      clearInterval(heartbeat);
      targetSet.delete(res);
      broadcastPresence(room);
    });
  };
  app.get('/api/stream', handleStream);
  app.get('/api/live/stream', handleStream);

  // Start autonomous server-side sync engine (runs continuously even when Régie is disconnected!)
  const schedulerTimer = startAutonomousSyncScheduler(syncCallbacks);
  process.on('SIGTERM', () => clearInterval(schedulerTimer));

  if (!IS_PROD) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build output not found');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`AfroFoot Régie Live server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start AfroFoot Régie Live server:', err);
  process.exit(1);
});
