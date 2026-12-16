import React, { useState } from 'react';
import {
  CopyPlus,
  Eye,
  EyeOff,
  FileText,
  Layers,
  Link2,
  ListOrdered,
  Plus,
  Radar,
  RefreshCw,
  Search,
  Trash2,
  Trophy,
  Tv,
  Unlink,
  Users,
} from 'lucide-react';
import { BUILTIN_TEAMS, createDefaultLineupForTeam } from '../../data/teams';
import {
  ApiMatchSummary,
  ESPN_LEAGUE_PRESETS,
  ESPN_STANDINGS_PRESETS,
  fetchEspnFullMatch,
  fetchEspnLeagueStandings,
  searchEspnMatches,
} from '../../services/sportsApi';
import {
  AnchorPosition,
  BroadcastState,
  ExtraOverlayWindow,
  ExtraWindowKind,
  MatchPeriod,
  MultiplexMatchItem,
  RadarDisplayMode,
} from '../../types/broadcast';

interface ExtraWindowsTabProps {
  state: BroadcastState;
  updateState: (updater: (prev: BroadcastState) => BroadcastState) => void;
  onSyncExtraWindow: (winId: string) => Promise<void>;
  onSyncAllExtraWindows: () => Promise<void>;
  syncingWindowIds: Record<string, boolean>;
}

const ANCHOR_OPTIONS: { id: AnchorPosition; label: string }[] = [
  { id: 'top-left', label: 'Haut G' },
  { id: 'top-center', label: 'Haut C' },
  { id: 'top-right', label: 'Haut D' },
  { id: 'center-left', label: 'Milieu G' },
  { id: 'center', label: 'Centre' },
  { id: 'center-right', label: 'Milieu D' },
  { id: 'bottom-left', label: 'Bas G' },
  { id: 'bottom-center', label: 'Bas C' },
  { id: 'bottom-right', label: 'Bas D' },
];

const MATCH_PERIODS: MatchPeriod[] = [
  'Avant-match',
  '1ère MT',
  'Mi-temps',
  '2ème MT',
  'Prolongations',
  'Tirs au but',
  'Terminé',
];

const KIND_META: Record<
  ExtraWindowKind,
  {
    label: string;
    shortLabel: string;
    desc: string;
    icon: React.FC<{ className?: string }>;
  }
> = {
  scoreboard: {
    label: 'Tableau de Score',
    shortLabel: 'Scoreboard',
    desc: 'Afficher un 2e match (score, chrono, buteurs) en direct',
    icon: Trophy,
  },
  radar: {
    label: 'Radar 2D Live',
    shortLabel: 'Radar 2D',
    desc: 'Terrain en direct (possession, attaque dangereuse, stats)',
    icon: Radar,
  },
  standings: {
    label: 'Classement',
    shortLabel: 'Classement',
    desc: 'Tableau d’un autre groupe ou championnat en direct',
    icon: ListOrdered,
  },
  multiplex: {
    label: 'Multiplex Scores',
    shortLabel: 'Multiplex',
    desc: 'Liste ou carrousel indépendant d’autres matchs',
    icon: Tv,
  },
  lineups: {
    label: 'Compositions',
    shortLabel: 'Compos',
    desc: 'Compo tactique d’un autre match (switch auto)',
    icon: Users,
  },
  note: {
    label: 'Fenêtre Libre / Stat',
    shortLabel: 'Libre / Stat',
    desc: 'Bloc personnalisé (chiffre clé, annonce, pronostic)',
    icon: FileText,
  },
};

function createNewExtraWindow(
  kind: ExtraWindowKind,
  existingCount: number,
  state: BroadcastState
): ExtraOverlayWindow {
  const id = `xwin-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
  const isPortrait = state.orientation === 'portrait';
  const nudge = (existingCount % 4) * 18;

  const teamA =
    BUILTIN_TEAMS.find((t) => t.id === 'maroc') || BUILTIN_TEAMS[2] || state.homeTeam;
  const teamB =
    BUILTIN_TEAMS.find((t) => t.id === 'cote_ivoire') || BUILTIN_TEAMS[3] || state.awayTeam;

  const defaultAnchorByKind: Record<ExtraWindowKind, AnchorPosition> = isPortrait
    ? {
        scoreboard: 'top-center',
        radar: 'center',
        standings: 'center',
        multiplex: 'top-center',
        lineups: 'bottom-center',
        note: 'bottom-center',
      }
    : {
        scoreboard: 'top-right',
        radar: 'bottom-left',
        standings: 'center-right',
        multiplex: 'top-right',
        lineups: 'center-right',
        note: 'bottom-left',
      };

  const defaultOffsetByKind: Record<ExtraWindowKind, { x: number; y: number }> =
    isPortrait
      ? {
          scoreboard: { x: 0, y: 120 + nudge },
          radar: { x: 0, y: nudge },
          standings: { x: 0, y: nudge },
          multiplex: { x: 0, y: 150 + nudge },
          lineups: { x: 0, y: -90 - nudge },
          note: { x: 0, y: -120 - nudge },
        }
      : {
          scoreboard: { x: -28, y: 22 + nudge },
          radar: { x: 28, y: -66 - nudge },
          standings: { x: -28, y: nudge },
          multiplex: { x: -28, y: 120 + nudge },
          lineups: { x: -28, y: 22 + nudge },
          note: { x: 28, y: -140 - nudge },
        };

  const base: ExtraOverlayWindow = {
    id,
    kind,
    title: `${KIND_META[kind].label} #${existingCount + 1}`,
    visible: true,
    scale: kind === 'scoreboard' ? 88 : 92,
    anchor: defaultAnchorByKind[kind],
    offsetX: defaultOffsetByKind[kind].x,
    offsetY: defaultOffsetByKind[kind].y,
    autoSync: true,
  };

  if (kind === 'scoreboard') {
    return {
      ...base,
      competitionName: 'AUTRE MATCH EN DIRECT',
      matchStage: 'Direct',
      homeTeam: teamA,
      awayTeam: teamB,
      homeScore: 0,
      awayScore: 0,
      period: '1ère MT',
      addedTime: 0,
      clockRunning: false,
      clockBaseSeconds: 0,
      clockStartedAt: null,
      showScorers: true,
      scorers: [],
    };
  }

  if (kind === 'radar') {
    return {
      ...base,
      competitionName: 'RADAR MATCH #2',
      homeTeam: teamA,
      awayTeam: teamB,
      homeScore: 0,
      awayScore: 0,
      period: '1ère MT',
      radar: {
        ballX: 50,
        ballY: 50,
        prevX: 50,
        prevY: 50,
        activeEvent: 'possession',
        activeTeam: 'home',
        actionLabel: `POSSESSION · ${teamA.code}`,
        autoSyncRadar: true,
        showStats: true,
        displayMode: 'possession_zone',
        showBall: false,
        stats: {
          homePossession: 52,
          awayPossession: 48,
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
    };
  }

  if (kind === 'standings') {
    return {
      ...base,
      standingsTitle: 'GROUPE B — CLASSEMENT',
      connectedLeagueSlug: 'fra.1',
      standings: [
        {
          id: `st-${id}-1`,
          position: 1,
          teamName: teamA.name,
          teamCode: teamA.code,
          teamColor: teamA.primaryColor,
          played: 3,
          won: 2,
          drawn: 1,
          lost: 0,
          goalDiff: 3,
          points: 7,
        },
        {
          id: `st-${id}-2`,
          position: 2,
          teamName: teamB.name,
          teamCode: teamB.code,
          teamColor: teamB.primaryColor,
          played: 3,
          won: 2,
          drawn: 0,
          lost: 1,
          goalDiff: 1,
          points: 6,
        },
      ],
    };
  }

  if (kind === 'multiplex') {
    return {
      ...base,
      multiplex: {
        title: `MULTIPLEX #${existingCount + 1}`,
        displayMode: 'list',
        carouselSeconds: 6,
        autoSync: true,
        matches: [],
      },
    };
  }

  if (kind === 'lineups') {
    return {
      ...base,
      competitionName: 'COMPOSITIONS #2',
      homeTeam: teamA,
      awayTeam: teamB,
      lineups: {
        home: createDefaultLineupForTeam(teamA),
        away: createDefaultLineupForTeam(teamB),
        portraitTeam: 'home',
        autoSwitchEnabled: true,
        autoSwitchSeconds: 10,
      },
    };
  }

  return {
    ...base,
    noteBadge: 'EN DIRECT',
    noteValue: 'STATS LIVE',
    noteBody: 'Personnalisez ce bloc librement (score combiné, info mercato, pronostic...).',
  };
}

export const ExtraWindowsTab: React.FC<ExtraWindowsTabProps> = ({
  state,
  updateState,
  onSyncExtraWindow,
  onSyncAllExtraWindows,
  syncingWindowIds,
}) => {
  const extraWindows = state.extraWindows || [];
  const [selectedWinId, setSelectedWinId] = useState<string | null>(
    extraWindows[0]?.id || null
  );
  const [leagueFilter, setLeagueFilter] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [availableMatches, setAvailableMatches] = useState<ApiMatchSummary[]>([]);
  const [loadingMatches, setLoadingMatches] = useState(false);
  const [loadingActionId, setLoadingActionId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const selectedWin =
    extraWindows.find((w) => w.id === selectedWinId) || extraWindows[0] || null;

  const patchWindow = (
    winId: string,
    updater: (win: ExtraOverlayWindow) => ExtraOverlayWindow
  ) => {
    updateState((prev) => ({
      ...prev,
      extraWindows: (prev.extraWindows || []).map((w) =>
        w.id === winId ? updater(w) : w
      ),
    }));
  };

  const handleAddWindow = (kind: ExtraWindowKind) => {
    const created = createNewExtraWindow(kind, extraWindows.length, state);
    updateState((prev) => ({
      ...prev,
      extraWindows: [...(prev.extraWindows || []), created],
    }));
    setSelectedWinId(created.id);
    setFeedback(
      `Fenêtre « ${created.title} » ajoutée à l’overlay ! Vous pouvez la connecter à un vrai match ou la modifier ci-dessous.`
    );
  };

  const handleDuplicateWindow = (win: ExtraOverlayWindow) => {
    const copy: ExtraOverlayWindow = {
      ...win,
      id: `xwin-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      title: `${win.title} (Copie)`,
      offsetX: Math.max(-400, Math.min(400, win.offsetX + 24)),
      offsetY: Math.max(-400, Math.min(400, win.offsetY + 24)),
    };
    updateState((prev) => ({
      ...prev,
      extraWindows: [...(prev.extraWindows || []), copy],
    }));
    setSelectedWinId(copy.id);
  };

  const handleDeleteWindow = (winId: string) => {
    updateState((prev) => ({
      ...prev,
      extraWindows: (prev.extraWindows || []).filter((w) => w.id !== winId),
    }));
    if (selectedWinId === winId) {
      const next = extraWindows.find((w) => w.id !== winId);
      setSelectedWinId(next?.id || null);
    }
  };

  const handleLoadTodayMatches = async () => {
    setLoadingMatches(true);
    setFeedback(null);
    try {
      const today = new Date().toISOString().slice(0, 10);
      const list = await searchEspnMatches(today, leagueFilter, searchQuery);
      setAvailableMatches(list);
      if (list.length === 0) {
        setFeedback('Aucun match trouvé pour ce filtre aujourd’hui.');
      }
    } catch {
      setFeedback('Erreur lors du chargement des matchs en direct.');
    } finally {
      setLoadingMatches(false);
    }
  };

  const handleConnectMatchToWindow = async (
    win: ExtraOverlayWindow,
    m: ApiMatchSummary
  ) => {
    setLoadingActionId(`${win.id}-${m.id}`);
    setFeedback(null);
    try {
      const imported = await fetchEspnFullMatch(m.id, m.leagueSlug, {
        includeStandings: false,
        includeProbableLineups: win.kind === 'lineups',
      });
      const isFinished = imported.period === 'Terminé';
      const isPreMatch = imported.period === 'Avant-match';
      const isStopped =
        isFinished || isPreMatch || imported.period === 'Mi-temps';
      const latestRadar = isStopped ? undefined : imported.radarActions?.[0];

      patchWindow(win.id, (prev) => ({
        ...prev,
        title: `${imported.homeTeam.code} vs ${imported.awayTeam.code} (${KIND_META[prev.kind].shortLabel})`,
        connectedFixtureId: m.id,
        connectedLeagueSlug: imported.leagueSlug || m.leagueSlug,
        connectedLabel: `${m.homeName} vs ${m.awayName} (${m.leagueName})`,
        autoSync: !isFinished,
        lastSyncedAt: Date.now(),
        competitionName: imported.competitionName,
        matchStage: imported.matchStage,
        kickoffIso: imported.kickoffIso,
        homeTeam: imported.homeTeam,
        awayTeam: imported.awayTeam,
        homeScore: isPreMatch ? 0 : imported.homeScore,
        awayScore: isPreMatch ? 0 : imported.awayScore,
        period: imported.period,
        addedTime: isPreMatch ? 0 : imported.stoppageMinutes || 0,
        clockRunning: imported.isClockRunning,
        clockBaseSeconds: isPreMatch ? 0 : imported.elapsedSeconds || 0,
        clockStartedAt: imported.isClockRunning ? Date.now() : null,
        scorers: isPreMatch ? [] : imported.scorers,
        lineups: prev.lineups
          ? {
              ...prev.lineups,
              home: imported.homeLineup || prev.lineups.home,
              away: imported.awayLineup || prev.lineups.away,
            }
          : imported.homeLineup && imported.awayLineup
          ? {
              home: imported.homeLineup,
              away: imported.awayLineup,
              portraitTeam: 'home',
              autoSwitchEnabled: true,
              autoSwitchSeconds: 10,
            }
          : undefined,
        radar: prev.radar
          ? {
              ...prev.radar,
              prevX: 50,
              prevY: 50,
              ballX: latestRadar ? latestRadar.x : 50,
              ballY: latestRadar ? latestRadar.y : 50,
              targetX: latestRadar?.x2,
              targetY: latestRadar?.y2,
              activeTeam: latestRadar ? latestRadar.team : 'home',
              activeEvent: isStopped
                ? 'none'
                : latestRadar
                ? latestRadar.eventType
                : 'possession',
              actionLabel: isFinished
                ? 'MATCH TERMINÉ'
                : isPreMatch
                ? 'AVANT-MATCH'
                : imported.period === 'Mi-temps'
                ? 'MI-TEMPS'
                : latestRadar
                ? latestRadar.label
                : `POSSESSION · ${imported.homeTeam.code}`,
              playerName: isStopped ? undefined : latestRadar?.playerName,
              minute: isStopped ? undefined : latestRadar?.minute,
              lastActionId: isStopped ? undefined : latestRadar?.id,
              stats:
                isPreMatch || !imported.radarStats
                  ? prev.radar.stats
                  : imported.radarStats,
              recentActions: isPreMatch ? [] : imported.radarActions,
              updatedAt: Date.now(),
            }
          : undefined,
      }));
      setFeedback(
        `Fenêtre synchronisée avec ${m.homeName} vs ${m.awayName} ! Mise à jour automatique active toutes les 10s.`
      );
    } catch {
      setFeedback('Impossible de connecter ce match pour le moment.');
    } finally {
      setLoadingActionId(null);
    }
  };

  const handleLoadStandingsForWindow = async (
    win: ExtraOverlayWindow,
    slug: string
  ) => {
    setLoadingActionId(`${win.id}-st-${slug}`);
    setFeedback(null);
    try {
      const res = await fetchEspnLeagueStandings(slug);
      patchWindow(win.id, (prev) => ({
        ...prev,
        connectedLeagueSlug: slug,
        connectedLabel: res.title,
        standingsTitle: res.title,
        standings: res.rows,
        autoSync: true,
        lastSyncedAt: Date.now(),
      }));
      setFeedback(`Classement réel « ${res.title} » chargé (${res.rows.length} équipes).`);
    } catch {
      setFeedback('Classement indisponible pour ce championnat.');
    } finally {
      setLoadingActionId(null);
    }
  };

  const handleAddMatchToExtraMultiplex = (
    win: ExtraOverlayWindow,
    m: ApiMatchSummary
  ) => {
    const existing = win.multiplex?.matches || [];
    if (existing.some((x) => x.fixtureId === m.id)) return;
    const item: MultiplexMatchItem = {
      id: `mx-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      fixtureId: m.id,
      leagueSlug: m.leagueSlug,
      leagueName: m.leagueName,
      homeName: m.homeName,
      homeCode: m.homeName.slice(0, 3).toUpperCase(),
      homeLogo: m.homeLogo,
      homeColor: '#064E3B',
      awayName: m.awayName,
      awayCode: m.awayName.slice(0, 3).toUpperCase(),
      awayLogo: m.awayLogo,
      awayColor: '#1E293B',
      homeScore: m.homeScore,
      awayScore: m.awayScore,
      statusLabel: m.statusLabel,
      isLive: Boolean(m.isLive),
      isFinished: Boolean(m.isFinished),
      kickoffTime: m.kickoffTime,
    };
    patchWindow(win.id, (prev) => ({
      ...prev,
      multiplex: {
        title: prev.multiplex?.title || prev.title.toUpperCase(),
        displayMode: prev.multiplex?.displayMode || 'list',
        carouselSeconds: prev.multiplex?.carouselSeconds || 6,
        autoSync: prev.multiplex?.autoSync ?? true,
        matches: [...(prev.multiplex?.matches || []), item],
        lastSyncedAt: Date.now(),
      },
    }));
  };

  const anySyncing = Object.values(syncingWindowIds).some(Boolean);

  return (
    <div className="space-y-5">
      {/* Studio Header & 1-Click Creation Palette */}
      <div className="p-4 rounded-xl bg-slate-900/90 border border-slate-800 space-y-3.5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <Layers className="w-4 h-4 text-[#F59E0B]" />
              <h3 className="text-sm font-bold text-white">
                Studio Fenêtres + (Ajouter &amp; Cumuler des Fenêtres Live)
              </h3>
            </div>
            <p className="text-xs text-slate-400 mt-0.5">
              Créez autant de tableaux de score, radars, classements, multiplex ou compos que vous voulez — tous synchronisés en direct sur l’overlay OBS &amp; TikTok.
            </p>
          </div>
          {extraWindows.length > 0 && (
            <button
              type="button"
              disabled={anySyncing}
              onClick={() => void onSyncAllExtraWindows()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#064E3B] hover:bg-emerald-800 text-[#FDE68A] border border-[#F59E0B]/40 text-xs font-bold whitespace-nowrap shrink-0 disabled:opacity-50"
            >
              <RefreshCw
                className={`w-3.5 h-3.5 ${anySyncing ? 'animate-spin' : ''}`}
              />
              Synchroniser toutes ({extraWindows.length})
            </button>
          )}
        </div>

        {/* 6 One-Click Creation Cards */}
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
          {(Object.keys(KIND_META) as ExtraWindowKind[]).map((kind) => {
            const meta = KIND_META[kind];
            const Icon = meta.icon;
            return (
              <button
                key={kind}
                type="button"
                onClick={() => handleAddWindow(kind)}
                className="flex items-start gap-2.5 p-2.5 rounded-lg bg-slate-950 hover:bg-slate-800/90 border border-slate-800 hover:border-[#F59E0B]/60 text-left transition-colors group"
              >
                <div className="p-1.5 rounded-md bg-[#064E3B]/60 text-[#F59E0B] group-hover:bg-[#F59E0B] group-hover:text-[#0F172A] transition-colors shrink-0">
                  <Icon className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-1 text-xs font-extrabold text-white">
                    <Plus className="w-3 h-3 text-[#F59E0B] shrink-0" />
                    <span className="truncate">{meta.label}</span>
                  </div>
                  <div className="text-[10px] text-slate-400 leading-snug mt-0.5">
                    {meta.desc}
                  </div>
                </div>
              </button>
            );
          })}
        </div>

        {feedback && (
          <div className="p-2.5 rounded-lg bg-[#064E3B]/35 border border-[#F59E0B]/40 text-xs text-[#FDE68A]">
            {feedback}
          </div>
        )}
      </div>

      {/* Created Extra Windows Selector Strip */}
      {extraWindows.length === 0 ? (
        <div className="p-6 rounded-xl bg-slate-900/60 border border-dashed border-slate-700 text-center space-y-1.5">
          <div className="text-sm font-bold text-slate-200">
            Aucune fenêtre supplémentaire pour l’instant
          </div>
          <p className="text-xs text-slate-400 max-w-md mx-auto">
            Exemple : cliquez sur <strong>« + Tableau de Score »</strong> ci-dessus pour afficher un 2e match en direct à côté de votre match principal, ou <strong>« + Classement »</strong> pour afficher deux groupes en même temps.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {/* List of windows */}
          <div className="p-3 rounded-xl bg-slate-900/90 border border-slate-800 space-y-2">
            <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400 px-1">
              Vos fenêtres actives ({extraWindows.length})
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {extraWindows.map((win) => {
                const Icon = KIND_META[win.kind].icon;
                const isSelected = selectedWin?.id === win.id;
                const isSyncingThis = Boolean(syncingWindowIds[win.id]);
                return (
                  <div
                    key={win.id}
                    onClick={() => setSelectedWinId(win.id)}
                    className={`flex items-center justify-between gap-2 p-2.5 rounded-lg border cursor-pointer transition-colors ${
                      isSelected
                        ? 'bg-[#064E3B]/45 border-[#F59E0B]'
                        : 'bg-slate-950 border-slate-800 hover:border-slate-700'
                    }`}
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <Icon className="w-4 h-4 text-[#F59E0B] shrink-0" />
                      <div className="min-w-0">
                        <div className="text-xs font-extrabold text-white truncate">
                          {win.title}
                        </div>
                        <div className="text-[10px] text-slate-400 truncate">
                          {KIND_META[win.kind].shortLabel}
                          {win.connectedLabel ? ` · ${win.connectedLabel}` : ' · Manuel'}
                        </div>
                      </div>
                    </div>

                    <div
                      className="flex items-center gap-1 shrink-0"
                      onClick={(e) => e.stopPropagation()}
                    >
                      {(win.connectedFixtureId ||
                        win.kind === 'standings' ||
                        win.kind === 'multiplex') && (
                        <button
                          type="button"
                          disabled={isSyncingThis}
                          onClick={() => void onSyncExtraWindow(win.id)}
                          className="p-1.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-200 disabled:opacity-50"
                          title="Synchroniser cette fenêtre maintenant"
                        >
                          <RefreshCw
                            className={`w-3.5 h-3.5 ${
                              isSyncingThis ? 'animate-spin' : ''
                            }`}
                          />
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() =>
                          patchWindow(win.id, (p) => ({
                            ...p,
                            visible: !p.visible,
                          }))
                        }
                        className={`p-1.5 rounded text-xs font-bold ${
                          win.visible
                            ? 'bg-[#F59E0B] text-[#0F172A]'
                            : 'bg-slate-800 text-slate-400 hover:text-white'
                        }`}
                        title={win.visible ? 'Masquer' : 'Afficher'}
                      >
                        {win.visible ? (
                          <Eye className="w-3.5 h-3.5" />
                        ) : (
                          <EyeOff className="w-3.5 h-3.5" />
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDuplicateWindow(win)}
                        className="p-1.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-300"
                        title="Dupliquer cette fenêtre"
                      >
                        <CopyPlus className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteWindow(win.id)}
                        className="p-1.5 rounded bg-slate-800 hover:bg-red-900/70 text-slate-300 hover:text-red-200"
                        title="Supprimer cette fenêtre"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Full Editor for Currently Selected Extra Window */}
          {selectedWin && (
            <div className="p-4 rounded-xl bg-slate-900/90 border border-[#F59E0B]/40 space-y-5">
              {/* Header: Name + Visible + AutoSync */}
              <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-800">
                <div className="flex-1 min-w-[200px] space-y-1">
                  <label className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                    Nom de la fenêtre ({KIND_META[selectedWin.kind].label})
                  </label>
                  <input
                    type="text"
                    value={selectedWin.title}
                    onChange={(e) =>
                      patchWindow(selectedWin.id, (p) => ({
                        ...p,
                        title: e.target.value,
                      }))
                    }
                    className="w-full px-3 py-1.5 rounded-lg bg-slate-950 border border-slate-700 text-sm font-bold text-white"
                  />
                </div>

                <div className="flex items-center gap-2 pt-4">
                  <button
                    type="button"
                    onClick={() =>
                      patchWindow(selectedWin.id, (p) => ({
                        ...p,
                        visible: !p.visible,
                      }))
                    }
                    className={`px-3 py-1.5 rounded-lg text-xs font-extrabold whitespace-nowrap ${
                      selectedWin.visible
                        ? 'bg-[#F59E0B] text-[#0F172A]'
                        : 'bg-slate-800 text-slate-300'
                    }`}
                  >
                    {selectedWin.visible
                      ? 'Visible sur l’Overlay'
                      : 'Masquée sur l’Overlay'}
                  </button>
                </div>
              </div>

              {/* LIVE SOURCE CONNECTOR — Scoreboard / Radar / Lineups / Multiplex */}
              {(selectedWin.kind === 'scoreboard' ||
                selectedWin.kind === 'radar' ||
                selectedWin.kind === 'lineups' ||
                selectedWin.kind === 'multiplex') && (
                <div className="p-3.5 rounded-lg bg-slate-950 border border-slate-800 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Link2 className="w-4 h-4 text-[#F59E0B]" />
                      <div>
                        <div className="text-xs font-bold text-white">
                          {selectedWin.kind === 'multiplex'
                            ? 'Ajouter de vrais matchs en direct dans ce Multiplex'
                            : 'Connecter cette fenêtre à un vrai match en direct'}
                        </div>
                        {selectedWin.connectedLabel && (
                          <div className="text-[11px] text-emerald-300 font-semibold">
                            Connecté : {selectedWin.connectedLabel}
                            {selectedWin.lastSyncedAt
                              ? ` · Sync ${new Date(
                                  selectedWin.lastSyncedAt
                                ).toLocaleTimeString('fr-FR', {
                                  hour: '2-digit',
                                  minute: '2-digit',
                                  second: '2-digit',
                                })}`
                              : ''}
                          </div>
                        )}
                      </div>
                    </div>

                    {selectedWin.connectedFixtureId && (
                      <div className="flex items-center gap-2">
                        <label className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-slate-200 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={selectedWin.autoSync !== false}
                            onChange={(e) =>
                              patchWindow(selectedWin.id, (p) => ({
                                ...p,
                                autoSync: e.target.checked,
                              }))
                            }
                            className="accent-[#F59E0B]"
                          />
                          Auto-Sync (10s)
                        </label>
                        <button
                          type="button"
                          onClick={() =>
                            patchWindow(selectedWin.id, (p) => ({
                              ...p,
                              connectedFixtureId: undefined,
                              connectedLabel: undefined,
                              autoSync: false,
                            }))
                          }
                          className="inline-flex items-center gap-1 px-2 py-1 rounded bg-slate-800 hover:bg-red-950 text-[11px] font-bold text-slate-300"
                        >
                          <Unlink className="w-3 h-3" /> Déconnecter
                        </button>
                      </div>
                    )}
                  </div>

                  {/* Match Search Controls */}
                  <div className="flex flex-wrap items-center gap-2">
                    <select
                      value={leagueFilter}
                      onChange={(e) => setLeagueFilter(e.target.value)}
                      className="px-2.5 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-xs text-white"
                    >
                      {ESPN_LEAGUE_PRESETS.map((p) => (
                        <option key={p.slug} value={p.slug}>
                          {p.label}
                        </option>
                      ))}
                    </select>
                    <div className="relative flex-1 min-w-[140px]">
                      <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        placeholder="Filtrer équipe..."
                        className="w-full pl-8 pr-2.5 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-xs text-white"
                      />
                    </div>
                    <button
                      type="button"
                      disabled={loadingMatches}
                      onClick={() => void handleLoadTodayMatches()}
                      className="px-3 py-1.5 rounded-lg bg-[#064E3B] hover:bg-emerald-800 text-xs font-bold text-[#FDE68A] whitespace-nowrap disabled:opacity-50"
                    >
                      {loadingMatches ? 'Chargement...' : 'Matchs du jour'}
                    </button>
                  </div>

                  {availableMatches.length > 0 && (
                    <div className="divide-y divide-slate-800 border border-slate-800 rounded-lg max-h-48 overflow-y-auto bg-slate-900/60">
                      {availableMatches.map((m) => {
                        const busy =
                          loadingActionId === `${selectedWin.id}-${m.id}`;
                        return (
                          <div
                            key={m.id}
                            className="flex items-center justify-between gap-2 px-3 py-2 hover:bg-slate-900"
                          >
                            <div className="min-w-0">
                              <div className="text-[10px] font-bold flex items-center gap-1.5">
                                {m.isLive && (
                                  <span className="text-[#DC2626] uppercase">
                                    DIRECT
                                  </span>
                                )}
                                <span className="text-[#F59E0B] truncate">
                                  {m.leagueName}
                                </span>
                                <span className="text-slate-400 font-clock">
                                  {m.statusLabel}
                                </span>
                              </div>
                              <div className="text-xs font-bold text-white truncate">
                                {m.homeName}{' '}
                                <span className="font-clock text-[#F59E0B]">
                                  {m.homeScore}-{m.awayScore}
                                </span>{' '}
                                {m.awayName}
                              </div>
                            </div>
                            {selectedWin.kind === 'multiplex' ? (
                              <button
                                type="button"
                                onClick={() =>
                                  handleAddMatchToExtraMultiplex(selectedWin, m)
                                }
                                className="px-2.5 py-1 rounded bg-[#F59E0B] hover:bg-amber-400 text-[#0F172A] text-[11px] font-extrabold whitespace-nowrap shrink-0"
                              >
                                + Ajouter
                              </button>
                            ) : (
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() =>
                                  void handleConnectMatchToWindow(selectedWin, m)
                                }
                                className="px-2.5 py-1 rounded bg-[#F59E0B] hover:bg-amber-400 text-[#0F172A] text-[11px] font-extrabold whitespace-nowrap shrink-0 disabled:opacity-50"
                              >
                                {busy ? 'Sync...' : 'Connecter'}
                              </button>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}

              {/* LIVE SOURCE CONNECTOR — Standings */}
              {selectedWin.kind === 'standings' && (
                <div className="p-3.5 rounded-lg bg-slate-950 border border-slate-800 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="text-xs font-bold text-white">
                      Charger un classement réel en direct (ESPN)
                    </div>
                    <label className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-slate-200 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={selectedWin.autoSync !== false}
                        onChange={(e) =>
                          patchWindow(selectedWin.id, (p) => ({
                            ...p,
                            autoSync: e.target.checked,
                          }))
                        }
                        className="accent-[#F59E0B]"
                      />
                      Auto-Sync
                    </label>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <select
                      value={selectedWin.connectedLeagueSlug || 'fra.1'}
                      onChange={(e) =>
                        patchWindow(selectedWin.id, (p) => ({
                          ...p,
                          connectedLeagueSlug: e.target.value,
                        }))
                      }
                      className="flex-1 min-w-[180px] px-2.5 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-xs text-white"
                    >
                      {ESPN_STANDINGS_PRESETS.map((p) => (
                        <option key={p.slug} value={p.slug}>
                          {p.label}
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      disabled={Boolean(
                        loadingActionId?.startsWith(`${selectedWin.id}-st-`)
                      )}
                      onClick={() =>
                        void handleLoadStandingsForWindow(
                          selectedWin,
                          selectedWin.connectedLeagueSlug || 'fra.1'
                        )
                      }
                      className="px-3 py-1.5 rounded-lg bg-[#F59E0B] hover:bg-amber-400 text-[#0F172A] text-xs font-extrabold whitespace-nowrap"
                    >
                      Charger ce classement
                    </button>
                  </div>

                  <div className="space-y-1">
                    <label className="text-[11px] text-slate-400">
                      Titre du tableau
                    </label>
                    <input
                      type="text"
                      value={selectedWin.standingsTitle || ''}
                      onChange={(e) =>
                        patchWindow(selectedWin.id, (p) => ({
                          ...p,
                          standingsTitle: e.target.value,
                        }))
                      }
                      className="w-full px-2.5 py-1.5 rounded bg-slate-900 border border-slate-700 text-xs text-white"
                    />
                  </div>
                </div>
              )}

              {/* MANUAL CONTENT CONTROLS — Scoreboard */}
              {selectedWin.kind === 'scoreboard' && (
                <div className="p-3.5 rounded-lg bg-slate-950 border border-slate-800 space-y-3">
                  <div className="text-xs font-bold text-white">
                    Édition manuelle du Scoreboard
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <label className="text-[11px] text-slate-400">
                        Compétition
                      </label>
                      <input
                        type="text"
                        value={selectedWin.competitionName || ''}
                        onChange={(e) =>
                          patchWindow(selectedWin.id, (p) => ({
                            ...p,
                            competitionName: e.target.value,
                          }))
                        }
                        className="w-full px-2.5 py-1.5 rounded bg-slate-900 border border-slate-700 text-xs text-white"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-[11px] text-slate-400">
                        Période / Statut
                      </label>
                      <select
                        value={selectedWin.period || '1ère MT'}
                        onChange={(e) =>
                          patchWindow(selectedWin.id, (p) => ({
                            ...p,
                            period: e.target.value as MatchPeriod,
                          }))
                        }
                        className="w-full px-2.5 py-1.5 rounded bg-slate-900 border border-slate-700 text-xs text-white"
                      >
                        {MATCH_PERIODS.map((per) => (
                          <option key={per} value={per}>
                            {per}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  {/* Teams & Quick Scores */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {(
                      [
                        ['home', 'Domicile', selectedWin.homeTeam, selectedWin.homeScore ?? 0],
                        ['away', 'Extérieur', selectedWin.awayTeam, selectedWin.awayScore ?? 0],
                      ] as const
                    ).map(([side, label, team, score]) => (
                      <div
                        key={side}
                        className="p-2.5 rounded-lg bg-slate-900 border border-slate-800 space-y-2"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[11px] font-bold text-slate-400">
                            {label}
                          </span>
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() =>
                                patchWindow(selectedWin.id, (p) => ({
                                  ...p,
                                  [side === 'home' ? 'homeScore' : 'awayScore']:
                                    Math.max(
                                      0,
                                      (side === 'home'
                                        ? p.homeScore ?? 0
                                        : p.awayScore ?? 0) - 1
                                    ),
                                }))
                              }
                              className="w-6 h-6 rounded bg-slate-800 hover:bg-slate-700 text-xs font-bold text-white"
                            >
                              -
                            </button>
                            <span className="font-clock text-sm font-black text-[#F59E0B] w-6 text-center">
                              {score}
                            </span>
                            <button
                              type="button"
                              onClick={() =>
                                patchWindow(selectedWin.id, (p) => ({
                                  ...p,
                                  [side === 'home' ? 'homeScore' : 'awayScore']:
                                    (side === 'home'
                                      ? p.homeScore ?? 0
                                      : p.awayScore ?? 0) + 1,
                                }))
                              }
                              className="w-6 h-6 rounded bg-[#064E3B] hover:bg-emerald-800 text-xs font-bold text-[#FDE68A]"
                            >
                              +
                            </button>
                          </div>
                        </div>

                        <div className="grid grid-cols-3 gap-1.5">
                          <input
                            type="text"
                            value={team?.name || ''}
                            onChange={(e) =>
                              patchWindow(selectedWin.id, (p) => {
                                const prevTeam =
                                  side === 'home'
                                    ? p.homeTeam || state.homeTeam
                                    : p.awayTeam || state.awayTeam;
                                return {
                                  ...p,
                                  [side === 'home' ? 'homeTeam' : 'awayTeam']: {
                                    ...prevTeam,
                                    name: e.target.value,
                                  },
                                };
                              })
                            }
                            placeholder="Nom"
                            className="col-span-2 px-2 py-1 rounded bg-slate-950 border border-slate-700 text-xs text-white"
                          />
                          <input
                            type="text"
                            maxLength={4}
                            value={team?.code || ''}
                            onChange={(e) =>
                              patchWindow(selectedWin.id, (p) => {
                                const prevTeam =
                                  side === 'home'
                                    ? p.homeTeam || state.homeTeam
                                    : p.awayTeam || state.awayTeam;
                                return {
                                  ...p,
                                  [side === 'home' ? 'homeTeam' : 'awayTeam']: {
                                    ...prevTeam,
                                    code: e.target.value.toUpperCase(),
                                  },
                                };
                              })
                            }
                            placeholder="COD"
                            className="px-2 py-1 rounded bg-slate-950 border border-slate-700 text-xs font-bold uppercase text-white text-center"
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* MANUAL CONTENT CONTROLS — Radar */}
              {selectedWin.kind === 'radar' && selectedWin.radar && (
                <div className="p-3.5 rounded-lg bg-slate-950 border border-slate-800 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="text-xs font-bold text-white">
                      Mode &amp; Actions du Radar supplémentaire
                    </div>
                    <div className="flex items-center gap-1.5">
                      {(
                        [
                          ['possession_zone', 'Zones Possession'],
                          ['hybrid', 'Hybride'],
                          ['ball', 'Ballon'],
                        ] as [RadarDisplayMode, string][]
                      ).map(([mId, mLabel]) => (
                        <button
                          key={mId}
                          type="button"
                          onClick={() =>
                            patchWindow(selectedWin.id, (p) => ({
                              ...p,
                              radar: p.radar
                                ? {
                                    ...p.radar,
                                    displayMode: mId,
                                    showBall: mId !== 'possession_zone',
                                    updatedAt: Date.now(),
                                  }
                                : p.radar,
                            }))
                          }
                          className={`px-2 py-1 rounded text-[11px] font-bold ${
                            (selectedWin.radar?.displayMode || 'possession_zone') ===
                            mId
                              ? 'bg-[#F59E0B] text-[#0F172A]'
                              : 'bg-slate-800 text-slate-300'
                          }`}
                        >
                          {mLabel}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        patchWindow(selectedWin.id, (p) => ({
                          ...p,
                          radar: p.radar
                            ? {
                                ...p.radar,
                                activeTeam: 'home',
                                activeEvent: 'possession',
                                actionLabel: `POSSESSION · ${
                                  (p.homeTeam || state.homeTeam).code
                                }`,
                                ballX: 64,
                                ballY: 50,
                                updatedAt: Date.now(),
                              }
                            : p.radar,
                        }))
                      }
                      className="px-2 py-1.5 rounded bg-slate-900 hover:bg-slate-800 border border-slate-700 text-xs font-bold text-white truncate"
                    >
                      Poss. {(selectedWin.homeTeam || state.homeTeam).code}
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        patchWindow(selectedWin.id, (p) => ({
                          ...p,
                          radar: p.radar
                            ? {
                                ...p.radar,
                                activeTeam: 'home',
                                activeEvent: 'dangerous_attack',
                                actionLabel: 'ATTAQUE DANGEREUSE',
                                ballX: 82,
                                ballY: 50,
                                targetX: 94,
                                targetY: 50,
                                updatedAt: Date.now(),
                              }
                            : p.radar,
                        }))
                      }
                      className="px-2 py-1.5 rounded bg-red-950/60 hover:bg-red-900/60 border border-red-500/40 text-xs font-bold text-red-200 truncate"
                    >
                      Attaque {(selectedWin.homeTeam || state.homeTeam).code}
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        patchWindow(selectedWin.id, (p) => ({
                          ...p,
                          radar: p.radar
                            ? {
                                ...p.radar,
                                activeTeam: 'away',
                                activeEvent: 'possession',
                                actionLabel: `POSSESSION · ${
                                  (p.awayTeam || state.awayTeam).code
                                }`,
                                ballX: 36,
                                ballY: 50,
                                updatedAt: Date.now(),
                              }
                            : p.radar,
                        }))
                      }
                      className="px-2 py-1.5 rounded bg-slate-900 hover:bg-slate-800 border border-slate-700 text-xs font-bold text-white truncate"
                    >
                      Poss. {(selectedWin.awayTeam || state.awayTeam).code}
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        patchWindow(selectedWin.id, (p) => ({
                          ...p,
                          radar: p.radar
                            ? {
                                ...p.radar,
                                activeTeam: 'away',
                                activeEvent: 'dangerous_attack',
                                actionLabel: 'ATTAQUE DANGEREUSE',
                                ballX: 18,
                                ballY: 50,
                                targetX: 6,
                                targetY: 50,
                                updatedAt: Date.now(),
                              }
                            : p.radar,
                        }))
                      }
                      className="px-2 py-1.5 rounded bg-red-950/60 hover:bg-red-900/60 border border-red-500/40 text-xs font-bold text-red-200 truncate"
                    >
                      Attaque {(selectedWin.awayTeam || state.awayTeam).code}
                    </button>
                  </div>
                </div>
              )}

              {/* MANUAL CONTENT CONTROLS — Multiplex */}
              {selectedWin.kind === 'multiplex' && selectedWin.multiplex && (
                <div className="p-3.5 rounded-lg bg-slate-950 border border-slate-800 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <input
                      type="text"
                      value={selectedWin.multiplex.title}
                      onChange={(e) =>
                        patchWindow(selectedWin.id, (p) => ({
                          ...p,
                          multiplex: p.multiplex
                            ? { ...p.multiplex, title: e.target.value }
                            : p.multiplex,
                        }))
                      }
                      className="flex-1 min-w-[160px] px-2.5 py-1.5 rounded bg-slate-900 border border-slate-700 text-xs font-bold text-white"
                    />
                    <div className="inline-flex rounded bg-slate-900 border border-slate-700 p-0.5">
                      {(['list', 'carousel'] as const).map((dm) => (
                        <button
                          key={dm}
                          type="button"
                          onClick={() =>
                            patchWindow(selectedWin.id, (p) => ({
                              ...p,
                              multiplex: p.multiplex
                                ? { ...p.multiplex, displayMode: dm }
                                : p.multiplex,
                            }))
                          }
                          className={`px-2.5 py-1 rounded text-[11px] font-bold ${
                            selectedWin.multiplex?.displayMode === dm
                              ? 'bg-[#064E3B] text-[#FDE68A]'
                              : 'text-slate-400'
                          }`}
                        >
                          {dm === 'list' ? 'Liste' : 'Carrousel'}
                        </button>
                      ))}
                    </div>
                  </div>

                  {selectedWin.multiplex.matches.length === 0 ? (
                    <div className="text-xs text-slate-400 text-center py-2">
                      Cliquez sur « Matchs du jour » ci-dessus pour ajouter des matchs dans ce multiplex.
                    </div>
                  ) : (
                    <div className="space-y-1.5">
                      {selectedWin.multiplex.matches.map((m) => (
                        <div
                          key={m.id}
                          className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded bg-slate-900 border border-slate-800 text-xs"
                        >
                          <span className="font-bold text-white truncate">
                            {m.homeName}{' '}
                            <span className="font-clock text-[#F59E0B]">
                              {m.homeScore}-{m.awayScore}
                            </span>{' '}
                            {m.awayName}
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              patchWindow(selectedWin.id, (p) => ({
                                ...p,
                                multiplex: p.multiplex
                                  ? {
                                      ...p.multiplex,
                                      matches: p.multiplex.matches.filter(
                                        (x) => x.id !== m.id
                                      ),
                                    }
                                  : p.multiplex,
                              }))
                            }
                            className="text-slate-400 hover:text-red-400 shrink-0"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* MANUAL CONTENT CONTROLS — Lineups */}
              {selectedWin.kind === 'lineups' && selectedWin.lineups && (
                <div className="p-3.5 rounded-lg bg-slate-950 border border-slate-800 flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        patchWindow(selectedWin.id, (p) => ({
                          ...p,
                          lineups: p.lineups
                            ? { ...p.lineups, portraitTeam: 'home' }
                            : p.lineups,
                        }))
                      }
                      className={`px-3 py-1.5 rounded-lg text-xs font-bold ${
                        selectedWin.lineups.portraitTeam === 'home'
                          ? 'bg-[#064E3B] text-[#FDE68A] border border-[#F59E0B]/50'
                          : 'bg-slate-800 text-slate-300'
                      }`}
                    >
                      {(selectedWin.homeTeam || state.homeTeam).name}
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        patchWindow(selectedWin.id, (p) => ({
                          ...p,
                          lineups: p.lineups
                            ? { ...p.lineups, portraitTeam: 'away' }
                            : p.lineups,
                        }))
                      }
                      className={`px-3 py-1.5 rounded-lg text-xs font-bold ${
                        selectedWin.lineups.portraitTeam === 'away'
                          ? 'bg-[#064E3B] text-[#FDE68A] border border-[#F59E0B]/50'
                          : 'bg-slate-800 text-slate-300'
                      }`}
                    >
                      {(selectedWin.awayTeam || state.awayTeam).name}
                    </button>
                  </div>
                  <label className="inline-flex items-center gap-2 text-xs text-slate-200 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={selectedWin.lineups.autoSwitchEnabled}
                      onChange={(e) =>
                        patchWindow(selectedWin.id, (p) => ({
                          ...p,
                          lineups: p.lineups
                            ? {
                                ...p.lineups,
                                autoSwitchEnabled: e.target.checked,
                              }
                            : p.lineups,
                        }))
                      }
                      className="accent-[#F59E0B]"
                    />
                    Alternance auto Dom / Ext
                  </label>
                </div>
              )}

              {/* MANUAL CONTENT CONTROLS — Free Note / Stat Card */}
              {selectedWin.kind === 'note' && (
                <div className="p-3.5 rounded-lg bg-slate-950 border border-slate-800 space-y-2.5">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <div className="space-y-1">
                      <label className="text-[11px] text-slate-400">
                        Étiquette (ex : INFO, STAT, LIVE)
                      </label>
                      <input
                        type="text"
                        value={selectedWin.noteBadge || ''}
                        onChange={(e) =>
                          patchWindow(selectedWin.id, (p) => ({
                            ...p,
                            noteBadge: e.target.value,
                          }))
                        }
                        className="w-full px-2.5 py-1.5 rounded bg-slate-900 border border-slate-700 text-xs text-white"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-[11px] text-slate-400">
                        Chiffre ou Titre fort (optionnel)
                      </label>
                      <input
                        type="text"
                        value={selectedWin.noteValue || ''}
                        onChange={(e) =>
                          patchWindow(selectedWin.id, (p) => ({
                            ...p,
                            noteValue: e.target.value,
                          }))
                        }
                        className="w-full px-2.5 py-1.5 rounded bg-slate-900 border border-slate-700 text-xs font-bold text-[#F59E0B]"
                      />
                    </div>
                  </div>
                  <div className="space-y-1">
                    <label className="text-[11px] text-slate-400">
                      Texte de la fenêtre
                    </label>
                    <textarea
                      rows={3}
                      value={selectedWin.noteBody || ''}
                      onChange={(e) =>
                        patchWindow(selectedWin.id, (p) => ({
                          ...p,
                          noteBody: e.target.value,
                        }))
                      }
                      className="w-full px-2.5 py-1.5 rounded bg-slate-900 border border-slate-700 text-xs text-white"
                    />
                  </div>
                </div>
              )}

              {/* LAYOUT, POSITION, SCALE & STYLE CONTROLS */}
              <div className="p-3.5 rounded-lg bg-slate-950 border border-slate-800 space-y-3">
                <div className="text-xs font-bold text-white">
                  Position, Taille &amp; Apparence sur l’Overlay
                </div>

                {/* Anchor 9-Point Grid */}
                <div className="grid grid-cols-3 gap-1.5">
                  {ANCHOR_OPTIONS.map((a) => (
                    <button
                      key={a.id}
                      type="button"
                      onClick={() =>
                        patchWindow(selectedWin.id, (p) => ({
                          ...p,
                          anchor: a.id,
                        }))
                      }
                      className={`py-1.5 rounded text-[11px] font-bold transition-colors ${
                        selectedWin.anchor === a.id
                          ? 'bg-[#064E3B] text-[#FDE68A] border border-[#F59E0B]'
                          : 'bg-slate-900 text-slate-300 border border-slate-800 hover:bg-slate-800'
                      }`}
                    >
                      {a.label}
                    </button>
                  ))}
                </div>

                {/* Sliders: Scale, Offset X, Offset Y */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="space-y-1">
                    <div className="flex justify-between text-[11px]">
                      <span className="text-slate-400">Taille</span>
                      <span className="font-clock font-bold text-[#F59E0B]">
                        {selectedWin.scale}%
                      </span>
                    </div>
                    <input
                      type="range"
                      min={50}
                      max={150}
                      value={selectedWin.scale}
                      onChange={(e) =>
                        patchWindow(selectedWin.id, (p) => ({
                          ...p,
                          scale: Number(e.target.value),
                        }))
                      }
                      className="w-full accent-[#F59E0B]"
                    />
                  </div>
                  <div className="space-y-1">
                    <div className="flex justify-between text-[11px]">
                      <span className="text-slate-400">Décalage X</span>
                      <span className="font-clock font-bold text-white">
                        {selectedWin.offsetX}px
                      </span>
                    </div>
                    <input
                      type="range"
                      min={-400}
                      max={400}
                      value={selectedWin.offsetX}
                      onChange={(e) =>
                        patchWindow(selectedWin.id, (p) => ({
                          ...p,
                          offsetX: Number(e.target.value),
                        }))
                      }
                      className="w-full accent-[#F59E0B]"
                    />
                  </div>
                  <div className="space-y-1">
                    <div className="flex justify-between text-[11px]">
                      <span className="text-slate-400">Décalage Y</span>
                      <span className="font-clock font-bold text-white">
                        {selectedWin.offsetY}px
                      </span>
                    </div>
                    <input
                      type="range"
                      min={-400}
                      max={400}
                      value={selectedWin.offsetY}
                      onChange={(e) =>
                        patchWindow(selectedWin.id, (p) => ({
                          ...p,
                          offsetY: Number(e.target.value),
                        }))
                      }
                      className="w-full accent-[#F59E0B]"
                    />
                  </div>
                </div>

                {/* Optional Per-Window Accent Color & Opacity */}
                <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-800">
                  <div className="flex items-center gap-2">
                    <span className="text-[11px] text-slate-400">
                      Couleur d’accent :
                    </span>
                    <input
                      type="color"
                      value={selectedWin.accentColor || state.theme.accentColor}
                      onChange={(e) =>
                        patchWindow(selectedWin.id, (p) => ({
                          ...p,
                          accentColor: e.target.value,
                        }))
                      }
                      className="w-7 h-7 rounded bg-transparent border border-slate-700 cursor-pointer"
                    />
                    {selectedWin.accentColor && (
                      <button
                        type="button"
                        onClick={() =>
                          patchWindow(selectedWin.id, (p) => ({
                            ...p,
                            accentColor: undefined,
                          }))
                        }
                        className="text-[10px] text-slate-400 hover:text-white underline"
                      >
                        Thème global
                      </button>
                    )}
                  </div>

                  <div className="flex items-center gap-2 min-w-[160px]">
                    <span className="text-[11px] text-slate-400 whitespace-nowrap">
                      Opacité :
                    </span>
                    <input
                      type="range"
                      min={65}
                      max={100}
                      value={
                        selectedWin.surfaceOpacity ?? state.theme.surfaceOpacity
                      }
                      onChange={(e) =>
                        patchWindow(selectedWin.id, (p) => ({
                          ...p,
                          surfaceOpacity: Number(e.target.value),
                        }))
                      }
                      className="w-24 accent-[#F59E0B]"
                    />
                    <span className="font-clock text-[11px] text-white w-8">
                      {selectedWin.surfaceOpacity ?? state.theme.surfaceOpacity}%
                    </span>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
