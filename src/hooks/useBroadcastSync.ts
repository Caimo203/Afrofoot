import { useCallback, useEffect, useRef, useState } from 'react';
import { BUILTIN_TEAMS, createDefaultLineupForTeam } from '../data/teams';
import { DEFAULT_BROADCAST_THEME } from '../data/themes';
import {
  createDefaultSoundSettings,
  playActionSound,
  playCustomSoundPad,
  unlockBroadcastAudio,
} from '../services/soundEngine';
import {
  AlertType,
  BroadcastAlert,
  BroadcastState,
  ModuleId,
  ModuleLayout,
  OverlayOrientation,
  SavedBroadcastProfile,
  SoundActionId,
} from '../types/broadcast';

const STATE_STORAGE_KEY = 'afrofoot_regie_state_v1';
const PROFILES_STORAGE_KEY = 'afrofoot_regie_profiles_v1';
const CHANNEL_NAME = 'afrofoot_regie_sync_v1';

export function getDefaultModuleLayouts(
  orientation: OverlayOrientation
): Record<ModuleId, ModuleLayout> {
  if (orientation === 'portrait') {
    return {
      scoreboard: {
        visible: true,
        scale: 98,
        anchor: 'top-center',
        offsetX: 0,
        offsetY: 12,
      },
      radar: {
        visible: true,
        scale: 94,
        anchor: 'bottom-center',
        offsetX: 0,
        offsetY: -66,
      },
      lineups: {
        visible: false,
        scale: 85,
        anchor: 'bottom-center',
        offsetX: 0,
        offsetY: -74,
      },
      standings: {
        visible: false,
        scale: 88,
        anchor: 'bottom-center',
        offsetX: 0,
        offsetY: -76,
      },
      multiplex: {
        visible: false,
        scale: 92,
        anchor: 'top-center',
        offsetX: 0,
        offsetY: 136,
      },
      liveWidget: {
        visible: false,
        scale: 92,
        anchor: 'bottom-center',
        offsetX: 0,
        offsetY: -272,
      },
      ticker: {
        visible: true,
        scale: 100,
        anchor: 'bottom-center',
        offsetX: 0,
        offsetY: 0,
      },
      pauseScreen: {
        visible: false,
        scale: 100,
        anchor: 'center',
        offsetX: 0,
        offsetY: 0,
      },
    };
  }

  return {
    scoreboard: {
      visible: true,
      scale: 100,
      anchor: 'top-left',
      offsetX: 28,
      offsetY: 22,
    },
    radar: {
      visible: true,
      scale: 100,
      anchor: 'bottom-right',
      offsetX: -28,
      offsetY: -66,
    },
    lineups: {
      visible: false,
      scale: 94,
      anchor: 'center-left',
      offsetX: 28,
      offsetY: 22,
    },
    standings: {
      visible: false,
      scale: 96,
      anchor: 'top-right',
      offsetX: -28,
      offsetY: 22,
    },
    multiplex: {
      visible: false,
      scale: 96,
      anchor: 'top-right',
      offsetX: -28,
      offsetY: 22,
    },
    liveWidget: {
      visible: false,
      scale: 96,
      anchor: 'bottom-left',
      offsetX: 28,
      offsetY: -66,
    },
    ticker: {
      visible: true,
      scale: 100,
      anchor: 'bottom-center',
      offsetX: 0,
      offsetY: 0,
    },
    pauseScreen: {
      visible: false,
      scale: 100,
      anchor: 'center',
      offsetX: 0,
      offsetY: 0,
    },
  };
}

export function createInitialBroadcastState(): BroadcastState {
  const mali = BUILTIN_TEAMS.find((t) => t.id === 'mali') || BUILTIN_TEAMS[0];
  const senegal =
    BUILTIN_TEAMS.find((t) => t.id === 'senegal') || BUILTIN_TEAMS[1];

  const landscapeModules = getDefaultModuleLayouts('landscape');
  const portraitModules = getDefaultModuleLayouts('portrait');

  return {
    version: 2,
    updatedAt: Date.now(),
    orientation: 'landscape',
    chromaKeyEnabled: false,
    competitionName: 'CAN — DÉBRIEF EN DIRECT',
    matchStage: 'Quart de finale',
    kickoffIso: undefined,

    theme: { ...DEFAULT_BROADCAST_THEME },

    homeTeam: mali,
    awayTeam: senegal,
    customTeams: [],

    homeScore: 1,
    awayScore: 1,
    homePenalties: 0,
    awayPenalties: 0,
    period: '1ère MT',
    addedTime: 0,

    clockRunning: false,
    clockBaseSeconds: 34 * 60 + 18,
    clockStartedAt: null,

    showScorers: true,
    scorers: [
      {
        id: 'sc-1',
        team: 'home',
        playerName: 'K. Doumbia',
        minute: "14'",
        type: 'goal',
      },
      {
        id: 'sc-2',
        team: 'away',
        playerName: 'S. Mané',
        minute: "28'",
        type: 'goal',
      },
    ],

    lineups: {
      home: createDefaultLineupForTeam(mali),
      away: createDefaultLineupForTeam(senegal),
      portraitTeam: 'home',
      autoSwitchEnabled: true,
      autoSwitchSeconds: 10,
    },

    radar: {
      ballX: 52,
      ballY: 50,
      prevX: 48,
      prevY: 50,
      activeEvent: 'possession',
      activeTeam: 'home',
      actionLabel: 'POSSESSION',
      autoSyncRadar: true,
      showStats: true,
      displayMode: 'hybrid',
      showBall: true,
      stats: {
        homePossession: 50,
        awayPossession: 50,
        homeCorners: 0,
        awayCorners: 0,
        homeShots: 0,
        awayShots: 0,
        homeShotsOnTarget: 0,
        awayShotsOnTarget: 0,
        homeFouls: 0,
        awayFouls: 0,
        homeOffsides: 0,
        awayOffsides: 0,
      },
      recentActions: [],
      updatedAt: Date.now(),
    },

    standingsTitle: 'GROUPE A — CLASSEMENT',
    standings: [
      {
        id: 'st-1',
        position: 1,
        teamName: 'Mali',
        teamCode: 'MLI',
        teamColor: '#14833B',
        played: 3,
        won: 2,
        drawn: 1,
        lost: 0,
        goalDiff: 4,
        points: 7,
      },
      {
        id: 'st-2',
        position: 2,
        teamName: 'Sénégal',
        teamCode: 'SEN',
        teamColor: '#00853F',
        played: 3,
        won: 2,
        drawn: 1,
        lost: 0,
        goalDiff: 3,
        points: 7,
      },
      {
        id: 'st-3',
        position: 3,
        teamName: "Côte d'Ivoire",
        teamCode: 'CIV',
        teamColor: '#F77F00',
        played: 3,
        won: 1,
        drawn: 0,
        lost: 2,
        goalDiff: -2,
        points: 3,
      },
      {
        id: 'st-4',
        position: 4,
        teamName: 'Guinée',
        teamCode: 'GUI',
        teamColor: '#CE1126',
        played: 3,
        won: 0,
        drawn: 0,
        lost: 3,
        goalDiff: -5,
        points: 0,
      },
    ],

    multiplex: {
      title: 'MULTIPLEX — AUTRES SCORES',
      displayMode: 'list',
      carouselSeconds: 6,
      autoSync: true,
      matches: [],
    },

    liveWidget: {
      mode: 'poll',
      pollTitle: 'PRONOSTIC EN DIRECT',
      pollQuestion: 'Qui remporte ce choc ?',
      pollOptions: [
        { id: 'opt-home', label: mali.name, votes: 42, color: mali.primaryColor },
        { id: 'opt-draw', label: 'Match nul', votes: 16, color: '#64748B' },
        { id: 'opt-away', label: senegal.name, votes: 38, color: senegal.primaryColor },
      ],
      countdownTitle: 'COUP D’ENVOI DANS',
      countdownSubtitle: 'Avant-match en direct — Balancez vos pronos !',
      socialsTitle: 'REJOIGNEZ LA COMMUNAUTÉ',
      tiktokHandle: '@afrofootlive',
      youtubeHandle: 'AfroFoot Live',
      instagramHandle: '@afrofoot.live',
      goalLabel: 'Objectif Likes du Live',
      goalCurrent: 6400,
      goalTarget: 10000,
    },

    tickerLabel: 'FLASH LIVE',
    tickerSpeed: 28,
    tickerMessages: [
      'Bienvenue dans le débrief en direct ! Balancez vos pronostics et réactions dans le chat.',
      'Mali vs Sénégal : choc électrique au milieu de terrain entre Bissouma et Pape Matar Sarr.',
      'Abonnez-vous et activez la cloche pour ne rater aucun live CAN & Ligue des Champions.',
    ],

    pauseScreen: {
      badgeText: 'AVANT-MATCH EN DIRECT',
      title: 'ON REVIENT DANS UN INSTANT',
      subtitle: 'Le débrief continue juste après la pause — restez connectés !',
      channelName: 'AFROFOOT LIVE STUDIO',
      showMatchup: true,
      footerNote: 'Partage le live & lâche ton prono en commentaire',
    },

    modules: landscapeModules,
    layoutsByOrientation: {
      landscape: landscapeModules,
      portrait: portraitModules,
    },
    customCards: [
      {
        id: 'card-cta-1',
        title: 'VOS PRONOS EN COMMENTAIRE',
        body: 'Qui passe en demi-finale ce soir ? Abonnez-vous !',
        accent: 'gold',
        visible: false,
        scale: 100,
        anchor: 'bottom-left',
        offsetX: 28,
        offsetY: -66,
      },
    ],
    extraWindows: [],

    activeAlert: null,

    soundSettings: createDefaultSoundSettings(),
    lastSoundEvent: null,

    apiSync: {
      provider: 'espn',
      theSportsDbKey: '3',
      apiFootballKey: '',
      autoSyncEnabled: false,
      syncIntervalSeconds: 3,
      syncScoreAndClock: true,
      syncLineups: true,
      syncStandings: true,
      syncRadar: true,
      syncAlerts: true,
      processedEventKeys: [],
    },
  };
}

export function normalizeBroadcastState(
  raw: Partial<BroadcastState> | null | undefined
): BroadcastState {
  const fallback = createInitialBroadcastState();
  if (!raw) return fallback;

  const orientation: OverlayOrientation =
    raw.orientation === 'portrait' ? 'portrait' : 'landscape';

  const mergedModules: Record<ModuleId, ModuleLayout> = {
    ...getDefaultModuleLayouts(orientation),
    ...(raw.modules || {}),
  };

  const landscapeLayouts: Record<ModuleId, ModuleLayout> = {
    ...getDefaultModuleLayouts('landscape'),
    ...(raw.layoutsByOrientation?.landscape ||
      (orientation === 'landscape' ? mergedModules : {})),
  };

  const portraitLayouts: Record<ModuleId, ModuleLayout> = {
    ...getDefaultModuleLayouts('portrait'),
    ...(raw.layoutsByOrientation?.portrait ||
      (orientation === 'portrait' ? mergedModules : {})),
  };

  // Ensure visibility flags stay mirrored across both orientations so toggling a module
  // in the Régie always shows/hides it on BOTH OBS (16:9) and TikTok (9:16)
  (Object.keys(mergedModules) as ModuleId[]).forEach((key) => {
    const isVis = mergedModules[key].visible;
    landscapeLayouts[key] = { ...landscapeLayouts[key], visible: isVis };
    portraitLayouts[key] = { ...portraitLayouts[key], visible: isVis };
  });

  // Clean any legacy hardcoded seed radar entries ("ra-init-1", "K. Doumbia") that got stuck from earlier versions
  const rawRecent = Array.isArray(raw.radar?.recentActions)
    ? raw.radar.recentActions.filter(
        (a) => a.id !== 'ra-init-1' && a.id !== 'ra-init-2'
      )
    : [];
  const hasStuckSeedPlayer =
    raw.radar?.lastActionId === 'ra-init-1' ||
    raw.radar?.lastActionId === 'ra-init-2' ||
    (raw.radar?.playerName === 'K. Doumbia' &&
      (Boolean(raw.apiSync?.connectedFixtureId) || raw.homeTeam?.id !== 'mali'));

  const cleanedRadar = {
    ...fallback.radar,
    ...(raw.radar || {}),
    ...(hasStuckSeedPlayer
      ? {
          activeEvent: 'possession' as const,
          actionLabel: 'JEU EN COURS',
          actionDetail: undefined,
          playerName: undefined,
          minute: undefined,
          lastActionId: undefined,
          targetX: undefined,
          targetY: undefined,
        }
      : {}),
    showStats: raw.radar?.showStats ?? true,
    displayMode: raw.radar?.displayMode || 'hybrid',
    showBall: raw.radar?.showBall ?? true,
    stats: {
      ...fallback.radar.stats,
      ...(raw.radar?.stats || {}),
    },
    recentActions: rawRecent,
  };

  return {
    ...fallback,
    ...raw,
    orientation,
    theme: {
      ...DEFAULT_BROADCAST_THEME,
      ...(raw.theme || {}),
    },
    modules: mergedModules,
    layoutsByOrientation: {
      landscape: landscapeLayouts,
      portrait: portraitLayouts,
    },
    pauseScreen: {
      ...fallback.pauseScreen,
      ...(raw.pauseScreen || {}),
    },
    multiplex: {
      ...fallback.multiplex,
      ...(raw.multiplex || {}),
      matches: Array.isArray(raw.multiplex?.matches)
        ? raw.multiplex.matches
        : [],
    },
    liveWidget: {
      ...fallback.liveWidget,
      ...(raw.liveWidget || {}),
      pollOptions:
        Array.isArray(raw.liveWidget?.pollOptions) &&
        raw.liveWidget.pollOptions.length >= 2
          ? raw.liveWidget.pollOptions
          : fallback.liveWidget.pollOptions,
    },
    radar: cleanedRadar,
    extraWindows: Array.isArray(raw.extraWindows) ? raw.extraWindows : [],
    soundSettings: {
      ...fallback.soundSettings,
      ...(raw.soundSettings || {}),
      actions: {
        ...fallback.soundSettings.actions,
        ...(raw.soundSettings?.actions || {}),
      },
      customSounds: Array.isArray(raw.soundSettings?.customSounds)
        ? raw.soundSettings.customSounds
        : [],
    },
    lastSoundEvent: raw.lastSoundEvent || null,
    apiSync: {
      ...fallback.apiSync,
      ...(raw.apiSync || {}),
      syncIntervalSeconds: raw.apiSync?.syncIntervalSeconds || 3,
      syncRadar: raw.apiSync?.syncRadar ?? true,
    },
    lineups: {
      ...fallback.lineups,
      ...(raw.lineups || {}),
      autoSwitchEnabled: raw.lineups?.autoSwitchEnabled ?? true,
      autoSwitchSeconds: raw.lineups?.autoSwitchSeconds || 10,
    },
  };
}

function loadStateFromStorage(): BroadcastState {
  try {
    const raw = localStorage.getItem(STATE_STORAGE_KEY);
    if (!raw) return createInitialBroadcastState();
    const parsed = JSON.parse(raw) as Partial<BroadcastState>;
    return normalizeBroadcastState(parsed);
  } catch {
    return createInitialBroadcastState();
  }
}

export function loadSavedProfiles(): SavedBroadcastProfile[] {
  try {
    const raw = localStorage.getItem(PROFILES_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function persistSavedProfiles(profiles: SavedBroadcastProfile[]): void {
  try {
    localStorage.setItem(PROFILES_STORAGE_KEY, JSON.stringify(profiles));
  } catch {
    // Ignore storage quota errors silently
  }
}

export function computeElapsedSeconds(
  state: BroadcastState,
  nowMs = Date.now()
): number {
  if (!state.clockRunning || !state.clockStartedAt) {
    return Math.max(0, Math.floor(state.clockBaseSeconds));
  }
  const delta = Math.max(0, Math.floor((nowMs - state.clockStartedAt) / 1000));
  return Math.max(0, Math.floor(state.clockBaseSeconds) + delta);
}

export function formatMatchClock(totalSeconds: number): string {
  const mins = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function getCurrentMinuteString(state: BroadcastState): string {
  const secs = computeElapsedSeconds(state);
  const mins = Math.max(1, Math.floor(secs / 60) + 1);
  return `${mins}'`;
}

export function useMatchClock(state: BroadcastState) {
  const [elapsedSeconds, setElapsedSeconds] = useState(() =>
    computeElapsedSeconds(state)
  );

  useEffect(() => {
    setElapsedSeconds(computeElapsedSeconds(state));
    if (!state.clockRunning) return;

    const id = window.setInterval(() => {
      setElapsedSeconds(computeElapsedSeconds(state));
    }, 250);

    return () => window.clearInterval(id);
  }, [state.clockRunning, state.clockBaseSeconds, state.clockStartedAt]);

  return {
    elapsedSeconds,
    formatted: formatMatchClock(elapsedSeconds),
    currentMinute: Math.floor(elapsedSeconds / 60),
  };
}

export function useBroadcastSync(
  viewMode: 'admin' | 'overlay' = 'admin',
  roomId = 'live'
) {
  const [state, setState] = useState<BroadcastState>(() => loadStateFromStorage());
  const [serverConnected, setServerConnected] = useState(false);
  const [overlayClients, setOverlayClients] = useState(0);

  const latestStateRef = useRef<BroadcastState>(state);
  latestStateRef.current = state;

  const channelRef = useRef<BroadcastChannel | null>(null);
  const senderIdRef = useRef<string>(
    `tab-${Math.random().toString(36).slice(2, 10)}`
  );
  const pushTimerRef = useRef<number | null>(null);
  const lastPushAtRef = useRef<number>(0);
  const pendingStateRef = useRef<BroadcastState | null>(null);

  const pushStateToServer = useCallback(
    async (next: BroadcastState) => {
      try {
        const res = await fetch(
          `/api/state?room=${encodeURIComponent(roomId)}`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ state: next }),
          }
        );
        if (res.ok) {
          const json = (await res.json()) as { overlayClients?: number };
          setServerConnected(true);
          if (typeof json.overlayClients === 'number') {
            setOverlayClients(json.overlayClients);
          }
        }
      } catch {
        setServerConnected(false);
      }
    },
    [roomId]
  );

  const forcePushState = useCallback(() => {
    void pushStateToServer(latestStateRef.current);
  }, [pushStateToServer]);

  // Leading-edge 0ms instant push for discrete actions + 45ms trailing throttle for continuous slider drags
  const scheduleServerPush = useCallback(
    (next: BroadcastState) => {
      const now = Date.now();
      const elapsed = now - lastPushAtRef.current;

      if (elapsed >= 45 && pushTimerRef.current === null) {
        lastPushAtRef.current = now;
        pendingStateRef.current = null;
        void pushStateToServer(next);
        return;
      }

      pendingStateRef.current = next;
      if (pushTimerRef.current !== null) return;
      const waitMs = Math.max(15, 45 - elapsed);
      pushTimerRef.current = window.setTimeout(() => {
        pushTimerRef.current = null;
        const latest = pendingStateRef.current;
        pendingStateRef.current = null;
        if (latest) {
          lastPushAtRef.current = Date.now();
          void pushStateToServer(latest);
        }
      }, waitMs);
    },
    [pushStateToServer]
  );

  // Sync setup: BroadcastChannel + localStorage + Real-Time Server SSE (/api/stream)
  useEffect(() => {
    let channel: BroadcastChannel | null = null;
    if (typeof BroadcastChannel !== 'undefined') {
      channel = new BroadcastChannel(`${CHANNEL_NAME}_${roomId}`);
      channelRef.current = channel;
      channel.onmessage = (event) => {
        const data = event.data as {
          senderId?: string;
          type?: string;
          state?: BroadcastState;
        };
        if (!data || data.senderId === senderIdRef.current) return;

        if (data.type === 'REQUEST_STATE' && viewMode === 'admin') {
          channel?.postMessage({
            senderId: senderIdRef.current,
            type: 'STATE_SYNC',
            state: latestStateRef.current,
          });
          return;
        }

        if (data.type === 'STATE_SYNC' && data.state) {
          const normalized = normalizeBroadcastState(data.state);
          setState(normalized);
          if (viewMode === 'overlay') {
            try {
              localStorage.setItem(STATE_STORAGE_KEY, JSON.stringify(normalized));
            } catch {
              // ignore quota
            }
          }
        }
      };
    }

    const handleStorage = (e: StorageEvent) => {
      if (e.key === STATE_STORAGE_KEY && e.newValue) {
        try {
          const parsed = JSON.parse(e.newValue) as BroadcastState;
          setState(normalizeBroadcastState(parsed));
        } catch {
          // ignore malformed storage
        }
      }
    };
    window.addEventListener('storage', handleStorage);

    // ADMIN MODE: publish state immediately & auto-heal if server restarted or lags behind
    if (viewMode === 'admin') {
      void pushStateToServer(latestStateRef.current);

      const statusPoll = window.setInterval(async () => {
        try {
          const res = await fetch(
            `/api/status?room=${encodeURIComponent(roomId)}`,
            { cache: 'no-store' }
          );
          if (res.ok) {
            const json = (await res.json()) as {
              overlayClients?: number;
              hasState?: boolean;
              updatedAt?: number | null;
            };
            setServerConnected(true);
            if (typeof json.overlayClients === 'number') {
              setOverlayClients(json.overlayClients);
            }
            if (
              !json.hasState ||
              (latestStateRef.current.updatedAt || 0) > (json.updatedAt || 0)
            ) {
              void pushStateToServer(latestStateRef.current);
            }
          }
        } catch {
          setServerConnected(false);
        }
      }, 2500);

      return () => {
        window.clearInterval(statusPoll);
        window.removeEventListener('storage', handleStorage);
        if (channel) channel.close();
        channelRef.current = null;
      };
    }

    // OVERLAY MODE: immediately ask open Régie tab AND pull authoritative server state via SSE + fetch
    if (channel) {
      channel.postMessage({
        senderId: senderIdRef.current,
        type: 'REQUEST_STATE',
      });
    }

    let sse: EventSource | null = null;
    let sseHealthy = false;
    let receivedServerState = false;

    const applyIncomingOverlayState = (rawIncoming: BroadcastState) => {
      const normalized = normalizeBroadcastState(rawIncoming);
      receivedServerState = true;
      setServerConnected(true);
      setState(normalized);
      try {
        localStorage.setItem(STATE_STORAGE_KEY, JSON.stringify(normalized));
      } catch {
        // ignore quota
      }
    };

    const pullStateOnce = async () => {
      try {
        const res = await fetch(
          `/api/state?room=${encodeURIComponent(roomId)}`,
          { cache: 'no-store' }
        );
        if (res.ok) {
          const json = (await res.json()) as { state?: BroadcastState | null };
          if (json.state) {
            applyIncomingOverlayState(json.state);
          }
        }
      } catch {
        // ignore transient network errors
      }
    };

    void pullStateOnce();

    if (typeof EventSource !== 'undefined') {
      sse = new EventSource(`/api/stream?room=${encodeURIComponent(roomId)}`);
      sse.onopen = () => {
        sseHealthy = true;
        setServerConnected(true);
      };
      sse.addEventListener('state', (evt) => {
        try {
          const parsed = JSON.parse((evt as MessageEvent).data) as BroadcastState;
          sseHealthy = true;
          applyIncomingOverlayState(parsed);
        } catch {
          // ignore malformed SSE frame
        }
      });
      sse.onerror = () => {
        sseHealthy = false;
        setServerConnected(false);
      };
    }

    // Keep polling until first authoritative server state arrives or whenever SSE reconnects
    const fallbackPoll = window.setInterval(() => {
      if (!sseHealthy || !receivedServerState) {
        void pullStateOnce();
      }
    }, 1800);

    return () => {
      window.clearInterval(fallbackPoll);
      if (sse) sse.close();
      window.removeEventListener('storage', handleStorage);
      if (channel) channel.close();
      channelRef.current = null;
    };
  }, [viewMode, roomId, pushStateToServer]);

  const syncLayoutsConsistency = (next: BroadcastState): BroadcastState => {
    const activeOri = next.orientation;
    const otherOri: OverlayOrientation =
      activeOri === 'landscape' ? 'portrait' : 'landscape';

    const updatedActive = { ...next.modules };
    const updatedOther = {
      ...(next.layoutsByOrientation?.[otherOri] ||
        getDefaultModuleLayouts(otherOri)),
    };

    // Keep module visibility synchronized across BOTH orientations (so OBS 16:9 & TikTok 9:16 both show/hide together)
    (Object.keys(updatedActive) as ModuleId[]).forEach((key) => {
      updatedOther[key] = {
        ...updatedOther[key],
        visible: updatedActive[key].visible,
      };
    });

    return {
      ...next,
      layoutsByOrientation: {
        landscape: activeOri === 'landscape' ? updatedActive : updatedOther,
        portrait: activeOri === 'portrait' ? updatedActive : updatedOther,
      },
    };
  };

  const broadcast = useCallback(
    (next: BroadcastState) => {
      try {
        localStorage.setItem(STATE_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // ignore storage quota errors
      }
      if (channelRef.current) {
        channelRef.current.postMessage({
          senderId: senderIdRef.current,
          type: 'STATE_SYNC',
          state: next,
        });
      }
      if (viewMode === 'admin') {
        scheduleServerPush(next);
      }
    },
    [viewMode, scheduleServerPush]
  );

  const updateState = useCallback(
    (updater: (prev: BroadcastState) => BroadcastState) => {
      setState((prev) => {
        const rawNext = updater(prev);
        const next = syncLayoutsConsistency({
          ...rawNext,
          updatedAt: Date.now(),
        });
        broadcast(next);
        return next;
      });
    },
    [broadcast]
  );

  const replaceState = useCallback(
    (nextState: BroadcastState) => {
      const normalized = syncLayoutsConsistency(
        normalizeBroadcastState({
          ...nextState,
          updatedAt: Date.now(),
        })
      );
      setState(normalized);
      broadcast(normalized);
    },
    [broadcast]
  );

  const mapAlertToSound = (type: AlertType): SoundActionId | null => {
    switch (type) {
      case 'GOAL':
        return 'goal';
      case 'YELLOW_CARD':
        return 'yellow_card';
      case 'RED_CARD':
        return 'red_card';
      case 'VAR':
      case 'GOAL_DISALLOWED':
        return 'var';
      case 'PENALTY':
        return 'penalty';
      case 'KICKOFF':
      case 'HALFTIME':
      case 'FULLTIME':
        return 'kickoff';
      case 'SUBSTITUTION':
        return 'substitution';
      default:
        return null;
    }
  };

  const triggerSound = useCallback(
    (action: SoundActionId, forcePlay = false) => {
      unlockBroadcastAudio();
      const soundEvent = {
        id: `snd-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        action,
        triggeredAt: Date.now(),
      };
      updateState((prev) => {
        const target = prev.soundSettings.outputTarget;
        if (
          viewMode === 'admin' &&
          (forcePlay || target === 'both' || target === 'admin')
        ) {
          playActionSound(prev.soundSettings, action, {
            ignoreEnabled: forcePlay,
          });
        }
        return {
          ...prev,
          lastSoundEvent: soundEvent,
        };
      });
    },
    [updateState, viewMode]
  );

  const triggerCustomSound = useCallback(
    (padId: string, forcePlay = false) => {
      unlockBroadcastAudio();
      const soundEvent = {
        id: `csnd-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        customSoundId: padId,
        triggeredAt: Date.now(),
      };
      updateState((prev) => {
        const target = prev.soundSettings.outputTarget;
        if (
          viewMode === 'admin' &&
          (forcePlay || target === 'both' || target === 'admin')
        ) {
          playCustomSoundPad(prev.soundSettings, padId, {
            ignoreEnabled: forcePlay,
          });
        }
        return {
          ...prev,
          lastSoundEvent: soundEvent,
        };
      });
    },
    [updateState, viewMode]
  );

  const triggerAlert = useCallback(
    (
      alertInput: Omit<BroadcastAlert, 'id' | 'createdAt' | 'durationMs'> & {
        durationMs?: number;
      }
    ) => {
      unlockBroadcastAudio();
      const alert: BroadcastAlert = {
        ...alertInput,
        id: `alert-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        createdAt: Date.now(),
        durationMs: alertInput.durationMs ?? 5000,
      };
      const mappedSound = mapAlertToSound(alert.type);
      const soundEvent = mappedSound
        ? {
            id: `snd-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            action: mappedSound,
            triggeredAt: Date.now(),
          }
        : null;

      updateState((prev) => {
        if (
          mappedSound &&
          viewMode === 'admin' &&
          (prev.soundSettings.outputTarget === 'both' ||
            prev.soundSettings.outputTarget === 'admin')
        ) {
          playActionSound(prev.soundSettings, mappedSound);
        }
        return {
          ...prev,
          activeAlert: alert,
          lastSoundEvent: soundEvent || prev.lastSoundEvent,
        };
      });
    },
    [updateState, viewMode]
  );

  const clearAlert = useCallback(() => {
    updateState((prev) => ({
      ...prev,
      activeAlert: null,
    }));
  }, [updateState]);

  // Auto-expire active alert after its durationMs
  useEffect(() => {
    if (!state.activeAlert) return;
    const remaining =
      state.activeAlert.createdAt + state.activeAlert.durationMs - Date.now();
    if (remaining <= 0) {
      if (viewMode === 'admin') clearAlert();
      else setState((prev) => ({ ...prev, activeAlert: null }));
      return;
    }
    const timer = window.setTimeout(() => {
      setState((prev) => {
        if (prev.activeAlert?.id !== state.activeAlert?.id) return prev;
        const cleared = { ...prev, activeAlert: null, updatedAt: Date.now() };
        if (viewMode === 'admin') broadcast(cleared);
        return cleared;
      });
    }, remaining + 80);

    return () => window.clearTimeout(timer);
  }, [state.activeAlert, broadcast, clearAlert, viewMode]);

  return {
    state,
    updateState,
    replaceState,
    triggerAlert,
    clearAlert,
    triggerSound,
    triggerCustomSound,
    forcePushState,
    serverConnected,
    overlayClients,
  };
}
