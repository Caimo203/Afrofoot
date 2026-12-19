import type { MatchPeriod } from '../types/broadcast.ts';

export interface ParsedClockInfo {
  baseMinutes: number;
  stoppageMinutes: number;
  totalSeconds: number;
  hasStoppageNotation: boolean;
  isHalftimeText: boolean;
  isFinalText: boolean;
}

export interface BroadcastClockDisplay {
  /** Main clock text (e.g. "34:18", "45:00", or "90:00" when in stoppage time) */
  main: string;
  /** Live ticking stoppage text when past regulation (e.g. "+03:24"), or null */
  stoppageLive: string | null;
  /** Announced/synced stoppage allowance (e.g. "+5'"), or null */
  addedLabel: string | null;
  /** Whether we are currently ticking inside genuine stoppage time */
  inStoppage: boolean;
}

export interface ClockStateSnapshot {
  period: MatchPeriod;
  clockRunning: boolean;
  clockBaseSeconds: number;
  clockStartedAt: number | null;
  addedTime: number;
}

export interface IncomingClockSnapshot {
  period: MatchPeriod;
  elapsedSeconds: number;
  stoppageMinutes?: number;
  isClockRunning: boolean;
}

export interface ClockSyncResult {
  clockBaseSeconds: number;
  clockRunning: boolean;
  clockStartedAt: number | null;
  addedTime: number;
  changed: boolean;
}

export interface EspnStatusLike {
  period?: number | string | null;
  clock?: number | string | null;
  displayClock?: string | null;
  type?: {
    name?: string | null;
    state?: string | null;
    completed?: boolean | null;
    detail?: string | null;
    shortDetail?: string | null;
    description?: string | null;
  } | null;
}

export function formatMatchClock(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function computeElapsedSeconds(
  state: Pick<ClockStateSnapshot, 'clockRunning' | 'clockBaseSeconds' | 'clockStartedAt'>,
  nowMs = Date.now()
): number {
  const base = Number.isFinite(state.clockBaseSeconds)
    ? Math.max(0, Math.floor(state.clockBaseSeconds))
    : 0;
  if (!state.clockRunning || !state.clockStartedAt) {
    return base;
  }
  const delta = Math.max(0, Math.floor((nowMs - state.clockStartedAt) / 1000));
  return base + delta;
}

/**
 * Parses any ESPN / Football clock string safely without losing stoppage minutes
 * or confusing halftime/fulltime markers with running minutes.
 */
export function parseClockInfo(
  clockStr?: string | null,
  rawSeconds?: number | null
): ParsedClockInfo {
  if (clockStr) {
    const cleaned = String(clockStr).trim();
    const upper = cleaned.toUpperCase();

    if (
      upper === 'HT' ||
      upper === 'MT' ||
      upper === 'HALF' ||
      upper.includes('HALFTIME') ||
      upper.includes('HALF TIME') ||
      upper.includes('MI-TEMPS')
    ) {
      return {
        baseMinutes: 45,
        stoppageMinutes: 0,
        totalSeconds: 45 * 60,
        hasStoppageNotation: false,
        isHalftimeText: true,
        isFinalText: false,
      };
    }

    if (
      upper === 'FT' ||
      upper === 'AET' ||
      upper === 'FINAL' ||
      upper.includes('FULL TIME') ||
      upper.includes('FULL-TIME') ||
      upper.includes('TERMINÉ')
    ) {
      return {
        baseMinutes: 90,
        stoppageMinutes: 0,
        totalSeconds: 90 * 60,
        hasStoppageNotation: false,
        isHalftimeText: false,
        isFinalText: true,
      };
    }

    // Match explicit stoppage formats: "90'+4'", "90+4'", "45'+2", "105'+1'", "90+4:12"
    const stoppageMatch = cleaned.match(/(\d+)\s*'?\s*\+\s*(\d+)(?::(\d+))?/);
    if (stoppageMatch) {
      const baseMinutes = parseInt(stoppageMatch[1], 10) || 0;
      const rawStoppage = parseInt(stoppageMatch[2], 10) || 0;
      const extraSecs = stoppageMatch[3] ? Math.min(59, parseInt(stoppageMatch[3], 10) || 0) : 0;
      // Guard against corrupted feed stoppage values (> 20 min)
      const stoppageMinutes = Math.min(20, Math.max(0, rawStoppage));
      return {
        baseMinutes,
        stoppageMinutes,
        totalSeconds: (baseMinutes + stoppageMinutes) * 60 + extraSecs,
        hasStoppageNotation: true,
        isHalftimeText: false,
        isFinalText: false,
      };
    }

    // Match MM:SS format: "84:23"
    const mmssMatch = cleaned.match(/(\d+):(\d+)/);
    if (mmssMatch) {
      const mins = parseInt(mmssMatch[1], 10) || 0;
      const secs = Math.min(59, parseInt(mmssMatch[2], 10) || 0);
      return {
        baseMinutes: mins,
        stoppageMinutes: 0,
        totalSeconds: mins * 60 + secs,
        hasStoppageNotation: false,
        isHalftimeText: false,
        isFinalText: false,
      };
    }

    // Match simple minute format: "67'" or "90'"
    const minMatch = cleaned.match(/(\d+)/);
    if (minMatch) {
      const mins = parseInt(minMatch[1], 10) || 0;
      return {
        baseMinutes: mins,
        stoppageMinutes: 0,
        totalSeconds: mins * 60,
        hasStoppageNotation: false,
        isHalftimeText: false,
        isFinalText: false,
      };
    }
  }

  if (typeof rawSeconds === 'number' && Number.isFinite(rawSeconds) && rawSeconds > 0) {
    const safeSec = Math.floor(rawSeconds);
    const mins = Math.floor(safeSec / 60);
    return {
      baseMinutes: mins,
      stoppageMinutes: 0,
      totalSeconds: safeSec,
      hasStoppageNotation: false,
      isHalftimeText: false,
      isFinalText: false,
    };
  }

  return {
    baseMinutes: 0,
    stoppageMinutes: 0,
    totalSeconds: 0,
    hasStoppageNotation: false,
    isHalftimeText: false,
    isFinalText: false,
  };
}

/**
 * Bulletproof ESPN soccer period detector.
 * Fixes the bug where halftime (HT / HALF_TIME / END_PERIOD) or 2nd half (46'-90' without period=2)
 * stayed wrongly labeled as "1ère MT", causing the clock to freeze at 45:00 with "+30:00" underneath!
 */
export function detectEspnPeriod(status?: EspnStatusLike | null): MatchPeriod {
  if (!status) return 'Avant-match';

  const type = status.type || {};
  const name = String(type.name || '').toUpperCase();
  const state = String(type.state || 'pre').toLowerCase();
  const detail = String(type.detail || '').toUpperCase();
  const shortDetail = String(type.shortDetail || '').toUpperCase().trim();
  const description = String(type.description || '').toUpperCase();
  const completed = Boolean(type.completed);
  const periodNum = Number(status.period) || 0;

  const combinedText = `${name} ${detail} ${shortDetail} ${description}`;
  const rawClockNum =
    typeof status.clock === 'number'
      ? status.clock
      : typeof status.clock === 'string'
      ? parseFloat(status.clock)
      : undefined;
  const clockInfo = parseClockInfo(
    status.displayClock || type.shortDetail || type.detail,
    Number.isFinite(rawClockNum) ? rawClockNum : undefined
  );

  // 1. Finished / Postponed / Canceled
  if (
    state === 'post' ||
    completed ||
    clockInfo.isFinalText ||
    name.includes('FULL_TIME') ||
    name.includes('FINAL') ||
    name.includes('POSTPONED') ||
    name.includes('CANCELED') ||
    name.includes('CANCELLED') ||
    name.includes('ABANDONED') ||
    name.includes('SUSPENDED') ||
    name.includes('FORFEIT') ||
    shortDetail === 'FT' ||
    shortDetail === 'AET' ||
    shortDetail === 'FINAL' ||
    shortDetail === 'POST.' ||
    detail.includes('FULL TIME') ||
    detail.includes('FULL-TIME') ||
    detail.includes('FINAL') ||
    combinedText.includes('TERMINÉ') ||
    combinedText.includes('TERMINE')
  ) {
    return 'Terminé';
  }

  // 2. Pre-match / Scheduled
  if (state === 'pre' || name.includes('SCHEDULED') || name.includes('PRE_GAME')) {
    return 'Avant-match';
  }

  // 3. Penalty Shootout
  if (
    periodNum >= 5 ||
    name.includes('SHOOTOUT') ||
    name.includes('PENALTIES') ||
    shortDetail === 'PEN' ||
    shortDetail === 'PENS' ||
    detail.includes('SHOOTOUT') ||
    detail.includes('PENALTIES')
  ) {
    return 'Tirs au but';
  }

  // 4. Halftime (handles ALL ESPN variants: STATUS_HALFTIME, STATUS_HALF_TIME, shortDetail "HT", French "Mi-temps", END_PERIOD after 1st half)
  if (
    clockInfo.isHalftimeText ||
    name.includes('HALFTIME') ||
    name.includes('HALF_TIME') ||
    name.includes('HALF-TIME') ||
    combinedText.includes('HALFTIME') ||
    combinedText.includes('HALF TIME') ||
    combinedText.includes('HALF-TIME') ||
    combinedText.includes('MI-TEMPS') ||
    combinedText.includes('MI TEMPS') ||
    shortDetail === 'HT' ||
    shortDetail === 'MT' ||
    shortDetail === 'HALF' ||
    (name.includes('END_PERIOD') && periodNum <= 1) ||
    name.includes('END_OF_FIRST_HALF')
  ) {
    return 'Mi-temps';
  }

  // 5. Extra Time / Prolongations
  if (
    periodNum === 3 ||
    periodNum === 4 ||
    name.includes('EXTRA_TIME') ||
    name.includes('EXTRA-TIME') ||
    name.includes('OVERTIME') ||
    detail.includes('EXTRA TIME') ||
    shortDetail === 'ET' ||
    shortDetail === 'HT ET' ||
    (name.includes('END_PERIOD') && periodNum === 2) ||
    (clockInfo.baseMinutes >= 91 && !clockInfo.hasStoppageNotation && periodNum >= 3) ||
    clockInfo.totalSeconds >= 106 * 60
  ) {
    return 'Prolongations';
  }

  // 6. Second Half (explicit period=2 OR text marker OR clock past 45' with NO "+" stoppage!)
  if (
    periodNum === 2 ||
    name.includes('SECOND_HALF') ||
    name.includes('SECOND-HALF') ||
    combinedText.includes('2ND HALF') ||
    combinedText.includes('SECOND HALF') ||
    combinedText.includes('2E MT') ||
    combinedText.includes('2ÈME MT') ||
    (!clockInfo.hasStoppageNotation && clockInfo.baseMinutes >= 46)
  ) {
    return '2ème MT';
  }

  // 7. First Half
  return '1ère MT';
}

/**
 * Formats match time cleanly like TV broadcasts (Canal+ / beIN):
 * - NEVER locks at 45:00 with runaway "+30:00" stoppage!
 * - Stops cleanly at 45:00 on Mi-temps and 90:00 on Terminé.
 * - Shows smooth live stoppage ticking (+01:12, +03:45) ONLY inside realistic stoppage windows.
 */
export function formatBroadcastClock(
  totalSeconds: number,
  period: MatchPeriod,
  addedTime: number
): BroadcastClockDisplay {
  const safe = Math.max(0, Math.floor(totalSeconds));

  if (period === 'Avant-match') {
    return { main: '00:00', stoppageLive: null, addedLabel: null, inStoppage: false };
  }

  if (period === 'Mi-temps') {
    return { main: '45:00', stoppageLive: null, addedLabel: null, inStoppage: false };
  }

  if (period === 'Terminé') {
    const finalMain = safe >= 90 * 60 ? formatMatchClock(90 * 60) : formatMatchClock(safe || 90 * 60);
    return { main: finalMain, stoppageLive: null, addedLabel: null, inStoppage: false };
  }

  if (period === 'Tirs au but') {
    return { main: '120:00', stoppageLive: null, addedLabel: null, inStoppage: false };
  }

  const regulationCap =
    period === '1ère MT'
      ? 45 * 60
      : period === '2ème MT'
      ? 90 * 60
      : period === 'Prolongations'
      ? 120 * 60
      : null;

  if (regulationCap !== null && safe >= regulationCap) {
    const extraSec = safe - regulationCap;
    const maxSaneStoppageSec =
      period === '1ère MT' ? 15 * 60 : period === '2ème MT' ? 18 * 60 : 12 * 60;

    // Hard safety guard: never show impossible "+30:00" stoppage under 45:00 or 90:00!
    if (extraSec > maxSaneStoppageSec) {
      return {
        main: formatMatchClock(safe),
        stoppageLive: null,
        addedLabel: null,
        inStoppage: false,
      };
    }

    const exMin = Math.floor(extraSec / 60);
    const exSec = extraSec % 60;
    const effectiveAdded = Math.max(addedTime || 0, exMin > 0 ? exMin : 0);
    return {
      main: formatMatchClock(regulationCap),
      stoppageLive: `+${String(exMin).padStart(2, '0')}:${String(exSec).padStart(2, '0')}`,
      addedLabel: effectiveAdded > 0 ? `+${effectiveAdded}'` : null,
      inStoppage: true,
    };
  }

  return {
    main: formatMatchClock(safe),
    stoppageLive: null,
    addedLabel: addedTime > 0 ? `+${addedTime}'` : null,
    inStoppage: false,
  };
}

/**
 * Self-correcting, monotonic clock reconciliation between ticking clock and live API updates.
 * - Immediately stops & snaps on Mi-temps (45:00), Avant-match (00:00), Terminé.
 * - Immediately snaps on any period change (e.g. Mi-temps -> 2ème MT).
 * - Self-heals runaway clocks (> 2.5 min drift vs authoritative API, including bogus +30:00 stoppage).
 * - Smoothly ticks live seconds without jitter/looping when API lags within normal bounds.
 */
export function reconcileSyncedClock(
  prev: ClockStateSnapshot,
  incoming: IncomingClockSnapshot,
  nowMs = Date.now()
): ClockSyncResult {
  const isPreMatch = incoming.period === 'Avant-match';
  const isHalftime = incoming.period === 'Mi-temps';
  const isFinished = incoming.period === 'Terminé';
  const isPenalties = incoming.period === 'Tirs au but';

  if (isPreMatch) {
    const changed =
      prev.clockRunning !== false ||
      prev.clockStartedAt !== null ||
      prev.clockBaseSeconds !== 0 ||
      prev.addedTime !== 0;
    return {
      clockBaseSeconds: 0,
      clockRunning: false,
      clockStartedAt: null,
      addedTime: 0,
      changed,
    };
  }

  if (isHalftime) {
    const nextBase = 45 * 60;
    const changed =
      prev.clockRunning !== false ||
      prev.clockStartedAt !== null ||
      prev.clockBaseSeconds !== nextBase ||
      prev.addedTime !== 0;
    return {
      clockBaseSeconds: nextBase,
      clockRunning: false,
      clockStartedAt: null,
      addedTime: 0,
      changed,
    };
  }

  if (isFinished || isPenalties) {
    const prevElapsed = computeElapsedSeconds(prev, nowMs);
    const nextBase =
      incoming.elapsedSeconds > 0
        ? incoming.elapsedSeconds
        : prevElapsed > 0
        ? prevElapsed
        : 90 * 60;
    const changed =
      prev.clockRunning !== false ||
      prev.clockStartedAt !== null ||
      prev.clockBaseSeconds !== nextBase ||
      prev.addedTime !== 0;
    return {
      clockBaseSeconds: nextBase,
      clockRunning: false,
      clockStartedAt: null,
      addedTime: 0,
      changed,
    };
  }

  // Active play period: 1ère MT, 2ème MT, or Prolongations
  const currentElapsed = computeElapsedSeconds(prev, nowMs);
  const periodChanged = prev.period !== incoming.period;
  const incomingStoppage = Math.min(20, Math.max(0, incoming.stoppageMinutes || 0));

  const nextAdded = periodChanged
    ? incomingStoppage
    : incomingStoppage > 0
    ? Math.max(prev.addedTime || 0, incomingStoppage)
    : prev.addedTime || 0;

  // Floor time for the incoming period so 2ème MT never starts at 00:00
  const periodFloorSec =
    incoming.period === '2ème MT'
      ? 45 * 60
      : incoming.period === 'Prolongations'
      ? 90 * 60
      : 0;

  const safeIncomingSec =
    incoming.elapsedSeconds > 0
      ? Math.max(periodFloorSec, incoming.elapsedSeconds)
      : periodFloorSec;

  // On period transition OR restarting from stopped state: snap cleanly to authoritative time
  if (periodChanged || !prev.clockRunning || !prev.clockStartedAt) {
    const changed =
      prev.clockRunning !== incoming.isClockRunning ||
      prev.clockBaseSeconds !== safeIncomingSec ||
      prev.addedTime !== nextAdded ||
      (incoming.isClockRunning && !prev.clockStartedAt);
    return {
      clockBaseSeconds: safeIncomingSec,
      clockRunning: incoming.isClockRunning,
      clockStartedAt: incoming.isClockRunning ? nowMs : null,
      addedTime: nextAdded,
      changed,
    };
  }

  // Same live period & clock already running: compute drift vs authoritative API
  const drift = safeIncomingSec - currentElapsed; // positive = API ahead, negative = local ahead
  const regulationCap =
    incoming.period === '1ère MT'
      ? 45 * 60
      : incoming.period === '2ème MT'
      ? 90 * 60
      : 120 * 60;

  // If API stopped the clock (rare pause/suspension during live period), respect immediately
  if (!incoming.isClockRunning) {
    return {
      clockBaseSeconds: safeIncomingSec,
      clockRunning: false,
      clockStartedAt: null,
      addedTime: nextAdded,
      changed: true,
    };
  }

  // SELF-CORRECTION: if local clock drifted WAY ahead (e.g. runaway +10/+30 min stoppage)
  // OR WAY behind (> 2 min behind API), immediately snap to authoritative API time!
  if (drift < -150 || drift > 120) {
    return {
      clockBaseSeconds: safeIncomingSec,
      clockRunning: true,
      clockStartedAt: nowMs,
      addedTime: incomingStoppage,
      changed: true,
    };
  }

  // Real stoppage time: keep ticking forward smoothly while API reports same/nearby stoppage minute,
  // jump forward if API moves ahead into a newer stoppage minute (> 35s ahead)
  if (currentElapsed >= regulationCap) {
    if (drift > 35) {
      return {
        clockBaseSeconds: safeIncomingSec,
        clockRunning: true,
        clockStartedAt: nowMs,
        addedTime: nextAdded,
        changed: true,
      };
    }
    return {
      clockBaseSeconds: prev.clockBaseSeconds,
      clockRunning: prev.clockRunning,
      clockStartedAt: prev.clockStartedAt,
      addedTime: nextAdded,
      changed: nextAdded !== (prev.addedTime || 0),
    };
  }

  // Regular play: keep smooth monotonic seconds unless API jumped clearly into a newer minute (> 65s ahead)
  const currentMin = Math.floor(currentElapsed / 60);
  const incomingMin = Math.floor(safeIncomingSec / 60);
  if (incomingMin > currentMin && drift > 65) {
    return {
      clockBaseSeconds: safeIncomingSec,
      clockRunning: true,
      clockStartedAt: nowMs,
      addedTime: nextAdded,
      changed: true,
    };
  }

  return {
    clockBaseSeconds: prev.clockBaseSeconds,
    clockRunning: prev.clockRunning,
    clockStartedAt: prev.clockStartedAt,
    addedTime: nextAdded,
    changed: nextAdded !== (prev.addedTime || 0),
  };
}
