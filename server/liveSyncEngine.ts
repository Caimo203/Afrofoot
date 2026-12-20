import type {
  AlertType,
  BroadcastAlert,
  BroadcastState,
  ExtraOverlayWindow,
  FormationName,
  MatchPeriod,
  MultiplexMatchItem,
  Player,
  PlayerRole,
  RadarAction,
  RadarEventType,
  RadarMatchStats,
  Scorer,
  SoundActionId,
  StandingRow,
  TeamLineup,
  TeamProfile,
} from '../src/types/broadcast.ts';
import {
  computeElapsedSeconds,
  detectEspnPeriod,
  parseClockInfo,
  reconcileSyncedClock,
} from '../src/utils/clockAndPeriod.ts';

export interface SyncHealth {
  mode: 'server-auto' | 'manual' | 'stopped';
  isSyncing: boolean;
  lastAttemptAt: number | null;
  lastOkAt: number | null;
  lastChangeAt: number | null;
  consecutiveErrors: number;
  lastError: string | null;
  nextSyncInMs: number | null;
}

export interface ManagedRoom {
  roomId: string;
  state: BroadcastState | null;
  seq: number;
  updatedAt: number;
  syncHealth: SyncHealth;
  syncLogs: string[];
  nextMainSyncAt: number;
  nextStandingsSyncAt: number;
  nextMultiplexSyncAt: number;
  nextExtraWindowsSyncAt: number;
  lastMainStandingsFetchAt: number;
  inFlightMain: boolean;
  inFlightStandings: boolean;
  inFlightMultiplex: boolean;
  inFlightExtra: boolean;
}

export interface SyncEngineCallbacks {
  getRooms: () => Iterable<ManagedRoom>;
  commitServerUpdate: (
    room: ManagedRoom,
    nextState: BroadcastState,
    reason: string
  ) => void;
  emitSyncLog: (room: ManagedRoom, line: string) => void;
  emitSyncHealth: (room: ManagedRoom) => void;
}

function makeCode(name: string): string {
  const clean = name
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9\s]/g, '')
    .trim();
  const words = clean.split(/\s+/).filter(Boolean);
  if (words.length >= 3) {
    return (words[0][0] + words[1][0] + words[2][0]).toUpperCase();
  }
  if (words.length === 2 && words[0].length >= 2) {
    return (words[0].slice(0, 2) + words[1][0]).toUpperCase();
  }
  return clean.slice(0, 3).toUpperCase() || 'EQP';
}

function normalizeHex(raw?: string, fallback = '#064E3B'): string {
  if (!raw) return fallback;
  const clean = String(raw).replace('#', '').trim();
  if (/^[0-9a-fA-F]{6}$/.test(clean)) return `#${clean}`;
  return fallback;
}

function contrastTextColor(hex: string): string {
  const c = hex.replace('#', '');
  if (c.length !== 6) return '#FFFFFF';
  const r = parseInt(c.slice(0, 2), 16);
  const g = parseInt(c.slice(2, 4), 16);
  const b = parseInt(c.slice(4, 6), 16);
  const luma = 0.299 * r + 0.587 * g + 0.114 * b;
  return luma > 175 ? '#0F172A' : '#FFFFFF';
}

function mapFormation(raw?: string | null): FormationName {
  if (!raw) return '4-3-3';
  const normalized = String(raw).trim();
  const valid: FormationName[] = ['4-3-3', '4-2-3-1', '4-4-2', '3-5-2', '3-4-3', '5-3-2'];
  if (valid.includes(normalized as FormationName)) return normalized as FormationName;
  if (normalized.startsWith('4-2-3')) return '4-2-3-1';
  if (normalized.startsWith('3-5')) return '3-5-2';
  if (normalized.startsWith('3-4')) return '3-4-3';
  if (normalized.startsWith('5-3') || normalized.startsWith('5-4')) return '5-3-2';
  if (normalized.startsWith('4-4')) return '4-4-2';
  return '4-3-3';
}

function mapRole(pos?: string | null): PlayerRole {
  const p = String(pos || '').toUpperCase();
  if (p.startsWith('G')) return 'GK';
  if (p.startsWith('D') || p.includes('B')) return 'DEF';
  if (p.startsWith('M')) return 'MID';
  return 'FWD';
}

function formatLocalKickoff(isoDate?: string): string {
  if (!isoDate) return '';
  try {
    const d = new Date(isoDate);
    if (Number.isNaN(d.getTime())) return '';
    return d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
  } catch {
    return '';
  }
}

function stampNow(ms = Date.now()): string {
  return new Date(ms).toLocaleTimeString('fr-FR', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
}

function mapAlertToSound(type: AlertType): SoundActionId | null {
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
}

function mapRadarEventToSound(ev: RadarEventType): SoundActionId | null {
  switch (ev) {
    case 'goal':
      return 'goal';
    case 'corner':
      return 'corner';
    case 'shot_on_target':
    case 'save':
      return 'shot_on_target';
    case 'foul':
    case 'free_kick':
      return 'foul';
    case 'offside':
      return 'offside';
    default:
      return null;
  }
}

function zeroStats(): RadarMatchStats {
  return {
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
  };
}

function withCacheBuster(url: string): string {
  const sep = url.includes('?') ? '&' : '?';
  return `${url}${sep}_=${Math.floor(Date.now() / 1000)}`;
}

async function fetchJsonWithTimeout(url: string, timeoutMs = 4500): Promise<Record<string, any>> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(withCacheBuster(url), {
      signal: controller.signal,
      cache: 'no-store',
      headers: {
        Accept: 'application/json',
        'Cache-Control': 'no-cache, no-store',
        Pragma: 'no-cache',
        'User-Agent': 'AfroFootRegieLive/2.0',
      },
    });
    if (!res.ok) {
      throw new Error(`HTTP ${res.status}`);
    }
    return (await res.json()) as Record<string, any>;
  } finally {
    clearTimeout(timer);
  }
}

// Deduplicate concurrent/rapid summary requests for the same ESPN event across main match, multiplex, and extra windows
const summaryInFlight = new Map<string, Promise<Record<string, any>>>();
const summaryRecentCache = new Map<string, { at: number; data: Record<string, any> }>();

async function fetchEspnSummaryFast(eventId: string, timeoutMs = 4500): Promise<Record<string, any>> {
  const cached = summaryRecentCache.get(eventId);
  if (cached && Date.now() - cached.at < 800) {
    return cached.data;
  }
  const existing = summaryInFlight.get(eventId);
  if (existing) {
    return existing;
  }
  const promise = fetchJsonWithTimeout(
    `https://site.api.espn.com/apis/site/v2/sports/soccer/all/summary?event=${encodeURIComponent(eventId)}`,
    timeoutMs
  )
    .then((data) => {
      summaryRecentCache.set(eventId, { at: Date.now(), data });
      if (summaryRecentCache.size > 40) {
        const oldestKey = summaryRecentCache.keys().next().value;
        if (oldestKey) summaryRecentCache.delete(oldestKey);
      }
      return data;
    })
    .finally(() => {
      summaryInFlight.delete(eventId);
    });
  summaryInFlight.set(eventId, promise);
  return promise;
}

function parseStandingsEntries(entries: Record<string, any>[]): StandingRow[] {
  return entries.slice(0, 24).map((entry, idx) => {
    const stats: Record<string, any>[] = Array.isArray(entry.stats) ? entry.stats : [];
    const statVal = (name: string, fallback = 0): number => {
      const found = stats.find((s) => s.name === name);
      const num = Number(found?.value);
      return Number.isFinite(num) ? num : fallback;
    };
    const teamName = entry.team?.displayName || entry.team?.name || `Équipe ${idx + 1}`;
    return {
      id: `st-espn-${entry.team?.id || idx}`,
      position: statVal('rank', idx + 1),
      teamName,
      teamCode: entry.team?.abbreviation || makeCode(teamName),
      teamColor: normalizeHex(entry.team?.color, idx < 2 ? '#14833B' : '#334155'),
      logoUrl: entry.team?.logos?.[0]?.href || undefined,
      played: statVal('gamesPlayed'),
      won: statVal('wins'),
      drawn: statVal('ties'),
      lost: statVal('losses'),
      goalDiff: statVal('pointDifferential'),
      points: statVal('points'),
    };
  });
}

interface ServerDetectedEvent {
  key: string;
  type: 'GOAL' | 'YELLOW_CARD' | 'RED_CARD' | 'SUBSTITUTION';
  team: 'home' | 'away';
  minute: string;
  playerName: string;
  assistOrInName?: string;
}

interface ServerMatchSnapshot {
  competitionName: string;
  matchStage: string;
  leagueSlug?: string;
  kickoffIso?: string;
  homeTeam: TeamProfile;
  awayTeam: TeamProfile;
  homeScore: number;
  awayScore: number;
  period: MatchPeriod;
  elapsedSeconds: number;
  stoppageMinutes: number;
  isClockRunning: boolean;
  scorers: Scorer[];
  homeLineup?: TeamLineup;
  awayLineup?: TeamLineup;
  standings?: StandingRow[];
  standingsTitle?: string;
  events: ServerDetectedEvent[];
  radarActions: RadarAction[];
  radarStats?: RadarMatchStats;
}

async function fetchProbableLineup(
  leagueSlug: string,
  teamId: string,
  teamProfile: TeamProfile
): Promise<TeamLineup | undefined> {
  if (!leagueSlug || !teamId || teamId === 'home' || teamId === 'away') return undefined;
  try {
    const json = await fetchJsonWithTimeout(
      `https://site.api.espn.com/apis/site/v2/sports/soccer/${encodeURIComponent(
        leagueSlug
      )}/teams/${encodeURIComponent(teamId)}/roster`,
      6000
    );
    const athletes: Record<string, any>[] = Array.isArray(json.athletes) ? json.athletes : [];
    if (athletes.length < 11) return undefined;
    const parsed: Player[] = athletes.map((a, idx) => ({
      id: `espn-prob-${teamId}-${a.id || idx}`,
      number: parseInt(String(a.jersey || idx + 1), 10) || idx + 1,
      name: a.shortName || a.displayName || a.fullName || `Joueur ${idx + 1}`,
      role: mapRole(a.position?.abbreviation || a.position?.name),
      goals: 0,
      yellowCards: 0,
      redCard: false,
    }));
    const picked = new Set<string>();
    const take = (pool: Player[], count: number): Player[] => {
      const out: Player[] = [];
      for (const p of pool) {
        if (out.length >= count) break;
        if (!picked.has(p.id)) {
          picked.add(p.id);
          out.push(p);
        }
      }
      return out;
    };
    const starters = [
      ...take(parsed.filter((p) => p.role === 'GK'), 1),
      ...take(parsed.filter((p) => p.role === 'DEF'), 4),
      ...take(parsed.filter((p) => p.role === 'MID'), 3),
      ...take(parsed.filter((p) => p.role === 'FWD'), 3),
    ];
    for (const p of parsed) {
      if (starters.length >= 11) break;
      if (!picked.has(p.id)) {
        picked.add(p.id);
        starters.push(p);
      }
    }
    const bench = parsed.filter((p) => !picked.has(p.id)).slice(0, 7);
    return {
      formation: '4-3-3',
      coach: json.coach?.[0]?.firstName
        ? `${json.coach[0].firstName} ${json.coach[0].lastName || ''}`.trim()
        : `Coach ${teamProfile.code}`,
      starters: starters.slice(0, 11),
      bench,
      source: 'probable',
    };
  } catch {
    return undefined;
  }
}

export async function fetchEspnMatchOnServer(
  eventId: string,
  knownLeagueSlug?: string,
  options: { includeStandings?: boolean; includeProbableLineups?: boolean } = {}
): Promise<ServerMatchSnapshot> {
  const { includeStandings = false, includeProbableLineups = false } = options;
  const sum = await fetchEspnSummaryFast(eventId, 4500);

  const headerComp = sum.header?.competitions?.[0];
  if (!headerComp) {
    throw new Error('Réponse ESPN incomplète');
  }

  const competitors: Record<string, any>[] = headerComp.competitors || [];
  const homeComp = competitors.find((c) => c.homeAway === 'home') || competitors[0];
  const awayComp = competitors.find((c) => c.homeAway === 'away') || competitors[1];

  const homeId = String(homeComp?.team?.id || 'home');
  const awayId = String(awayComp?.team?.id || 'away');
  const homeName = homeComp?.team?.displayName || 'Domicile';
  const awayName = awayComp?.team?.displayName || 'Extérieur';
  const homeColor = normalizeHex(homeComp?.team?.color, '#064E3B');
  const awayColor = normalizeHex(awayComp?.team?.color, '#DC2626');

  const homeTeam: TeamProfile = {
    id: `espn-${homeId}`,
    name: homeName,
    code: (homeComp?.team?.abbreviation || makeCode(homeName)).slice(0, 3).toUpperCase(),
    category: 'custom',
    primaryColor: homeColor,
    secondaryColor: normalizeHex(homeComp?.team?.alternateColor, '#F59E0B'),
    textColor: contrastTextColor(homeColor),
    logoUrl: homeComp?.team?.logos?.[0]?.href || undefined,
    flagStyle: 'club-solid',
  };

  const awayTeam: TeamProfile = {
    id: `espn-${awayId}`,
    name: awayName,
    code: (awayComp?.team?.abbreviation || makeCode(awayName)).slice(0, 3).toUpperCase(),
    category: 'custom',
    primaryColor: awayColor,
    secondaryColor: normalizeHex(awayComp?.team?.alternateColor, '#F59E0B'),
    textColor: contrastTextColor(awayColor),
    logoUrl: awayComp?.team?.logos?.[0]?.href || undefined,
    flagStyle: 'club-solid',
  };

  const homeScore = Number.isFinite(Number(homeComp?.score)) ? Number(homeComp.score) : 0;
  const awayScore = Number.isFinite(Number(awayComp?.score)) ? Number(awayComp.score) : 0;

  const statusObj = headerComp.status;
  const period = detectEspnPeriod(statusObj);
  const rawState = String(statusObj?.type?.state || '').toLowerCase();
  const isClockRunning =
    rawState === 'in' &&
    period !== 'Avant-match' &&
    period !== 'Mi-temps' &&
    period !== 'Terminé' &&
    period !== 'Tirs au but';

  const clockInfo =
    period === 'Avant-match'
      ? { baseMinutes: 0, stoppageMinutes: 0, totalSeconds: 0 }
      : period === 'Mi-temps'
      ? { baseMinutes: 45, stoppageMinutes: 0, totalSeconds: 45 * 60 }
      : parseClockInfo(
          statusObj?.displayClock || statusObj?.type?.shortDetail,
          typeof statusObj?.clock === 'number' ? statusObj.clock : undefined
        );

  const events: ServerDetectedEvent[] = [];
  const scorers: Scorer[] = [];
  const goalsByName = new Map<string, number>();
  const yellowByName = new Map<string, number>();
  const redByName = new Map<string, boolean>();
  const subInByName = new Map<string, string>();
  const subOutByName = new Map<string, string>();

  const keyEvents: Record<string, any>[] = Array.isArray(sum.keyEvents) ? sum.keyEvents : [];
  keyEvents.forEach((ev, idx) => {
    const typeCode = String(ev.type?.type || ev.type?.text || '').toLowerCase();
    const teamSide: 'home' | 'away' = String(ev.team?.id) === homeId ? 'home' : 'away';
    const minute =
      ev.clock?.displayValue || `${Math.max(1, Math.floor((ev.clock?.value || 0) / 60))}'`;
    const p0 = ev.participants?.[0]?.athlete?.displayName || '';
    const p1 = ev.participants?.[1]?.athlete?.displayName || '';
    const key = `espn-${ev.id || idx}-${typeCode}`;

    if (ev.scoringPlay || typeCode.includes('goal')) {
      const playerName = p0 || String(ev.shortText || '').replace(/\s*Goal.*/i, '') || 'Buteur';
      const isPen =
        typeCode.includes('penalty') || String(ev.text || '').toLowerCase().includes('penalty');
      const isOwn =
        typeCode.includes('own') || String(ev.text || '').toLowerCase().includes('own goal');
      events.push({ key, type: 'GOAL', team: teamSide, minute, playerName });
      scorers.push({
        id: `sc-${key}`,
        team: teamSide,
        playerName,
        minute,
        type: isPen ? 'penalty' : isOwn ? 'own_goal' : 'goal',
      });
      goalsByName.set(playerName.toLowerCase(), (goalsByName.get(playerName.toLowerCase()) || 0) + 1);
    } else if (typeCode.includes('red-card') || typeCode.includes('red card')) {
      const playerName = p0 || 'Joueur';
      events.push({ key, type: 'RED_CARD', team: teamSide, minute, playerName });
      redByName.set(playerName.toLowerCase(), true);
    } else if (typeCode.includes('yellow-card') || typeCode.includes('yellow card')) {
      const playerName = p0 || 'Joueur';
      events.push({ key, type: 'YELLOW_CARD', team: teamSide, minute, playerName });
      yellowByName.set(
        playerName.toLowerCase(),
        (yellowByName.get(playerName.toLowerCase()) || 0) + 1
      );
    } else if (typeCode.includes('substitution')) {
      const playerIn = p0 || 'Entrant';
      const playerOut = p1 || 'Sortant';
      events.push({
        key,
        type: 'SUBSTITUTION',
        team: teamSide,
        minute,
        playerName: playerOut,
        assistOrInName: playerIn,
      });
      subInByName.set(playerIn.toLowerCase(), minute);
      subOutByName.set(playerOut.toLowerCase(), minute);
    }
  });

  const rosters: Record<string, any>[] = Array.isArray(sum.rosters) ? sum.rosters : [];
  const parseRosterSide = (
    rosterObj: Record<string, any> | undefined,
    teamProfile: TeamProfile
  ): TeamLineup | undefined => {
    const entries: Record<string, any>[] = Array.isArray(rosterObj?.roster) ? rosterObj.roster : [];
    if (entries.length < 7) return undefined;
    const toPlayer = (entry: Record<string, any>, idx: number): Player => {
      const fullName = String(entry.athlete?.displayName || '').toLowerCase();
      return {
        id: `espn-pl-${entry.athlete?.id || idx}`,
        number: parseInt(String(entry.jersey || idx + 1), 10) || idx + 1,
        name: entry.athlete?.shortName || entry.athlete?.displayName || `Joueur ${idx + 1}`,
        role: mapRole(entry.position?.abbreviation || entry.position?.name),
        goals: goalsByName.get(fullName) || 0,
        yellowCards: yellowByName.get(fullName) || 0,
        redCard: redByName.get(fullName) || false,
        subbedInMinute: entry.subbedIn ? subInByName.get(fullName) || 'E' : undefined,
        subbedOutMinute: entry.subbedOut ? subOutByName.get(fullName) || 'S' : undefined,
      };
    };
    const startersRaw = entries
      .filter((e) => Boolean(e.starter))
      .sort(
        (a, b) =>
          (parseInt(String(a.formationPlace || '99'), 10) || 99) -
          (parseInt(String(b.formationPlace || '99'), 10) || 99)
      );
    if (startersRaw.length < 7) return undefined;
    const benchRaw = entries.filter((e) => !e.starter);
    return {
      formation: mapFormation(rosterObj?.formation),
      coach: `Coach ${teamProfile.code}`,
      starters: startersRaw.slice(0, 11).map(toPlayer),
      bench: benchRaw.slice(0, 10).map(toPlayer),
      source: 'official',
    };
  };

  let homeLineup = parseRosterSide(rosters.find((r) => r.homeAway === 'home'), homeTeam);
  let awayLineup = parseRosterSide(rosters.find((r) => r.homeAway === 'away'), awayTeam);
  const resolvedLeagueSlug = sum.header?.league?.slug || knownLeagueSlug;

  if (includeProbableLineups && (!homeLineup || !awayLineup) && resolvedLeagueSlug) {
    const [pH, pA] = await Promise.all([
      !homeLineup ? fetchProbableLineup(resolvedLeagueSlug, homeId, homeTeam) : Promise.resolve(homeLineup),
      !awayLineup ? fetchProbableLineup(resolvedLeagueSlug, awayId, awayTeam) : Promise.resolve(awayLineup),
    ]);
    if (!homeLineup && pH) homeLineup = pH;
    if (!awayLineup && pA) awayLineup = pA;
  }

  const leagueName =
    sum.header?.league?.name || sum.header?.league?.shortName || 'LIVE FOOTBALL';

  let standings: StandingRow[] | undefined;
  const embeddedEntries = sum.standings?.groups?.[0]?.standings?.entries;
  if (Array.isArray(embeddedEntries) && embeddedEntries.length > 0) {
    standings = parseStandingsEntries(embeddedEntries);
  } else if (includeStandings && resolvedLeagueSlug) {
    try {
      const stJson = await fetchJsonWithTimeout(
        `https://site.api.espn.com/apis/v2/sports/soccer/${encodeURIComponent(
          resolvedLeagueSlug
        )}/standings`,
        6000
      );
      const groupEntries =
        stJson?.children?.[0]?.standings?.entries || stJson?.standings?.entries;
      if (Array.isArray(groupEntries) && groupEntries.length > 0) {
        standings = parseStandingsEntries(groupEntries);
      }
    } catch {
      // Optional standings failure ignored
    }
  }

  let radarStats: RadarMatchStats | undefined;
  const boxTeams: Record<string, any>[] = Array.isArray(sum.boxscore?.teams)
    ? sum.boxscore.teams
    : [];
  if (boxTeams.length >= 2) {
    const homeBox = boxTeams.find((t) => t.homeAway === 'home') || boxTeams[0];
    const awayBox = boxTeams.find((t) => t.homeAway === 'away') || boxTeams[1];
    const readBoxStat = (teamBox: Record<string, any> | undefined, names: string[]): number | null => {
      const arr: Record<string, any>[] = Array.isArray(teamBox?.statistics) ? teamBox.statistics : [];
      for (const n of names) {
        const found = arr.find((s) => String(s.name || '').toLowerCase() === n.toLowerCase());
        if (found !== undefined) {
          const val = parseFloat(String(found.displayValue ?? found.value ?? ''));
          if (Number.isFinite(val)) return val;
        }
      }
      return null;
    };
    const rawH = readBoxStat(homeBox, ['possessionPct', 'possession']);
    const rawA = readBoxStat(awayBox, ['possessionPct', 'possession']);
    let homePoss = 50;
    let awayPoss = 50;
    if (rawH !== null && rawA !== null && rawH + rawA > 0) {
      homePoss = Math.round(rawH);
      awayPoss = Math.max(0, 100 - homePoss);
    } else if (rawH !== null) {
      homePoss = Math.max(0, Math.min(100, Math.round(rawH)));
      awayPoss = 100 - homePoss;
    }
    radarStats = {
      homePossession: homePoss,
      awayPossession: awayPoss,
      homeCorners: Math.round(readBoxStat(homeBox, ['wonCorners', 'corners']) ?? 0),
      awayCorners: Math.round(readBoxStat(awayBox, ['wonCorners', 'corners']) ?? 0),
      homeShots: Math.round(readBoxStat(homeBox, ['totalShots', 'shots']) ?? 0),
      awayShots: Math.round(readBoxStat(awayBox, ['totalShots', 'shots']) ?? 0),
      homeShotsOnTarget: Math.round(readBoxStat(homeBox, ['shotsOnTarget', 'shotsOnGoal']) ?? 0),
      awayShotsOnTarget: Math.round(readBoxStat(awayBox, ['shotsOnTarget', 'shotsOnGoal']) ?? 0),
      homeFouls: Math.round(readBoxStat(homeBox, ['foulsCommitted', 'fouls']) ?? 0),
      awayFouls: Math.round(readBoxStat(awayBox, ['foulsCommitted', 'fouls']) ?? 0),
      homeOffsides: Math.round(readBoxStat(homeBox, ['offsides']) ?? 0),
      awayOffsides: Math.round(readBoxStat(awayBox, ['offsides']) ?? 0),
    };
  }

  const radarActions: RadarAction[] = [];
  const mapPlayToRadar = (
    rawType: string,
    rawText: string
  ): { eventType: RadarEventType; label: string } | null => {
    const t = rawType.toLowerCase();
    const txt = rawText.toLowerCase();
    if (t.includes('goal') || txt.startsWith('goal!')) {
      return {
        eventType: 'goal',
        label: t.includes('own') || txt.includes('own goal') ? 'CSC — BUT !' : 'BUT !',
      };
    }
    if (t.includes('save') || txt.includes('saved')) return { eventType: 'save', label: 'ARRÊT' };
    if (t.includes('shot-blocked') || txt.includes('attempt blocked')) {
      return { eventType: 'shot_blocked', label: 'TIR CONTRÉ' };
    }
    if (t.includes('shot-on-target')) return { eventType: 'shot_on_target', label: 'TIR CADRÉ' };
    if (
      t.includes('shot-off-target') ||
      t.includes('shot') ||
      t.includes('attempt') ||
      txt.includes('attempt missed') ||
      txt.includes('hits the')
    ) {
      if (t.includes('off-target') || txt.includes('missed') || txt.includes('high') || txt.includes('wide')) {
        return { eventType: 'shot_off_target', label: 'TIR NON CADRÉ' };
      }
      return { eventType: 'shot_on_target', label: 'TIR CADRÉ' };
    }
    if (t.includes('corner') || txt.includes('corner,') || txt.startsWith('corner')) {
      return { eventType: 'corner', label: 'CORNER' };
    }
    if (t.includes('offside') || txt.includes('offside')) {
      return { eventType: 'offside', label: 'HORS-JEU' };
    }
    if (t.includes('free-kick') || txt.includes('free kick')) {
      return { eventType: 'free_kick', label: 'COUP FRANC' };
    }
    if (t.includes('red-card') || txt.includes('red card')) {
      return { eventType: 'foul', label: 'CARTON ROUGE' };
    }
    if (t.includes('yellow-card') || txt.includes('yellow card')) {
      return { eventType: 'foul', label: 'CARTON JAUNE' };
    }
    if (t.includes('foul') || txt.includes('foul by')) return { eventType: 'foul', label: 'FAUTE' };
    if (t.includes('substitution') || txt.startsWith('substitution,')) {
      return { eventType: 'possession', label: 'REMPLACEMENT' };
    }
    if (t.includes('start-2nd-half') || txt.includes('second half begins')) {
      return { eventType: 'possession', label: 'REPRISE 2ÈME MT' };
    }
    if (t.includes('kickoff') || txt.includes('first half begins')) {
      return { eventType: 'possession', label: 'COUP D’ENVOI' };
    }
    if (t.includes('dangerous') || txt.includes('cross') || txt.includes('through ball')) {
      return { eventType: 'dangerous_attack', label: 'ATTAQUE DANGEREUSE' };
    }
    return null;
  };

  const normalizeCoords = (
    teamSide: 'home' | 'away',
    rawX?: number,
    rawY?: number,
    eventType?: RadarEventType
  ): { x: number; y: number } => {
    if (typeof rawX === 'number' && typeof rawY === 'number') {
      const cx = Math.max(3, Math.min(97, rawX));
      const cy = Math.max(5, Math.min(95, rawY));
      return teamSide === 'home' ? { x: cx, y: cy } : { x: 100 - cx, y: 100 - cy };
    }
    const h = teamSide === 'home';
    switch (eventType) {
      case 'goal':
      case 'shot_on_target':
      case 'save':
        return { x: h ? 88 : 12, y: 46 };
      case 'shot_blocked':
        return { x: h ? 82 : 18, y: 48 };
      case 'shot_off_target':
        return { x: h ? 84 : 16, y: 34 };
      case 'corner':
        return { x: h ? 96 : 4, y: 8 };
      case 'free_kick':
        return { x: h ? 72 : 28, y: 30 };
      case 'offside':
        return { x: h ? 78 : 22, y: 58 };
      case 'foul':
        return { x: h ? 58 : 42, y: 64 };
      default:
        return { x: h ? 64 : 36, y: 50 };
    }
  };

  const detectTeamFromText = (txt: string): 'home' | 'away' | null => {
    const low = txt.toLowerCase();
    const hPos = [homeName.toLowerCase(), String(homeComp?.team?.shortDisplayName || '').toLowerCase()]
      .filter((s) => s.length >= 3)
      .map((s) => low.indexOf(s))
      .find((i) => i >= 0);
    const aPos = [awayName.toLowerCase(), String(awayComp?.team?.shortDisplayName || '').toLowerCase()]
      .filter((s) => s.length >= 3)
      .map((s) => low.indexOf(s))
      .find((i) => i >= 0);
    if (hPos !== undefined && aPos !== undefined) return hPos <= aPos ? 'home' : 'away';
    if (hPos !== undefined) return 'home';
    if (aPos !== undefined) return 'away';
    return null;
  };

  const extractPlayer = (txt: string): string | undefined => {
    const m = txt.match(
      /(?:^|\.\s+)([A-ZÀ-Ÿ][A-Za-zÀ-ÿ'’.-]+(?:\s+[A-ZÀ-Ÿ][A-Za-zÀ-ÿ'’.-]+){0,2})\s*\(/
    );
    if (m && m[1] && !/^(Goal|Attempt|Corner|Offside|Foul|Substitution)$/i.test(m[1])) {
      return m[1].trim();
    }
    return undefined;
  };

  const commentary: Record<string, any>[] = Array.isArray(sum.commentary) ? sum.commentary : [];
  const sortedCommentary = [...commentary].sort(
    (a, b) => (Number(a.sequence) || 0) - (Number(b.sequence) || 0)
  );
  const rawEntries =
    sortedCommentary.length > 0
      ? sortedCommentary.slice(-36).map((c) => ({
          play: c.play || null,
          text: String(c.text || c.play?.text || c.play?.shortText || ''),
          timeDisplay: String(c.time?.displayValue || c.play?.clock?.displayValue || ''),
          seqId: String(c.play?.id || c.id || c.sequence || ''),
        }))
      : keyEvents.slice(-16).map((ev, idx) => ({
          play: ev,
          text: String(ev.text || ev.shortText || ''),
          timeDisplay: String(ev.clock?.displayValue || ''),
          seqId: String(ev.id || idx),
        }));

  rawEntries.forEach((entry, idx) => {
    const p = entry.play;
    const mapped = mapPlayToRadar(String(p?.type?.type || p?.type?.text || ''), entry.text);
    if (!mapped) return;
    const lowTxt = entry.text.toLowerCase();
    let teamSide: 'home' | 'away' = 'home';
    if (mapped.eventType === 'free_kick' && lowTxt.includes('wins a free kick')) {
      teamSide =
        detectTeamFromText(entry.text) ||
        (p?.team?.id ? (String(p.team.id) === homeId ? 'away' : 'home') : 'home');
    } else if (p?.team?.id) {
      teamSide = String(p.team.id) === homeId ? 'home' : 'away';
    } else {
      teamSide = detectTeamFromText(entry.text) || 'home';
    }
    const coords = normalizeCoords(
      teamSide,
      typeof p?.fieldPositionX === 'number' ? p.fieldPositionX : undefined,
      typeof p?.fieldPositionY === 'number' ? p.fieldPositionY : undefined,
      mapped.eventType
    );
    let x2: number | undefined;
    let y2: number | undefined;
    if (typeof p?.fieldPosition2X === 'number' && typeof p?.fieldPosition2Y === 'number') {
      const target = normalizeCoords(teamSide, p.fieldPosition2X, p.fieldPosition2Y, mapped.eventType);
      x2 = target.x;
      y2 = target.y;
    } else if (
      mapped.eventType === 'shot_on_target' ||
      mapped.eventType === 'goal' ||
      mapped.eventType === 'save'
    ) {
      x2 = teamSide === 'home' ? 98 : 2;
      y2 = 50;
    } else if (mapped.eventType === 'corner') {
      x2 = teamSide === 'home' ? 90 : 10;
      y2 = 50;
    }
    const min =
      entry.timeDisplay ||
      p?.clock?.displayValue ||
      `${Math.max(1, clockInfo.baseMinutes + clockInfo.stoppageMinutes)}'`;

    radarActions.push({
      id: `ra-${entry.seqId || idx}-${mapped.eventType}-${min}`,
      minute: min,
      team: teamSide,
      eventType: mapped.eventType,
      label: mapped.label,
      detail: entry.text ? entry.text.slice(0, 110) : undefined,
      playerName: p?.participants?.[0]?.athlete?.displayName || extractPlayer(entry.text),
      x: Math.round(coords.x * 10) / 10,
      y: Math.round(coords.y * 10) / 10,
      x2: x2 !== undefined ? Math.round(x2 * 10) / 10 : undefined,
      y2: y2 !== undefined ? Math.round(y2 * 10) / 10 : undefined,
      timestamp: Date.now() - (rawEntries.length - idx) * 1000,
    });
  });

  radarActions.reverse();

  return {
    competitionName: String(leagueName).toUpperCase(),
    matchStage:
      headerComp?.notes?.[0]?.headline || sum.header?.season?.name || 'Match en direct',
    leagueSlug: resolvedLeagueSlug,
    kickoffIso: typeof headerComp?.date === 'string' ? headerComp.date : undefined,
    homeTeam,
    awayTeam,
    homeScore,
    awayScore,
    period,
    elapsedSeconds: clockInfo.totalSeconds,
    stoppageMinutes: clockInfo.stoppageMinutes,
    isClockRunning,
    scorers,
    homeLineup,
    awayLineup,
    standings,
    standingsTitle: `${String(leagueName).toUpperCase()} — CLASSEMENT`,
    events,
    radarActions: radarActions.slice(0, 20),
    radarStats,
  };
}

export async function fetchStandingsOnServer(
  leagueSlug: string,
  groupIndex = 0,
  maxRows?: number
): Promise<{ title: string; rows: StandingRow[]; activeGroupIndex: number }> {
  const cleanSlug = leagueSlug && leagueSlug !== 'all' ? leagueSlug : 'fra.1';
  const stJson = await fetchJsonWithTimeout(
    `https://site.api.espn.com/apis/v2/sports/soccer/${encodeURIComponent(cleanSlug)}/standings`,
    7000
  );
  const children: Record<string, any>[] = Array.isArray(stJson?.children) ? stJson.children : [];
  const groups: { name: string; rows: StandingRow[] }[] = [];
  if (children.length > 0) {
    children.forEach((child, idx) => {
      const entries = child?.standings?.entries;
      if (Array.isArray(entries) && entries.length > 0) {
        groups.push({
          name: String(child.name || child.abbreviation || `Groupe ${idx + 1}`),
          rows: parseStandingsEntries(entries),
        });
      }
    });
  } else if (Array.isArray(stJson?.standings?.entries)) {
    groups.push({
      name: String(stJson?.name || cleanSlug),
      rows: parseStandingsEntries(stJson.standings.entries),
    });
  }
  const safeIdx = groups.length > 0 ? Math.max(0, Math.min(groups.length - 1, groupIndex)) : 0;
  const activeGroup = groups[safeIdx];
  const allRows = activeGroup?.rows || [];
  const rows = typeof maxRows === 'number' && maxRows > 0 ? allRows.slice(0, maxRows) : allRows;
  const baseTitle = String(stJson?.name || cleanSlug).toUpperCase();
  const title =
    groups.length > 1 && activeGroup?.name
      ? `${baseTitle} — ${activeGroup.name.toUpperCase()}`
      : baseTitle;
  return { title, rows, activeGroupIndex: safeIdx };
}

async function refreshMultiplexOnServer(items: MultiplexMatchItem[]): Promise<MultiplexMatchItem[]> {
  if (!items || items.length === 0) return items;
  return Promise.all(
    items.map(async (item) => {
      if (!item.fixtureId || item.isFinished) return item;
      try {
        const sum = await fetchEspnSummaryFast(item.fixtureId, 4000);
        const headerComp = sum.header?.competitions?.[0];
        if (!headerComp) return item;
        const competitors: Record<string, any>[] = headerComp.competitors || [];
        const homeComp = competitors.find((c) => c.homeAway === 'home') || competitors[0];
        const awayComp = competitors.find((c) => c.homeAway === 'away') || competitors[1];
        const statusObj = headerComp.status;
        const period = detectEspnPeriod(statusObj);
        const rawState = String(statusObj?.type?.state || 'pre').toLowerCase();
        const isFinished = period === 'Terminé';
        const isLive = rawState === 'in' && !isFinished && period !== 'Avant-match';
        const kickoffTime = formatLocalKickoff(headerComp.date) || item.kickoffTime;
        const statusLabel = isFinished
          ? 'FIN'
          : period === 'Mi-temps'
          ? 'MT'
          : isLive
          ? statusObj?.displayClock || statusObj?.type?.shortDetail || 'LIVE'
          : kickoffTime || 'À venir';
        return {
          ...item,
          homeCode: (homeComp?.team?.abbreviation || item.homeCode).slice(0, 3).toUpperCase(),
          awayCode: (awayComp?.team?.abbreviation || item.awayCode).slice(0, 3).toUpperCase(),
          homeLogo: homeComp?.team?.logos?.[0]?.href || item.homeLogo,
          awayLogo: awayComp?.team?.logos?.[0]?.href || item.awayLogo,
          homeColor: normalizeHex(homeComp?.team?.color, item.homeColor),
          awayColor: normalizeHex(awayComp?.team?.color, item.awayColor),
          homeScore:
            period === 'Avant-match'
              ? 0
              : Number.isFinite(Number(homeComp?.score))
              ? Number(homeComp.score)
              : item.homeScore,
          awayScore:
            period === 'Avant-match'
              ? 0
              : Number.isFinite(Number(awayComp?.score))
              ? Number(awayComp.score)
              : item.awayScore,
          statusLabel,
          isLive,
          isFinished,
          kickoffTime,
        };
      } catch {
        return item;
      }
    })
  );
}

function buildAlertObj(
  input: Omit<BroadcastAlert, 'id' | 'createdAt' | 'durationMs'>
): BroadcastAlert {
  return {
    ...input,
    id: `alert-srv-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    createdAt: Date.now(),
    durationMs: 5000,
  };
}

function detectStatDeltaAction(
  prevStats: RadarMatchStats,
  ns: RadarMatchStats,
  minuteStr: string,
  nowMs: number
): RadarAction | undefined {
  const make = (
    team: 'home' | 'away',
    eventType: RadarAction['eventType'],
    label: string,
    x: number,
    y: number,
    x2?: number,
    y2?: number
  ): RadarAction => ({
    id: `ra-stat-${nowMs}-${team}-${eventType}`,
    minute: minuteStr,
    team,
    eventType,
    label,
    x,
    y,
    x2,
    y2,
    timestamp: nowMs,
  });

  if (ns.homeCorners > prevStats.homeCorners) return make('home', 'corner', 'CORNER', 96, 8, 88, 50);
  if (ns.awayCorners > prevStats.awayCorners) return make('away', 'corner', 'CORNER', 4, 92, 12, 50);
  if (ns.homeShotsOnTarget > prevStats.homeShotsOnTarget) {
    return make('home', 'shot_on_target', 'TIR CADRÉ', 86, 46, 98, 50);
  }
  if (ns.awayShotsOnTarget > prevStats.awayShotsOnTarget) {
    return make('away', 'shot_on_target', 'TIR CADRÉ', 14, 54, 2, 50);
  }
  if (ns.homeShots > prevStats.homeShots) return make('home', 'shot_off_target', 'TIR', 82, 36, 97, 30);
  if (ns.awayShots > prevStats.awayShots) return make('away', 'shot_off_target', 'TIR', 18, 64, 3, 70);
  if (ns.homeOffsides > prevStats.homeOffsides) return make('home', 'offside', 'HORS-JEU', 78, 54);
  if (ns.awayOffsides > prevStats.awayOffsides) return make('away', 'offside', 'HORS-JEU', 22, 46);
  if (ns.homeFouls > prevStats.homeFouls) return make('away', 'free_kick', 'COUP FRANC', 34, 48);
  if (ns.awayFouls > prevStats.awayFouls) return make('home', 'free_kick', 'COUP FRANC', 66, 52);
  if (ns.homePossession !== prevStats.homePossession) {
    const hLead = ns.homePossession > prevStats.homePossession;
    return make(
      hLead ? 'home' : 'away',
      'possession',
      `POSSESSION (${hLead ? ns.homePossession : ns.awayPossession}%)`,
      hLead ? 64 : 36,
      hLead ? 46 : 54
    );
  }
  return undefined;
}

export async function connectEspnMatchOnServer(
  room: ManagedRoom,
  fixtureId: string,
  leagueSlug: string | undefined,
  callbacks: SyncEngineCallbacks
): Promise<BroadcastState> {
  const current = room.state;
  if (!current) {
    throw new Error('État de la salle non initialisé');
  }
  const nowMs = Date.now();
  room.syncHealth.isSyncing = true;
  room.syncHealth.lastAttemptAt = nowMs;
  callbacks.emitSyncHealth(room);

  try {
    const data = await fetchEspnMatchOnServer(fixtureId, leagueSlug, {
      includeStandings: true,
      includeProbableLineups: true,
    });
    const isFinished = data.period === 'Terminé';
    const isPreMatch = data.period === 'Avant-match';
    const isHalftime = data.period === 'Mi-temps';
    const isStopped = isFinished || isPreMatch || isHalftime;
    const latestRadar = isStopped ? undefined : data.radarActions[0];
    const startSec = isPreMatch
      ? 0
      : isHalftime
      ? 45 * 60
      : data.elapsedSeconds || 0;

    const latestState = room.state || current;
    const nextState: BroadcastState = {
      ...latestState,
      updatedAt: nowMs,
      competitionName: data.competitionName,
      matchStage: data.matchStage,
      kickoffIso: data.kickoffIso,
      homeTeam: data.homeTeam,
      awayTeam: data.awayTeam,
      homeScore: isPreMatch ? 0 : data.homeScore,
      awayScore: isPreMatch ? 0 : data.awayScore,
      period: data.period,
      addedTime: isStopped ? 0 : data.stoppageMinutes || 0,
      clockBaseSeconds: startSec,
      clockRunning: data.isClockRunning,
      clockStartedAt: data.isClockRunning ? nowMs : null,
      scorers: isPreMatch ? [] : data.scorers,
      lineups: {
        ...latestState.lineups,
        home: data.homeLineup || latestState.lineups.home,
        away: data.awayLineup || latestState.lineups.away,
      },
      liveWidget: {
        ...latestState.liveWidget,
        countdownTargetIso: data.kickoffIso || latestState.liveWidget.countdownTargetIso,
        pollQuestion: `Qui remporte ${data.homeTeam.name} vs ${data.awayTeam.name} ?`,
        pollOptions: [
          { id: 'opt-home', label: data.homeTeam.name, votes: 0, color: data.homeTeam.primaryColor },
          { id: 'opt-draw', label: 'Match nul', votes: 0, color: '#64748B' },
          { id: 'opt-away', label: data.awayTeam.name, votes: 0, color: data.awayTeam.primaryColor },
        ],
      },
      radar: isStopped
        ? {
            ...latestState.radar,
            prevX: 50,
            prevY: 50,
            ballX: 50,
            ballY: 50,
            targetX: undefined,
            targetY: undefined,
            activeTeam: 'home',
            activeEvent: 'none',
            actionLabel: isFinished ? 'MATCH TERMINÉ' : isHalftime ? 'MI-TEMPS' : 'AVANT-MATCH',
            actionDetail: undefined,
            playerName: undefined,
            minute: undefined,
            lastActionId: undefined,
            autoSyncRadar: true,
            showStats: true,
            stats: isPreMatch ? zeroStats() : data.radarStats || zeroStats(),
            recentActions: [],
            updatedAt: nowMs,
          }
        : {
            ...latestState.radar,
            prevX: 50,
            prevY: 50,
            ballX: latestRadar ? latestRadar.x : 50,
            ballY: latestRadar ? latestRadar.y : 50,
            targetX: latestRadar?.x2,
            targetY: latestRadar?.y2,
            activeTeam: latestRadar ? latestRadar.team : 'home',
            activeEvent: latestRadar ? latestRadar.eventType : 'possession',
            actionLabel: latestRadar ? latestRadar.label : 'JEU EN COURS',
            actionDetail: latestRadar?.detail,
            playerName: latestRadar?.playerName,
            minute: latestRadar?.minute,
            lastActionId: latestRadar?.id,
            autoSyncRadar: true,
            showStats: true,
            stats: data.radarStats || zeroStats(),
            recentActions: data.radarActions,
            updatedAt: nowMs,
          },
      standings: data.standings && data.standings.length > 0 ? data.standings : latestState.standings,
      standingsTitle: data.standingsTitle || latestState.standingsTitle,
      apiSync: {
        ...latestState.apiSync,
        provider: 'espn',
        connectedFixtureId: fixtureId,
        connectedLeagueSlug: data.leagueSlug || leagueSlug,
        connectedFixtureLabel: `${data.homeTeam.name} vs ${data.awayTeam.name} (${data.competitionName})`,
        autoSyncEnabled: !isFinished,
        syncRadar: true,
        syncIntervalSeconds: Math.max(1, latestState.apiSync.syncIntervalSeconds || 2),
        lastSyncedAt: nowMs,
        processedEventKeys: data.events.map((e) => e.key),
      },
    };

    const initialIntervalMs = Math.max(1, nextState.apiSync.syncIntervalSeconds || 2) * 1000;
    const initialDelayMs = isPreMatch || isHalftime ? 4_000 : initialIntervalMs;
    room.lastMainStandingsFetchAt = nowMs;
    room.syncHealth = {
      mode: isFinished ? 'stopped' : 'server-auto',
      isSyncing: false,
      lastAttemptAt: nowMs,
      lastOkAt: nowMs,
      lastChangeAt: nowMs,
      consecutiveErrors: 0,
      lastError: null,
      nextSyncInMs: isFinished ? null : initialDelayMs,
    };
    room.nextMainSyncAt = nowMs + initialDelayMs;

    callbacks.commitServerUpdate(room, nextState, 'connect');
    callbacks.emitSyncLog(
      room,
      `[${stampNow(nowMs)}] Serveur connecté : ${data.homeTeam.name} ${data.homeScore}-${data.awayScore} ${data.awayTeam.name} (${data.period})`
    );
    callbacks.emitSyncHealth(room);
    return nextState;
  } catch (err) {
    room.syncHealth.isSyncing = false;
    room.syncHealth.consecutiveErrors += 1;
    room.syncHealth.lastError = err instanceof Error ? err.message : 'Erreur connexion ESPN';
    callbacks.emitSyncHealth(room);
    throw err;
  }
}

export async function syncRoomMainMatch(
  room: ManagedRoom,
  callbacks: SyncEngineCallbacks,
  force = false
): Promise<{ changed: boolean; summary: string }> {
  const initialState = room.state;
  if (!initialState) return { changed: false, summary: 'Aucun état' };
  const apiSync = initialState.apiSync;
  if (apiSync.provider !== 'espn' || !apiSync.connectedFixtureId) {
    return { changed: false, summary: 'Aucun match ESPN connecté' };
  }
  if (!force && (!apiSync.autoSyncEnabled || initialState.period === 'Terminé')) {
    return { changed: false, summary: 'Auto-sync en pause ou match terminé' };
  }
  if (room.inFlightMain) return { changed: false, summary: 'Sync déjà en cours' };

  room.inFlightMain = true;
  const fixtureId = apiSync.connectedFixtureId;
  const leagueSlug = apiSync.connectedLeagueSlug;
  const nowMs = Date.now();
  room.syncHealth.isSyncing = true;
  room.syncHealth.lastAttemptAt = nowMs;

  try {
    // Keep live score/clock/radar poll ALWAYS a single fast summary request (standings sync independently!)
    const data = await fetchEspnMatchOnServer(fixtureId, leagueSlug, {
      includeStandings: false,
      includeProbableLineups: false,
    });

    // Read fresh room state AFTER await so manual Régie edits made during fetch are NEVER overwritten!
    const current = room.state;
    if (!current || current.apiSync.connectedFixtureId !== fixtureId) {
      room.syncHealth.isSyncing = false;
      callbacks.emitSyncHealth(room);
      return { changed: false, summary: 'Match modifié pendant la synchro' };
    }

    const doScore = current.apiSync.syncScoreAndClock ?? true;
    const doLineups = current.apiSync.syncLineups ?? true;
    const doStandings = current.apiSync.syncStandings ?? true;
    const doRadar =
      force || ((current.apiSync.syncRadar ?? true) && current.radar.autoSyncRadar);
    const doAlerts = current.apiSync.syncAlerts ?? true;

    const prevPeriod = current.period;
    const isFinishedNow = data.period === 'Terminé';
    const isPreMatchNow = data.period === 'Avant-match';
    const isHalftimeNow = data.period === 'Mi-temps';
    const isStoppedPhase = isFinishedNow || isPreMatchNow || isHalftimeNow;

    const clockRes = doScore
      ? reconcileSyncedClock(
          {
            period: current.period,
            clockRunning: current.clockRunning,
            clockBaseSeconds: current.clockBaseSeconds,
            clockStartedAt: current.clockStartedAt,
            addedTime: current.addedTime,
          },
          {
            period: data.period,
            elapsedSeconds: data.elapsedSeconds,
            stoppageMinutes: data.stoppageMinutes,
            isClockRunning: data.isClockRunning,
          },
          nowMs
        )
      : {
          clockBaseSeconds: current.clockBaseSeconds,
          clockRunning: current.clockRunning,
          clockStartedAt: current.clockStartedAt,
          addedTime: current.addedTime,
          changed: false,
        };

    const knownKeys = new Set(current.apiSync.processedEventKeys || []);
    const newEvents = data.events.filter((ev) => !knownKeys.has(ev.key));

    const latestRadar = isStoppedPhase ? undefined : data.radarActions[0];
    const minuteStr =
      data.stoppageMinutes > 0
        ? `${Math.max(45, Math.floor((data.elapsedSeconds - data.stoppageMinutes * 60) / 60))}+${data.stoppageMinutes}'`
        : data.elapsedSeconds > 0
        ? `${Math.max(1, Math.floor(data.elapsedSeconds / 60))}'`
        : current.radar.minute || "1'";

    const statDeltaAction =
      doRadar && !isStoppedPhase && data.radarStats
        ? detectStatDeltaAction(current.radar.stats, data.radarStats, minuteStr, nowMs)
        : undefined;

    const hasNewCommentary =
      !isStoppedPhase &&
      Boolean(latestRadar) &&
      latestRadar!.id !== current.radar.lastActionId;

    const immediateAction =
      doRadar && !isStoppedPhase
        ? hasNewCommentary
          ? latestRadar
          : statDeltaAction || (force ? latestRadar : undefined)
        : undefined;

    const nextHomeScore = doScore ? (isPreMatchNow ? 0 : data.homeScore) : current.homeScore;
    const nextAwayScore = doScore ? (isPreMatchNow ? 0 : data.awayScore) : current.awayScore;
    const nextPeriod = doScore ? data.period : current.period;
    const nextScorers =
      doScore && isPreMatchNow
        ? []
        : doScore && (data.scorers.length > 0 || (data.homeScore === 0 && data.awayScore === 0))
        ? data.scorers
        : current.scorers;

    const scoreChanged = nextHomeScore !== current.homeScore || nextAwayScore !== current.awayScore;
    const periodChanged = nextPeriod !== current.period;
    const scorersChanged = JSON.stringify(nextScorers) !== JSON.stringify(current.scorers);
    const statsChanged =
      doRadar &&
      Boolean(data.radarStats) &&
      JSON.stringify(data.radarStats) !== JSON.stringify(current.radar.stats);
    const parkedLabel = isFinishedNow ? 'MATCH TERMINÉ' : isHalftimeNow ? 'MI-TEMPS' : 'AVANT-MATCH';
    const radarNeedsPark =
      doRadar &&
      isStoppedPhase &&
      (current.radar.activeEvent !== 'none' || current.radar.actionLabel !== parkedLabel);
    const lineupUpgrade =
      doLineups &&
      ((data.homeLineup?.source === 'official' && current.lineups.home.source !== 'official') ||
        (data.awayLineup?.source === 'official' && current.lineups.away.source !== 'official') ||
        newEvents.some((ev) => ev.type === 'SUBSTITUTION'));
    const standingsChanged =
      doStandings &&
      Boolean(data.standings && data.standings.length > 0) &&
      JSON.stringify(data.standings) !== JSON.stringify(current.standings);
    const autoStopping = isFinishedNow && current.apiSync.autoSyncEnabled;

    // Schedule next poll adaptively (ultra-fast in live play, quick 4s during Avant-match / Mi-temps, off on Terminé)
    const liveIntervalMs = Math.max(1, current.apiSync.syncIntervalSeconds || 2) * 1000;
    const nextDelayMs = isPreMatchNow || isHalftimeNow ? 4_000 : liveIntervalMs;
    room.nextMainSyncAt = nowMs + nextDelayMs;

    room.syncHealth = {
      mode: isFinishedNow ? 'stopped' : current.apiSync.autoSyncEnabled ? 'server-auto' : 'manual',
      isSyncing: false,
      lastAttemptAt: nowMs,
      lastOkAt: nowMs,
      lastChangeAt: room.syncHealth.lastChangeAt,
      consecutiveErrors: 0,
      lastError: null,
      nextSyncInMs: isFinishedNow ? null : nextDelayMs,
    };

    const anythingChanged =
      force ||
      scoreChanged ||
      periodChanged ||
      clockRes.changed ||
      scorersChanged ||
      statsChanged ||
      radarNeedsPark ||
      Boolean(immediateAction) ||
      lineupUpgrade ||
      standingsChanged ||
      newEvents.length > 0 ||
      autoStopping;

    if (!anythingChanged) {
      callbacks.emitSyncHealth(room);
      return { changed: false, summary: 'À jour (aucun changement)' };
    }

    // Apply lineups & live substitutions cleanly
    let nextHomeLineup =
      doLineups &&
      data.homeLineup &&
      (data.homeLineup.source === 'official' || current.lineups.home.source !== 'official')
        ? data.homeLineup
        : current.lineups.home;
    let nextAwayLineup =
      doLineups &&
      data.awayLineup &&
      (data.awayLineup.source === 'official' || current.lineups.away.source !== 'official')
        ? data.awayLineup
        : current.lineups.away;

    if (doLineups) {
      newEvents
        .filter((ev) => ev.type === 'SUBSTITUTION' && ev.assistOrInName)
        .forEach((ev) => {
          const target = ev.team === 'home' ? { ...nextHomeLineup } : { ...nextAwayLineup };
          const outIdx = target.starters.findIndex((p) =>
            p.name.toLowerCase().includes(ev.playerName.toLowerCase().slice(0, 5))
          );
          const inIdx = target.bench.findIndex((p) =>
            p.name.toLowerCase().includes((ev.assistOrInName || '').toLowerCase().slice(0, 5))
          );
          if (outIdx >= 0 && inIdx >= 0) {
            const starters = [...target.starters];
            const bench = [...target.bench];
            const outP = starters[outIdx];
            const inP = bench[inIdx];
            starters[outIdx] = { ...inP, subbedInMinute: ev.minute };
            bench[inIdx] = { ...outP, subbedOutMinute: ev.minute };
            if (ev.team === 'home') nextHomeLineup = { ...target, starters, bench };
            else nextAwayLineup = { ...target, starters, bench };
          }
        });
    }

    const nextStats =
      doRadar && isPreMatchNow
        ? zeroStats()
        : doRadar && data.radarStats
        ? data.radarStats
        : current.radar.stats;

    const mergedRecent = isPreMatchNow
      ? []
      : statDeltaAction
      ? [
          statDeltaAction,
          ...(data.radarActions.length > 0 ? data.radarActions : current.radar.recentActions),
        ].slice(0, 20)
      : data.radarActions.length > 0
      ? data.radarActions
      : current.radar.recentActions;

    const nextRadar =
      doRadar && isStoppedPhase
        ? {
            ...current.radar,
            prevX: 50,
            prevY: 50,
            ballX: 50,
            ballY: 50,
            targetX: undefined,
            targetY: undefined,
            activeEvent: 'none' as const,
            actionLabel: parkedLabel,
            actionDetail: undefined,
            playerName: undefined,
            minute: undefined,
            lastActionId: isPreMatchNow ? undefined : current.radar.lastActionId,
            stats: nextStats,
            recentActions: isPreMatchNow ? [] : mergedRecent,
            updatedAt: nowMs,
          }
        : doRadar && immediateAction
        ? {
            ...current.radar,
            prevX: current.radar.ballX,
            prevY: current.radar.ballY,
            ballX: immediateAction.x,
            ballY: immediateAction.y,
            targetX: immediateAction.x2,
            targetY: immediateAction.y2,
            activeTeam: immediateAction.team,
            activeEvent: immediateAction.eventType,
            actionLabel: immediateAction.label,
            actionDetail: immediateAction.detail,
            playerName: immediateAction.playerName,
            minute: immediateAction.minute,
            lastActionId: hasNewCommentary
              ? immediateAction.id
              : current.radar.lastActionId || immediateAction.id,
            stats: nextStats,
            recentActions: mergedRecent,
            updatedAt: nowMs,
          }
        : {
            ...current.radar,
            stats: nextStats,
            recentActions: mergedRecent,
          };

    // Determine server-generated Alert & Sound event so overlays stay 100% live even with Régie closed!
    let nextAlert = current.activeAlert;
    let nextSoundEvent = current.lastSoundEvent;
    let logMessage = `[${stampNow(nowMs)}] MAJ (${nextHomeScore}-${nextAwayScore} · ${nextPeriod})`;

    const hasNewGoal = newEvents.some((ev) => ev.type === 'GOAL');
    const justFinished = doScore && prevPeriod !== 'Terminé' && isFinishedNow;
    const justHalftime = doScore && prevPeriod !== 'Mi-temps' && isHalftimeNow;
    const justSecondHalf = doScore && prevPeriod === 'Mi-temps' && nextPeriod === '2ème MT';
    const justStarted = doScore && prevPeriod === 'Avant-match' && nextPeriod === '1ère MT';

    if (justFinished && !hasNewGoal) {
      if (doAlerts && !force) {
        nextAlert = buildAlertObj({
          type: 'FULLTIME',
          title: 'FIN DU MATCH',
          subtitle: `${current.homeTeam.code} ${nextHomeScore} - ${nextAwayScore} ${current.awayTeam.code}`,
        });
        const snd = mapAlertToSound('FULLTIME');
        if (snd) nextSoundEvent = { id: `snd-srv-${nowMs}`, action: snd, triggeredAt: nowMs };
      }
      logMessage = `[${stampNow(nowMs)}] FIN DU MATCH (${nextHomeScore}-${nextAwayScore}) — Chrono & radar arrêtés`;
    } else if (justHalftime && !hasNewGoal) {
      if (doAlerts && !force) {
        nextAlert = buildAlertObj({
          type: 'HALFTIME',
          title: 'MI-TEMPS',
          subtitle: `${current.homeTeam.code} ${nextHomeScore} - ${nextAwayScore} ${current.awayTeam.code}`,
        });
        const snd = mapAlertToSound('HALFTIME');
        if (snd) nextSoundEvent = { id: `snd-srv-${nowMs}`, action: snd, triggeredAt: nowMs };
      }
      logMessage = `[${stampNow(nowMs)}] MI-TEMPS (${nextHomeScore}-${nextAwayScore}) — Chrono bloqué à 45:00`;
    } else if (justSecondHalf && !hasNewGoal) {
      if (doAlerts && !force) {
        nextAlert = buildAlertObj({
          type: 'KICKOFF',
          title: 'REPRISE 2ÈME MT',
          subtitle: `${current.homeTeam.code} ${nextHomeScore} - ${nextAwayScore} ${current.awayTeam.code}`,
        });
        const snd = mapAlertToSound('KICKOFF');
        if (snd) nextSoundEvent = { id: `snd-srv-${nowMs}`, action: snd, triggeredAt: nowMs };
      }
      logMessage = `[${stampNow(nowMs)}] Reprise 2ème MT — Chrono relancé depuis 45:00`;
    } else if (justStarted && newEvents.length === 0) {
      if (doAlerts && !force) {
        nextAlert = buildAlertObj({
          type: 'KICKOFF',
          title: "COUP D'ENVOI",
          subtitle: `${current.homeTeam.name} vs ${current.awayTeam.name}`,
        });
        const snd = mapAlertToSound('KICKOFF');
        if (snd) nextSoundEvent = { id: `snd-srv-${nowMs}`, action: snd, triggeredAt: nowMs };
      }
      logMessage = `[${stampNow(nowMs)}] Coup d’envoi ! Match en direct`;
    } else if (doAlerts && newEvents.length > 0 && !isPreMatchNow) {
      const latest = newEvents[newEvents.length - 1];
      const teamObj = latest.team === 'home' ? current.homeTeam : current.awayTeam;
      if (latest.type === 'GOAL') {
        nextAlert = buildAlertObj({
          type: 'GOAL',
          team: latest.team,
          title: 'BUT !',
          subtitle: teamObj.name,
          playerName: latest.playerName,
          minute: latest.minute,
          homeScore: nextHomeScore,
          awayScore: nextAwayScore,
          accentColor: teamObj.primaryColor,
          secondaryColor: teamObj.secondaryColor,
        });
        nextSoundEvent = { id: `snd-srv-${nowMs}`, action: 'goal', triggeredAt: nowMs };
      } else if (latest.type === 'RED_CARD' || latest.type === 'YELLOW_CARD') {
        nextAlert = buildAlertObj({
          type: latest.type,
          team: latest.team,
          title: latest.type === 'RED_CARD' ? 'CARTON ROUGE' : 'CARTON JAUNE',
          playerName: latest.playerName,
          minute: latest.minute,
        });
        const snd = mapAlertToSound(latest.type);
        if (snd) nextSoundEvent = { id: `snd-srv-${nowMs}`, action: snd, triggeredAt: nowMs };
      } else if (latest.type === 'SUBSTITUTION') {
        nextAlert = buildAlertObj({
          type: 'SUBSTITUTION',
          team: latest.team,
          title: 'REMPLACEMENT',
          playerOut: latest.playerName,
          playerIn: latest.assistOrInName || 'Remplaçant',
          minute: latest.minute,
          accentColor: teamObj.primaryColor,
        });
        nextSoundEvent = { id: `snd-srv-${nowMs}`, action: 'substitution', triggeredAt: nowMs };
      }
      logMessage = `[${stampNow(nowMs)}] ${latest.type} — ${latest.playerName} (${latest.minute})`;
    } else if (immediateAction && !isStoppedPhase && !force) {
      const rSnd = mapRadarEventToSound(immediateAction.eventType);
      if (rSnd && rSnd !== 'goal') {
        nextSoundEvent = { id: `snd-srv-${nowMs}`, action: rSnd, triggeredAt: nowMs };
      }
      logMessage = `[${stampNow(nowMs)}] ${nextHomeScore}-${nextAwayScore} (${nextPeriod}) · Radar : ${immediateAction.label}`;
    } else if (periodChanged || clockRes.changed) {
      const m = Math.floor(clockRes.clockBaseSeconds / 60);
      logMessage = `[${stampNow(nowMs)}] Chrono corrigé : ${m}' (${nextPeriod})`;
    }

    const nextState: BroadcastState = {
      ...current,
      updatedAt: nowMs,
      kickoffIso: data.kickoffIso || current.kickoffIso,
      homeScore: nextHomeScore,
      awayScore: nextAwayScore,
      period: nextPeriod,
      clockBaseSeconds: clockRes.clockBaseSeconds,
      addedTime: clockRes.addedTime,
      clockRunning: clockRes.clockRunning,
      clockStartedAt: clockRes.clockStartedAt,
      scorers: nextScorers,
      lineups: {
        ...current.lineups,
        home: nextHomeLineup,
        away: nextAwayLineup,
      },
      radar: nextRadar,
      standings:
        doStandings && data.standings && data.standings.length > 0
          ? data.standings
          : current.standings,
      standingsTitle:
        doStandings && data.standingsTitle ? data.standingsTitle : current.standingsTitle,
      activeAlert: nextAlert,
      lastSoundEvent: nextSoundEvent,
      apiSync: {
        ...current.apiSync,
        autoSyncEnabled: isFinishedNow ? false : current.apiSync.autoSyncEnabled,
        lastSyncedAt: nowMs,
        processedEventKeys:
          newEvents.length > 0
            ? [...current.apiSync.processedEventKeys, ...newEvents.map((e) => e.key)]
            : current.apiSync.processedEventKeys,
      },
    };

    room.syncHealth.lastChangeAt = nowMs;
    callbacks.commitServerUpdate(room, nextState, 'server-match-sync');
    callbacks.emitSyncLog(room, logMessage);
    callbacks.emitSyncHealth(room);
    return { changed: true, summary: logMessage };
  } catch (err) {
    room.syncHealth.isSyncing = false;
    room.syncHealth.consecutiveErrors += 1;
    const msg = err instanceof Error ? err.message : 'Erreur réseau ESPN';
    room.syncHealth.lastError = msg;
    // Fast exponential backoff (2s -> 3.2s -> 5.1s -> 10s max) for rapid recovery
    const backoffMs = Math.min(10_000, 2_000 * Math.pow(1.6, Math.min(4, room.syncHealth.consecutiveErrors - 1)));
    room.nextMainSyncAt = nowMs + backoffMs;
    callbacks.emitSyncLog(room, `[${stampNow(nowMs)}] Reconnexion auto (${msg})…`);
    callbacks.emitSyncHealth(room);
    return { changed: false, summary: msg };
  } finally {
    room.inFlightMain = false;
  }
}

export async function syncRoomStandings(
  room: ManagedRoom,
  callbacks: SyncEngineCallbacks
): Promise<void> {
  const current = room.state;
  if (!current || !current.standingsAutoSync || !current.standingsLeagueSlug) return;
  if (room.inFlightStandings) return;
  room.inFlightStandings = true;
  const nowMs = Date.now();
  room.nextStandingsSyncAt = nowMs + 15_000;
  try {
    const res = await fetchStandingsOnServer(
      current.standingsLeagueSlug,
      current.standingsGroupIndex ?? 0,
      current.standingsMaxRows && current.standingsMaxRows > 0
        ? current.standingsMaxRows
        : undefined
    );
    const fresh = room.state;
    if (!fresh || fresh.standingsLeagueSlug !== current.standingsLeagueSlug) return;
    if (
      res.rows.length > 0 &&
      (res.title !== fresh.standingsTitle ||
        JSON.stringify(res.rows) !== JSON.stringify(fresh.standings))
    ) {
      callbacks.commitServerUpdate(
        room,
        {
          ...fresh,
          updatedAt: nowMs,
          standingsTitle: res.title,
          standings: res.rows,
          standingsGroupIndex: res.activeGroupIndex,
          standingsLastSyncedAt: nowMs,
        },
        'server-standings-sync'
      );
    }
  } catch {
    // Silent retry next cycle
  } finally {
    room.inFlightStandings = false;
  }
}

export async function syncRoomMultiplex(
  room: ManagedRoom,
  callbacks: SyncEngineCallbacks
): Promise<void> {
  const current = room.state;
  if (!current || !current.multiplex?.autoSync) return;
  const items = current.multiplex.matches || [];
  if (!items.some((m) => Boolean(m.fixtureId) && !m.isFinished)) return;
  if (room.inFlightMultiplex) return;
  room.inFlightMultiplex = true;
  const nowMs = Date.now();
  room.nextMultiplexSyncAt = nowMs + 4_000;
  try {
    const freshList = await refreshMultiplexOnServer(items);
    const freshState = room.state;
    if (!freshState) return;
    if (JSON.stringify(freshList) !== JSON.stringify(freshState.multiplex.matches)) {
      callbacks.commitServerUpdate(
        room,
        {
          ...freshState,
          updatedAt: nowMs,
          multiplex: {
            ...freshState.multiplex,
            matches: freshList,
            lastSyncedAt: nowMs,
          },
        },
        'server-multiplex-sync'
      );
    }
  } catch {
    // Silent retry next cycle
  } finally {
    room.inFlightMultiplex = false;
  }
}

async function syncSingleExtraWindow(
  win: ExtraOverlayWindow,
  nowMs: number
): Promise<ExtraOverlayWindow | null> {
  if (
    (win.kind === 'scoreboard' || win.kind === 'radar' || win.kind === 'lineups') &&
    win.connectedFixtureId &&
    win.period !== 'Terminé'
  ) {
    const data = await fetchEspnMatchOnServer(win.connectedFixtureId, win.connectedLeagueSlug, {
      includeStandings: false,
      includeProbableLineups: false,
    });
    const isFinished = data.period === 'Terminé';
    const isPreMatch = data.period === 'Avant-match';
    const isHalftime = data.period === 'Mi-temps';
    const isStopped = isFinished || isPreMatch || isHalftime;
    const latestRadar = isStopped ? undefined : data.radarActions[0];

    const clockRes = reconcileSyncedClock(
      {
        period: win.period || '1ère MT',
        clockRunning: win.clockRunning ?? false,
        clockBaseSeconds: win.clockBaseSeconds ?? 0,
        clockStartedAt: win.clockStartedAt ?? null,
        addedTime: win.addedTime ?? 0,
      },
      {
        period: data.period,
        elapsedSeconds: data.elapsedSeconds,
        stoppageMinutes: data.stoppageMinutes,
        isClockRunning: data.isClockRunning,
      },
      nowMs
    );

    const nextHomeScore = isPreMatch ? 0 : data.homeScore;
    const nextAwayScore = isPreMatch ? 0 : data.awayScore;
    const nextScorers = isPreMatch
      ? []
      : data.scorers.length > 0 || (data.homeScore === 0 && data.awayScore === 0)
      ? data.scorers
      : win.scorers || [];

    const radarChanged =
      Boolean(win.radar) &&
      ((latestRadar && latestRadar.id !== win.radar?.lastActionId) ||
        (Boolean(data.radarStats) &&
          JSON.stringify(data.radarStats) !== JSON.stringify(win.radar?.stats)) ||
        (isStopped && win.radar?.activeEvent !== 'none'));

    const changed =
      nextHomeScore !== (win.homeScore ?? 0) ||
      nextAwayScore !== (win.awayScore ?? 0) ||
      data.period !== win.period ||
      clockRes.changed ||
      JSON.stringify(nextScorers) !== JSON.stringify(win.scorers || []) ||
      radarChanged ||
      (isFinished && win.autoSync !== false);

    if (!changed) return null;

    return {
      ...win,
      autoSync: isFinished ? false : win.autoSync,
      lastSyncedAt: nowMs,
      kickoffIso: data.kickoffIso || win.kickoffIso,
      homeScore: nextHomeScore,
      awayScore: nextAwayScore,
      period: data.period,
      addedTime: clockRes.addedTime,
      clockBaseSeconds: clockRes.clockBaseSeconds,
      clockRunning: clockRes.clockRunning,
      clockStartedAt: clockRes.clockStartedAt,
      scorers: nextScorers,
      lineups: win.lineups
        ? {
            ...win.lineups,
            home:
              data.homeLineup &&
              (data.homeLineup.source === 'official' || win.lineups.home.source !== 'official')
                ? data.homeLineup
                : win.lineups.home,
            away:
              data.awayLineup &&
              (data.awayLineup.source === 'official' || win.lineups.away.source !== 'official')
                ? data.awayLineup
                : win.lineups.away,
          }
        : win.lineups,
      radar: win.radar
        ? isStopped
          ? {
              ...win.radar,
              prevX: 50,
              prevY: 50,
              ballX: 50,
              ballY: 50,
              targetX: undefined,
              targetY: undefined,
              activeEvent: 'none',
              actionLabel: isFinished ? 'MATCH TERMINÉ' : isHalftime ? 'MI-TEMPS' : 'AVANT-MATCH',
              playerName: undefined,
              minute: undefined,
              stats: isPreMatch || !data.radarStats ? win.radar.stats : data.radarStats,
              recentActions: isPreMatch ? [] : data.radarActions,
              updatedAt: nowMs,
            }
          : {
              ...win.radar,
              prevX: win.radar.ballX,
              prevY: win.radar.ballY,
              ballX: latestRadar ? latestRadar.x : win.radar.ballX,
              ballY: latestRadar ? latestRadar.y : win.radar.ballY,
              targetX: latestRadar?.x2,
              targetY: latestRadar?.y2,
              activeTeam: latestRadar ? latestRadar.team : win.radar.activeTeam,
              activeEvent: latestRadar ? latestRadar.eventType : win.radar.activeEvent,
              actionLabel: latestRadar ? latestRadar.label : win.radar.actionLabel,
              playerName: latestRadar?.playerName,
              minute: latestRadar?.minute,
              lastActionId: latestRadar?.id || win.radar.lastActionId,
              stats: data.radarStats || win.radar.stats,
              recentActions:
                data.radarActions.length > 0 ? data.radarActions : win.radar.recentActions,
              updatedAt: nowMs,
            }
        : win.radar,
    };
  }

  if (win.kind === 'standings' && win.connectedLeagueSlug) {
    const res = await fetchStandingsOnServer(win.connectedLeagueSlug);
    if (res.rows.length > 0 && JSON.stringify(res.rows) !== JSON.stringify(win.standings || [])) {
      return { ...win, standings: res.rows, lastSyncedAt: nowMs };
    }
    return null;
  }

  if (win.kind === 'multiplex' && win.multiplex && win.multiplex.matches.length > 0) {
    if (win.multiplex.matches.every((m) => m.isFinished || !m.fixtureId)) return null;
    const fresh = await refreshMultiplexOnServer(win.multiplex.matches);
    if (JSON.stringify(fresh) !== JSON.stringify(win.multiplex.matches)) {
      return {
        ...win,
        lastSyncedAt: nowMs,
        multiplex: { ...win.multiplex, matches: fresh, lastSyncedAt: nowMs },
      };
    }
  }
  return null;
}

export async function syncRoomExtraWindows(
  room: ManagedRoom,
  callbacks: SyncEngineCallbacks
): Promise<void> {
  const current = room.state;
  if (!current || !Array.isArray(current.extraWindows) || current.extraWindows.length === 0) return;
  const targets = current.extraWindows.filter(
    (w) =>
      w.autoSync !== false &&
      w.period !== 'Terminé' &&
      (Boolean(w.connectedFixtureId) ||
        (w.kind === 'standings' && Boolean(w.connectedLeagueSlug)) ||
        (w.kind === 'multiplex' &&
          (w.multiplex?.matches || []).some((m) => Boolean(m.fixtureId) && !m.isFinished)))
  );
  if (targets.length === 0) return;
  if (room.inFlightExtra) return;
  room.inFlightExtra = true;
  const nowMs = Date.now();
  room.nextExtraWindowsSyncAt = nowMs + 3_000;
  try {
    const patches = await Promise.all(
      targets.map(async (w) => {
        try {
          return await syncSingleExtraWindow(w, nowMs);
        } catch {
          return null;
        }
      })
    );
    const valid = patches.filter((p): p is ExtraOverlayWindow => p !== null);
    if (valid.length === 0) return;
    const freshState = room.state;
    if (!freshState) return;
    const patchMap = new Map(valid.map((p) => [p.id, p]));
    callbacks.commitServerUpdate(
      room,
      {
        ...freshState,
        updatedAt: nowMs,
        extraWindows: (freshState.extraWindows || []).map((w) => patchMap.get(w.id) || w),
      },
      'server-extra-sync'
    );
  } finally {
    room.inFlightExtra = false;
  }
}

/**
 * Starts the autonomous server-side broadcast sync scheduler.
 * Runs continuously for every room even when ZERO Régie browser tabs are open!
 */
export function startAutonomousSyncScheduler(callbacks: SyncEngineCallbacks): NodeJS.Timeout {
  return setInterval(() => {
    const nowMs = Date.now();
    for (const room of callbacks.getRooms()) {
      const st = room.state;
      if (!st) continue;

      // Auto-expire alerts on the server even when Régie is closed
      if (st.activeAlert && nowMs >= st.activeAlert.createdAt + st.activeAlert.durationMs + 250) {
        callbacks.commitServerUpdate(
          room,
          { ...st, activeAlert: null, updatedAt: nowMs },
          'alert-expired'
        );
      }

      // Guard against runaway clock on persisted idle states without live feed
      if (
        st.period === 'Mi-temps' &&
        (st.clockRunning || st.addedTime !== 0 || st.clockBaseSeconds !== 45 * 60)
      ) {
        callbacks.commitServerUpdate(
          room,
          {
            ...st,
            clockRunning: false,
            clockStartedAt: null,
            clockBaseSeconds: 45 * 60,
            addedTime: 0,
            updatedAt: nowMs,
          },
          'clock-self-heal-ht'
        );
      } else if (st.period === 'Terminé' && (st.clockRunning || st.addedTime !== 0)) {
        const finalSec = computeElapsedSeconds(st, nowMs);
        callbacks.commitServerUpdate(
          room,
          {
            ...st,
            clockRunning: false,
            clockStartedAt: null,
            clockBaseSeconds: finalSec,
            addedTime: 0,
            updatedAt: nowMs,
          },
          'clock-self-heal-ft'
        );
      }

      // 1. Autonomous main match live sync (ESPN)
      if (
        st.apiSync?.provider === 'espn' &&
        st.apiSync.connectedFixtureId &&
        st.apiSync.autoSyncEnabled &&
        st.period !== 'Terminé' &&
        nowMs >= room.nextMainSyncAt
      ) {
        void syncRoomMainMatch(room, callbacks, false);
      }

      // 2. Autonomous standings sync
      if (
        st.standingsAutoSync &&
        st.standingsLeagueSlug &&
        nowMs >= room.nextStandingsSyncAt
      ) {
        void syncRoomStandings(room, callbacks);
      }

      // 3. Autonomous multiplex sync
      if (
        st.multiplex?.autoSync &&
        (st.multiplex.matches || []).some((m) => Boolean(m.fixtureId) && !m.isFinished) &&
        nowMs >= room.nextMultiplexSyncAt
      ) {
        void syncRoomMultiplex(room, callbacks);
      }

      // 4. Autonomous extra windows sync
      if (
        Array.isArray(st.extraWindows) &&
        st.extraWindows.length > 0 &&
        nowMs >= room.nextExtraWindowsSyncAt
      ) {
        void syncRoomExtraWindows(room, callbacks);
      }
    }
  }, 400);
}
