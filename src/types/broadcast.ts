export type TeamCategory = 'africa' | 'world' | 'clubs' | 'custom';

export type FlagStyle =
  | 'vertical-3'
  | 'horizontal-3'
  | 'vertical-2'
  | 'horizontal-2'
  | 'star-center'
  | 'cross'
  | 'diagonal'
  | 'club-stripes'
  | 'club-sash'
  | 'club-solid';

export interface TeamProfile {
  id: string;
  name: string;
  code: string;
  category: TeamCategory;
  primaryColor: string;
  secondaryColor: string;
  textColor: string;
  flagColors?: string[];
  flagStyle?: FlagStyle;
  logoUrl?: string;
  coach?: string;
}

export type MatchPeriod =
  | 'Avant-match'
  | '1ère MT'
  | 'Mi-temps'
  | '2ème MT'
  | 'Prolongations'
  | 'Tirs au but'
  | 'Terminé';

export interface Scorer {
  id: string;
  team: 'home' | 'away';
  playerName: string;
  minute: string;
  type: 'goal' | 'penalty' | 'own_goal';
}

export type FormationName =
  | '4-3-3'
  | '4-2-3-1'
  | '4-4-2'
  | '3-5-2'
  | '3-4-3'
  | '5-3-2';

export type PlayerRole = 'GK' | 'DEF' | 'MID' | 'FWD';

export interface Player {
  id: string;
  number: number;
  name: string;
  role: PlayerRole;
  goals: number;
  yellowCards: number;
  redCard: boolean;
  subbedInMinute?: string;
  subbedOutMinute?: string;
}

export type LineupSource = 'official' | 'probable' | 'custom';

export interface TeamLineup {
  formation: FormationName;
  coach: string;
  starters: Player[];
  bench: Player[];
  source?: LineupSource;
}

export type RadarEventType =
  | 'none'
  | 'dangerous_attack'
  | 'possession'
  | 'shot_on_target'
  | 'shot_off_target'
  | 'shot_blocked'
  | 'save'
  | 'goal'
  | 'corner'
  | 'free_kick'
  | 'foul'
  | 'offside'
  | 'goal_kick';

export interface RadarMatchStats {
  homePossession: number;
  awayPossession: number;
  homeCorners: number;
  awayCorners: number;
  homeShots: number;
  awayShots: number;
  homeShotsOnTarget: number;
  awayShotsOnTarget: number;
  homeFouls: number;
  awayFouls: number;
  homeOffsides: number;
  awayOffsides: number;
}

export interface RadarAction {
  id: string;
  minute: string;
  team: 'home' | 'away';
  eventType: RadarEventType;
  label: string;
  detail?: string;
  playerName?: string;
  x: number;
  y: number;
  x2?: number;
  y2?: number;
  timestamp: number;
}

export type RadarDisplayMode = 'hybrid' | 'possession_zone' | 'ball';

export interface RadarState {
  ballX: number; // 0 to 100
  ballY: number; // 0 to 100
  prevX: number;
  prevY: number;
  targetX?: number;
  targetY?: number;
  activeEvent: RadarEventType;
  activeTeam: 'home' | 'away';
  actionLabel?: string;
  actionDetail?: string;
  playerName?: string;
  minute?: string;
  lastActionId?: string;
  autoSyncRadar: boolean;
  showStats: boolean;
  displayMode?: RadarDisplayMode;
  showBall?: boolean;
  stats: RadarMatchStats;
  recentActions: RadarAction[];
  updatedAt: number;
}

export interface StandingRow {
  id: string;
  position: number;
  teamName: string;
  teamCode: string;
  teamColor: string;
  logoUrl?: string;
  played: number;
  won: number;
  drawn: number;
  lost: number;
  goalDiff: number;
  points: number;
}

export type AnchorPosition =
  | 'top-left'
  | 'top-center'
  | 'top-right'
  | 'center-left'
  | 'center'
  | 'center-right'
  | 'bottom-left'
  | 'bottom-center'
  | 'bottom-right';

export type ModuleId =
  | 'scoreboard'
  | 'radar'
  | 'lineups'
  | 'standings'
  | 'multiplex'
  | 'liveWidget'
  | 'ticker'
  | 'pauseScreen';

export interface ModuleLayout {
  visible: boolean;
  scale: number; // 50 to 150
  anchor: AnchorPosition;
  offsetX: number; // -400 to 400
  offsetY: number; // -400 to 400
}

export type CustomCardAccent = 'gold' | 'emerald' | 'red' | 'carbon';

export interface CustomCard {
  id: string;
  title: string;
  body: string;
  accent: CustomCardAccent;
  visible: boolean;
  scale: number;
  anchor: AnchorPosition;
  offsetX: number;
  offsetY: number;
}

export interface SceneItemLayout {
  visible: boolean;
  scale: number;
  anchor: AnchorPosition;
  offsetX: number;
  offsetY: number;
}

export interface BroadcastScene {
  id: string;
  name: string;
  modules: Record<ModuleId, ModuleLayout>;
  layoutsByOrientation: {
    landscape: Record<ModuleId, ModuleLayout>;
    portrait: Record<ModuleId, ModuleLayout>;
  };
  extraWindowsLayout: Record<string, SceneItemLayout>;
  customCardsLayout: Record<string, SceneItemLayout>;
}

export type ExtraWindowKind =
  | 'scoreboard'
  | 'radar'
  | 'standings'
  | 'multiplex'
  | 'lineups'
  | 'note';

export interface ExtraOverlayWindow {
  id: string;
  kind: ExtraWindowKind;
  title: string;
  visible: boolean;
  scale: number; // 50 to 150
  anchor: AnchorPosition;
  offsetX: number; // -400 to 400
  offsetY: number; // -400 to 400
  accentColor?: string;
  surfaceOpacity?: number; // 65 to 100

  // Real-time live sync metadata (optional)
  connectedFixtureId?: string;
  connectedLeagueSlug?: string;
  connectedLabel?: string;
  autoSync?: boolean;
  lastSyncedAt?: number;

  // Match payload (scoreboard / radar / lineups)
  competitionName?: string;
  matchStage?: string;
  kickoffIso?: string;
  homeTeam?: TeamProfile;
  awayTeam?: TeamProfile;
  homeScore?: number;
  awayScore?: number;
  homePenalties?: number;
  awayPenalties?: number;
  period?: MatchPeriod;
  addedTime?: number;
  clockRunning?: boolean;
  clockBaseSeconds?: number;
  clockStartedAt?: number | null;
  showScorers?: boolean;
  scorers?: Scorer[];

  // Radar payload
  radar?: RadarState;

  // Lineups payload
  lineups?: {
    home: TeamLineup;
    away: TeamLineup;
    portraitTeam: 'home' | 'away';
    autoSwitchEnabled: boolean;
    autoSwitchSeconds: number;
  };

  // Standings payload
  standingsTitle?: string;
  standings?: StandingRow[];

  // Multiplex payload
  multiplex?: MultiplexConfig;

  // Custom free note / stat highlight payload
  noteBadge?: string;
  noteValue?: string;
  noteBody?: string;
}

export type BroadcastThemePresetId =
  | 'afrique'
  | 'champions'
  | 'classique'
  | 'premier'
  | 'prestige'
  | 'custom';

export type ThemePatternStyle = 'bogolan' | 'carbon' | 'none';
export type ThemeCornerStyle = 'sharp' | 'broadcast' | 'rounded';

export interface BroadcastThemeConfig {
  presetId: BroadcastThemePresetId;
  primaryColor: string;
  accentColor: string;
  liveColor: string;
  surfaceColor: string;
  surfaceOpacity: number; // 65 to 100
  pattern: ThemePatternStyle;
  cornerStyle: ThemeCornerStyle;
  showRibbon: boolean;
}

export interface MultiplexMatchItem {
  id: string;
  fixtureId?: string;
  leagueSlug?: string;
  leagueName: string;
  homeName: string;
  homeCode: string;
  homeLogo?: string;
  homeColor: string;
  awayName: string;
  awayCode: string;
  awayLogo?: string;
  awayColor: string;
  homeScore: number;
  awayScore: number;
  statusLabel: string;
  isLive: boolean;
  isFinished: boolean;
  kickoffTime?: string;
}

export interface MultiplexConfig {
  title: string;
  displayMode: 'list' | 'carousel';
  carouselSeconds: number;
  autoSync: boolean;
  matches: MultiplexMatchItem[];
  lastSyncedAt?: number;
}

export type LiveWidgetMode = 'poll' | 'countdown' | 'socials';

export interface PollOption {
  id: string;
  label: string;
  votes: number;
  color: string;
}

export interface LiveWidgetConfig {
  mode: LiveWidgetMode;
  pollTitle: string;
  pollQuestion: string;
  pollOptions: PollOption[];
  countdownTitle: string;
  countdownSubtitle: string;
  countdownTargetIso?: string;
  socialsTitle: string;
  tiktokHandle: string;
  youtubeHandle: string;
  instagramHandle: string;
  goalLabel: string;
  goalCurrent: number;
  goalTarget: number;
}

export type AlertType =
  | 'GOAL'
  | 'RED_CARD'
  | 'YELLOW_CARD'
  | 'VAR'
  | 'GOAL_DISALLOWED'
  | 'PENALTY'
  | 'KICKOFF'
  | 'HALFTIME'
  | 'FULLTIME'
  | 'SUBSTITUTION';

export interface BroadcastAlert {
  id: string;
  type: AlertType;
  team?: 'home' | 'away';
  title: string;
  subtitle?: string;
  playerName?: string;
  playerOut?: string;
  playerIn?: string;
  minute?: string;
  homeScore?: number;
  awayScore?: number;
  accentColor?: string;
  secondaryColor?: string;
  createdAt: number;
  durationMs: number;
}

export interface PauseScreenConfig {
  badgeText: string;
  title: string;
  subtitle: string;
  channelName: string;
  showMatchup: boolean;
  footerNote: string;
}

export type SportsApiProvider = 'espn' | 'thesportsdb' | 'apifootball';

export interface ApiSyncConfig {
  provider: SportsApiProvider;
  theSportsDbKey: string;
  apiFootballKey: string;
  connectedFixtureId?: string;
  connectedLeagueSlug?: string;
  connectedFixtureLabel?: string;
  autoSyncEnabled: boolean;
  syncIntervalSeconds: number;
  syncScoreAndClock: boolean;
  syncLineups: boolean;
  syncStandings: boolean;
  syncRadar: boolean;
  syncAlerts: boolean;
  lastSyncedAt?: number;
  processedEventKeys: string[];
}

export type SoundActionId =
  | 'goal'
  | 'foul'
  | 'corner'
  | 'shot_on_target'
  | 'yellow_card'
  | 'red_card'
  | 'offside'
  | 'var'
  | 'penalty'
  | 'kickoff'
  | 'substitution';

export type SoundOutputTarget = 'both' | 'overlay' | 'admin';

export interface SoundActionConfig {
  enabled: boolean;
  volume: number; // 0 to 100
  preset: string; // built-in preset id or 'custom'
  customUrl?: string; // server /api/sounds/... URL or data URL
  customFileName?: string;
}

export interface CustomSoundPad {
  id: string;
  name: string;
  color: 'gold' | 'emerald' | 'red' | 'blue';
  volume: number; // 0 to 100
  audioUrl: string;
  fileName: string;
  createdAt: number;
}

export interface SoundSettings {
  masterEnabled: boolean;
  masterVolume: number; // 0 to 100
  outputTarget: SoundOutputTarget;
  actions: Record<SoundActionId, SoundActionConfig>;
  customSounds: CustomSoundPad[];
}

export interface LastSoundEvent {
  id: string;
  action?: SoundActionId;
  customSoundId?: string;
  triggeredAt: number;
}

export type OverlayOrientation = 'landscape' | 'portrait';

export interface BroadcastState {
  version: number;
  updatedAt: number;
  orientation: OverlayOrientation;
  chromaKeyEnabled: boolean;
  competitionName: string;
  matchStage: string;
  kickoffIso?: string;

  theme: BroadcastThemeConfig;

  homeTeam: TeamProfile;
  awayTeam: TeamProfile;
  customTeams: TeamProfile[];

  homeScore: number;
  awayScore: number;
  homePenalties: number;
  awayPenalties: number;
  period: MatchPeriod;
  addedTime: number; // 0 to 15

  clockRunning: boolean;
  clockBaseSeconds: number;
  clockStartedAt: number | null;

  showScorers: boolean;
  scorers: Scorer[];

  lineups: {
    home: TeamLineup;
    away: TeamLineup;
    portraitTeam: 'home' | 'away';
    autoSwitchEnabled: boolean;
    autoSwitchSeconds: number;
  };

  radar: RadarState;

  standingsTitle: string;
  standings: StandingRow[];
  standingsLeagueSlug?: string;
  standingsGroupIndex?: number;
  standingsMaxRows?: number;
  standingsAutoSync?: boolean;
  standingsLastSyncedAt?: number;

  multiplex: MultiplexConfig;
  liveWidget: LiveWidgetConfig;

  tickerLabel: string;
  tickerSpeed: number; // seconds per cycle
  tickerMessages: string[];

  pauseScreen: PauseScreenConfig;

  modules: Record<ModuleId, ModuleLayout>;
  layoutsByOrientation: {
    landscape: Record<ModuleId, ModuleLayout>;
    portrait: Record<ModuleId, ModuleLayout>;
  };
  customCards: CustomCard[];
  extraWindows: ExtraOverlayWindow[];

  scenes: BroadcastScene[];
  activeSceneId: string;

  activeAlert: BroadcastAlert | null;

  soundSettings: SoundSettings;
  lastSoundEvent: LastSoundEvent | null;

  apiSync: ApiSyncConfig;
}

export interface SavedBroadcastProfile {
  id: string;
  name: string;
  savedAt: number;
  state: BroadcastState;
}
