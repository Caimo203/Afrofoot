import React, { useRef, useState } from 'react';
import {
  BarChart3,
  Crosshair,
  Link2,
  Radio,
  RefreshCw,
  Zap,
} from 'lucide-react';
import {
  ApiMatchSummary,
  searchEspnMatches,
} from '../../services/sportsApi';
import {
  BroadcastState,
  RadarAction,
  RadarDisplayMode,
  RadarEventType,
  RadarMatchStats,
  SoundActionId,
} from '../../types/broadcast';
import { RADAR_EVENT_LABELS } from '../overlay/RadarModule';

function radarEventToSound(eventType: RadarEventType): SoundActionId | null {
  switch (eventType) {
    case 'goal':
      return 'goal';
    case 'corner':
      return 'corner';
    case 'foul':
    case 'free_kick':
      return 'foul';
    case 'shot_on_target':
    case 'save':
      return 'shot_on_target';
    case 'offside':
      return 'offside';
    default:
      return null;
  }
}

interface RadarTabProps {
  state: BroadcastState;
  updateState: (updater: (prev: BroadcastState) => BroadcastState) => void;
  onSyncNow: () => Promise<void>;
  onAutomateAllRadar: () => Promise<boolean>;
  onConnectQuickMatch: (match: ApiMatchSummary) => Promise<void>;
  onOpenMatchesTab: () => void;
  onTriggerSound: (action: SoundActionId, forcePlay?: boolean) => void;
  isSyncingNow: boolean;
}

const QUICK_EVENTS: { type: RadarEventType; label: string }[] = [
  { type: 'dangerous_attack', label: 'Attaque dangereuse' },
  { type: 'shot_on_target', label: 'Tir cadré' },
  { type: 'shot_blocked', label: 'Tir contré' },
  { type: 'save', label: 'Arrêt gardien' },
  { type: 'possession', label: 'Possession' },
  { type: 'corner', label: 'Corner' },
  { type: 'free_kick', label: 'Coup franc' },
  { type: 'foul', label: 'Faute' },
  { type: 'offside', label: 'Hors-jeu' },
  { type: 'goal_kick', label: 'Sortie de but' },
];

export const RadarTab: React.FC<RadarTabProps> = ({
  state,
  updateState,
  onSyncNow,
  onAutomateAllRadar,
  onConnectQuickMatch,
  onOpenMatchesTab,
  onTriggerSound,
  isSyncingNow,
}) => {
  const pitchRef = useRef<HTMLDivElement | null>(null);
  const [dragging, setDragging] = useState(false);
  const [quickMatches, setQuickMatches] = useState<ApiMatchSummary[]>([]);
  const [loadingQuick, setLoadingQuick] = useState(false);
  const [connectingId, setConnectingId] = useState<string | null>(null);
  const [feedbackMsg, setFeedbackMsg] = useState<string | null>(null);

  const isConnected = Boolean(state.apiSync.connectedFixtureId);
  const isFullyAutomated =
    isConnected &&
    state.radar.autoSyncRadar &&
    state.radar.showStats &&
    state.apiSync.syncRadar &&
    state.apiSync.autoSyncEnabled;

  const loadTodayMatchesInline = async () => {
    setLoadingQuick(true);
    setFeedbackMsg(null);
    try {
      const today = new Date().toISOString().slice(0, 10);
      const list = await searchEspnMatches(today, 'all', '');
      setQuickMatches(list.slice(0, 12));
      if (list.length === 0) {
        setFeedbackMsg(
          'Aucun match trouvé pour aujourd’hui. Ouvrez « Matchs du Jour & Live » pour choisir une autre date.'
        );
      }
    } catch {
      setFeedbackMsg(
        'Impossible de charger les matchs en direct. Réessayez dans un instant.'
      );
    } finally {
      setLoadingQuick(false);
    }
  };

  const handleClickAutomateAll = async () => {
    setFeedbackMsg(null);
    const hadMatch = await onAutomateAllRadar();
    if (hadMatch) {
      setFeedbackMsg(
        'Radar 100 % automatisé (actions réelles, possession, corners, tirs) — synchronisation rapide toutes les 3s activée !'
      );
    } else {
      setFeedbackMsg(
        'Choisissez un match en direct ci-dessous pour alimenter le radar avec les vraies actions, la possession et les corners.'
      );
      await loadTodayMatchesInline();
    }
  };

  const handleToggleAutoRadar = async () => {
    const nextAuto = !state.radar.autoSyncRadar;
    updateState((prev) => ({
      ...prev,
      radar: {
        ...prev.radar,
        autoSyncRadar: nextAuto,
      },
      apiSync: nextAuto
        ? {
            ...prev.apiSync,
            syncRadar: true,
            autoSyncEnabled: Boolean(prev.apiSync.connectedFixtureId),
          }
        : prev.apiSync,
    }));

    if (nextAuto) {
      if (isConnected) {
        await onSyncNow();
      } else {
        setFeedbackMsg(
          'Sélectionnez un match ci-dessous pour que le radar suive les vraies actions.'
        );
        await loadTodayMatchesInline();
      }
    }
  };

  const handlePickQuickMatch = async (m: ApiMatchSummary) => {
    setConnectingId(m.id);
    setFeedbackMsg(null);
    try {
      await onConnectQuickMatch(m);
      setQuickMatches([]);
      setFeedbackMsg(
        `Connecté à ${m.homeName} vs ${m.awayName} ! Le radar suit désormais les vraies actions, la possession et les corners toutes les 3 secondes.`
      );
    } catch {
      setFeedbackMsg('Erreur lors de la connexion au match sélectionné.');
    } finally {
      setConnectingId(null);
    }
  };

  const moveBallFromPointer = (clientX: number, clientY: number) => {
    const el = pitchRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const x = Math.max(
      0,
      Math.min(100, ((clientX - rect.left) / rect.width) * 100)
    );
    const y = Math.max(
      0,
      Math.min(100, ((clientY - rect.top) / rect.height) * 100)
    );

    updateState((prev) => ({
      ...prev,
      radar: {
        ...prev.radar,
        prevX: prev.radar.ballX,
        prevY: prev.radar.ballY,
        ballX: Math.round(x * 10) / 10,
        ballY: Math.round(y * 10) / 10,
        targetX: undefined,
        targetY: undefined,
        updatedAt: Date.now(),
      },
    }));
  };

  const triggerTeamEvent = (
    team: 'home' | 'away',
    eventType: RadarEventType
  ) => {
    updateState((prev) => {
      const isHome = team === 'home';
      let nextX = isHome ? 64 : 36;
      let nextY = 50;
      let targetX: number | undefined;
      let targetY: number | undefined;

      if (eventType === 'corner') {
        nextX = isHome ? 96 : 4;
        nextY = prev.radar.ballY < 50 ? 6 : 94;
        targetX = isHome ? 88 : 12;
        targetY = 50;
      } else if (eventType === 'goal_kick') {
        nextX = isHome ? 8 : 92;
        nextY = 50;
      } else if (eventType === 'dangerous_attack') {
        nextX = isHome ? 80 : 20;
        targetX = isHome ? 93 : 7;
        targetY = 50;
      } else if (eventType === 'shot_on_target' || eventType === 'save') {
        nextX = isHome ? 86 : 14;
        nextY = 44;
        targetX = isHome ? 98 : 2;
        targetY = 50;
      } else if (eventType === 'shot_blocked') {
        nextX = isHome ? 82 : 18;
        nextY = 48;
        targetX = isHome ? 90 : 10;
        targetY = 50;
      } else if (eventType === 'free_kick' || eventType === 'foul') {
        nextX = isHome ? 68 : 32;
        nextY = 42;
      } else if (eventType === 'offside') {
        nextX = isHome ? 76 : 24;
        nextY = 55;
      }

      const label =
        eventType === 'possession'
          ? `POSSESSION · ${
              isHome ? prev.homeTeam.code : prev.awayTeam.code
            }`
          : RADAR_EVENT_LABELS[eventType];

      return {
        ...prev,
        radar: {
          ...prev.radar,
          prevX: prev.radar.ballX,
          prevY: prev.radar.ballY,
          ballX: nextX,
          ballY: nextY,
          targetX,
          targetY,
          activeTeam: team,
          activeEvent: eventType,
          actionLabel: label,
          playerName: undefined,
          minute: undefined,
          updatedAt: Date.now(),
        },
      };
    });
    const snd = radarEventToSound(eventType);
    if (snd) {
      onTriggerSound(snd);
    }
  };

  const setEvent = (eventType: RadarEventType) => {
    triggerTeamEvent(state.radar.activeTeam, eventType);
  };

  const applyRealAction = (action: RadarAction) => {
    updateState((prev) => ({
      ...prev,
      radar: {
        ...prev.radar,
        prevX: prev.radar.ballX,
        prevY: prev.radar.ballY,
        ballX: action.x,
        ballY: action.y,
        targetX: action.x2,
        targetY: action.y2,
        activeTeam: action.team,
        activeEvent: action.eventType,
        actionLabel: action.label,
        actionDetail: action.detail,
        playerName: action.playerName,
        minute: action.minute,
        lastActionId: action.id,
        updatedAt: Date.now(),
      },
    }));
    const snd = radarEventToSound(action.eventType);
    if (snd) {
      onTriggerSound(snd);
    }
  };

  const updateStatField = (field: keyof RadarMatchStats, value: number) => {
    const safe = Math.max(0, Math.min(field.includes('Possession') ? 100 : 99, value));
    updateState((prev) => {
      const nextStats: RadarMatchStats = {
        ...prev.radar.stats,
        [field]: safe,
      };
      if (field === 'homePossession') {
        nextStats.awayPossession = 100 - safe;
      } else if (field === 'awayPossession') {
        nextStats.homePossession = 100 - safe;
      }
      return {
        ...prev,
        radar: {
          ...prev.radar,
          stats: nextStats,
          updatedAt: Date.now(),
        },
      };
    });
  };

  const lastSyncLabel = state.apiSync.lastSyncedAt
    ? new Date(state.apiSync.lastSyncedAt).toLocaleTimeString('fr-FR', {
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
      })
    : null;

  return (
    <div className="space-y-5">
      {/* Full Radar Automation Header Card */}
      <div className="p-4 rounded-xl bg-slate-900/90 border border-slate-800 space-y-3.5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <h3 className="text-sm font-bold text-white">
              Radar de Match 2D Live (Actions réelles, Possession &amp; Corners)
            </h3>
            <p className="text-xs text-slate-400 mt-0.5">
              {isConnected
                ? `Connecté : ${state.apiSync.connectedFixtureLabel}${
                    lastSyncLabel ? ` · Dernière sync ${lastSyncLabel}` : ''
                  }`
                : 'Aucun match connecté — cliquez sur « Automatiser tout le Radar » pour choisir un match en direct'}
            </p>
          </div>

          <button
            type="button"
            onClick={() =>
              updateState((prev) => ({
                ...prev,
                modules: {
                  ...prev.modules,
                  radar: {
                    ...prev.modules.radar,
                    visible: !prev.modules.radar.visible,
                  },
                },
              }))
            }
            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors whitespace-nowrap shrink-0 ${
              state.modules.radar.visible
                ? 'bg-slate-800 text-[#FDE68A] border border-[#F59E0B]/40'
                : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
            }`}
          >
            {state.modules.radar.visible
              ? 'Masquer le Radar'
              : 'Afficher le Radar'}
          </button>
        </div>

        {/* Primary Automation & Instant Refresh Action Row */}
        <div className="flex flex-wrap items-center gap-2 pt-1">
          <button
            type="button"
            disabled={isSyncingNow || loadingQuick}
            onClick={() => void handleClickAutomateAll()}
            className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-lg text-xs font-extrabold transition-colors whitespace-nowrap shrink-0 disabled:opacity-60 ${
              isFullyAutomated
                ? 'bg-[#064E3B] hover:bg-emerald-900 text-[#FDE68A] border border-[#F59E0B]'
                : 'bg-[#F59E0B] hover:bg-amber-400 text-[#0F172A]'
            }`}
          >
            <Zap className="w-4 h-4 shrink-0" />
            {isFullyAutomated
              ? `Tout le Radar Automatisé (${state.apiSync.syncIntervalSeconds || 3}s)`
              : 'Automatiser tout le Radar (Direct)'}
          </button>

          <button
            type="button"
            disabled={!isConnected || isSyncingNow}
            onClick={() => void onSyncNow()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-bold text-white transition-colors whitespace-nowrap shrink-0 disabled:opacity-40"
          >
            <RefreshCw
              className={`w-3.5 h-3.5 ${isSyncingNow ? 'animate-spin' : ''}`}
            />
            Actualiser maintenant
          </button>

          <button
            type="button"
            onClick={() => void handleToggleAutoRadar()}
            className={`inline-flex items-center gap-1.5 px-3 py-2.5 rounded-lg text-xs font-bold transition-colors whitespace-nowrap shrink-0 ${
              state.radar.autoSyncRadar
                ? 'bg-slate-800 text-emerald-300 border border-emerald-500/40'
                : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
            }`}
          >
            <Radio className="w-3.5 h-3.5" />
            {state.radar.autoSyncRadar
              ? 'Suivi Actions : ACTIF'
              : 'Suivi Actions : MANUEL'}
          </button>
        </div>

        {feedbackMsg && (
          <div className="p-2.5 rounded-lg bg-[#064E3B]/35 border border-[#F59E0B]/40 text-xs text-[#FDE68A]">
            {feedbackMsg}
          </div>
        )}

        {/* Inline Quick Live Match Picker if no match connected yet */}
        {!isConnected && (
          <div className="p-3 rounded-lg bg-slate-950 border border-slate-800 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-bold text-white">
                <Link2 className="w-3.5 h-3.5 text-[#F59E0B]" />
                Connecter un vrai match au radar
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={loadingQuick}
                  onClick={() => void loadTodayMatchesInline()}
                  className="px-2.5 py-1 rounded bg-[#064E3B] hover:bg-emerald-800 text-[11px] font-bold text-white whitespace-nowrap"
                >
                  {loadingQuick ? 'Chargement...' : 'Matchs en direct'}
                </button>
                <button
                  type="button"
                  onClick={onOpenMatchesTab}
                  className="px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 text-[11px] font-semibold text-slate-200 whitespace-nowrap"
                >
                  Tous les championnats
                </button>
              </div>
            </div>

            {quickMatches.length > 0 && (
              <div className="divide-y divide-slate-800 border border-slate-800 rounded-lg max-h-52 overflow-y-auto">
                {quickMatches.map((m) => (
                  <div
                    key={m.id}
                    className="flex items-center justify-between gap-2 px-3 py-2 hover:bg-slate-900"
                  >
                    <div className="min-w-0">
                      <div className="text-[10px] font-bold flex items-center gap-1.5">
                        {m.isLive && (
                          <span className="text-[#DC2626] uppercase">DIRECT</span>
                        )}
                        {!m.isLive && m.isFinished && (
                          <span className="text-red-300 uppercase">TERMINÉ</span>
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
                    <button
                      type="button"
                      disabled={connectingId === m.id}
                      onClick={() => void handlePickQuickMatch(m)}
                      className="px-2.5 py-1 rounded bg-[#F59E0B] hover:bg-amber-400 text-[#0F172A] text-[11px] font-extrabold whitespace-nowrap shrink-0"
                    >
                      {connectingId === m.id ? 'Sync...' : 'Connecter'}
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Mode d'affichage du Radar : Zones Possession / Attaque Dangereuse & Affichage du Ballon */}
      <div className="p-4 rounded-xl bg-slate-900/90 border border-slate-800 space-y-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-bold text-white">
              Mode d’affichage du Radar &amp; Ballon
            </h3>
            <p className="text-[11px] text-slate-400">
              Le ballon ne bouge plus au hasard : uniquement sur les vraies actions. Vous pouvez aussi le masquer pour afficher les zones de possession et d’attaque dangereuse.
            </p>
          </div>
          <button
            type="button"
            onClick={() =>
              updateState((p) => {
                const currentlyShown =
                  p.radar.showBall !== false &&
                  p.radar.displayMode !== 'possession_zone';
                return {
                  ...p,
                  radar: {
                    ...p.radar,
                    showBall: !currentlyShown,
                    displayMode: !currentlyShown
                      ? p.radar.displayMode === 'possession_zone'
                        ? 'hybrid'
                        : p.radar.displayMode || 'hybrid'
                      : 'possession_zone',
                    updatedAt: Date.now(),
                  },
                };
              })
            }
            className={`px-3 py-1.5 rounded-lg text-xs font-extrabold transition-colors whitespace-nowrap shrink-0 ${
              state.radar.showBall !== false &&
              state.radar.displayMode !== 'possession_zone'
                ? 'bg-[#064E3B] text-[#FDE68A] border border-[#F59E0B]/50'
                : 'bg-slate-800 text-slate-300 border border-slate-700 hover:bg-slate-700'
            }`}
          >
            {state.radar.showBall !== false &&
            state.radar.displayMode !== 'possession_zone'
              ? 'Ballon : AFFICHÉ (Cliquer pour enlever)'
              : 'Ballon : MASQUÉ (Mode Possession / Attaque)'}
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
          {(
            [
              {
                id: 'possession_zone' as RadarDisplayMode,
                title: 'Zones Possession & Attaque',
                desc: 'Sans ballon — affiche l’équipe en possession et la zone d’attaque',
              },
              {
                id: 'hybrid' as RadarDisplayMode,
                title: 'Hybride (Zones + Ballon)',
                desc: 'Zones territoriales + ballon positionné sur les vraies actions',
              },
              {
                id: 'ball' as RadarDisplayMode,
                title: 'Ballon seul (Événements)',
                desc: 'Terrain épuré avec point ballon uniquement sur actions réelles',
              },
            ] as const
          ).map((mode) => {
            const active = (state.radar.displayMode || 'hybrid') === mode.id;
            return (
              <button
                key={mode.id}
                type="button"
                onClick={() =>
                  updateState((p) => ({
                    ...p,
                    radar: {
                      ...p.radar,
                      displayMode: mode.id,
                      showBall: mode.id !== 'possession_zone',
                      updatedAt: Date.now(),
                    },
                  }))
                }
                className={`p-2.5 rounded-lg border text-left transition-colors ${
                  active
                    ? 'bg-[#064E3B]/55 border-[#F59E0B] text-white'
                    : 'bg-slate-950 border-slate-800 text-slate-300 hover:border-slate-700'
                }`}
              >
                <div className="text-xs font-extrabold">{mode.title}</div>
                <div className="text-[10px] text-slate-400 mt-0.5 leading-snug">
                  {mode.desc}
                </div>
              </button>
            );
          })}
        </div>

        {/* 1-Click Direct Team Possession / Dangerous Attack Trigger Bar */}
        <div className="pt-2 border-t border-slate-800 space-y-2">
          <div className="text-[11px] font-bold text-slate-300">
            Commandes directes : Équipe en possession &amp; Attaque dangereuse (1 clic)
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            <button
              type="button"
              onClick={() => triggerTeamEvent('home', 'possession')}
              className="px-2.5 py-2 rounded-lg bg-slate-950 hover:bg-slate-800 border border-slate-700 text-xs font-bold text-white truncate"
            >
              Possession {state.homeTeam.code} →
            </button>
            <button
              type="button"
              onClick={() => triggerTeamEvent('home', 'dangerous_attack')}
              className="px-2.5 py-2 rounded-lg bg-red-950/50 hover:bg-red-900/60 border border-red-500/40 text-xs font-extrabold text-red-200 truncate"
            >
              Attaque Dang. {state.homeTeam.code}
            </button>
            <button
              type="button"
              onClick={() => triggerTeamEvent('away', 'possession')}
              className="px-2.5 py-2 rounded-lg bg-slate-950 hover:bg-slate-800 border border-slate-700 text-xs font-bold text-white truncate"
            >
              ← Possession {state.awayTeam.code}
            </button>
            <button
              type="button"
              onClick={() => triggerTeamEvent('away', 'dangerous_attack')}
              className="px-2.5 py-2 rounded-lg bg-red-950/50 hover:bg-red-900/60 border border-red-500/40 text-xs font-extrabold text-red-200 truncate"
            >
              Attaque Dang. {state.awayTeam.code}
            </button>
          </div>
        </div>
      </div>

      {/* Live Match Stats (Possession, Corners, Shots, On Target, Fouls, Offsides) */}
      <div className="p-4 rounded-xl bg-slate-900/90 border border-slate-800 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <BarChart3 className="w-4 h-4 text-[#F59E0B]" />
            <div>
              <h3 className="text-sm font-bold text-white">
                Statistiques en direct sur le Radar (Possession, Corners, Tirs)
              </h3>
              <p className="text-[11px] text-slate-400">
                Synchronisées automatiquement du match réel — modifiables à la main
              </p>
            </div>
          </div>

          <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-200 cursor-pointer">
            <input
              type="checkbox"
              checked={state.radar.showStats}
              onChange={(e) =>
                updateState((p) => ({
                  ...p,
                  radar: { ...p.radar, showStats: e.target.checked },
                }))
              }
              className="accent-[#F59E0B]"
            />
            Afficher sur l’overlay
          </label>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
          {(
            [
              ['Possession (%)', 'homePossession', 'awayPossession'],
              ['Corners', 'homeCorners', 'awayCorners'],
              ['Tirs totaux', 'homeShots', 'awayShots'],
              ['Tirs cadrés', 'homeShotsOnTarget', 'awayShotsOnTarget'],
              ['Fautes', 'homeFouls', 'awayFouls'],
              ['Hors-jeu', 'homeOffsides', 'awayOffsides'],
            ] as const
          ).map(([label, homeKey, awayKey]) => (
            <div
              key={label}
              className="p-2.5 rounded-lg bg-slate-950 border border-slate-800 space-y-1.5"
            >
              <div className="text-[11px] font-bold text-slate-300 text-center">
                {label}
              </div>
              <div className="grid grid-cols-3 items-center gap-1.5">
                <input
                  type="number"
                  min={0}
                  max={homeKey.includes('Possession') ? 100 : 99}
                  value={state.radar.stats[homeKey]}
                  onChange={(e) =>
                    updateStatField(homeKey, Number(e.target.value) || 0)
                  }
                  className="w-full px-2 py-1 rounded bg-slate-900 border border-slate-700 text-center text-xs font-clock font-bold text-white"
                />
                <div className="text-[10px] font-broadcast font-bold text-slate-400 text-center truncate">
                  {state.homeTeam.code} / {state.awayTeam.code}
                </div>
                <input
                  type="number"
                  min={0}
                  max={awayKey.includes('Possession') ? 100 : 99}
                  value={state.radar.stats[awayKey]}
                  onChange={(e) =>
                    updateStatField(awayKey, Number(e.target.value) || 0)
                  }
                  className="w-full px-2 py-1 rounded bg-slate-900 border border-slate-700 text-center text-xs font-clock font-bold text-white"
                />
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Interactive Pitch Pad */}
      <div className="p-4 rounded-xl bg-slate-900/90 border border-slate-800 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="text-xs font-semibold text-slate-400">
              Équipe en action :
            </span>
            <button
              type="button"
              onClick={() =>
                updateState((p) => ({
                  ...p,
                  radar: { ...p.radar, activeTeam: 'home' },
                }))
              }
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors whitespace-nowrap ${
                state.radar.activeTeam === 'home'
                  ? 'bg-[#064E3B] text-[#FDE68A] border border-[#F59E0B]/50'
                  : 'bg-slate-800 text-slate-300'
              }`}
            >
              {state.homeTeam.name} (→)
            </button>
            <button
              type="button"
              onClick={() =>
                updateState((p) => ({
                  ...p,
                  radar: { ...p.radar, activeTeam: 'away' },
                }))
              }
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors whitespace-nowrap ${
                state.radar.activeTeam === 'away'
                  ? 'bg-[#064E3B] text-[#FDE68A] border border-[#F59E0B]/50'
                  : 'bg-slate-800 text-slate-300'
              }`}
            >
              (←) {state.awayTeam.name}
            </button>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() =>
                updateState((p) => ({
                  ...p,
                  radar: {
                    ...p.radar,
                    prevX: p.radar.ballX,
                    prevY: p.radar.ballY,
                    ballX: 50,
                    ballY: 50,
                    targetX: undefined,
                    targetY: undefined,
                    activeEvent: 'none',
                    actionLabel: 'JEU EN COURS',
                    actionDetail: undefined,
                    playerName: undefined,
                    minute: undefined,
                    updatedAt: Date.now(),
                  },
                }))
              }
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-slate-200 whitespace-nowrap"
            >
              <Crosshair className="w-3.5 h-3.5" /> Centrer ballon
            </button>
            <button
              type="button"
              onClick={() =>
                updateState((p) => ({
                  ...p,
                  radar: {
                    ...p.radar,
                    prevX: 50,
                    prevY: 50,
                    ballX: 50,
                    ballY: 50,
                    targetX: undefined,
                    targetY: undefined,
                    activeEvent: 'none',
                    actionLabel:
                      p.period === 'Terminé'
                        ? 'MATCH TERMINÉ'
                        : p.period === 'Mi-temps'
                        ? 'MI-TEMPS'
                        : p.period === 'Avant-match'
                        ? 'AVANT-MATCH'
                        : 'JEU EN COURS',
                    actionDetail: undefined,
                    playerName: undefined,
                    minute: undefined,
                    lastActionId: undefined,
                    recentActions: [],
                    updatedAt: Date.now(),
                  },
                }))
              }
              className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-red-950/70 text-xs font-semibold text-slate-300 hover:text-red-200 whitespace-nowrap"
              title="Effacer le texte d'action et l'historique du radar"
            >
              Vider radar
            </button>
          </div>
        </div>

        <div
          ref={pitchRef}
          onPointerDown={(e) => {
            setDragging(true);
            moveBallFromPointer(e.clientX, e.clientY);
          }}
          onPointerMove={(e) => {
            if (dragging) moveBallFromPointer(e.clientX, e.clientY);
          }}
          onPointerUp={() => setDragging(false)}
          onPointerLeave={() => setDragging(false)}
          className="relative w-full aspect-[16/10] rounded-lg overflow-hidden border-2 border-[#F59E0B]/50 cursor-crosshair select-none touch-none"
        >
          <svg
            viewBox="0 0 160 100"
            className="w-full h-full block"
            preserveAspectRatio="none"
          >
            {[0, 20, 40, 60, 80, 100, 120, 140].map((x, idx) => (
              <rect
                key={x}
                x={x}
                y="0"
                width="20"
                height="100"
                fill={idx % 2 === 0 ? '#065F46' : '#047857'}
              />
            ))}
            <rect
              x="4"
              y="4"
              width="152"
              height="92"
              fill="none"
              stroke="rgba(255,255,255,0.8)"
              strokeWidth="1.2"
            />
            <line
              x1="80"
              y1="4"
              x2="80"
              y2="96"
              stroke="rgba(255,255,255,0.8)"
              strokeWidth="1.1"
            />
            <circle
              cx="80"
              cy="50"
              r="14"
              fill="none"
              stroke="rgba(255,255,255,0.8)"
              strokeWidth="1.1"
            />
            <rect
              x="4"
              y="22"
              width="24"
              height="56"
              fill="none"
              stroke="rgba(255,255,255,0.8)"
              strokeWidth="1.1"
            />
            <rect
              x="4"
              y="36"
              width="9"
              height="28"
              fill="none"
              stroke="rgba(255,255,255,0.8)"
              strokeWidth="1.1"
            />
            <rect
              x="132"
              y="22"
              width="24"
              height="56"
              fill="none"
              stroke="rgba(255,255,255,0.8)"
              strokeWidth="1.1"
            />
            <rect
              x="147"
              y="36"
              width="9"
              height="28"
              fill="none"
              stroke="rgba(255,255,255,0.8)"
              strokeWidth="1.1"
            />
          </svg>

          <div className="pointer-events-none absolute left-3 top-2.5 px-2 py-0.5 rounded bg-black/60 font-broadcast text-xs font-bold uppercase text-white">
            But {state.homeTeam.code}
          </div>
          <div className="pointer-events-none absolute right-3 top-2.5 px-2 py-0.5 rounded bg-black/60 font-broadcast text-xs font-bold uppercase text-white">
            But {state.awayTeam.code}
          </div>

          <div
            className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 w-6 h-6 rounded-full bg-white border-2 border-[#0F172A] shadow-[0_0_14px_rgba(245,158,11,1)] transition-all duration-150"
            style={{
              left: `${state.radar.ballX}%`,
              top: `${state.radar.ballY}%`,
            }}
          />
        </div>

        {/* Quick Actions */}
        <div className="space-y-2">
          <div className="flex items-center justify-between text-xs">
            <span className="font-semibold text-slate-400">
              Actions rapides manuelles
            </span>
            <span className="font-clock text-[#F59E0B] font-bold">
              {state.radar.actionLabel ||
                RADAR_EVENT_LABELS[state.radar.activeEvent]}
            </span>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
            {QUICK_EVENTS.map((ev) => (
              <button
                key={ev.type}
                type="button"
                onClick={() => setEvent(ev.type)}
                className={`px-2.5 py-2 rounded-lg text-xs font-bold transition-colors whitespace-nowrap ${
                  state.radar.activeEvent === ev.type
                    ? 'bg-[#F59E0B] text-[#0F172A]'
                    : 'bg-slate-800 text-slate-200 hover:bg-slate-700'
                }`}
              >
                {ev.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Real Play-by-Play Actions Feed (FotMob Sync) */}
      <div className="p-4 rounded-xl bg-slate-900/90 border border-slate-800 space-y-2.5">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-bold text-white">
            Dernières actions réelles synchronisées ({state.radar.recentActions.length})
          </h3>
          <span className="text-[11px] text-slate-400">
            Cliquez sur une action pour la rejouer instantanément
          </span>
        </div>

        {state.radar.recentActions.length === 0 ? (
          <div className="p-3 rounded-lg bg-slate-950 border border-slate-800 text-xs text-slate-400 text-center">
            Cliquez sur &laquo; Automatiser tout le Radar (Direct) &raquo; pour
            recevoir les vraies actions du match avec coordonnées réelles.
          </div>
        ) : (
          <div className="divide-y divide-slate-800 border border-slate-800 rounded-lg bg-slate-950 max-h-64 overflow-y-auto">
            {state.radar.recentActions.map((act) => {
              const isActive = state.radar.lastActionId === act.id;
              return (
                <button
                  key={act.id}
                  type="button"
                  onClick={() => applyRealAction(act)}
                  className={`w-full flex items-center justify-between gap-3 px-3 py-2 text-left transition-colors text-xs ${
                    isActive
                      ? 'bg-[#064E3B]/45 text-white'
                      : 'hover:bg-slate-900'
                  }`}
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="font-clock font-bold text-[#F59E0B] shrink-0">
                        {act.minute}
                      </span>
                      <span className="font-bold text-slate-400 shrink-0">
                        {act.team === 'home'
                          ? state.homeTeam.code
                          : state.awayTeam.code}
                      </span>
                      <span className="font-bold text-white truncate">
                        {act.label}
                      </span>
                      {act.playerName && (
                        <span className="text-slate-300 truncate">
                          · {act.playerName}
                        </span>
                      )}
                    </div>
                    {act.detail && (
                      <div className="text-[11px] text-slate-400 truncate mt-0.5">
                        {act.detail}
                      </div>
                    )}
                  </div>
                  <span className="font-clock text-[10px] text-slate-500 shrink-0">
                    ({Math.round(act.x)}, {Math.round(act.y)})
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
