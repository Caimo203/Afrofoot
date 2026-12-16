import {
  FormationName,
  MatchPeriod,
  MultiplexMatchItem,
  Player,
  PlayerRole,
  RadarAction,
  RadarEventType,
  RadarMatchStats,
  Scorer,
  SportsApiProvider,
  StandingRow,
  TeamLineup,
  TeamProfile,
} from '../types/broadcast';
import { createDefaultLineupForTeam } from '../data/teams';

export interface ApiMatchSummary {
  id: string;
  provider: SportsApiProvider;
  leagueId?: string;
  leagueSlug?: string;
  leagueName: string;
  season?: string;
  round?: string;
  date: string;
  kickoffTime?: string;
  isLive?: boolean;
  isFinished?: boolean;
  statusLabel: string;
  elapsedMinutes?: number;
  homeTeamId?: string;
  awayTeamId?: string;
  homeName: string;
  awayName: string;
  homeLogo?: string;
  awayLogo?: string;
  homeScore: number;
  awayScore: number;
}

export interface ApiDetectedEvent {
  key: string;
  type: 'GOAL' | 'YELLOW_CARD' | 'RED_CARD' | 'SUBSTITUTION';
  team: 'home' | 'away';
  minute: string;
  playerName: string;
  assistOrInName?: string;
  detail?: string;
}

export interface ApiImportedMatchData {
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
  stoppageMinutes?: number;
  isClockRunning: boolean;
  scorers: Scorer[];
  homeLineup?: TeamLineup;
  awayLineup?: TeamLineup;
  standings?: StandingRow[];
  standingsTitle?: string;
  events: ApiDetectedEvent[];
  radarActions: RadarAction[];
  radarStats?: RadarMatchStats;
}

export interface FetchEspnMatchOptions {
  includeStandings?: boolean;
  includeProbableLineups?: boolean;
}

export const ESPN_LEAGUE_PRESETS: { slug: string; label: string }[] = [
  { slug: 'all', label: 'Tous les matchs du jour' },
  { slug: 'caf.nations', label: 'CAN / Afrique' },
  { slug: 'uefa.champions', label: 'Ligue des Champions' },
  { slug: 'uefa.europa', label: 'Ligue Europa' },
  { slug: 'fra.1', label: 'Ligue 1' },
  { slug: 'eng.1', label: 'Premier League' },
  { slug: 'esp.1', label: 'La Liga' },
  { slug: 'ita.1', label: 'Serie A' },
  { slug: 'ger.1', label: 'Bundesliga' },
];

export const ESPN_STANDINGS_PRESETS: {
  slug: string;
  label: string;
  shortLabel: string;
  region: 'europe' | 'africa' | 'world';
}[] = [
  { slug: 'fra.1', label: 'Ligue 1 (France)', shortLabel: 'Ligue 1', region: 'europe' },
  { slug: 'eng.1', label: 'Premier League (Angleterre)', shortLabel: 'Premier League', region: 'europe' },
  { slug: 'esp.1', label: 'La Liga (Espagne)', shortLabel: 'La Liga', region: 'europe' },
  { slug: 'ita.1', label: 'Serie A (Italie)', shortLabel: 'Serie A', region: 'europe' },
  { slug: 'ger.1', label: 'Bundesliga (Allemagne)', shortLabel: 'Bundesliga', region: 'europe' },
  { slug: 'uefa.champions', label: 'Ligue des Champions UEFA', shortLabel: 'LDC UEFA', region: 'europe' },
  { slug: 'uefa.europa', label: 'Ligue Europa UEFA', shortLabel: 'Europa League', region: 'europe' },
  { slug: 'uefa.europa.conf', label: 'Ligue Conférence UEFA', shortLabel: 'Conférence', region: 'europe' },
  { slug: 'caf.nations', label: 'CAN / Coupe d’Afrique', shortLabel: 'CAN Afrique', region: 'africa' },
  { slug: 'por.1', label: 'Liga Portugal', shortLabel: 'Liga Portugal', region: 'europe' },
  { slug: 'ned.1', label: 'Eredivisie (Pays-Bas)', shortLabel: 'Eredivisie', region: 'europe' },
  { slug: 'tur.1', label: 'Süper Lig (Turquie)', shortLabel: 'Süper Lig', region: 'europe' },
  { slug: 'fra.2', label: 'Ligue 2 (France)', shortLabel: 'Ligue 2', region: 'europe' },
  { slug: 'ksa.1', label: 'Saudi Pro League', shortLabel: 'Saudi Pro', region: 'world' },
  { slug: 'usa.1', label: 'MLS (États-Unis)', shortLabel: 'MLS', region: 'world' },
];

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
  const clean = raw.replace('#', '').trim();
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
  const normalized = raw.trim();
  const valid: FormationName[] = [
    '4-3-3',
    '4-2-3-1',
    '4-4-2',
    '3-5-2',
    '3-4-3',
    '5-3-2',
  ];
  if (valid.includes(normalized as FormationName)) {
    return normalized as FormationName;
  }
  if (normalized.startsWith('4-2-3')) return '4-2-3-1';
  if (normalized.startsWith('3-5')) return '3-5-2';
  if (normalized.startsWith('3-4')) return '3-4-3';
  if (normalized.startsWith('5-3') || normalized.startsWith('5-4')) return '5-3-2';
  if (normalized.startsWith('4-4')) return '4-4-2';
  return '4-3-3';
}

function mapRole(pos?: string | null): PlayerRole {
  const p = (pos || '').toUpperCase();
  if (p.startsWith('G')) return 'GK';
  if (p.startsWith('D') || p.includes('B')) return 'DEF';
  if (p.startsWith('M')) return 'MID';
  return 'FWD';
}

export interface ParsedClockInfo {
  baseMinutes: number;
  stoppageMinutes: number;
  totalSeconds: number;
}

function parseClockInfo(
  clockStr?: string,
  rawSeconds?: number
): ParsedClockInfo {
  if (clockStr) {
    const cleaned = String(clockStr).trim();
    // Match stoppage formats: "90'+4'", "90+4'", "45'+2", "105'+1'", "90+4:12"
    const stoppageMatch = cleaned.match(/(\d+)\s*'?\s*\+\s*(\d+)(?::(\d+))?/);
    if (stoppageMatch) {
      const baseMinutes = parseInt(stoppageMatch[1], 10) || 0;
      const stoppageMinutes = parseInt(stoppageMatch[2], 10) || 0;
      const extraSecs = stoppageMatch[3] ? parseInt(stoppageMatch[3], 10) || 0 : 0;
      return {
        baseMinutes,
        stoppageMinutes,
        totalSeconds: (baseMinutes + stoppageMinutes) * 60 + extraSecs,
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
      };
    }
  }

  if (typeof rawSeconds === 'number' && Number.isFinite(rawSeconds) && rawSeconds > 0) {
    const mins = Math.floor(rawSeconds / 60);
    return {
      baseMinutes: mins,
      stoppageMinutes: 0,
      totalSeconds: Math.floor(rawSeconds),
    };
  }

  return { baseMinutes: 0, stoppageMinutes: 0, totalSeconds: 0 };
}

function parseClockMinutes(clockStr?: string): number {
  const info = parseClockInfo(clockStr);
  return info.baseMinutes + info.stoppageMinutes;
}

function formatLocalKickoff(isoDate?: string): string {
  if (!isoDate) return '';
  try {
    const d = new Date(isoDate);
    if (Number.isNaN(d.getTime())) return '';
    return d.toLocaleTimeString('fr-FR', {
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return '';
  }
}

// ============================================================================
// ESPN PUBLIC SOCCER API (100% GRATUIT, SANS CLÉ, DIRECT MONDIAL)
// ============================================================================

export async function searchEspnMatches(
  dateStr: string,
  leagueSlug = 'all',
  query = ''
): Promise<ApiMatchSummary[]> {
  const compactDate = dateStr.replace(/-/g, '');
  const slug = leagueSlug || 'all';
  const url = `https://site.api.espn.com/apis/site/v2/sports/soccer/${encodeURIComponent(
    slug
  )}/scoreboard?dates=${encodeURIComponent(compactDate)}`;

  const res = await fetch(url);
  if (!res.ok) {
    throw new Error(`Impossible de charger les matchs du jour (${res.status})`);
  }
  const json = await res.json();
  const events: Record<string, any>[] = Array.isArray(json?.events)
    ? json.events
    : [];
  const defaultLeagueName =
    json?.leagues?.[0]?.name || json?.leagues?.[0]?.shortName || 'Football';

  const q = query.trim().toLowerCase();

  const mapped: ApiMatchSummary[] = events
    .map((ev) => {
      const comp = ev.competitions?.[0];
      const competitors: Record<string, any>[] = comp?.competitors || [];
      const home = competitors.find((c) => c.homeAway === 'home') || competitors[0];
      const away = competitors.find((c) => c.homeAway === 'away') || competitors[1];
      const stateType = String(ev.status?.type?.state || 'pre');
      const isLive = stateType === 'in';
      const isFinished = stateType === 'post';
      const kickoff = formatLocalKickoff(ev.date);

      let statusLabel = kickoff || 'Programmé';
      if (isLive) {
        statusLabel =
          ev.status?.type?.shortDetail || ev.status?.displayClock || 'EN DIRECT';
      } else if (isFinished) {
        statusLabel = ev.status?.type?.shortDetail || 'Terminé';
      }

      const evLeagueName =
        comp?.league?.name ||
        ev.league?.name ||
        ev.season?.slug?.replace(/-/g, ' ') ||
        defaultLeagueName;
      const evLeagueSlug = comp?.league?.slug || (slug !== 'all' ? slug : undefined);

      return {
        id: String(ev.id),
        provider: 'espn' as const,
        leagueSlug: evLeagueSlug,
        leagueName: evLeagueName,
        round: ev.season?.slug || undefined,
        date: ev.date || dateStr,
        kickoffTime: kickoff,
        isLive,
        isFinished,
        statusLabel,
        elapsedMinutes: parseClockMinutes(ev.status?.displayClock),
        homeTeamId: home?.team?.id ? String(home.team.id) : undefined,
        awayTeamId: away?.team?.id ? String(away.team.id) : undefined,
        homeName: home?.team?.displayName || home?.team?.name || 'Domicile',
        awayName: away?.team?.displayName || away?.team?.name || 'Extérieur',
        homeLogo: home?.team?.logo || undefined,
        awayLogo: away?.team?.logo || undefined,
        homeScore: Number.isFinite(Number(home?.score)) ? Number(home.score) : 0,
        awayScore: Number.isFinite(Number(away?.score)) ? Number(away.score) : 0,
      };
    })
    .filter((m) => {
      if (!q) return true;
      return (
        m.homeName.toLowerCase().includes(q) ||
        m.awayName.toLowerCase().includes(q) ||
        m.leagueName.toLowerCase().includes(q)
      );
    });

  // Sort: LIVE first, then upcoming, then finished
  mapped.sort((a, b) => {
    const rank = (m: ApiMatchSummary) => (m.isLive ? 0 : !m.isFinished ? 1 : 2);
    return rank(a) - rank(b);
  });

  return mapped.slice(0, 60);
}

function parseEspnStandingsEntries(entries: Record<string, any>[]): StandingRow[] {
  return entries.slice(0, 24).map((entry, idx) => {
    const stats: Record<string, any>[] = Array.isArray(entry.stats)
      ? entry.stats
      : [];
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
      teamColor: normalizeHex(
        entry.team?.color,
        idx < 2 ? '#14833B' : '#334155'
      ),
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

function mapEspnPeriod(status?: Record<string, any>): MatchPeriod {
  const name = String(status?.type?.name || '').toUpperCase();
  const state = String(status?.type?.state || 'pre').toLowerCase();
  const completed = Boolean(status?.type?.completed);
  const periodNum = Number(status?.period) || 0;

  if (
    state === 'post' ||
    completed ||
    name.includes('FULL_TIME') ||
    name.includes('FINAL') ||
    name.includes('POSTPONED') ||
    name.includes('CANCELED') ||
    name.includes('ABANDONED')
  ) {
    return 'Terminé';
  }
  if (state === 'pre') return 'Avant-match';
  if (name.includes('HALFTIME')) return 'Mi-temps';
  if (name.includes('SHOOTOUT') || name.includes('PEN')) return 'Tirs au but';
  if (periodNum >= 3 || name.includes('EXTRA')) return 'Prolongations';
  if (periodNum === 2) return '2ème MT';
  return '1ère MT';
}

export async function fetchEspnFullMatch(
  eventId: string,
  knownLeagueSlug?: string,
  options: FetchEspnMatchOptions = {}
): Promise<ApiImportedMatchData> {
  const { includeStandings = true, includeProbableLineups = true } = options;
  const sumRes = await fetch(
    `https://site.api.espn.com/apis/site/v2/sports/soccer/all/summary?event=${encodeURIComponent(
      eventId
    )}`
  );
  if (!sumRes.ok) {
    throw new Error(`Match introuvable sur le flux direct (${sumRes.status})`);
  }
  const sum = await sumRes.json();

  const headerComp = sum.header?.competitions?.[0];
  const competitors: Record<string, any>[] = headerComp?.competitors || [];
  const homeComp =
    competitors.find((c) => c.homeAway === 'home') || competitors[0];
  const awayComp =
    competitors.find((c) => c.homeAway === 'away') || competitors[1];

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

  const homeScore = Number.isFinite(Number(homeComp?.score))
    ? Number(homeComp.score)
    : 0;
  const awayScore = Number.isFinite(Number(awayComp?.score))
    ? Number(awayComp.score)
    : 0;

  const statusObj = headerComp?.status;
  const period = mapEspnPeriod(statusObj);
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
      : parseClockInfo(
          statusObj?.displayClock || statusObj?.type?.shortDetail,
          typeof statusObj?.clock === 'number' ? statusObj.clock : undefined
        );

  // Parse keyEvents for goals, cards, and substitutions
  const events: ApiDetectedEvent[] = [];
  const scorers: Scorer[] = [];
  const goalsByPlayerName = new Map<string, number>();
  const yellowByPlayerName = new Map<string, number>();
  const redByPlayerName = new Map<string, boolean>();
  const subInMinByPlayerName = new Map<string, string>();
  const subOutMinByPlayerName = new Map<string, string>();

  const keyEvents: Record<string, any>[] = Array.isArray(sum.keyEvents)
    ? sum.keyEvents
    : [];

  keyEvents.forEach((ev, idx) => {
    const typeCode = String(ev.type?.type || ev.type?.text || '').toLowerCase();
    const teamSide: 'home' | 'away' =
      String(ev.team?.id) === homeId ? 'home' : 'away';
    const minute = ev.clock?.displayValue || `${Math.max(1, Math.floor((ev.clock?.value || 0) / 60))}'`;
    const p0 = ev.participants?.[0]?.athlete?.displayName || '';
    const p1 = ev.participants?.[1]?.athlete?.displayName || '';
    const key = `espn-${ev.id || idx}-${typeCode}`;

    if (ev.scoringPlay || typeCode.includes('goal')) {
      const playerName = p0 || ev.shortText?.replace(/\s*Goal.*/i, '') || 'Buteur';
      const isPen = typeCode.includes('penalty') || String(ev.text || '').toLowerCase().includes('penalty');
      const isOwn = typeCode.includes('own') || String(ev.text || '').toLowerCase().includes('own goal');
      events.push({
        key,
        type: 'GOAL',
        team: teamSide,
        minute,
        playerName,
        detail: ev.type?.text,
      });
      scorers.push({
        id: `sc-${key}`,
        team: teamSide,
        playerName,
        minute,
        type: isPen ? 'penalty' : isOwn ? 'own_goal' : 'goal',
      });
      goalsByPlayerName.set(
        playerName.toLowerCase(),
        (goalsByPlayerName.get(playerName.toLowerCase()) || 0) + 1
      );
    } else if (typeCode.includes('red-card') || typeCode.includes('red card')) {
      const playerName = p0 || 'Joueur';
      events.push({
        key,
        type: 'RED_CARD',
        team: teamSide,
        minute,
        playerName,
      });
      redByPlayerName.set(playerName.toLowerCase(), true);
    } else if (typeCode.includes('yellow-card') || typeCode.includes('yellow card')) {
      const playerName = p0 || 'Joueur';
      events.push({
        key,
        type: 'YELLOW_CARD',
        team: teamSide,
        minute,
        playerName,
      });
      yellowByPlayerName.set(
        playerName.toLowerCase(),
        (yellowByPlayerName.get(playerName.toLowerCase()) || 0) + 1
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
      subInMinByPlayerName.set(playerIn.toLowerCase(), minute);
      subOutMinByPlayerName.set(playerOut.toLowerCase(), minute);
    }
  });

  // Parse official rosters & formations
  let homeLineup: TeamLineup | undefined;
  let awayLineup: TeamLineup | undefined;
  const rosters: Record<string, any>[] = Array.isArray(sum.rosters)
    ? sum.rosters
    : [];

  const parseRosterSide = (
    rosterObj: Record<string, any> | undefined,
    teamProfile: TeamProfile
  ): TeamLineup | undefined => {
    const entries: Record<string, any>[] = Array.isArray(rosterObj?.roster)
      ? rosterObj.roster
      : [];
    if (entries.length < 7) return undefined;

    const toPlayer = (entry: Record<string, any>, idx: number): Player => {
      const fullName = String(entry.athlete?.displayName || '').toLowerCase();
      const shortName =
        entry.athlete?.shortName ||
        entry.athlete?.displayName ||
        `Joueur ${idx + 1}`;
      return {
        id: `espn-pl-${entry.athlete?.id || idx}`,
        number: parseInt(String(entry.jersey || idx + 1), 10) || idx + 1,
        name: shortName,
        role: mapRole(entry.position?.abbreviation || entry.position?.name),
        goals: goalsByPlayerName.get(fullName) || 0,
        yellowCards: yellowByPlayerName.get(fullName) || 0,
        redCard: redByPlayerName.get(fullName) || false,
        subbedInMinute: entry.subbedIn
          ? subInMinByPlayerName.get(fullName) || "E"
          : undefined,
        subbedOutMinute: entry.subbedOut
          ? subOutMinByPlayerName.get(fullName) || "S"
          : undefined,
      };
    };

    const startersRaw = entries
      .filter((e) => Boolean(e.starter))
      .sort(
        (a, b) =>
          (parseInt(String(a.formationPlace || '99'), 10) || 99) -
          (parseInt(String(b.formationPlace || '99'), 10) || 99)
      );
    const benchRaw = entries.filter((e) => !e.starter);

    if (startersRaw.length < 7) return undefined;

    return {
      formation: mapFormation(rosterObj?.formation),
      coach: `Coach ${teamProfile.code}`,
      starters: startersRaw.slice(0, 11).map(toPlayer),
      bench: benchRaw.slice(0, 10).map(toPlayer),
      source: 'official',
    };
  };

  const homeRosterObj = rosters.find((r) => r.homeAway === 'home');
  const awayRosterObj = rosters.find((r) => r.homeAway === 'away');
  homeLineup = parseRosterSide(homeRosterObj, homeTeam);
  awayLineup = parseRosterSide(awayRosterObj, awayTeam);

  const resolvedLeagueSlug = sum.header?.league?.slug || knownLeagueSlug;

  // Before kickoff, ESPN official match rosters aren't published yet (~1h before start).
  // Load real ESPN team squad only when requested (initial import), NOT every 5s during live polling!
  if (includeProbableLineups && (!homeLineup || !awayLineup) && resolvedLeagueSlug) {
    const [probHome, probAway] = await Promise.all([
      !homeLineup
        ? fetchEspnTeamProbableLineup(resolvedLeagueSlug, homeId, homeTeam)
        : Promise.resolve(homeLineup),
      !awayLineup
        ? fetchEspnTeamProbableLineup(resolvedLeagueSlug, awayId, awayTeam)
        : Promise.resolve(awayLineup),
    ]);
    if (!homeLineup && probHome) homeLineup = probHome;
    if (!awayLineup && probAway) awayLineup = probAway;
  }

  // Final guarantee on initial import: never return undefined lineups on a newly imported match
  if (includeProbableLineups) {
    if (!homeLineup) {
      homeLineup = { ...createDefaultLineupForTeam(homeTeam), source: 'probable' };
    }
    if (!awayLineup) {
      awayLineup = { ...createDefaultLineupForTeam(awayTeam), source: 'probable' };
    }
  }
  const leagueName =
    sum.header?.league?.name ||
    sum.header?.league?.shortName ||
    'LIVE FOOTBALL';

  let standings: StandingRow[] | undefined;
  const embeddedEntries = sum.standings?.groups?.[0]?.standings?.entries;
  if (Array.isArray(embeddedEntries) && embeddedEntries.length > 0) {
    standings = parseEspnStandingsEntries(embeddedEntries);
  } else if (includeStandings && resolvedLeagueSlug) {
    try {
      const stRes = await fetch(
        `https://site.api.espn.com/apis/v2/sports/soccer/${encodeURIComponent(
          resolvedLeagueSlug
        )}/standings`
      );
      if (stRes.ok) {
        const stJson = await stRes.json();
        const groupEntries =
          stJson?.children?.[0]?.standings?.entries ||
          stJson?.standings?.entries;
        if (Array.isArray(groupEntries) && groupEntries.length > 0) {
          standings = parseEspnStandingsEntries(groupEntries);
        }
      }
    } catch {
      // Optional standings fetch failure should not block match import
    }
  }

  // Parse real live match statistics (Possession %, Corners, Shots, Shots on target, Fouls, Offsides)
  let radarStats: RadarMatchStats | undefined;
  const boxTeams: Record<string, any>[] = Array.isArray(sum.boxscore?.teams)
    ? sum.boxscore.teams
    : [];
  if (boxTeams.length >= 2) {
    const homeBox =
      boxTeams.find((t) => t.homeAway === 'home') || boxTeams[0];
    const awayBox =
      boxTeams.find((t) => t.homeAway === 'away') || boxTeams[1];

    const readBoxStat = (
      teamBox: Record<string, any> | undefined,
      names: string[]
    ): number | null => {
      const statsArr: Record<string, any>[] = Array.isArray(teamBox?.statistics)
        ? teamBox.statistics
        : [];
      for (const n of names) {
        const found = statsArr.find(
          (s) => String(s.name || '').toLowerCase() === n.toLowerCase()
        );
        if (found !== undefined) {
          const val = parseFloat(String(found.displayValue ?? found.value ?? ''));
          if (Number.isFinite(val)) return val;
        }
      }
      return null;
    };

    const rawHomePoss = readBoxStat(homeBox, ['possessionPct', 'possession']);
    const rawAwayPoss = readBoxStat(awayBox, ['possessionPct', 'possession']);
    let homePoss = 50;
    let awayPoss = 50;
    if (rawHomePoss !== null && rawAwayPoss !== null && rawHomePoss + rawAwayPoss > 0) {
      homePoss = Math.round(rawHomePoss);
      awayPoss = Math.max(0, 100 - homePoss);
    } else if (rawHomePoss !== null) {
      homePoss = Math.max(0, Math.min(100, Math.round(rawHomePoss)));
      awayPoss = 100 - homePoss;
    }

    const homeCorners = Math.round(readBoxStat(homeBox, ['wonCorners', 'corners']) ?? 0);
    const awayCorners = Math.round(readBoxStat(awayBox, ['wonCorners', 'corners']) ?? 0);
    const homeShots = Math.round(readBoxStat(homeBox, ['totalShots', 'shots']) ?? 0);
    const awayShots = Math.round(readBoxStat(awayBox, ['totalShots', 'shots']) ?? 0);
    const homeShotsOnTarget = Math.round(
      readBoxStat(homeBox, ['shotsOnTarget', 'shotsOnGoal']) ?? 0
    );
    const awayShotsOnTarget = Math.round(
      readBoxStat(awayBox, ['shotsOnTarget', 'shotsOnGoal']) ?? 0
    );
    const homeFouls = Math.round(readBoxStat(homeBox, ['foulsCommitted', 'fouls']) ?? 0);
    const awayFouls = Math.round(readBoxStat(awayBox, ['foulsCommitted', 'fouls']) ?? 0);
    const homeOffsides = Math.round(readBoxStat(homeBox, ['offsides']) ?? 0);
    const awayOffsides = Math.round(readBoxStat(awayBox, ['offsides']) ?? 0);

    radarStats = {
      homePossession: homePoss,
      awayPossession: awayPoss,
      homeCorners,
      awayCorners,
      homeShots,
      awayShots,
      homeShotsOnTarget,
      awayShotsOnTarget,
      homeFouls,
      awayFouls,
      homeOffsides,
      awayOffsides,
    };
  }

  // Parse real play-by-play commentary & keyEvents into FotMob-style RadarActions with real pitch coordinates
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
    if (t.includes('save') || txt.includes('saved')) {
      return { eventType: 'save', label: 'ARRÊT DU GARDIEN' };
    }
    if (t.includes('shot-blocked') || txt.includes('attempt blocked')) {
      return { eventType: 'shot_blocked', label: 'TIR CONTRÉ' };
    }
    if (t.includes('shot-on-target')) {
      return { eventType: 'shot_on_target', label: 'TIR CADRÉ' };
    }
    if (
      t.includes('shot-off-target') ||
      t.includes('shot') ||
      t.includes('attempt') ||
      txt.includes('attempt missed') ||
      txt.includes('hits the')
    ) {
      if (
        t.includes('off-target') ||
        txt.includes('missed') ||
        txt.includes('high') ||
        txt.includes('wide')
      ) {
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
    if (
      t.includes('free-kick') ||
      txt.includes('wins a free kick') ||
      txt.includes('free kick')
    ) {
      return { eventType: 'free_kick', label: 'COUP FRANC' };
    }
    if (t.includes('red-card') || txt.includes('red card')) {
      return { eventType: 'foul', label: 'CARTON ROUGE' };
    }
    if (t.includes('yellow-card') || txt.includes('yellow card')) {
      return { eventType: 'foul', label: 'CARTON JAUNE' };
    }
    if (t.includes('foul') || txt.includes('foul by')) {
      return { eventType: 'foul', label: 'FAUTE' };
    }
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

  const normalizeCoordsForSide = (
    teamSide: 'home' | 'away',
    rawX?: number,
    rawY?: number,
    eventType?: RadarEventType
  ): { x: number; y: number } => {
    if (typeof rawX === 'number' && typeof rawY === 'number') {
      const clampedX = Math.max(3, Math.min(97, rawX));
      const clampedY = Math.max(5, Math.min(95, rawY));
      // Home attacks Left -> Right (toward 100), Away attacks Right -> Left (toward 0)
      return teamSide === 'home'
        ? { x: clampedX, y: clampedY }
        : { x: 100 - clampedX, y: 100 - clampedY };
    }
    const isHome = teamSide === 'home';
    switch (eventType) {
      case 'goal':
      case 'shot_on_target':
      case 'save':
        return { x: isHome ? 88 : 12, y: 46 };
      case 'shot_blocked':
        return { x: isHome ? 82 : 18, y: 48 };
      case 'shot_off_target':
        return { x: isHome ? 84 : 16, y: 34 };
      case 'corner':
        return { x: isHome ? 96 : 4, y: 8 };
      case 'free_kick':
        return { x: isHome ? 72 : 28, y: 30 };
      case 'offside':
        return { x: isHome ? 78 : 22, y: 58 };
      case 'foul':
        return { x: isHome ? 58 : 42, y: 64 };
      default:
        return { x: isHome ? 64 : 36, y: 50 };
    }
  };

  const detectTeamFromText = (txt: string): 'home' | 'away' | null => {
    const low = txt.toLowerCase();
    const hLow = homeName.toLowerCase();
    const aLow = awayName.toLowerCase();
    const hShort = (homeComp?.team?.shortDisplayName || '').toLowerCase();
    const aShort = (awayComp?.team?.shortDisplayName || '').toLowerCase();

    const hPos = [hLow, hShort]
      .filter((s) => s.length >= 3)
      .map((s) => low.indexOf(s))
      .find((i) => i >= 0);
    const aPos = [aLow, aShort]
      .filter((s) => s.length >= 3)
      .map((s) => low.indexOf(s))
      .find((i) => i >= 0);

    if (hPos !== undefined && aPos !== undefined) {
      return hPos <= aPos ? 'home' : 'away';
    }
    if (hPos !== undefined) return 'home';
    if (aPos !== undefined) return 'away';
    return null;
  };

  const extractPlayerNameFromText = (txt: string): string | undefined => {
    // Examples: "Attempt saved. Erling Haaland (Manchester City)..." or "Antoine Semenyo (Manchester City) wins a free kick"
    const parenMatch = txt.match(/(?:^|\.\s+)([A-ZÀ-Ÿ][A-Za-zÀ-ÿ'’.-]+(?:\s+[A-ZÀ-Ÿ][A-Za-zÀ-ÿ'’.-]+){0,2})\s*\(/);
    if (parenMatch && parenMatch[1]) {
      const candidate = parenMatch[1].trim();
      if (!/^(Goal|Attempt|Corner|Offside|Foul|Substitution)$/i.test(candidate)) {
        return candidate;
      }
    }
    return undefined;
  };

  const commentary: Record<string, any>[] = Array.isArray(sum.commentary)
    ? sum.commentary
    : [];

  // Normalize commentary entries in chronological order (oldest -> newest)
  const sortedCommentary = [...commentary].sort(
    (a, b) => (Number(a.sequence) || 0) - (Number(b.sequence) || 0)
  );

  const rawEntries =
    sortedCommentary.length > 0
      ? sortedCommentary.slice(-36).map((c) => ({
          play: c.play || null,
          text: String(c.text || c.play?.text || c.play?.shortText || ''),
          timeDisplay: String(
            c.time?.displayValue || c.play?.clock?.displayValue || ''
          ),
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
    const rawType = String(p?.type?.type || p?.type?.text || '');
    const mapped = mapPlayToRadar(rawType, entry.text);
    if (!mapped) return;

    const teamDisp = String(p?.team?.displayName || '').toLowerCase();
    const lowTxt = entry.text.toLowerCase();

    let teamSide: 'home' | 'away';
    // ESPN marks "wins a free kick" under the fouling team in p.team; invert to the attacking beneficiary!
    if (mapped.eventType === 'free_kick' && lowTxt.includes('wins a free kick')) {
      const fromTxt = detectTeamFromText(entry.text);
      if (fromTxt) {
        teamSide = fromTxt;
      } else if (p?.team?.id) {
        teamSide = String(p.team.id) === homeId ? 'away' : 'home';
      } else {
        teamSide = 'home';
      }
    } else if (p?.team?.id) {
      teamSide = String(p.team.id) === homeId ? 'home' : 'away';
    } else if (teamDisp && homeName.toLowerCase().includes(teamDisp)) {
      teamSide = 'home';
    } else if (teamDisp && awayName.toLowerCase().includes(teamDisp)) {
      teamSide = 'away';
    } else {
      teamSide = detectTeamFromText(entry.text) || 'home';
    }

    const coords = normalizeCoordsForSide(
      teamSide,
      typeof p?.fieldPositionX === 'number' ? p.fieldPositionX : undefined,
      typeof p?.fieldPositionY === 'number' ? p.fieldPositionY : undefined,
      mapped.eventType
    );

    let x2: number | undefined;
    let y2: number | undefined;
    if (
      typeof p?.fieldPosition2X === 'number' &&
      typeof p?.fieldPosition2Y === 'number'
    ) {
      const target = normalizeCoordsForSide(
        teamSide,
        p.fieldPosition2X,
        p.fieldPosition2Y,
        mapped.eventType
      );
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

    const player =
      p?.participants?.[0]?.athlete?.displayName ||
      extractPlayerNameFromText(entry.text) ||
      undefined;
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
      playerName: player,
      x: Math.round(coords.x * 10) / 10,
      y: Math.round(coords.y * 10) / 10,
      x2: x2 !== undefined ? Math.round(x2 * 10) / 10 : undefined,
      y2: y2 !== undefined ? Math.round(y2 * 10) / 10 : undefined,
      timestamp: Date.now() - (rawEntries.length - idx) * 1000,
    });
  });

  // Return newest actions first (max 20)
  radarActions.reverse();

  return {
    competitionName: String(leagueName).toUpperCase(),
    matchStage:
      headerComp?.notes?.[0]?.headline ||
      sum.header?.season?.name ||
      'Match en direct',
    leagueSlug: resolvedLeagueSlug,
    kickoffIso:
      typeof headerComp?.date === 'string' ? headerComp.date : undefined,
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

/**
 * Fetches an ESPN team's real active squad roster to build a realistic probable 4-3-3 XI
 * even hours before kickoff (before official match sheet release).
 */
async function fetchEspnTeamProbableLineup(
  leagueSlug: string,
  teamId: string,
  teamProfile: TeamProfile
): Promise<TeamLineup | undefined> {
  if (!leagueSlug || !teamId || teamId === 'home' || teamId === 'away') {
    return undefined;
  }
  try {
    const res = await fetch(
      `https://site.api.espn.com/apis/site/v2/sports/soccer/${encodeURIComponent(
        leagueSlug
      )}/teams/${encodeURIComponent(teamId)}/roster`
    );
    if (!res.ok) return undefined;
    const json = await res.json();
    const athletes: Record<string, any>[] = Array.isArray(json.athletes)
      ? json.athletes
      : [];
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

    const gks = parsed.filter((p) => p.role === 'GK');
    const defs = parsed.filter((p) => p.role === 'DEF');
    const mids = parsed.filter((p) => p.role === 'MID');
    const fwds = parsed.filter((p) => p.role === 'FWD');

    const pickedIds = new Set<string>();
    const take = (pool: Player[], count: number): Player[] => {
      const out: Player[] = [];
      for (const p of pool) {
        if (out.length >= count) break;
        if (!pickedIds.has(p.id)) {
          pickedIds.add(p.id);
          out.push(p);
        }
      }
      return out;
    };

    const starters: Player[] = [
      ...take(gks, 1),
      ...take(defs, 4),
      ...take(mids, 3),
      ...take(fwds, 3),
    ];

    // Fill up to 11 starters if any role had fewer players
    for (const p of parsed) {
      if (starters.length >= 11) break;
      if (!pickedIds.has(p.id)) {
        pickedIds.add(p.id);
        starters.push(p);
      }
    }

    const bench = parsed.filter((p) => !pickedIds.has(p.id)).slice(0, 7);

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

export function summaryToMultiplexItem(m: ApiMatchSummary): MultiplexMatchItem {
  return {
    id: `mx-${m.id}`,
    fixtureId: m.id,
    leagueSlug: m.leagueSlug,
    leagueName: m.leagueName,
    homeName: m.homeName,
    homeCode: makeCode(m.homeName),
    homeLogo: m.homeLogo,
    homeColor: '#064E3B',
    awayName: m.awayName,
    awayCode: makeCode(m.awayName),
    awayLogo: m.awayLogo,
    awayColor: '#DC2626',
    homeScore: m.homeScore,
    awayScore: m.awayScore,
    statusLabel: m.statusLabel,
    isLive: Boolean(m.isLive),
    isFinished: Boolean(m.isFinished),
    kickoffTime: m.kickoffTime,
  };
}

/**
 * Refreshes real-time live scores, minutes, and statuses for all tracked Multiplex matches via ESPN.
 */
export async function refreshMultiplexMatches(
  items: MultiplexMatchItem[]
): Promise<MultiplexMatchItem[]> {
  if (!items || items.length === 0) return items;

  const updated = await Promise.all(
    items.map(async (item) => {
      if (!item.fixtureId) return item;
      try {
        const res = await fetch(
          `https://site.api.espn.com/apis/site/v2/sports/soccer/all/summary?event=${encodeURIComponent(
            item.fixtureId
          )}`
        );
        if (!res.ok) return item;
        const sum = await res.json();
        const headerComp = sum.header?.competitions?.[0];
        if (!headerComp) return item;

        const competitors: Record<string, any>[] = headerComp.competitors || [];
        const homeComp =
          competitors.find((c) => c.homeAway === 'home') || competitors[0];
        const awayComp =
          competitors.find((c) => c.homeAway === 'away') || competitors[1];

        const statusObj = headerComp.status;
        const period = mapEspnPeriod(statusObj);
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
          homeCode:
            (homeComp?.team?.abbreviation || item.homeCode)
              .slice(0, 3)
              .toUpperCase(),
          awayCode:
            (awayComp?.team?.abbreviation || item.awayCode)
              .slice(0, 3)
              .toUpperCase(),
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

  return updated;
}

// ============================================================================
// THESPORTSDB (Public free key: "3")
// ============================================================================

export async function searchTheSportsDbMatches(
  apiKey: string,
  dateStr: string,
  query: string
): Promise<ApiMatchSummary[]> {
  const key = (apiKey || '3').trim();
  const results: ApiMatchSummary[] = [];
  const seen = new Set<string>();

  const pushEvent = (ev: Record<string, any>) => {
    if (!ev || !ev.idEvent || seen.has(String(ev.idEvent))) return;
    if (ev.strSport && String(ev.strSport).toLowerCase() !== 'soccer') return;
    seen.add(String(ev.idEvent));
    results.push({
      id: String(ev.idEvent),
      provider: 'thesportsdb',
      leagueId: ev.idLeague ? String(ev.idLeague) : undefined,
      leagueName: ev.strLeague || 'Compétition',
      season: ev.strSeason || undefined,
      round: ev.intRound ? `Journée ${ev.intRound}` : undefined,
      date: ev.dateEvent || dateStr,
      statusLabel: ev.strStatus || ev.strTime || 'Programmé',
      homeTeamId: ev.idHomeTeam ? String(ev.idHomeTeam) : undefined,
      awayTeamId: ev.idAwayTeam ? String(ev.idAwayTeam) : undefined,
      homeName: ev.strHomeTeam || 'Domicile',
      awayName: ev.strAwayTeam || 'Extérieur',
      homeLogo: ev.strHomeTeamBadge || undefined,
      awayLogo: ev.strAwayTeamBadge || undefined,
      homeScore: Number.isFinite(Number(ev.intHomeScore))
        ? Number(ev.intHomeScore)
        : 0,
      awayScore: Number.isFinite(Number(ev.intAwayScore))
        ? Number(ev.intAwayScore)
        : 0,
    });
  };

  if (query.trim().length >= 2) {
    const res = await fetch(
      `https://www.thesportsdb.com/api/v1/json/${encodeURIComponent(
        key
      )}/searchevents.php?e=${encodeURIComponent(query.trim())}`
    );
    if (res.ok) {
      const json = await res.json();
      if (Array.isArray(json?.event)) {
        json.event.forEach(pushEvent);
      }
    }
  }

  if (results.length === 0) {
    const res = await fetch(
      `https://www.thesportsdb.com/api/v1/json/${encodeURIComponent(
        key
      )}/eventsday.php?d=${encodeURIComponent(dateStr)}&s=Soccer`
    );
    if (!res.ok) {
      throw new Error(`Erreur TheSportsDB (${res.status})`);
    }
    const json = await res.json();
    if (Array.isArray(json?.events)) {
      const q = query.trim().toLowerCase();
      json.events
        .filter((ev: Record<string, any>) => {
          if (!q) return true;
          return (
            String(ev.strHomeTeam || '').toLowerCase().includes(q) ||
            String(ev.strAwayTeam || '').toLowerCase().includes(q) ||
            String(ev.strLeague || '').toLowerCase().includes(q)
          );
        })
        .forEach(pushEvent);
    }
  }

  return results.slice(0, 40);
}

export async function fetchTheSportsDbFullMatch(
  apiKey: string,
  summary: ApiMatchSummary
): Promise<ApiImportedMatchData> {
  const key = (apiKey || '3').trim();
  const base = `https://www.thesportsdb.com/api/v1/json/${encodeURIComponent(key)}`;

  const [eventRes, lineupRes, timelineRes, tableRes] = await Promise.all([
    fetch(`${base}/lookupevent.php?id=${encodeURIComponent(summary.id)}`).catch(
      () => null
    ),
    fetch(`${base}/lookuplineup.php?id=${encodeURIComponent(summary.id)}`).catch(
      () => null
    ),
    fetch(`${base}/lookuptimeline.php?id=${encodeURIComponent(summary.id)}`).catch(
      () => null
    ),
    summary.leagueId
      ? fetch(
          `${base}/lookuptable.php?l=${encodeURIComponent(summary.leagueId)}${
            summary.season ? `&s=${encodeURIComponent(summary.season)}` : ''
          }`
        ).catch(() => null)
      : Promise.resolve(null),
  ]);

  let ev: Record<string, any> = {};
  if (eventRes && eventRes.ok) {
    const j = await eventRes.json();
    if (Array.isArray(j?.events) && j.events[0]) ev = j.events[0];
  }

  const homeName = ev.strHomeTeam || summary.homeName;
  const awayName = ev.strAwayTeam || summary.awayName;

  const homeTeam: TeamProfile = {
    id: `tsdb-${ev.idHomeTeam || summary.homeTeamId || 'h'}`,
    name: homeName,
    code: makeCode(homeName),
    category: 'custom',
    primaryColor: '#064E3B',
    secondaryColor: '#F59E0B',
    textColor: '#FFFFFF',
    logoUrl: ev.strHomeTeamBadge || summary.homeLogo,
    flagStyle: 'club-solid',
  };

  const awayTeam: TeamProfile = {
    id: `tsdb-${ev.idAwayTeam || summary.awayTeamId || 'a'}`,
    name: awayName,
    code: makeCode(awayName),
    category: 'custom',
    primaryColor: '#DC2626',
    secondaryColor: '#F59E0B',
    textColor: '#FFFFFF',
    logoUrl: ev.strAwayTeamBadge || summary.awayLogo,
    flagStyle: 'club-solid',
  };

  const homeScore = Number.isFinite(Number(ev.intHomeScore))
    ? Number(ev.intHomeScore)
    : summary.homeScore;
  const awayScore = Number.isFinite(Number(ev.intAwayScore))
    ? Number(ev.intAwayScore)
    : summary.awayScore;

  let homeLineup: TeamLineup | undefined;
  let awayLineup: TeamLineup | undefined;
  if (lineupRes && lineupRes.ok) {
    const lj = await lineupRes.json();
    const list: Record<string, any>[] = Array.isArray(lj?.lineup)
      ? lj.lineup
      : [];
    if (list.length > 0) {
      const parseSide = (isHome: boolean, fallbackTeam: TeamProfile): TeamLineup => {
        const sidePlayers = list.filter((p) =>
          isHome
            ? String(p.strHome || '').toLowerCase() === 'yes' ||
              String(p.idTeam) === String(ev.idHomeTeam)
            : String(p.strHome || '').toLowerCase() === 'no' ||
              String(p.idTeam) === String(ev.idAwayTeam)
        );
        const starters: Player[] = sidePlayers
          .filter((p) => String(p.strSubstitute || '').toLowerCase() !== 'yes')
          .slice(0, 11)
          .map((p, idx) => ({
            id: `tsdb-p-${p.idLineup || idx}`,
            number: Number(p.intSquadNumber) || idx + 1,
            name: p.strPlayer || `Joueur ${idx + 1}`,
            role: mapRole(p.strPosition),
            goals: 0,
            yellowCards: 0,
            redCard: false,
          }));
        const bench: Player[] = sidePlayers
          .filter((p) => String(p.strSubstitute || '').toLowerCase() === 'yes')
          .map((p, idx) => ({
            id: `tsdb-b-${p.idLineup || idx}`,
            number: Number(p.intSquadNumber) || idx + 12,
            name: p.strPlayer || `Remp ${idx + 1}`,
            role: mapRole(p.strPosition),
            goals: 0,
            yellowCards: 0,
            redCard: false,
          }));
        if (starters.length < 7) return createDefaultLineupForTeam(fallbackTeam);
        return {
          formation: mapFormation(
            isHome ? ev.strHomeFormation : ev.strAwayFormation
          ),
          coach: `Coach ${fallbackTeam.code}`,
          starters,
          bench,
        };
      };
      homeLineup = parseSide(true, homeTeam);
      awayLineup = parseSide(false, awayTeam);
    }
  }

  const events: ApiDetectedEvent[] = [];
  const scorers: Scorer[] = [];
  if (timelineRes && timelineRes.ok) {
    const tj = await timelineRes.json();
    const tlist: Record<string, any>[] = Array.isArray(tj?.timeline)
      ? tj.timeline
      : [];
    tlist.forEach((item, idx) => {
      const team: 'home' | 'away' =
        String(item.strHome || '').toLowerCase() === 'yes' ? 'home' : 'away';
      const min = item.intTime ? `${item.intTime}'` : "1'";
      const rawType = String(item.strTimeline || '').toLowerCase();
      const rawDetail = String(item.strTimelineDetail || '').toLowerCase();
      const playerName = item.strPlayer || 'Joueur';
      const key = `tsdb-${item.idTimeline || idx}-${rawType}-${min}`;

      if (rawType.includes('goal')) {
        events.push({
          key,
          type: 'GOAL',
          team,
          minute: min,
          playerName,
          detail: item.strTimelineDetail,
        });
        scorers.push({
          id: `sc-${key}`,
          team,
          playerName,
          minute: min,
          type: rawDetail.includes('pen')
            ? 'penalty'
            : rawDetail.includes('own')
            ? 'own_goal'
            : 'goal',
        });
      } else if (rawType.includes('card')) {
        events.push({
          key,
          type: rawDetail.includes('red') ? 'RED_CARD' : 'YELLOW_CARD',
          team,
          minute: min,
          playerName,
        });
      } else if (rawType.includes('subst')) {
        events.push({
          key,
          type: 'SUBSTITUTION',
          team,
          minute: min,
          playerName,
          assistOrInName: item.strAssist || undefined,
        });
      }
    });
  }

  let standings: StandingRow[] | undefined;
  if (tableRes && tableRes.ok) {
    const stj = await tableRes.json();
    const rows: Record<string, any>[] = Array.isArray(stj?.table)
      ? stj.table
      : [];
    if (rows.length > 0) {
      standings = rows.slice(0, 10).map((r, idx) => ({
        id: `st-tsdb-${r.idTeam || idx}`,
        position: Number(r.intRank) || idx + 1,
        teamName: r.strTeam || `Équipe ${idx + 1}`,
        teamCode: makeCode(r.strTeam || 'EQP'),
        teamColor: idx < 2 ? '#14833B' : '#334155',
        logoUrl: r.strBadge || undefined,
        played: Number(r.intPlayed) || 0,
        won: Number(r.intWin) || 0,
        drawn: Number(r.intDraw) || 0,
        lost: Number(r.intLoss) || 0,
        goalDiff: Number(r.intGoalDifference) || 0,
        points: Number(r.intPoints) || 0,
      }));
    }
  }

  return {
    competitionName: (ev.strLeague || summary.leagueName).toUpperCase(),
    matchStage: ev.intRound ? `Journée ${ev.intRound}` : summary.round || 'Match Live',
    homeTeam,
    awayTeam,
    homeScore,
    awayScore,
    period: (() => {
      const st = String(ev.strStatus || '').toUpperCase();
      if (
        st === 'MATCH FINISHED' ||
        st === 'FT' ||
        st === 'AET' ||
        st === 'PEN' ||
        st.includes('FINISHED')
      ) {
        return 'Terminé';
      }
      if (st === 'HALFTIME' || st === 'HT') return 'Mi-temps';
      if (st === 'NOT STARTED' || st === 'NS' || st === '' || st === 'TBD') {
        return 'Avant-match';
      }
      if (st === '2H') return '2ème MT';
      return '1ère MT';
    })(),
    elapsedSeconds: 0,
    isClockRunning: false,
    scorers,
    homeLineup,
    awayLineup,
    standings,
    standingsTitle: `${(ev.strLeague || summary.leagueName).toUpperCase()} — CLASSEMENT`,
    events,
    radarActions: events.slice(-6).reverse().map((ev, i) => ({
      id: `ra-tsdb-${ev.key}-${i}`,
      minute: ev.minute,
      team: ev.team,
      eventType: ev.type === 'GOAL' ? 'goal' : 'dangerous_attack',
      label: ev.type === 'GOAL' ? 'BUT !' : 'ACTION CLÉ',
      playerName: ev.playerName,
      x: ev.team === 'home' ? 84 : 16,
      y: 48,
      x2: ev.type === 'GOAL' ? (ev.team === 'home' ? 98 : 2) : undefined,
      y2: ev.type === 'GOAL' ? 50 : undefined,
      timestamp: Date.now() - i * 1000,
    })),
  };
}

// ============================================================================
// API-FOOTBALL (v3.football.api-sports.io)
// ============================================================================

function mapApiFootballPeriod(statusShort?: string): MatchPeriod {
  switch (statusShort) {
    case '1H':
      return '1ère MT';
    case 'HT':
      return 'Mi-temps';
    case '2H':
      return '2ème MT';
    case 'ET':
    case 'BT':
      return 'Prolongations';
    case 'P':
      return 'Tirs au but';
    case 'FT':
    case 'AET':
    case 'PEN':
    case 'PST':
    case 'CANC':
    case 'ABD':
    case 'AWD':
    case 'WO':
      return 'Terminé';
    default:
      return 'Avant-match';
  }
}

async function apiFootballFetch(apiKey: string, path: string) {
  const res = await fetch(`https://v3.football.api-sports.io${path}`, {
    headers: {
      'x-apisports-key': apiKey.trim(),
    },
  });
  if (!res.ok) {
    throw new Error(`Erreur API-Football (${res.status})`);
  }
  const data = await res.json();
  if (data?.errors && Object.keys(data.errors).length > 0) {
    const firstErr = Object.values(data.errors)[0];
    throw new Error(String(firstErr || 'Clé API-Football invalide ou quota atteint.'));
  }
  return data;
}

export async function searchApiFootballMatches(
  apiKey: string,
  dateStr: string,
  liveOnly: boolean,
  query: string
): Promise<ApiMatchSummary[]> {
  if (!apiKey.trim()) {
    throw new Error('Veuillez coller votre clé gratuite API-Football.');
  }
  const endpoint = liveOnly
    ? '/fixtures?live=all'
    : `/fixtures?date=${encodeURIComponent(dateStr)}`;
  const json = await apiFootballFetch(apiKey, endpoint);
  const fixtures: Record<string, any>[] = Array.isArray(json?.response)
    ? json.response
    : [];

  const q = query.trim().toLowerCase();
  return fixtures
    .filter((f) => {
      if (!q) return true;
      return (
        String(f.teams?.home?.name || '').toLowerCase().includes(q) ||
        String(f.teams?.away?.name || '').toLowerCase().includes(q) ||
        String(f.league?.name || '').toLowerCase().includes(q) ||
        String(f.league?.country || '').toLowerCase().includes(q)
      );
    })
    .slice(0, 50)
    .map((f) => {
      const stShort = String(f.fixture?.status?.short || '');
      const isLive = ['1H', 'HT', '2H', 'ET', 'BT', 'P', 'LIVE'].includes(stShort);
      return {
        id: String(f.fixture?.id),
        provider: 'apifootball',
        leagueId: f.league?.id ? String(f.league.id) : undefined,
        leagueName: `${f.league?.name || 'Compétition'}${
          f.league?.country ? ` (${f.league.country})` : ''
        }`,
        season: f.league?.season ? String(f.league.season) : undefined,
        round: f.league?.round || undefined,
        date: f.fixture?.date || dateStr,
        isLive,
        isFinished: ['FT', 'AET', 'PEN'].includes(stShort),
        statusLabel: f.fixture?.status?.elapsed
          ? `${f.fixture.status.elapsed}' (${stShort})`
          : f.fixture?.status?.long || 'Programmé',
        elapsedMinutes: f.fixture?.status?.elapsed || 0,
        homeTeamId: f.teams?.home?.id ? String(f.teams.home.id) : undefined,
        awayTeamId: f.teams?.away?.id ? String(f.teams.away.id) : undefined,
        homeName: f.teams?.home?.name || 'Domicile',
        awayName: f.teams?.away?.name || 'Extérieur',
        homeLogo: f.teams?.home?.logo || undefined,
        awayLogo: f.teams?.away?.logo || undefined,
        homeScore: f.goals?.home ?? 0,
        awayScore: f.goals?.away ?? 0,
      };
    });
}

export async function fetchApiFootballFullMatch(
  apiKey: string,
  fixtureId: string,
  leagueId?: string,
  season?: string
): Promise<ApiImportedMatchData> {
  const [fixData, lineupsData, eventsData, standingsData, statsData] =
    await Promise.all([
      apiFootballFetch(apiKey, `/fixtures?id=${encodeURIComponent(fixtureId)}`),
      apiFootballFetch(
        apiKey,
        `/fixtures/lineups?fixture=${encodeURIComponent(fixtureId)}`
      ).catch(() => ({ response: [] })),
      apiFootballFetch(
        apiKey,
        `/fixtures/events?fixture=${encodeURIComponent(fixtureId)}`
      ).catch(() => ({ response: [] })),
      leagueId && season
        ? apiFootballFetch(
            apiKey,
            `/standings?league=${encodeURIComponent(
              leagueId
            )}&season=${encodeURIComponent(season)}`
          ).catch(() => ({ response: [] }))
        : Promise.resolve({ response: [] }),
      apiFootballFetch(
        apiKey,
        `/fixtures/statistics?fixture=${encodeURIComponent(fixtureId)}`
      ).catch(() => ({ response: [] })),
    ]);

  const f = fixData?.response?.[0];
  if (!f) throw new Error('Match introuvable sur API-Football.');

  const homeTeamId = String(f.teams?.home?.id || 'h');
  const awayTeamId = String(f.teams?.away?.id || 'a');
  const homeName = f.teams?.home?.name || 'Domicile';
  const awayName = f.teams?.away?.name || 'Extérieur';

  const homeTeam: TeamProfile = {
    id: `af-${homeTeamId}`,
    name: homeName,
    code: makeCode(homeName),
    category: 'custom',
    primaryColor: '#064E3B',
    secondaryColor: '#F59E0B',
    textColor: '#FFFFFF',
    logoUrl: f.teams?.home?.logo || undefined,
    flagStyle: 'club-solid',
  };

  const awayTeam: TeamProfile = {
    id: `af-${awayTeamId}`,
    name: awayName,
    code: makeCode(awayName),
    category: 'custom',
    primaryColor: '#DC2626',
    secondaryColor: '#F59E0B',
    textColor: '#FFFFFF',
    logoUrl: f.teams?.away?.logo || undefined,
    flagStyle: 'club-solid',
  };

  let homeLineup: TeamLineup | undefined;
  let awayLineup: TeamLineup | undefined;
  const lResp: Record<string, any>[] = Array.isArray(lineupsData?.response)
    ? lineupsData.response
    : [];
  for (const item of lResp) {
    const isHome = String(item.team?.id) === homeTeamId;
    const starters: Player[] = (item.startXI || []).map(
      (entry: Record<string, any>, idx: number) => ({
        id: `af-p-${entry.player?.id || idx}`,
        number: Number(entry.player?.number) || idx + 1,
        name: entry.player?.name || `Joueur ${idx + 1}`,
        role: mapRole(entry.player?.pos),
        goals: 0,
        yellowCards: 0,
        redCard: false,
      })
    );
    const bench: Player[] = (item.substitutes || []).map(
      (entry: Record<string, any>, idx: number) => ({
        id: `af-b-${entry.player?.id || idx}`,
        number: Number(entry.player?.number) || idx + 12,
        name: entry.player?.name || `Remp ${idx + 1}`,
        role: mapRole(entry.player?.pos),
        goals: 0,
        yellowCards: 0,
        redCard: false,
      })
    );
    const parsedLineup: TeamLineup = {
      formation: mapFormation(item.formation),
      coach: item.coach?.name || `Coach ${isHome ? homeTeam.code : awayTeam.code}`,
      starters: starters.length >= 11 ? starters.slice(0, 11) : starters,
      bench,
    };
    if (isHome) homeLineup = parsedLineup;
    else awayLineup = parsedLineup;
  }

  const events: ApiDetectedEvent[] = [];
  const scorers: Scorer[] = [];
  const eResp: Record<string, any>[] = Array.isArray(eventsData?.response)
    ? eventsData.response
    : [];
  eResp.forEach((ev, idx) => {
    const team: 'home' | 'away' =
      String(ev.team?.id) === homeTeamId ? 'home' : 'away';
    const elapsed = ev.time?.elapsed ?? 0;
    const extra = ev.time?.extra ? `+${ev.time.extra}` : '';
    const minute = `${elapsed}${extra}'`;
    const typeRaw = String(ev.type || '').toLowerCase();
    const detailRaw = String(ev.detail || '').toLowerCase();
    const playerName = ev.player?.name || 'Joueur';
    const key = `af-${fixtureId}-${idx}-${typeRaw}-${elapsed}-${playerName}`;

    if (typeRaw === 'goal' && !detailRaw.includes('missed')) {
      events.push({
        key,
        type: 'GOAL',
        team,
        minute,
        playerName,
        detail: ev.detail,
      });
      scorers.push({
        id: `sc-${key}`,
        team,
        playerName,
        minute,
        type: detailRaw.includes('penalty')
          ? 'penalty'
          : detailRaw.includes('own')
          ? 'own_goal'
          : 'goal',
      });
    } else if (typeRaw === 'card') {
      events.push({
        key,
        type: detailRaw.includes('red') ? 'RED_CARD' : 'YELLOW_CARD',
        team,
        minute,
        playerName,
        detail: ev.detail,
      });
    } else if (typeRaw === 'subst') {
      events.push({
        key,
        type: 'SUBSTITUTION',
        team,
        minute,
        playerName,
        assistOrInName: ev.assist?.name || undefined,
      });
    }
  });

  let standings: StandingRow[] | undefined;
  const tableRows: Record<string, any>[] =
    standingsData?.response?.[0]?.league?.standings?.[0] || [];
  if (Array.isArray(tableRows) && tableRows.length > 0) {
    standings = tableRows.slice(0, 10).map((r, idx) => ({
      id: `st-af-${r.team?.id || idx}`,
      position: Number(r.rank) || idx + 1,
      teamName: r.team?.name || `Équipe ${idx + 1}`,
      teamCode: makeCode(r.team?.name || 'EQP'),
      teamColor: idx < 4 ? '#14833B' : '#334155',
      logoUrl: r.team?.logo || undefined,
      played: Number(r.all?.played) || 0,
      won: Number(r.all?.win) || 0,
      drawn: Number(r.all?.draw) || 0,
      lost: Number(r.all?.lose) || 0,
      goalDiff: Number(r.goalsDiff) || 0,
      points: Number(r.points) || 0,
    }));
  }

  let radarStats: RadarMatchStats | undefined;
  const sResp: Record<string, any>[] = Array.isArray(statsData?.response)
    ? statsData.response
    : [];
  if (sResp.length >= 2) {
    const homeS =
      sResp.find((x) => String(x.team?.id) === homeTeamId) || sResp[0];
    const awayS =
      sResp.find((x) => String(x.team?.id) === awayTeamId) || sResp[1];
    const getStat = (obj: Record<string, any>, label: string): number => {
      const list: Record<string, any>[] = Array.isArray(obj?.statistics)
        ? obj.statistics
        : [];
      const found = list.find(
        (s) => String(s.type || '').toLowerCase() === label.toLowerCase()
      );
      if (!found || found.value == null) return 0;
      const num = parseFloat(String(found.value).replace('%', ''));
      return Number.isFinite(num) ? Math.round(num) : 0;
    };
    const hp = getStat(homeS, 'Ball Possession') || 50;
    const ap = getStat(awayS, 'Ball Possession') || Math.max(0, 100 - hp);
    radarStats = {
      homePossession: hp,
      awayPossession: ap,
      homeCorners: getStat(homeS, 'Corner Kicks'),
      awayCorners: getStat(awayS, 'Corner Kicks'),
      homeShots: getStat(homeS, 'Total Shots'),
      awayShots: getStat(awayS, 'Total Shots'),
      homeShotsOnTarget: getStat(homeS, 'Shots on Goal'),
      awayShotsOnTarget: getStat(awayS, 'Shots on Goal'),
      homeFouls: getStat(homeS, 'Fouls'),
      awayFouls: getStat(awayS, 'Fouls'),
      homeOffsides: getStat(homeS, 'Offsides'),
      awayOffsides: getStat(awayS, 'Offsides'),
    };
  }

  const stShort = String(f.fixture?.status?.short || '');
  const afElapsed = Number(f.fixture?.status?.elapsed) || 0;
  const afExtra = Number(f.fixture?.status?.extra) || 0;
  return {
    competitionName: String(f.league?.name || 'LIVE FOOTBALL').toUpperCase(),
    matchStage: f.league?.round || 'En direct',
    homeTeam,
    awayTeam,
    homeScore: f.goals?.home ?? 0,
    awayScore: f.goals?.away ?? 0,
    period: mapApiFootballPeriod(stShort),
    elapsedSeconds: (afElapsed + afExtra) * 60,
    stoppageMinutes: afExtra > 0 ? afExtra : 0,
    isClockRunning: ['1H', '2H', 'ET', 'LIVE'].includes(stShort),
    scorers,
    homeLineup,
    awayLineup,
    standings,
    standingsTitle: `${String(f.league?.name || 'CLASSEMENT').toUpperCase()}`,
    events,
    radarStats,
    radarActions: events.slice(-12).reverse().map((ev, i) => ({
      id: `ra-af-${ev.key}-${i}`,
      minute: ev.minute,
      team: ev.team,
      eventType:
        ev.type === 'GOAL'
          ? 'goal'
          : ev.type === 'SUBSTITUTION'
          ? 'possession'
          : 'foul',
      label:
        ev.type === 'GOAL'
          ? 'BUT !'
          : ev.type === 'SUBSTITUTION'
          ? 'REMPLACEMENT'
          : 'FAUTE / CARTON',
      playerName: ev.playerName,
      x:
        ev.team === 'home'
          ? ev.type === 'GOAL'
            ? 88
            : 62
          : ev.type === 'GOAL'
          ? 12
          : 38,
      y: 44 + ((i * 11) % 24) - 12,
      x2: ev.type === 'GOAL' ? (ev.team === 'home' ? 98 : 2) : undefined,
      y2: ev.type === 'GOAL' ? 50 : undefined,
      timestamp: Date.now() - i * 1000,
    })),
  };
}

export interface StandingsGroupResult {
  index: number;
  name: string;
  rows: StandingRow[];
}

export interface LeagueStandingsResult {
  leagueSlug: string;
  title: string;
  rows: StandingRow[];
  groups: StandingsGroupResult[];
  activeGroupIndex: number;
}

/**
 * Fetch real live standings directly for any ESPN league slug (supports multi-group competitions like CAN / UCL).
 */
export async function fetchEspnLeagueStandings(
  leagueSlug: string,
  groupIndex = 0,
  maxRows?: number
): Promise<LeagueStandingsResult> {
  const cleanSlug = leagueSlug && leagueSlug !== 'all' ? leagueSlug : 'fra.1';
  const preset =
    ESPN_STANDINGS_PRESETS.find((p) => p.slug === cleanSlug) ||
    ESPN_LEAGUE_PRESETS.find((p) => p.slug === cleanSlug);
  const presetLabel = preset?.label || cleanSlug;

  const res = await fetch(
    `https://site.api.espn.com/apis/v2/sports/soccer/${encodeURIComponent(
      cleanSlug
    )}/standings`
  );
  if (!res.ok) {
    throw new Error(`Classement ESPN indisponible (${res.status})`);
  }
  const stJson = await res.json();
  const children: Record<string, any>[] = Array.isArray(stJson?.children)
    ? stJson.children
    : [];

  const groups: StandingsGroupResult[] = [];
  if (children.length > 0) {
    children.forEach((child, idx) => {
      const entries = child?.standings?.entries;
      if (Array.isArray(entries) && entries.length > 0) {
        groups.push({
          index: idx,
          name: String(child.name || child.abbreviation || `Groupe ${idx + 1}`),
          rows: parseEspnStandingsEntries(entries),
        });
      }
    });
  } else if (Array.isArray(stJson?.standings?.entries)) {
    groups.push({
      index: 0,
      name: String(stJson?.name || presetLabel),
      rows: parseEspnStandingsEntries(stJson.standings.entries),
    });
  }

  const safeIdx =
    groups.length > 0
      ? Math.max(0, Math.min(groups.length - 1, groupIndex))
      : 0;
  const activeGroup = groups[safeIdx];
  const allRows = activeGroup?.rows || [];
  const rows =
    typeof maxRows === 'number' && maxRows > 0
      ? allRows.slice(0, maxRows)
      : allRows;

  const baseLeagueTitle = String(stJson?.name || presetLabel).toUpperCase();
  const title =
    groups.length > 1 && activeGroup?.name
      ? `${baseLeagueTitle} — ${activeGroup.name.toUpperCase()}`
      : baseLeagueTitle;

  return {
    leagueSlug: cleanSlug,
    title,
    rows,
    groups,
    activeGroupIndex: safeIdx,
  };
}


