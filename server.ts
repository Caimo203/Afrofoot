import express from 'express';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { fileURLToPath } from 'url';
import { createServer as createViteServer } from 'vite';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === 'production';

const MAX_ROOMS = 50;
const MAX_CLIENTS_PER_ROOM = 30;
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

interface RoomEntry {
  state: Record<string, unknown> | null;
  updatedAt: number;
  clients: Set<express.Response>;
  sounds: Map<string, StoredSoundClip>;
}

const rooms = new Map<string, RoomEntry>();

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
  // Allow custom soundboard pad IDs (e.g. pad_1712345678_ab12)
  return /^pad_[a-zA-Z0-9_-]{3,40}$/.test(key);
}

function getOrCreateRoom(roomId: string): RoomEntry {
  let entry = rooms.get(roomId);
  if (entry) return entry;

  if (rooms.size >= MAX_ROOMS) {
    let oldestKey: string | null = null;
    let oldestTime = Infinity;
    for (const [k, v] of rooms.entries()) {
      if (v.clients.size === 0 && v.updatedAt < oldestTime) {
        oldestTime = v.updatedAt;
        oldestKey = k;
      }
    }
    if (oldestKey) rooms.delete(oldestKey);
  }

  entry = {
    state: null,
    updatedAt: Date.now(),
    clients: new Set(),
    sounds: new Map(),
  };
  rooms.set(roomId, entry);
  return entry;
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
        { state: Record<string, unknown> | null; updatedAt: number }
      > = {};
      for (const [roomId, entry] of rooms.entries()) {
        if (entry.state) {
          snapshot[roomId] = {
            state: entry.state,
            updatedAt: entry.updatedAt,
          };
        }
      }
      fs.writeFileSync(STATE_STORE_FILE, JSON.stringify(snapshot), 'utf8');
    } catch {
      // Non-fatal persistence error
    }
  }, 300);
}

function soundDiskPath(roomId: string, soundKey: string): string {
  return path.join(SOUNDS_DIR, `${roomId}__${soundKey}.json`);
}

function saveSoundToDisk(
  roomId: string,
  soundKey: string,
  clip: StoredSoundClip
): void {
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

function loadSoundFromDisk(
  roomId: string,
  soundKey: string
): StoredSoundClip | null {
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

function hydratePersistedRooms(): void {
  try {
    if (!fs.existsSync(STATE_STORE_FILE)) return;
    const raw = JSON.parse(fs.readFileSync(STATE_STORE_FILE, 'utf8')) as Record<
      string,
      { state: Record<string, unknown> | null; updatedAt: number }
    >;
    if (!raw || typeof raw !== 'object') return;
    for (const [rawId, entry] of Object.entries(raw)) {
      const roomId = sanitizeRoomId(rawId);
      if (entry && entry.state && isValidBroadcastState(entry.state)) {
        const room = getOrCreateRoom(roomId);
        room.state = entry.state;
        room.updatedAt = entry.updatedAt || Date.now();
      }
    }
  } catch {
    // Ignore corrupt snapshot
  }
}

function stripPrivateClientFields(
  rawState: Record<string, unknown>
): Record<string, unknown> {
  const cloned = { ...rawState };
  if (
    cloned.apiSync &&
    typeof cloned.apiSync === 'object' &&
    !Array.isArray(cloned.apiSync)
  ) {
    const apiCopy = { ...(cloned.apiSync as Record<string, unknown>) };
    apiCopy.apiFootballKey = '';
    cloned.apiSync = apiCopy;
  }
  return cloned;
}

function isValidBroadcastState(
  payload: unknown
): payload is Record<string, unknown> {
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

  // Health & room client count endpoint
  app.get('/api/status', (req, res) => {
    const roomId = sanitizeRoomId(req.query.room);
    const room = rooms.get(roomId);
    res.setHeader('Cache-Control', 'no-store');
    res.json({
      ok: true,
      room: roomId,
      overlayClients: room ? room.clients.size : 0,
      hasState: Boolean(room?.state),
      updatedAt: room?.updatedAt || null,
    });
  });

  // Upload custom sound clip (up to 5MB) for either a match action OR a custom soundboard pad (pad_*)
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
      res
        .status(413)
        .json({ error: 'Fichier audio trop lourd (maximum 5 Mo)' });
      return;
    }

    const room = getOrCreateRoom(roomId);
    const updatedAt = Date.now();
    const clip: StoredSoundClip = { buffer, mimeType, updatedAt };
    room.sounds.set(action, clip);
    saveSoundToDisk(roomId, action, clip);

    const url = `/api/sounds/${encodeURIComponent(
      action
    )}?room=${encodeURIComponent(roomId)}&v=${updatedAt}`;
    res.json({ ok: true, url, updatedAt });
  });

  // Stream uploaded custom sound clip to Régie or OBS/TikTok Overlay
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

  // Delete a custom sound clip from memory + disk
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

  // Fetch latest room state (used on Overlay boot & reconnect fallback)
  app.get('/api/state', (req, res) => {
    const roomId = sanitizeRoomId(req.query.room);
    const room = rooms.get(roomId);
    res.setHeader('Cache-Control', 'no-store');
    res.json({
      room: roomId,
      state: room?.state || null,
      overlayClients: room ? room.clients.size : 0,
      serverTime: Date.now(),
    });
  });

  // Push updated broadcast state from Régie -> persist + fan out immediately to all SSE overlays
  app.post('/api/state', (req, res) => {
    const roomId = sanitizeRoomId(req.query.room);
    const body = req.body as { state?: unknown } | undefined;
    const candidate = body?.state;

    if (!isValidBroadcastState(candidate)) {
      res.status(400).json({ error: 'Invalid broadcast state payload' });
      return;
    }

    const sanitized = stripPrivateClientFields(candidate);
    const room = getOrCreateRoom(roomId);
    const clientUpdatedAt =
      typeof sanitized.updatedAt === 'number' ? sanitized.updatedAt : Date.now();
    room.state = sanitized;
    room.updatedAt = clientUpdatedAt;
    schedulePersistRooms();

    const frame = `event: state\ndata: ${JSON.stringify(sanitized)}\n\n`;
    for (const client of room.clients) {
      try {
        client.write(frame);
      } catch {
        room.clients.delete(client);
      }
    }

    res.json({
      ok: true,
      overlayClients: room.clients.size,
      serverTime: Date.now(),
    });
  });

  // Real-time Server-Sent Events stream for OBS Studio & TikTok LIVE Studio Browser Sources
  app.get('/api/stream', (req, res) => {
    const roomId = sanitizeRoomId(req.query.room);
    const room = getOrCreateRoom(roomId);

    if (room.clients.size >= MAX_CLIENTS_PER_ROOM) {
      res
        .status(429)
        .json({ error: 'Too many overlay connections on this room' });
      return;
    }

    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.setHeader('X-Accel-Buffering', 'no');
    res.flushHeaders?.();

    room.clients.add(res);

    if (room.state) {
      res.write(`event: state\ndata: ${JSON.stringify(room.state)}\n\n`);
    } else {
      res.write(
        `event: connected\ndata: ${JSON.stringify({ room: roomId })}\n\n`
      );
    }

    const heartbeat = setInterval(() => {
      try {
        res.write(`: ping ${Date.now()}\n\n`);
      } catch {
        clearInterval(heartbeat);
        room.clients.delete(res);
      }
    }, 20_000);

    req.on('close', () => {
      clearInterval(heartbeat);
      room.clients.delete(res);
    });
  });

  if (!IS_PROD) {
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
