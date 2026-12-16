import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Check,
  Copy,
  ExternalLink,
  FolderArchive,
  Layers,
  LayoutGrid,
  ListOrdered,
  Maximize2,
  Monitor,
  Move,
  Palette,
  Radar,
  RefreshCw,
  Smartphone,
  Trophy,
  Tv,
  Users,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { createDefaultLineupForTeam } from '../../data/teams';
import {
  getDefaultModuleLayouts,
  reconcileSyncedClock,
} from '../../hooks/useBroadcastSync';
import { unlockBroadcastAudio } from '../../services/soundEngine';
import {
  ApiMatchSummary,
  fetchApiFootballFullMatch,
  fetchEspnFullMatch,
  fetchEspnLeagueStandings,
  fetchTheSportsDbFullMatch,
  refreshMultiplexMatches,
  StandingsGroupResult,
} from '../../services/sportsApi';
import {
  BroadcastAlert,
  BroadcastState,
  OverlayOrientation,
  RadarAction,
  RadarEventType,
  SoundActionId,
  TeamProfile,
} from '../../types/broadcast';
import {
  getTargetKey,
  OverlayCanvas,
  OverlayEditTarget,
} from '../overlay/OverlayView';
import { ApiSyncTab } from './ApiSyncTab';
import { ExtraWindowsTab } from './ExtraWindowsTab';
import { LayoutModulesTab } from './LayoutModulesTab';
import { LineupsTab } from './LineupsTab';
import { MatchControlTab } from './MatchControlTab';
import { MultiplexWidgetsTab } from './MultiplexWidgetsTab';
import { ProfilesModal } from './ProfilesModal';
import { RadarTab } from './RadarTab';
import { SceneBar } from './SceneBar';
import { SoundsTab } from './SoundsTab';
import { StandingsTickerTab } from './StandingsTickerTab';
import { TeamSelectorModal } from './TeamSelectorModal';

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

type AdminSection =
  | 'api'
  | 'match'
  | 'lineups'
  | 'radar'
  | 'multiplex'
  | 'windows'
  | 'layout'
  | 'standings'
  | 'sounds';

// Logical broadcast preparation & live operation sequence
const NAV_ITEMS: {
  id: AdminSection;
  label: string;
  icon: React.FC<{ className?: string }>;
}[] = [
  { id: 'api', label: '1. Matchs & Sync Live', icon: RefreshCw },
  { id: 'match', label: '2. Régie Match', icon: Trophy },
  { id: 'lineups', label: '3. Compositions', icon: Users },
  { id: 'radar', label: '4. Radar 2D', icon: Radar },
  { id: 'multiplex', label: '5. Multiplex & Widgets', icon: Tv },
  { id: 'windows', label: '6. Fenêtres + (Multi)', icon: Layers },
  { id: 'layout', label: '7. Thèmes & Mise en page', icon: Palette },
  { id: 'standings', label: '8. Classement & News', icon: ListOrdered },
  { id: 'sounds', label: '9. Sons & Effets', icon: Volume2 },
];

interface AdminViewProps {
  state: BroadcastState;
  roomId: string;
  serverConnected: boolean;
  overlayClients: number;
  updateState: (updater: (prev: BroadcastState) => BroadcastState) => void;
  replaceState: (next: BroadcastState) => void;
  triggerAlert: (
    alert: Omit<BroadcastAlert, 'id' | 'createdAt' | 'durationMs'>
  ) => void;
  clearAlert: () => void;
  triggerSound: (action: SoundActionId, forcePlay?: boolean) => void;
  triggerCustomSound: (padId: string, forcePlay?: boolean) => void;
  forcePushState: () => void;
  onOpenDirectOverlay: () => void;
}

export const AdminView: React.FC<AdminViewProps> = ({
  state,
  roomId,
  serverConnected,
  overlayClients,
  updateState,
  replaceState,
  triggerAlert,
  clearAlert,
  triggerSound,
  triggerCustomSound,
  forcePushState,
  onOpenDirectOverlay,
}) => {
  const [activeTab, setActiveTab] = useState<AdminSection>('api');
  const [teamModalSide, setTeamModalSide] = useState<'home' | 'away' | null>(null);
  const [profilesOpen, setProfilesOpen] = useState(false);
  const [copiedKey, setCopiedKey] = useState<'sync' | 'obs' | 'tiktok' | null>(
    null
  );
  const [isSyncingNow, setIsSyncingNow] = useState(false);
  const [isSyncingStandings, setIsSyncingStandings] = useState(false);
  const [isRefreshingMultiplex, setIsRefreshingMultiplex] = useState(false);
  const [syncingWindowIds, setSyncingWindowIds] = useState<
    Record<string, boolean>
  >({});
  const [syncLog, setSyncLog] = useState<string[]>([]);
  const [editPreviewMode, setEditPreviewMode] = useState(true);
  const [selectedTargetKey, setSelectedTargetKey] = useState<string | null>(null);
  const [customPublicOrigin, setCustomPublicOrigin] = useState<string>(() => {
    try {
      return localStorage.getItem('afrofoot_public_base_url') || '';
    } catch {
      return '';
    }
  });

  const stateRef = useRef(state);
  stateRef.current = state;
  const syncInFlightRef = useRef(false);
  const multiplexInFlightRef = useRef(false);
  const lastStandingsFetchAtRef = useRef<number>(0);
  const actionReplayTimersRef = useRef<number[]>([]);

  const clearReplayTimers = useCallback(() => {
    actionReplayTimersRef.current.forEach((id) => window.clearTimeout(id));
    actionReplayTimersRef.current = [];
  }, []);

  useEffect(() => clearReplayTimers, [clearReplayTimers]);

  // Direct drag & resize handlers for Retour Antenne preview
  const handleMovePreviewTarget = useCallback(
    (target: OverlayEditTarget, offsetX: number, offsetY: number) => {
      updateState((prev) => {
        if (target.kind === 'module') {
          return {
            ...prev,
            modules: {
              ...prev.modules,
              [target.id]: { ...prev.modules[target.id], offsetX, offsetY },
            },
          };
        }
        if (target.kind === 'extra') {
          return {
            ...prev,
            extraWindows: (prev.extraWindows || []).map((w) =>
              w.id === target.id ? { ...w, offsetX, offsetY } : w
            ),
          };
        }
        return {
          ...prev,
          customCards: prev.customCards.map((c) =>
            c.id === target.id ? { ...c, offsetX, offsetY } : c
          ),
        };
      });
    },
    [updateState]
  );

  const handleResizePreviewTarget = useCallback(
    (target: OverlayEditTarget, scale: number) => {
      updateState((prev) => {
        if (target.kind === 'module') {
          return {
            ...prev,
            modules: {
              ...prev.modules,
              [target.id]: { ...prev.modules[target.id], scale },
            },
          };
        }
        if (target.kind === 'extra') {
          return {
            ...prev,
            extraWindows: (prev.extraWindows || []).map((w) =>
              w.id === target.id ? { ...w, scale } : w
            ),
          };
        }
        return {
          ...prev,
          customCards: prev.customCards.map((c) =>
            c.id === target.id ? { ...c, scale } : c
          ),
        };
      });
    },
    [updateState]
  );

  const handleResetPreviewTarget = useCallback(
    (target: OverlayEditTarget) => {
      updateState((prev) => {
        if (target.kind === 'module') {
          const def = getDefaultModuleLayouts(prev.orientation)[target.id];
          return {
            ...prev,
            modules: {
              ...prev.modules,
              [target.id]: {
                ...def,
                visible: prev.modules[target.id].visible,
              },
            },
          };
        }
        if (target.kind === 'extra') {
          return {
            ...prev,
            extraWindows: (prev.extraWindows || []).map((w) =>
              w.id === target.id
                ? { ...w, offsetX: 0, offsetY: 0, scale: 92 }
                : w
            ),
          };
        }
        return {
          ...prev,
          customCards: prev.customCards.map((c) =>
            c.id === target.id ? { ...c, offsetX: 0, offsetY: 0, scale: 100 } : c
          ),
        };
      });
    },
    [updateState]
  );

  const handleHidePreviewTarget = useCallback(
    (target: OverlayEditTarget) => {
      setSelectedTargetKey(null);
      updateState((prev) => {
        if (target.kind === 'module') {
          return {
            ...prev,
            modules: {
              ...prev.modules,
              [target.id]: { ...prev.modules[target.id], visible: false },
            },
          };
        }
        if (target.kind === 'extra') {
          return {
            ...prev,
            extraWindows: (prev.extraWindows || []).map((w) =>
              w.id === target.id ? { ...w, visible: false } : w
            ),
          };
        }
        return {
          ...prev,
          customCards: prev.customCards.map((c) =>
            c.id === target.id ? { ...c, visible: false } : c
          ),
        };
      });
    },
    [updateState]
  );

  const isPrivateDevPreview =
    typeof window !== 'undefined' &&
    window.location.hostname.startsWith('ais-dev-');

  const cleanedCustomOrigin = customPublicOrigin.trim().replace(/\/+$/, '');
  const baseOrigin = cleanedCustomOrigin
    ? cleanedCustomOrigin
    : typeof window !== 'undefined'
    ? `${window.location.origin}${window.location.pathname}`
    : '';
  const roomQuery = roomId && roomId !== 'live' ? `&room=${encodeURIComponent(roomId)}` : '';
  const overlayUrlSync = `${baseOrigin}?view=overlay${roomQuery}`;
  const overlayUrlObs169 = `${baseOrigin}?view=overlay&format=landscape${roomQuery}`;
  const overlayUrlTiktok916 = `${baseOrigin}?view=overlay&format=portrait${roomQuery}`;

  const handleSavePublicOrigin = (val: string) => {
    setCustomPublicOrigin(val);
    try {
      if (val.trim()) {
        localStorage.setItem('afrofoot_public_base_url', val.trim());
      } else {
        localStorage.removeItem('afrofoot_public_base_url');
      }
    } catch {
      // ignore storage errors
    }
  };

  const handleOpenChromaDirectOverlay = () => {
    updateState((prev) => ({
      ...prev,
      chromaKeyEnabled: true,
    }));
    onOpenDirectOverlay();
  };

  const handleCopyUrl = async (key: 'sync' | 'obs' | 'tiktok', url: string) => {
    forcePushState();
    try {
      await navigator.clipboard.writeText(url);
      setCopiedKey(key);
      window.setTimeout(() => setCopiedKey(null), 2000);
    } catch {
      // Fallback ignored in restricted frames
    }
  };

  const handleSwitchOrientation = (nextOrientation: OverlayOrientation) => {
    if (nextOrientation === state.orientation) return;
    updateState((prev) => {
      const targetSaved =
        prev.layoutsByOrientation?.[nextOrientation] ||
        getDefaultModuleLayouts(nextOrientation);
      const nextModules = { ...targetSaved };
      (Object.keys(nextModules) as (keyof typeof nextModules)[]).forEach(
        (key) => {
          nextModules[key] = {
            ...nextModules[key],
            visible: prev.modules[key].visible,
          };
        }
      );
      return {
        ...prev,
        orientation: nextOrientation,
        modules: nextModules,
      };
    });
  };

  const handleSelectTeam = (team: TeamProfile, loadDefaultLineup: boolean) => {
    if (!teamModalSide) return;
    updateState((prev) => ({
      ...prev,
      [teamModalSide === 'home' ? 'homeTeam' : 'awayTeam']: team,
      lineups: loadDefaultLineup
        ? {
            ...prev.lineups,
            [teamModalSide]: createDefaultLineupForTeam(team),
          }
        : prev.lineups,
      radar: {
        ...prev.radar,
        activeEvent: 'possession',
        actionLabel: 'JEU EN COURS',
        actionDetail: undefined,
        playerName: undefined,
        minute: undefined,
        lastActionId: undefined,
        targetX: undefined,
        targetY: undefined,
        recentActions: [],
        updatedAt: Date.now(),
      },
    }));
  };

  const handleSaveCustomTeam = (team: TeamProfile, applyToSide: boolean) => {
    updateState((prev) => {
      const existsIdx = prev.customTeams.findIndex((t) => t.id === team.id);
      const nextCustom =
        existsIdx >= 0
          ? prev.customTeams.map((t, i) => (i === existsIdx ? team : t))
          : [team, ...prev.customTeams];

      const sidePatch =
        applyToSide && teamModalSide
          ? { [teamModalSide === 'home' ? 'homeTeam' : 'awayTeam']: team }
          : {};

      return {
        ...prev,
        ...sidePatch,
        customTeams: nextCustom,
      };
    });
  };

  // Smart Live API Sync Handler (monotonic clock without 90' loops, no-op diff guard, gated secondary fetches)
  const performLiveSync = useCallback(
    async (forceRadarOverride = false) => {
      const current = stateRef.current;
      const { apiSync } = current;
      if (!apiSync.connectedFixtureId) return;
      if (syncInFlightRef.current) return;

      syncInFlightRef.current = true;
      setIsSyncingNow(true);
      const nowMs = Date.now();
      const stamp = new Date(nowMs).toLocaleTimeString('fr-FR', {
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
      });

      const doScore = apiSync.syncScoreAndClock ?? true;
      const doLineups = apiSync.syncLineups ?? true;
      const doStandings = apiSync.syncStandings ?? true;
      const doRadar =
        forceRadarOverride ||
        ((apiSync.syncRadar ?? true) && current.radar.autoSyncRadar);
      const doAlerts = apiSync.syncAlerts ?? true;

      // Only request standings endpoint on manual force or every 60s (avoids redundant HTTP calls every 5s)
      const shouldFetchStandings =
        doStandings &&
        (forceRadarOverride || nowMs - lastStandingsFetchAtRef.current >= 60_000);

      try {
        const data =
          apiSync.provider === 'espn'
            ? await fetchEspnFullMatch(
                apiSync.connectedFixtureId,
                apiSync.connectedLeagueSlug,
                {
                  includeStandings: shouldFetchStandings,
                  includeProbableLineups: false,
                }
              )
            : apiSync.provider === 'apifootball'
            ? await fetchApiFootballFullMatch(
                apiSync.apiFootballKey,
                apiSync.connectedFixtureId
              )
            : await fetchTheSportsDbFullMatch(apiSync.theSportsDbKey, {
                id: apiSync.connectedFixtureId,
                provider: 'thesportsdb',
                leagueName: current.competitionName,
                date: new Date().toISOString().slice(0, 10),
                statusLabel: 'Live',
                homeName: current.homeTeam.name,
                awayName: current.awayTeam.name,
                homeScore: current.homeScore,
                awayScore: current.awayScore,
              });

        if (shouldFetchStandings) {
          lastStandingsFetchAtRef.current = nowMs;
        }

        const known = new Set(apiSync.processedEventKeys);
        const newEvents = data.events.filter((ev) => !known.has(ev.key));

        const prevPeriod = current.period;
        const isFinishedNow = data.period === 'Terminé';
        const isPreMatchNow = data.period === 'Avant-match';
        const isHalftimeNow = data.period === 'Mi-temps';
        const isStoppedPhase =
          isFinishedNow || isPreMatchNow || isHalftimeNow;

        // Reconcile clock monotonically — NEVER resets local seconds or loops at 90:00!
        const clockRes = doScore
          ? reconcileSyncedClock(
              {
                period: current.period,
                clockBaseSeconds: current.clockBaseSeconds,
                clockRunning: current.clockRunning,
                clockStartedAt: current.clockStartedAt,
                addedTime: current.addedTime,
              },
              {
                period: data.period,
                elapsedSeconds: data.elapsedSeconds,
                isClockRunning: data.isClockRunning,
                stoppageMinutes: data.stoppageMinutes,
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

        const latestRadar = isStoppedPhase ? undefined : data.radarActions?.[0];
        const prevStats = current.radar.stats;
        const minuteStr =
          data.stoppageMinutes && data.stoppageMinutes > 0
            ? `${Math.max(45, Math.floor((data.elapsedSeconds - data.stoppageMinutes * 60) / 60))}+${data.stoppageMinutes}'`
            : data.elapsedSeconds > 0
            ? `${Math.max(1, Math.floor(data.elapsedSeconds / 60))}'`
            : current.radar.minute || "1'";

        // Detect live stat-delta events ONLY while play is actually live
        let statDeltaAction: RadarAction | undefined;
        if (doRadar && !isStoppedPhase && data.radarStats) {
          const ns = data.radarStats;
          const makeDelta = (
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

          if (ns.homeCorners > prevStats.homeCorners) {
            statDeltaAction = makeDelta('home', 'corner', 'CORNER', 96, 8, 88, 50);
          } else if (ns.awayCorners > prevStats.awayCorners) {
            statDeltaAction = makeDelta('away', 'corner', 'CORNER', 4, 92, 12, 50);
          } else if (ns.homeShotsOnTarget > prevStats.homeShotsOnTarget) {
            statDeltaAction = makeDelta(
              'home',
              'shot_on_target',
              'TIR CADRÉ',
              86,
              46,
              98,
              50
            );
          } else if (ns.awayShotsOnTarget > prevStats.awayShotsOnTarget) {
            statDeltaAction = makeDelta(
              'away',
              'shot_on_target',
              'TIR CADRÉ',
              14,
              54,
              2,
              50
            );
          } else if (ns.homeShots > prevStats.homeShots) {
            statDeltaAction = makeDelta(
              'home',
              'shot_off_target',
              'TIR',
              82,
              36,
              97,
              30
            );
          } else if (ns.awayShots > prevStats.awayShots) {
            statDeltaAction = makeDelta(
              'away',
              'shot_off_target',
              'TIR',
              18,
              64,
              3,
              70
            );
          } else if (ns.homeOffsides > prevStats.homeOffsides) {
            statDeltaAction = makeDelta('home', 'offside', 'HORS-JEU', 78, 54);
          } else if (ns.awayOffsides > prevStats.awayOffsides) {
            statDeltaAction = makeDelta('away', 'offside', 'HORS-JEU', 22, 46);
          } else if (ns.homeFouls > prevStats.homeFouls) {
            statDeltaAction = makeDelta('away', 'free_kick', 'COUP FRANC', 34, 48);
          } else if (ns.awayFouls > prevStats.awayFouls) {
            statDeltaAction = makeDelta('home', 'free_kick', 'COUP FRANC', 66, 52);
          } else if (
            ns.homePossession !== prevStats.homePossession &&
            Math.abs(ns.homePossession - prevStats.homePossession) >= 1
          ) {
            const gainingHome = ns.homePossession > prevStats.homePossession;
            statDeltaAction = makeDelta(
              gainingHome ? 'home' : 'away',
              'possession',
              `POSSESSION (${gainingHome ? ns.homePossession : ns.awayPossession}%)`,
              gainingHome ? 64 : 36,
              gainingHome ? 46 : 54
            );
          }
        }

        // Detect newly arrived commentary actions since lastActionId
        let replayQueue: RadarAction[] = [];
        const hasNewCommentary =
          !isStoppedPhase &&
          Boolean(latestRadar) &&
          latestRadar!.id !== current.radar.lastActionId;

        if (doRadar && !isStoppedPhase) {
          if (hasNewCommentary && data.radarActions.length > 0) {
            const prevId = current.radar.lastActionId;
            const prevIdx = prevId
              ? data.radarActions.findIndex((a) => a.id === prevId)
              : -1;
            if (!forceRadarOverride && prevIdx > 1) {
              replayQueue = data.radarActions
                .slice(0, Math.min(prevIdx, 3))
                .reverse();
            } else {
              replayQueue = [data.radarActions[0]];
            }
          } else if (statDeltaAction) {
            replayQueue = [statDeltaAction];
          } else if (forceRadarOverride && latestRadar) {
            replayQueue = [latestRadar];
          }
        }

        const immediateAction = replayQueue[0];

        // --- NO-OP DIFF GUARD: skip state mutation & broadcast when nothing changed! ---
        const nextScoreHome = doScore ? data.homeScore : current.homeScore;
        const nextScoreAway = doScore ? data.awayScore : current.awayScore;
        const nextPeriodVal = doScore ? data.period : current.period;
        const scoreChanged =
          nextScoreHome !== current.homeScore ||
          nextScoreAway !== current.awayScore;
        const periodChanged = nextPeriodVal !== current.period;
        const nextScorersList =
          doScore && isPreMatchNow
            ? []
            : doScore &&
              (data.scorers.length > 0 ||
                (data.homeScore === 0 && data.awayScore === 0))
            ? data.scorers
            : current.scorers;
        const scorersChanged =
          JSON.stringify(nextScorersList) !== JSON.stringify(current.scorers);

        const statsChanged =
          doRadar &&
          Boolean(data.radarStats) &&
          JSON.stringify(data.radarStats) !== JSON.stringify(current.radar.stats);

        const radarNeedsPark =
          doRadar &&
          isStoppedPhase &&
          (current.radar.activeEvent !== 'none' ||
            current.radar.actionLabel !==
              (isFinishedNow
                ? 'MATCH TERMINÉ'
                : isHalftimeNow
                ? 'MI-TEMPS'
                : 'AVANT-MATCH'));

        const lineupMayUpgrade =
          doLineups &&
          ((Boolean(data.homeLineup) &&
            (data.homeLineup?.source === 'official' &&
              current.lineups.home.source !== 'official')) ||
            (Boolean(data.awayLineup) &&
              (data.awayLineup?.source === 'official' &&
                current.lineups.away.source !== 'official')) ||
            newEvents.some((ev) => ev.type === 'SUBSTITUTION'));

        const standingsChanged =
          doStandings &&
          Boolean(data.standings && data.standings.length > 0) &&
          JSON.stringify(data.standings) !== JSON.stringify(current.standings);

        const autoSyncStopping = isFinishedNow && current.apiSync.autoSyncEnabled;

        const anythingChanged =
          forceRadarOverride ||
          scoreChanged ||
          periodChanged ||
          clockRes.changed ||
          scorersChanged ||
          statsChanged ||
          radarNeedsPark ||
          Boolean(immediateAction) ||
          lineupMayUpgrade ||
          standingsChanged ||
          newEvents.length > 0 ||
          autoSyncStopping;

        if (!anythingChanged) {
          return;
        }

        clearReplayTimers();

        updateState((prev) => {
          const shouldTakeHomeLineup =
            doLineups &&
            Boolean(data.homeLineup) &&
            (data.homeLineup?.source === 'official' ||
              prev.lineups.home.source !== 'official');
          const shouldTakeAwayLineup =
            doLineups &&
            Boolean(data.awayLineup) &&
            (data.awayLineup?.source === 'official' ||
              prev.lineups.away.source !== 'official');

          let nextHomeLineup = shouldTakeHomeLineup
            ? data.homeLineup!
            : prev.lineups.home;
          let nextAwayLineup = shouldTakeAwayLineup
            ? data.awayLineup!
            : prev.lineups.away;

          if (doLineups) {
            newEvents
              .filter((ev) => ev.type === 'SUBSTITUTION' && ev.assistOrInName)
              .forEach((ev) => {
                const target =
                  ev.team === 'home'
                    ? { ...nextHomeLineup }
                    : { ...nextAwayLineup };
                const outIdx = target.starters.findIndex((p) =>
                  p.name
                    .toLowerCase()
                    .includes(ev.playerName.toLowerCase().slice(0, 5))
                );
                const inIdx = target.bench.findIndex((p) =>
                  p.name
                    .toLowerCase()
                    .includes(
                      (ev.assistOrInName || '').toLowerCase().slice(0, 5)
                    )
                );
                if (outIdx >= 0 && inIdx >= 0) {
                  const starters = [...target.starters];
                  const bench = [...target.bench];
                  const outP = starters[outIdx];
                  const inP = bench[inIdx];
                  starters[outIdx] = { ...inP, subbedInMinute: ev.minute };
                  bench[inIdx] = { ...outP, subbedOutMinute: ev.minute };
                  if (ev.team === 'home') {
                    nextHomeLineup = { ...target, starters, bench };
                  } else {
                    nextAwayLineup = { ...target, starters, bench };
                  }
                }
              });
          }

          const zeroStats = {
            homePossession: 50,
            awayPossession: 50,
            homeShots: 0,
            awayShots: 0,
            homeShotsOnTarget: 0,
            awayShotsOnTarget: 0,
            homeCorners: 0,
            awayCorners: 0,
            homeFouls: 0,
            awayFouls: 0,
            homeOffsides: 0,
            awayOffsides: 0,
          };

          const nextStats =
            doRadar && isPreMatchNow
              ? zeroStats
              : doRadar && data.radarStats
              ? data.radarStats
              : prev.radar.stats;

          const mergedRecent = isPreMatchNow
            ? []
            : statDeltaAction
            ? [
                statDeltaAction,
                ...(data.radarActions.length > 0
                  ? data.radarActions
                  : prev.radar.recentActions),
              ].slice(0, 20)
            : data.radarActions.length > 0
            ? data.radarActions
            : prev.radar.recentActions;

          const nextRadar =
            doRadar && isStoppedPhase
              ? {
                  ...prev.radar,
                  prevX: 50,
                  prevY: 50,
                  ballX: 50,
                  ballY: 50,
                  targetX: undefined,
                  targetY: undefined,
                  activeEvent: 'none' as const,
                  actionLabel: isFinishedNow
                    ? 'MATCH TERMINÉ'
                    : isHalftimeNow
                    ? 'MI-TEMPS'
                    : 'AVANT-MATCH',
                  actionDetail: undefined,
                  playerName: undefined,
                  minute: undefined,
                  lastActionId: isPreMatchNow
                    ? undefined
                    : prev.radar.lastActionId,
                  stats: nextStats,
                  recentActions: isPreMatchNow ? [] : mergedRecent,
                  updatedAt: nowMs,
                }
              : doRadar && immediateAction
              ? {
                  ...prev.radar,
                  prevX: prev.radar.ballX,
                  prevY: prev.radar.ballY,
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
                    : prev.radar.lastActionId || immediateAction.id,
                  stats: nextStats,
                  recentActions: mergedRecent,
                  updatedAt: nowMs,
                }
              : {
                  ...prev.radar,
                  stats: nextStats,
                  recentActions: mergedRecent,
                };

          return {
            ...prev,
            kickoffIso: data.kickoffIso || prev.kickoffIso,
            homeScore: nextScoreHome,
            awayScore: nextScoreAway,
            period: nextPeriodVal,
            clockBaseSeconds: clockRes.clockBaseSeconds,
            addedTime: clockRes.addedTime,
            clockRunning: clockRes.clockRunning,
            clockStartedAt: clockRes.clockStartedAt,
            scorers: nextScorersList,
            lineups: {
              ...prev.lineups,
              home: nextHomeLineup,
              away: nextAwayLineup,
            },
            radar: nextRadar,
            standings:
              doStandings && data.standings && data.standings.length > 0
                ? data.standings
                : prev.standings,
            standingsTitle:
              doStandings && data.standingsTitle
                ? data.standingsTitle
                : prev.standingsTitle,
            apiSync: {
              ...prev.apiSync,
              autoSyncEnabled: isFinishedNow
                ? false
                : prev.apiSync.autoSyncEnabled,
              lastSyncedAt: nowMs,
              processedEventKeys:
                newEvents.length > 0
                  ? [
                      ...prev.apiSync.processedEventKeys,
                      ...newEvents.map((e) => e.key),
                    ]
                  : prev.apiSync.processedEventKeys,
            },
          };
        });

        // Trigger live audio effect on brand-new real match radar events
        const hasFreshEventAction =
          hasNewCommentary ||
          (Boolean(statDeltaAction) &&
            statDeltaAction?.eventType !== 'possession');
        if (
          doRadar &&
          !isStoppedPhase &&
          immediateAction &&
          hasFreshEventAction &&
          !forceRadarOverride &&
          newEvents.length === 0
        ) {
          const soundId = mapRadarEventToSound(immediateAction.eventType);
          if (soundId) {
            triggerSound(soundId);
          }
        }

        // Sequence remaining unseen actions smoothly every 1.7s
        if (doRadar && !isStoppedPhase && replayQueue.length > 1) {
          replayQueue.slice(1).forEach((stepAct, idx) => {
            const tId = window.setTimeout(() => {
              updateState((prev) => {
                if (
                  prev.period === 'Terminé' ||
                  prev.period === 'Mi-temps' ||
                  prev.period === 'Avant-match'
                ) {
                  return prev;
                }
                return {
                  ...prev,
                  radar: {
                    ...prev.radar,
                    prevX: prev.radar.ballX,
                    prevY: prev.radar.ballY,
                    ballX: stepAct.x,
                    ballY: stepAct.y,
                    targetX: stepAct.x2,
                    targetY: stepAct.y2,
                    activeTeam: stepAct.team,
                    activeEvent: stepAct.eventType,
                    actionLabel: stepAct.label,
                    actionDetail: stepAct.detail,
                    playerName: stepAct.playerName,
                    minute: stepAct.minute,
                    lastActionId: stepAct.id,
                    updatedAt: Date.now(),
                  },
                };
              });
              const stepSound = mapRadarEventToSound(stepAct.eventType);
              if (stepSound && stepSound !== 'goal') {
                triggerSound(stepSound);
              }
            }, (idx + 1) * 1700);
            actionReplayTimersRef.current.push(tId);
          });
        }

        // Handle match phase transitions & live match events
        const hasNewGoal = newEvents.some((ev) => ev.type === 'GOAL');
        const justFinished = doScore && prevPeriod !== 'Terminé' && isFinishedNow;
        const justHalftime = doScore && prevPeriod !== 'Mi-temps' && isHalftimeNow;
        const justStarted =
          doScore && prevPeriod === 'Avant-match' && data.period === '1ère MT';

        if (justFinished && !hasNewGoal) {
          if (doAlerts && !forceRadarOverride) {
            triggerAlert({
              type: 'FULLTIME',
              title: 'FIN DU MATCH',
              subtitle: `${current.homeTeam.code} ${data.homeScore} - ${data.awayScore} ${current.awayTeam.code}`,
            });
          }
          setSyncLog((prev) => [
            `[${stamp}] Match terminé (${data.homeScore}-${data.awayScore}) — Radar arrêté et auto-sync en pause`,
            ...prev.slice(0, 14),
          ]);
        } else if (justHalftime && !hasNewGoal) {
          if (doAlerts && !forceRadarOverride) {
            triggerAlert({
              type: 'HALFTIME',
              title: 'MI-TEMPS',
              subtitle: `${current.homeTeam.code} ${data.homeScore} - ${data.awayScore} ${current.awayTeam.code}`,
            });
          }
          setSyncLog((prev) => [
            `[${stamp}] Mi-temps (${data.homeScore}-${data.awayScore}) — Radar mis en pause`,
            ...prev.slice(0, 14),
          ]);
        } else if (justStarted && newEvents.length === 0) {
          if (doAlerts && !forceRadarOverride) {
            triggerAlert({
              type: 'KICKOFF',
              title: "COUP D'ENVOI",
              subtitle: `${current.homeTeam.name} vs ${current.awayTeam.name}`,
            });
          }
          setSyncLog((prev) => [
            `[${stamp}] Coup d'envoi ! Match démarré — Radar activé en direct`,
            ...prev.slice(0, 14),
          ]);
        } else if (doAlerts && newEvents.length > 0 && !isPreMatchNow) {
          const latest = newEvents[newEvents.length - 1];
          const teamObj =
            latest.team === 'home' ? current.homeTeam : current.awayTeam;

          if (latest.type === 'GOAL') {
            triggerAlert({
              type: 'GOAL',
              team: latest.team,
              title: 'BUT !',
              subtitle: teamObj.name,
              playerName: latest.playerName,
              minute: latest.minute,
              homeScore: data.homeScore,
              awayScore: data.awayScore,
              accentColor: teamObj.primaryColor,
              secondaryColor: teamObj.secondaryColor,
            });
          } else if (
            latest.type === 'RED_CARD' ||
            latest.type === 'YELLOW_CARD'
          ) {
            triggerAlert({
              type: latest.type,
              team: latest.team,
              title:
                latest.type === 'RED_CARD' ? 'CARTON ROUGE' : 'CARTON JAUNE',
              playerName: latest.playerName,
              minute: latest.minute,
            });
          } else if (latest.type === 'SUBSTITUTION') {
            triggerAlert({
              type: 'SUBSTITUTION',
              team: latest.team,
              title: 'REMPLACEMENT',
              playerOut: latest.playerName,
              playerIn: latest.assistOrInName || 'Remplaçant',
              minute: latest.minute,
              accentColor: teamObj.primaryColor,
            });
          }

          setSyncLog((prev) => [
            `[${stamp}] ${newEvents.length} nouvel(s) événement(s) : ${latest.type} (${latest.playerName})`,
            ...prev.slice(0, 14),
          ]);
        } else if (
          forceRadarOverride ||
          scoreChanged ||
          periodChanged ||
          Boolean(immediateAction) ||
          statsChanged
        ) {
          const statsTxt =
            !isPreMatchNow && data.radarStats
              ? ` · Poss ${data.radarStats.homePossession}%-${data.radarStats.awayPossession}% · Corners ${data.radarStats.homeCorners}-${data.radarStats.awayCorners}`
              : '';
          const statusNote = isFinishedNow
            ? ' · TERMINÉ (radar arrêté)'
            : isHalftimeNow
            ? ' · MI-TEMPS'
            : isPreMatchNow
            ? ' · AVANT-MATCH'
            : immediateAction
            ? ` · Radar: ${immediateAction.label}`
            : '';
          setSyncLog((prev) => [
            `[${stamp}] MAJ Direct (${data.homeScore}-${data.awayScore})${statsTxt}${statusNote}`,
            ...prev.slice(0, 14),
          ]);
        }
      } catch (err) {
        setSyncLog((prev) => [
          `[${stamp}] Erreur sync : ${
            err instanceof Error ? err.message : 'connexion impossible'
          }`,
          ...prev.slice(0, 14),
        ]);
      } finally {
        syncInFlightRef.current = false;
        setIsSyncingNow(false);
      }
    },
    [clearReplayTimers, triggerAlert, triggerSound, updateState]
  );

  // One-click Full Radar Automation (enables auto radar, live stats, 5s smart polling, and syncs immediately!)
  const handleAutomateAllRadar = useCallback(async (): Promise<boolean> => {
    updateState((prev) => ({
      ...prev,
      modules: {
        ...prev.modules,
        radar: {
          ...prev.modules.radar,
          visible: true,
        },
      },
      radar: {
        ...prev.radar,
        autoSyncRadar: true,
        showStats: true,
      },
      apiSync: {
        ...prev.apiSync,
        syncRadar: true,
        autoSyncEnabled:
          Boolean(prev.apiSync.connectedFixtureId) &&
          prev.period !== 'Terminé',
        syncIntervalSeconds: Math.max(5, prev.apiSync.syncIntervalSeconds || 5),
      },
    }));

    if (stateRef.current.apiSync.connectedFixtureId) {
      await performLiveSync(true);
      return true;
    }
    return false;
  }, [performLiveSync, updateState]);

  // Quick-connect a real match directly from RadarTab and immediately automate everything
  const handleQuickConnectMatch = useCallback(
    async (m: ApiMatchSummary) => {
      setIsSyncingNow(true);
      try {
        const imported = await fetchEspnFullMatch(m.id, m.leagueSlug);
        lastStandingsFetchAtRef.current = Date.now();
        const isFinishedImport = imported.period === 'Terminé';
        const isPreMatchImport = imported.period === 'Avant-match';
        const isHalftimeImport = imported.period === 'Mi-temps';
        const isStoppedImport =
          isFinishedImport || isPreMatchImport || isHalftimeImport;
        const latestRadar = isStoppedImport
          ? undefined
          : imported.radarActions?.[0];

        const zeroStats = {
          homePossession: 50,
          awayPossession: 50,
          homeShots: 0,
          awayShots: 0,
          homeShotsOnTarget: 0,
          awayShotsOnTarget: 0,
          homeCorners: 0,
          awayCorners: 0,
          homeFouls: 0,
          awayFouls: 0,
          homeOffsides: 0,
          awayOffsides: 0,
        };

        clearReplayTimers();
        updateState((prev) => ({
          ...prev,
          competitionName: imported.competitionName,
          matchStage: imported.matchStage,
          kickoffIso: imported.kickoffIso,
          homeTeam: imported.homeTeam,
          awayTeam: imported.awayTeam,
          homeScore: isPreMatchImport ? 0 : imported.homeScore,
          awayScore: isPreMatchImport ? 0 : imported.awayScore,
          period: imported.period,
          clockBaseSeconds: isPreMatchImport ? 0 : imported.elapsedSeconds || 0,
          addedTime: isPreMatchImport ? 0 : imported.stoppageMinutes || 0,
          clockRunning: imported.isClockRunning,
          clockStartedAt: imported.isClockRunning ? Date.now() : null,
          scorers: isPreMatchImport ? [] : imported.scorers,
          lineups: {
            ...prev.lineups,
            home: imported.homeLineup || prev.lineups.home,
            away: imported.awayLineup || prev.lineups.away,
          },
          liveWidget: {
            ...prev.liveWidget,
            countdownTargetIso:
              imported.kickoffIso || prev.liveWidget.countdownTargetIso,
            pollQuestion: `Qui remporte ${imported.homeTeam.name} vs ${imported.awayTeam.name} ?`,
            pollOptions: [
              {
                id: 'opt-home',
                label: imported.homeTeam.name,
                votes: 0,
                color: imported.homeTeam.primaryColor,
              },
              {
                id: 'opt-draw',
                label: 'Match nul',
                votes: 0,
                color: '#64748B',
              },
              {
                id: 'opt-away',
                label: imported.awayTeam.name,
                votes: 0,
                color: imported.awayTeam.primaryColor,
              },
            ],
          },
          modules: {
            ...prev.modules,
            radar: {
              ...prev.modules.radar,
              visible: true,
            },
          },
          radar: {
            ...prev.radar,
            prevX: 50,
            prevY: 50,
            ballX: latestRadar ? latestRadar.x : 50,
            ballY: latestRadar ? latestRadar.y : 50,
            targetX: latestRadar?.x2,
            targetY: latestRadar?.y2,
            activeTeam: latestRadar ? latestRadar.team : 'home',
            activeEvent: isStoppedImport
              ? 'none'
              : latestRadar
              ? latestRadar.eventType
              : 'none',
            actionLabel: isFinishedImport
              ? 'MATCH TERMINÉ'
              : isHalftimeImport
              ? 'MI-TEMPS'
              : isPreMatchImport
              ? 'AVANT-MATCH'
              : latestRadar
              ? latestRadar.label
              : 'JEU EN COURS',
            actionDetail: isStoppedImport ? undefined : latestRadar?.detail,
            playerName: isStoppedImport ? undefined : latestRadar?.playerName,
            minute: isStoppedImport ? undefined : latestRadar?.minute,
            lastActionId: isStoppedImport ? undefined : latestRadar?.id,
            autoSyncRadar: true,
            showStats: true,
            stats: isPreMatchImport
              ? zeroStats
              : imported.radarStats || prev.radar.stats,
            recentActions: isPreMatchImport ? [] : imported.radarActions,
            updatedAt: Date.now(),
          },
          standings: imported.standings || prev.standings,
          standingsTitle: imported.standingsTitle || prev.standingsTitle,
          apiSync: {
            ...prev.apiSync,
            provider: 'espn',
            connectedFixtureId: m.id,
            connectedLeagueSlug: imported.leagueSlug || m.leagueSlug,
            connectedFixtureLabel: `${m.homeName} vs ${m.awayName} (${m.leagueName})`,
            autoSyncEnabled: !isFinishedImport,
            syncRadar: true,
            syncIntervalSeconds: Math.max(5, prev.apiSync.syncIntervalSeconds || 5),
            lastSyncedAt: Date.now(),
            processedEventKeys: imported.events.map((ev) => ev.key),
          },
        }));
      } finally {
        setIsSyncingNow(false);
      }
    },
    [clearReplayTimers, updateState]
  );

  const handleRefreshMultiplexNow = useCallback(
    async (manual = false) => {
      const items = stateRef.current.multiplex.matches;
      if (!items || items.length === 0) return;
      if (!manual && items.every((m) => m.isFinished || !m.fixtureId)) return;
      if (multiplexInFlightRef.current) return;
      multiplexInFlightRef.current = true;
      setIsRefreshingMultiplex(true);
      try {
        const fresh = await refreshMultiplexMatches(items);
        if (JSON.stringify(fresh) !== JSON.stringify(items)) {
          updateState((prev) => ({
            ...prev,
            multiplex: {
              ...prev.multiplex,
              matches: fresh,
              lastSyncedAt: Date.now(),
            },
          }));
        }
      } finally {
        multiplexInFlightRef.current = false;
        setIsRefreshingMultiplex(false);
      }
    },
    [updateState]
  );

  // Smart Adaptive Auto-Polling: stops on Terminé, slows to 20s during Avant-match / Mi-temps, pauses when tab hidden
  useEffect(() => {
    if (
      !state.apiSync.autoSyncEnabled ||
      !state.apiSync.connectedFixtureId ||
      state.period === 'Terminé'
    ) {
      return;
    }
    const isIdlePhase =
      state.period === 'Avant-match' || state.period === 'Mi-temps';
    const intervalMs = isIdlePhase
      ? 20_000
      : Math.max(5, state.apiSync.syncIntervalSeconds || 5) * 1000;

    const timer = window.setInterval(() => {
      if (document.hidden) return;
      void performLiveSync();
    }, intervalMs);

    const onVisChange = () => {
      if (!document.hidden) {
        void performLiveSync();
      }
    };
    document.addEventListener('visibilitychange', onVisChange);

    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', onVisChange);
    };
  }, [
    state.apiSync.autoSyncEnabled,
    state.apiSync.connectedFixtureId,
    state.apiSync.syncIntervalSeconds,
    state.period,
    performLiveSync,
  ]);

  // Live sync handler for a single user-created ExtraOverlayWindow (monotonic clock + no-op diff guard)
  const handleSyncExtraWindow = useCallback(
    async (winId: string) => {
      const win = (stateRef.current.extraWindows || []).find(
        (w) => w.id === winId
      );
      if (!win) return;

      setSyncingWindowIds((prev) => ({ ...prev, [winId]: true }));
      const nowMs = Date.now();
      try {
        if (
          (win.kind === 'scoreboard' ||
            win.kind === 'radar' ||
            win.kind === 'lineups') &&
          win.connectedFixtureId
        ) {
          const data = await fetchEspnFullMatch(
            win.connectedFixtureId,
            win.connectedLeagueSlug,
            {
              includeStandings: false,
              includeProbableLineups: false,
            }
          );
          const isFinished = data.period === 'Terminé';
          const isPreMatch = data.period === 'Avant-match';
          const isStopped =
            isFinished || isPreMatch || data.period === 'Mi-temps';
          const latestRadar = isStopped ? undefined : data.radarActions?.[0];

          const clockRes = reconcileSyncedClock(
            {
              period: win.period || '1ère MT',
              clockBaseSeconds: win.clockBaseSeconds ?? 0,
              clockRunning: win.clockRunning ?? false,
              clockStartedAt: win.clockStartedAt ?? null,
              addedTime: win.addedTime ?? 0,
            },
            {
              period: data.period,
              elapsedSeconds: data.elapsedSeconds,
              isClockRunning: data.isClockRunning,
              stoppageMinutes: data.stoppageMinutes,
            },
            nowMs
          );

          const nextHomeScore = isPreMatch ? 0 : data.homeScore;
          const nextAwayScore = isPreMatch ? 0 : data.awayScore;
          const nextScorers = isPreMatch
            ? []
            : data.scorers.length > 0 ||
              (data.homeScore === 0 && data.awayScore === 0)
            ? data.scorers
            : win.scorers || [];

          const radarChanged =
            Boolean(win.radar) &&
            ((latestRadar && latestRadar.id !== win.radar?.lastActionId) ||
              (Boolean(data.radarStats) &&
                JSON.stringify(data.radarStats) !==
                  JSON.stringify(win.radar?.stats)) ||
              (isStopped && win.radar?.activeEvent !== 'none'));

          const changed =
            nextHomeScore !== (win.homeScore ?? 0) ||
            nextAwayScore !== (win.awayScore ?? 0) ||
            data.period !== win.period ||
            clockRes.changed ||
            JSON.stringify(nextScorers) !== JSON.stringify(win.scorers || []) ||
            radarChanged ||
            (isFinished && win.autoSync !== false);

          if (!changed) return;

          updateState((prev) => ({
            ...prev,
            extraWindows: (prev.extraWindows || []).map((w) => {
              if (w.id !== winId) return w;
              return {
                ...w,
                autoSync: isFinished ? false : w.autoSync,
                lastSyncedAt: nowMs,
                kickoffIso: data.kickoffIso || w.kickoffIso,
                homeScore: nextHomeScore,
                awayScore: nextAwayScore,
                period: data.period,
                addedTime: clockRes.addedTime,
                clockBaseSeconds: clockRes.clockBaseSeconds,
                clockRunning: clockRes.clockRunning,
                clockStartedAt: clockRes.clockStartedAt,
                scorers: nextScorers,
                lineups: w.lineups
                  ? {
                      ...w.lineups,
                      home:
                        data.homeLineup &&
                        (data.homeLineup.source === 'official' ||
                          w.lineups.home.source !== 'official')
                          ? data.homeLineup
                          : w.lineups.home,
                      away:
                        data.awayLineup &&
                        (data.awayLineup.source === 'official' ||
                          w.lineups.away.source !== 'official')
                          ? data.awayLineup
                          : w.lineups.away,
                    }
                  : w.lineups,
                radar: w.radar
                  ? isStopped
                    ? {
                        ...w.radar,
                        prevX: 50,
                        prevY: 50,
                        ballX: 50,
                        ballY: 50,
                        targetX: undefined,
                        targetY: undefined,
                        activeEvent: 'none',
                        actionLabel: isFinished
                          ? 'MATCH TERMINÉ'
                          : isPreMatch
                          ? 'AVANT-MATCH'
                          : 'MI-TEMPS',
                        playerName: undefined,
                        minute: undefined,
                        stats:
                          isPreMatch || !data.radarStats
                            ? w.radar.stats
                            : data.radarStats,
                        recentActions: isPreMatch ? [] : data.radarActions,
                        updatedAt: nowMs,
                      }
                    : {
                        ...w.radar,
                        prevX: w.radar.ballX,
                        prevY: w.radar.ballY,
                        ballX: latestRadar ? latestRadar.x : w.radar.ballX,
                        ballY: latestRadar ? latestRadar.y : w.radar.ballY,
                        targetX: latestRadar?.x2,
                        targetY: latestRadar?.y2,
                        activeTeam: latestRadar
                          ? latestRadar.team
                          : w.radar.activeTeam,
                        activeEvent: latestRadar
                          ? latestRadar.eventType
                          : w.radar.activeEvent,
                        actionLabel: latestRadar
                          ? latestRadar.label
                          : w.radar.actionLabel,
                        playerName: latestRadar?.playerName,
                        minute: latestRadar?.minute,
                        lastActionId: latestRadar?.id || w.radar.lastActionId,
                        stats: data.radarStats || w.radar.stats,
                        recentActions:
                          data.radarActions.length > 0
                            ? data.radarActions
                            : w.radar.recentActions,
                        updatedAt: nowMs,
                      }
                  : w.radar,
              };
            }),
          }));
        } else if (win.kind === 'standings' && win.connectedLeagueSlug) {
          const st = await fetchEspnLeagueStandings(win.connectedLeagueSlug);
          if (
            st.rows.length > 0 &&
            JSON.stringify(st.rows) !== JSON.stringify(win.standings || [])
          ) {
            updateState((prev) => ({
              ...prev,
              extraWindows: (prev.extraWindows || []).map((w) =>
                w.id === winId
                  ? {
                      ...w,
                      standings: st.rows,
                      lastSyncedAt: nowMs,
                    }
                  : w
              ),
            }));
          }
        } else if (
          win.kind === 'multiplex' &&
          win.multiplex &&
          win.multiplex.matches.length > 0
        ) {
          if (win.multiplex.matches.every((m) => m.isFinished || !m.fixtureId)) {
            return;
          }
          const fresh = await refreshMultiplexMatches(win.multiplex.matches);
          if (
            JSON.stringify(fresh) !== JSON.stringify(win.multiplex.matches)
          ) {
            updateState((prev) => ({
              ...prev,
              extraWindows: (prev.extraWindows || []).map((w) =>
                w.id === winId && w.multiplex
                  ? {
                      ...w,
                      lastSyncedAt: nowMs,
                      multiplex: {
                        ...w.multiplex,
                        matches: fresh,
                        lastSyncedAt: nowMs,
                      },
                    }
                  : w
              ),
            }));
          }
        }
      } catch {
        // Silent fail on transient network error for secondary windows
      } finally {
        setSyncingWindowIds((prev) => {
          const next = { ...prev };
          delete next[winId];
          return next;
        });
      }
    },
    [updateState]
  );

  const handleSyncAllExtraWindows = useCallback(async () => {
    const wins = (stateRef.current.extraWindows || []).filter(
      (w) =>
        w.autoSync !== false &&
        w.period !== 'Terminé' &&
        (Boolean(w.connectedFixtureId) ||
          (w.kind === 'standings' && Boolean(w.connectedLeagueSlug)) ||
          (w.kind === 'multiplex' &&
            (w.multiplex?.matches || []).some(
              (m) => Boolean(m.fixtureId) && !m.isFinished
            )))
    );
    if (wins.length === 0) return;
    await Promise.all(wins.map((w) => handleSyncExtraWindow(w.id)));
  }, [handleSyncExtraWindow]);

  // Automatic 15s live score refresh for active connected Extra Windows (paused when tab hidden)
  const activeExtraSyncCount = (state.extraWindows || []).filter(
    (w) =>
      w.autoSync !== false &&
      w.period !== 'Terminé' &&
      (Boolean(w.connectedFixtureId) ||
        (w.kind === 'standings' && Boolean(w.connectedLeagueSlug)) ||
        (w.kind === 'multiplex' &&
          (w.multiplex?.matches || []).some(
            (m) => Boolean(m.fixtureId) && !m.isFinished
          )))
  ).length;

  useEffect(() => {
    if (activeExtraSyncCount === 0) return;
    const timer = window.setInterval(() => {
      if (document.hidden) return;
      void handleSyncAllExtraWindows();
    }, 15_000);
    return () => window.clearInterval(timer);
  }, [activeExtraSyncCount, handleSyncAllExtraWindows]);

  // Live real-time sync for the main/original Standings module (championship presets)
  const handleSyncMainStandings = useCallback(
    async (
      overrideSlug?: string,
      overrideGroupIndex?: number,
      overrideMaxRows?: number
    ): Promise<StandingsGroupResult[]> => {
      const current = stateRef.current;
      const slug = overrideSlug || current.standingsLeagueSlug;
      if (!slug) return [];
      const groupIdx =
        typeof overrideGroupIndex === 'number'
          ? overrideGroupIndex
          : current.standingsGroupIndex ?? 0;
      const maxRows =
        typeof overrideMaxRows === 'number'
          ? overrideMaxRows
          : current.standingsMaxRows ?? 8;

      setIsSyncingStandings(true);
      try {
        const res = await fetchEspnLeagueStandings(
          slug,
          groupIdx,
          maxRows > 0 ? maxRows : undefined
        );
        const isManualOverride =
          overrideSlug !== undefined ||
          overrideGroupIndex !== undefined ||
          overrideMaxRows !== undefined;
        const rowsChanged =
          res.rows.length > 0 &&
          (isManualOverride ||
            res.title !== current.standingsTitle ||
            JSON.stringify(res.rows) !== JSON.stringify(current.standings));

        if (rowsChanged) {
          updateState((prev) => ({
            ...prev,
            standingsTitle: res.title,
            standings: res.rows,
            standingsLeagueSlug: slug,
            standingsGroupIndex: res.activeGroupIndex,
            standingsMaxRows: maxRows,
            standingsAutoSync:
              overrideSlug !== undefined
                ? true
                : prev.standingsAutoSync ?? true,
            standingsLastSyncedAt: Date.now(),
          }));
        }
        return res.groups;
      } finally {
        setIsSyncingStandings(false);
      }
    },
    [updateState]
  );

  // Automatic 45s live refresh for the main Standings championship when enabled (paused when tab hidden)
  useEffect(() => {
    if (!state.standingsAutoSync || !state.standingsLeagueSlug) return;
    const timer = window.setInterval(() => {
      if (document.hidden) return;
      void handleSyncMainStandings();
    }, 45_000);
    return () => window.clearInterval(timer);
  }, [
    state.standingsAutoSync,
    state.standingsLeagueSlug,
    state.standingsGroupIndex,
    state.standingsMaxRows,
    handleSyncMainStandings,
  ]);

  // Automatic 20s live score refresh for tracked Multiplex other matches (skips finished matches & hidden tabs)
  const activeMultiplexLiveCount = state.multiplex.matches.filter(
    (m) => Boolean(m.fixtureId) && !m.isFinished
  ).length;

  useEffect(() => {
    if (!state.multiplex.autoSync || activeMultiplexLiveCount === 0) {
      return;
    }
    const timer = window.setInterval(() => {
      if (document.hidden) return;
      void handleRefreshMultiplexNow(false);
    }, 20_000);
    return () => window.clearInterval(timer);
  }, [
    state.multiplex.autoSync,
    activeMultiplexLiveCount,
    handleRefreshMultiplexNow,
  ]);

  const activeNavLabel =
    NAV_ITEMS.find((n) => n.id === activeTab)?.label || 'Match & Alertes';

  const isPortrait = state.orientation === 'portrait';
  const previewScale = isPortrait ? 0.6 : 0.34;
  const previewW = (isPortrait ? 405 : 1280) * previewScale;
  const previewH = 720 * previewScale;

  return (
    <div className="min-h-screen bg-[#0B1120] text-slate-100 flex flex-col">
      {/* Kente Broadcast Top Accent */}
      <div className="h-[3px] w-full kente-ribbon shrink-0" />

      {/* Clean 3-Zone Top Header Bar */}
      <header className="h-14 px-5 bg-[#0F172A] border-b border-slate-800 flex items-center justify-between gap-8 shrink-0">
        {/* Zone 1: Single-line Brand */}
        <a
          href="?view=admin"
          className="font-broadcast text-2xl font-black uppercase tracking-wider text-white whitespace-nowrap shrink-0"
        >
          AfroFoot Régie
        </a>

        {/* Zone 2: Clean Context Breadcrumb */}
        <div className="hidden md:flex items-center gap-2 text-xs text-slate-400 truncate">
          <span>Régie Direct</span>
          <span aria-hidden="true">/</span>
          <span className="text-slate-100 font-semibold">{activeNavLabel}</span>
          <span aria-hidden="true">·</span>
          <span className="text-[#F59E0B] font-semibold truncate">
            {state.homeTeam.code} {state.homeScore}–{state.awayScore}{' '}
            {state.awayTeam.code}
          </span>
        </div>

        {/* Zone 3: Primary Action — Instant Direct Fullscreen Overlay (no Google login) */}
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onOpenDirectOverlay}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#F59E0B] hover:bg-amber-400 text-[#0F172A] text-xs font-extrabold transition-colors whitespace-nowrap shrink-0"
            title="Ouvre l’Overlay plein écran immédiatement ici sans demander de connexion Google"
          >
            <Maximize2 className="w-3.5 h-3.5" />
            Ouvrir Overlay
          </button>
        </div>
      </header>

      {/* Workspace Control Strip (Orientation, Chroma Key, OBS & TikTok Direct Links, Profiles) */}
      <div className="px-5 py-2.5 bg-[#0F172A]/85 border-b border-slate-800 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          {/* Portrait / Landscape Switch */}
          <div className="inline-flex items-center p-0.5 rounded-lg bg-slate-950 border border-slate-800">
            <button
              type="button"
              onClick={() => handleSwitchOrientation('landscape')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-bold transition-colors whitespace-nowrap shrink-0 ${
                state.orientation === 'landscape'
                  ? 'bg-[#064E3B] text-[#FDE68A]'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <Monitor className="w-3.5 h-3.5" /> Paysage 16:9
            </button>
            <button
              type="button"
              onClick={() => handleSwitchOrientation('portrait')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-bold transition-colors whitespace-nowrap shrink-0 ${
                state.orientation === 'portrait'
                  ? 'bg-[#064E3B] text-[#FDE68A]'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <Smartphone className="w-3.5 h-3.5" /> Portrait 9:16
            </button>
          </div>

          {/* Transparent vs Chroma Key Switch */}
          <button
            type="button"
            onClick={() =>
              updateState((p) => ({
                ...p,
                chromaKeyEnabled: !p.chromaKeyEnabled,
              }))
            }
            className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-bold border transition-colors whitespace-nowrap shrink-0 ${
              state.chromaKeyEnabled
                ? 'bg-[#00FF00] text-[#0F172A] border-emerald-400'
                : 'bg-slate-900 text-slate-200 border-slate-700 hover:border-slate-500'
            }`}
          >
            <LayoutGrid className="w-3.5 h-3.5" />
            {state.chromaKeyEnabled
              ? 'Fond Vert Chroma (#00FF00)'
              : 'Fond Transparent'}
          </button>

          {/* Quick Master Sound Toggle */}
          <button
            type="button"
            onClick={() => {
              unlockBroadcastAudio();
              updateState((p) => ({
                ...p,
                soundSettings: {
                  ...p.soundSettings,
                  masterEnabled: !p.soundSettings.masterEnabled,
                },
              }));
            }}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold border transition-colors whitespace-nowrap shrink-0 ${
              state.soundSettings.masterEnabled
                ? 'bg-[#064E3B]/80 text-[#FDE68A] border-[#F59E0B]/50 hover:bg-[#064E3B]'
                : 'bg-slate-900 text-slate-400 border-slate-700 hover:text-white'
            }`}
            title="Activer ou couper rapidement tous les effets sonores"
          >
            {state.soundSettings.masterEnabled ? (
              <>
                <Volume2 className="w-3.5 h-3.5" /> Sons ON
              </>
            ) : (
              <>
                <VolumeX className="w-3.5 h-3.5" /> Muet
              </>
            )}
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => handleCopyUrl('sync', overlayUrlSync)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-slate-100 transition-colors whitespace-nowrap shrink-0"
            title="Suit automatiquement le mode Paysage/Portrait de la régie"
          >
            {copiedKey === 'sync' ? (
              <>
                <Check className="w-3.5 h-3.5 text-emerald-400" /> Copié
              </>
            ) : (
              <>
                <Copy className="w-3.5 h-3.5" /> Lien Overlay Auto
              </>
            )}
          </button>

          <button
            type="button"
            onClick={() => setProfilesOpen(true)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-semibold text-[#FDE68A] transition-colors whitespace-nowrap shrink-0"
          >
            <FolderArchive className="w-3.5 h-3.5" /> Profils / JSON
          </button>
        </div>
      </div>

      {/* Multi-Scenes Bar (OBS-style instant scene switching & creation) */}
      <SceneBar state={state} updateState={updateState} />

      {/* Main 3-Column Studio Workspace */}
      <div className="flex-1 flex flex-col lg:flex-row min-h-0">
        {/* Left Navigation Sidebar */}
        <aside className="lg:w-56 xl:w-60 bg-[#0F172A] border-b lg:border-b-0 lg:border-r border-slate-800 p-3 shrink-0">
          <nav className="flex lg:flex-col gap-1 overflow-x-auto lg:overflow-visible">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`flex items-center gap-2.5 px-3 py-2.5 rounded-lg text-xs font-bold transition-colors whitespace-nowrap shrink-0 text-left ${
                    isActive
                      ? 'bg-[#064E3B] text-[#FDE68A] border border-[#F59E0B]/45'
                      : 'text-slate-300 hover:bg-slate-800/80 hover:text-white border border-transparent'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>

          {/* Quick Module Toggles in Sidebar (Desktop) */}
          <div className="hidden lg:block mt-6 pt-5 border-t border-slate-800 space-y-2">
            <div className="px-2 text-[11px] font-bold uppercase tracking-wider text-slate-400">
              Affichage rapide
            </div>
            {(
              [
                ['scoreboard', 'Scoreboard'],
                ['radar', 'Radar 2D'],
                ['lineups', 'Compositions'],
                ['standings', 'Classement'],
                ['multiplex', 'Multiplex Scores'],
                ['liveWidget', 'Widget Live'],
                ['ticker', 'Bandeau News'],
                ['pauseScreen', 'Écran Pause'],
              ] as const
            ).map(([id, label]) => {
              const isOn = state.modules[id]?.visible ?? false;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() =>
                    updateState((prev) => ({
                      ...prev,
                      modules: {
                        ...prev.modules,
                        [id]: { ...prev.modules[id], visible: !isOn },
                      },
                    }))
                  }
                  className="w-full flex items-center justify-between px-2.5 py-1.5 rounded-md text-xs hover:bg-slate-800/70 transition-colors"
                >
                  <span
                    className={
                      isOn ? 'text-white font-semibold' : 'text-slate-400'
                    }
                  >
                    {label}
                  </span>
                  <span
                    className={`text-[11px] font-bold ${
                      isOn ? 'text-[#F59E0B]' : 'text-slate-500'
                    }`}
                  >
                    {isOn ? 'ON' : 'OFF'}
                  </span>
                </button>
              );
            })}

            {/* Quick Toggles for User-Created Extra Windows */}
            {(state.extraWindows || []).length > 0 && (
              <div className="pt-2 mt-2 border-t border-slate-800/80 space-y-1">
                <div className="px-2 text-[10px] font-bold uppercase tracking-wider text-[#F59E0B]">
                  Fenêtres + ({state.extraWindows.length})
                </div>
                {state.extraWindows.map((win) => (
                  <button
                    key={win.id}
                    type="button"
                    onClick={() =>
                      updateState((prev) => ({
                        ...prev,
                        extraWindows: (prev.extraWindows || []).map((w) =>
                          w.id === win.id ? { ...w, visible: !w.visible } : w
                        ),
                      }))
                    }
                    className="w-full flex items-center justify-between gap-1 px-2.5 py-1.5 rounded-md text-xs hover:bg-slate-800/70 transition-colors"
                  >
                    <span
                      className={`truncate ${
                        win.visible
                          ? 'text-white font-semibold'
                          : 'text-slate-400'
                      }`}
                    >
                      {win.title}
                    </span>
                    <span
                      className={`text-[11px] font-bold shrink-0 ${
                        win.visible ? 'text-[#F59E0B]' : 'text-slate-500'
                      }`}
                    >
                      {win.visible ? 'ON' : 'OFF'}
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>
        </aside>

        {/* Center Active Control Panel */}
        <main className="flex-1 min-w-0 p-4 sm:p-5 overflow-y-auto">
          <div className="max-w-3xl mx-auto">
            {activeTab === 'match' && (
              <MatchControlTab
                state={state}
                updateState={updateState}
                triggerAlert={triggerAlert}
                clearAlert={clearAlert}
                onOpenTeamModal={(side) => setTeamModalSide(side)}
              />
            )}
            {activeTab === 'lineups' && (
              <LineupsTab
                state={state}
                updateState={updateState}
                triggerAlert={triggerAlert}
              />
            )}
            {activeTab === 'radar' && (
              <RadarTab
                state={state}
                updateState={updateState}
                onSyncNow={() => performLiveSync(true)}
                onAutomateAllRadar={handleAutomateAllRadar}
                onConnectQuickMatch={handleQuickConnectMatch}
                onOpenMatchesTab={() => setActiveTab('api')}
                onTriggerSound={triggerSound}
                isSyncingNow={isSyncingNow}
              />
            )}
            {activeTab === 'sounds' && (
              <SoundsTab
                state={state}
                roomId={roomId}
                updateState={updateState}
                onTriggerSound={triggerSound}
                onTriggerCustomSound={triggerCustomSound}
              />
            )}
            {activeTab === 'multiplex' && (
              <MultiplexWidgetsTab
                state={state}
                updateState={updateState}
                onRefreshMultiplexNow={() => handleRefreshMultiplexNow(true)}
                isRefreshingMultiplex={isRefreshingMultiplex}
              />
            )}
            {activeTab === 'windows' && (
              <ExtraWindowsTab
                state={state}
                updateState={updateState}
                onSyncExtraWindow={handleSyncExtraWindow}
                onSyncAllExtraWindows={handleSyncAllExtraWindows}
                syncingWindowIds={syncingWindowIds}
              />
            )}
            {activeTab === 'layout' && (
              <LayoutModulesTab state={state} updateState={updateState} />
            )}
            {activeTab === 'standings' && (
              <StandingsTickerTab
                state={state}
                updateState={updateState}
                onSyncMainStandings={handleSyncMainStandings}
                isSyncingStandings={isSyncingStandings}
              />
            )}
            {activeTab === 'api' && (
              <ApiSyncTab
                state={state}
                updateState={updateState}
                onManualSyncNow={() => performLiveSync(true)}
                isSyncingNow={isSyncingNow}
                syncLog={syncLog}
              />
            )}
          </div>
        </main>

        {/* Right Live Preview Monitor & OBS / TikTok Direct Sync Links */}
        <section className="xl:w-[480px] lg:w-[460px] bg-[#0F172A] border-t lg:border-t-0 lg:border-l border-slate-800 p-4 flex flex-col gap-3 shrink-0">
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0">
              <h2 className="text-xs font-bold uppercase tracking-wider text-white">
                Retour Antenne (Aperçu en direct)
              </h2>
              <p className="text-[11px] text-slate-400">
                {editPreviewMode
                  ? 'Glissez les modules ou tirez le coin doré pour redimensionner'
                  : isPortrait
                  ? 'Mode Portrait 9:16 — TikTok / OBS Vertical'
                  : 'Mode Paysage 16:9 — OBS / TikTok Horizontal'}
              </p>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => {
                  setEditPreviewMode((v) => !v);
                  setSelectedTargetKey(null);
                }}
                className={`inline-flex items-center gap-1 px-2 py-1 rounded-md text-[10px] font-extrabold border transition-colors whitespace-nowrap ${
                  editPreviewMode
                    ? 'bg-[#F59E0B] text-[#0F172A] border-amber-300'
                    : 'bg-slate-900 text-slate-300 border-slate-700 hover:text-white'
                }`}
                title="Activer ou verrouiller le déplacement manuel sur l'aperçu"
              >
                <Move className="w-3 h-3" />
                {editPreviewMode ? 'Main : ON' : 'Main : OFF'}
              </button>
              <span className="font-clock text-[10px] font-bold text-[#F59E0B]">
                {serverConnected
                  ? overlayClients > 0
                    ? `${overlayClients} LIVE`
                    : 'PRÊT'
                  : 'LOCAL'}
              </span>
            </div>
          </div>

          {/* Scaled Live Overlay Canvas (with direct drag & resize manipulation) */}
          <div className="flex-1 flex items-center justify-center rounded-xl bg-[#070B14] border border-slate-800 p-3 overflow-hidden min-h-[270px]">
            <div
              className="relative overflow-hidden rounded-lg border border-slate-700/80 shadow-2xl"
              style={{
                width: previewW,
                height: previewH,
                backgroundImage: state.chromaKeyEnabled
                  ? undefined
                  : 'linear-gradient(45deg, #111827 25%, #0F172A 25%, #0F172A 50%, #111827 50%, #111827 75%, #0F172A 75%, #0F172A 100%)',
                backgroundSize: '20px 20px',
              }}
            >
              <div
                style={{
                  transform: `scale(${previewScale})`,
                  transformOrigin: 'top left',
                }}
              >
                <OverlayCanvas
                  state={state}
                  showPreviewGuides
                  interactiveEdit={editPreviewMode}
                  canvasScale={previewScale}
                  selectedTargetKey={selectedTargetKey}
                  onSelectTarget={(t) =>
                    setSelectedTargetKey(t ? getTargetKey(t) : null)
                  }
                  onMoveTarget={handleMovePreviewTarget}
                  onResizeTarget={handleResizePreviewTarget}
                  onResetTarget={handleResetPreviewTarget}
                  onHideTarget={handleHidePreviewTarget}
                />
              </div>
            </div>
          </div>

          {/* Dedicated Real-Time OBS Studio & TikTok LIVE Studio Links */}
          <div className="p-3 rounded-lg bg-slate-950 border border-slate-800 space-y-2.5 text-[11px]">
            <div className="flex items-center justify-between gap-2">
              <span className="font-bold text-white">
                Liens Source Navigateur (OBS &amp; TikTok LIVE)
              </span>
              <a
                href={overlayUrlSync}
                target="_blank"
                rel="noopener noreferrer"
                onClick={forcePushState}
                className="inline-flex items-center gap-1 text-[10px] font-bold text-[#F59E0B] hover:underline shrink-0"
              >
                <ExternalLink className="w-3 h-3" /> Nouvel onglet
              </a>
            </div>

            {isPrivateDevPreview && !cleanedCustomOrigin && (
              <div className="p-2.5 rounded-lg bg-amber-950/45 border border-[#F59E0B]/40 space-y-2 text-[10px] leading-snug text-[#FDE68A]">
                <div>
                  <strong>Pourquoi OBS/TikTok demande Google ?</strong> L’URL
                  d’aperçu privé (<code className="font-clock">ais-dev-*</code>)
                  est verrouillée par Google AI Studio. Pour un lien{' '}
                  <strong>sans aucune connexion</strong> :
                </div>
                <div className="flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    onClick={handleOpenChromaDirectOverlay}
                    className="px-2.5 py-1.5 rounded bg-[#00FF00] text-[#0F172A] font-extrabold text-[10px] whitespace-nowrap"
                  >
                    Overlay + Fond Vert (0 connexion)
                  </button>
                </div>
                <div>
                  Ou cliquez sur <strong>Publier (Publish)</strong> dans AI
                  Studio puis collez votre URL publique ci-dessous :
                </div>
                <input
                  type="url"
                  value={customPublicOrigin}
                  onChange={(e) => handleSavePublicOrigin(e.target.value)}
                  placeholder="https://votre-app-publiee.run.app"
                  className="w-full px-2 py-1 rounded bg-slate-950 border border-slate-700 text-[10px] font-clock text-white"
                />
              </div>
            )}
            {cleanedCustomOrigin && (
              <div className="flex items-center justify-between gap-2 px-2 py-1.5 rounded bg-emerald-950/40 border border-emerald-500/35 text-[10px] text-emerald-200">
                <span className="truncate font-clock">
                  URL Publique active : {cleanedCustomOrigin}
                </span>
                <button
                  type="button"
                  onClick={() => handleSavePublicOrigin('')}
                  className="text-slate-300 hover:text-white underline shrink-0"
                >
                  Reset
                </button>
              </div>
            )}

            <div className="grid grid-cols-1 gap-1.5">
              <div className="flex items-center justify-between gap-2 p-2 rounded bg-slate-900 border border-slate-800">
                <div className="min-w-0">
                  <div className="font-semibold text-slate-200">
                    Overlay Auto (Suit Paysage / Portrait)
                  </div>
                  <div className="font-clock text-[10px] text-slate-400 truncate">
                    ?view=overlay{roomQuery}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => handleCopyUrl('sync', overlayUrlSync)}
                  className="px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 text-xs font-bold text-[#F59E0B] shrink-0"
                >
                  {copiedKey === 'sync' ? 'Copié' : 'Copier'}
                </button>
              </div>

              <div className="grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  onClick={() => handleCopyUrl('obs', overlayUrlObs169)}
                  className="flex items-center justify-between gap-1.5 px-2.5 py-2 rounded bg-slate-900 hover:bg-slate-800 border border-slate-800 text-left"
                >
                  <div className="min-w-0">
                    <div className="font-bold text-white truncate">
                      Paysage 16:9
                    </div>
                    <div className="text-[10px] text-slate-400 truncate">
                      OBS / TikTok Horiz.
                    </div>
                  </div>
                  <span className="text-[#F59E0B] font-bold shrink-0">
                    {copiedKey === 'obs' ? 'OK' : 'Copier'}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => handleCopyUrl('tiktok', overlayUrlTiktok916)}
                  className="flex items-center justify-between gap-1.5 px-2.5 py-2 rounded bg-slate-900 hover:bg-slate-800 border border-slate-800 text-left"
                >
                  <div className="min-w-0">
                    <div className="font-bold text-white truncate">
                      Portrait 9:16
                    </div>
                    <div className="text-[10px] text-slate-400 truncate">
                      TikTok / OBS Vert.
                    </div>
                  </div>
                  <span className="text-[#F59E0B] font-bold shrink-0">
                    {copiedKey === 'tiktok' ? 'OK' : 'Copier'}
                  </span>
                </button>
              </div>
            </div>
          </div>
        </section>
      </div>

      {/* Team Database & Custom Team Modal */}
      <TeamSelectorModal
        open={teamModalSide !== null}
        side={teamModalSide || 'home'}
        currentTeam={
          teamModalSide === 'away' ? state.awayTeam : state.homeTeam
        }
        customTeams={state.customTeams}
        onClose={() => setTeamModalSide(null)}
        onSelectTeam={handleSelectTeam}
        onSaveCustomTeam={handleSaveCustomTeam}
      />

      {/* Profiles & JSON Save/Load Modal */}
      <ProfilesModal
        open={profilesOpen}
        state={state}
        onClose={() => setProfilesOpen(false)}
        onLoadState={replaceState}
      />
    </div>
  );
};
