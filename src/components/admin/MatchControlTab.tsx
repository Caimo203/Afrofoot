import React, { useEffect, useState } from 'react';
import {
  ArrowLeftRight,
  Flag,
  Minus,
  MonitorPlay,
  Pause,
  Play,
  Plus,
  RotateCcw,
  ShieldAlert,
  Trash2,
  Trophy,
  X,
} from 'lucide-react';
import {
  BroadcastAlert,
  BroadcastState,
  MatchPeriod,
  Scorer,
} from '../../types/broadcast';
import {
  computeElapsedSeconds,
  getCurrentMinuteString,
  useMatchClock,
} from '../../hooks/useBroadcastSync';
import { TeamEmblem } from '../common/TeamEmblem';

const PERIODS: MatchPeriod[] = [
  'Avant-match',
  '1ère MT',
  'Mi-temps',
  '2ème MT',
  'Prolongations',
  'Tirs au but',
  'Terminé',
];

interface MatchControlTabProps {
  state: BroadcastState;
  updateState: (updater: (prev: BroadcastState) => BroadcastState) => void;
  triggerAlert: (
    alert: Omit<BroadcastAlert, 'id' | 'createdAt' | 'durationMs'>
  ) => void;
  clearAlert: () => void;
  onOpenTeamModal: (side: 'home' | 'away') => void;
}

export const MatchControlTab: React.FC<MatchControlTabProps> = ({
  state,
  updateState,
  triggerAlert,
  clearAlert,
  onOpenTeamModal,
}) => {
  const { display, elapsedSeconds } = useMatchClock(state);

  const [manualMin, setManualMin] = useState(
    String(Math.floor(elapsedSeconds / 60))
  );
  const [manualSec, setManualSec] = useState(
    String(elapsedSeconds % 60).padStart(2, '0')
  );

  useEffect(() => {
    if (!state.clockRunning) {
      setManualMin(String(Math.floor(state.clockBaseSeconds / 60)));
      setManualSec(String(state.clockBaseSeconds % 60).padStart(2, '0'));
    }
  }, [state.clockBaseSeconds, state.clockRunning]);

  const [scorerTeam, setScorerTeam] = useState<'home' | 'away'>('home');
  const [scorerName, setScorerName] = useState('');
  const [scorerMinute, setScorerMinute] = useState('');
  const [scorerType, setScorerType] = useState<Scorer['type']>('goal');

  const [cardTeam, setCardTeam] = useState<'home' | 'away'>('home');
  const [cardPlayer, setCardPlayer] = useState('');

  const handleToggleClock = () => {
    updateState((prev) => {
      if (prev.clockRunning) {
        return {
          ...prev,
          clockRunning: false,
          clockBaseSeconds: computeElapsedSeconds(prev),
          clockStartedAt: null,
        };
      }
      return {
        ...prev,
        clockRunning: true,
        clockStartedAt: Date.now(),
      };
    });
  };

  const handleResetClock = () => {
    updateState((prev) => ({
      ...prev,
      clockRunning: false,
      clockBaseSeconds: 0,
      clockStartedAt: null,
      addedTime: 0,
    }));
    setManualMin('0');
    setManualSec('00');
  };

  const handleNudgeClock = (deltaSeconds: number) => {
    updateState((prev) => {
      const nextTotal = Math.max(0, computeElapsedSeconds(prev) + deltaSeconds);
      return {
        ...prev,
        clockBaseSeconds: nextTotal,
        clockStartedAt: prev.clockRunning ? Date.now() : null,
      };
    });
  };

  const handleApplyManualClock = (e: React.FormEvent) => {
    e.preventDefault();
    const mins = Math.max(0, parseInt(manualMin, 10) || 0);
    const secs = Math.max(0, Math.min(59, parseInt(manualSec, 10) || 0));
    const total = mins * 60 + secs;
    updateState((prev) => ({
      ...prev,
      clockBaseSeconds: total,
      clockStartedAt: prev.clockRunning ? Date.now() : null,
    }));
  };

  const handleScoreDelta = (
    side: 'home' | 'away',
    delta: number,
    withGoalAlert: boolean
  ) => {
    const nextHome =
      side === 'home' ? Math.max(0, state.homeScore + delta) : state.homeScore;
    const nextAway =
      side === 'away' ? Math.max(0, state.awayScore + delta) : state.awayScore;
    const teamObj = side === 'home' ? state.homeTeam : state.awayTeam;
    const minuteStr = getCurrentMinuteString(state);

    const goalPlayer =
      scorerTeam === side && scorerName.trim() ? scorerName.trim() : undefined;

    updateState((prev) => ({
      ...prev,
      homeScore: nextHome,
      awayScore: nextAway,
      radar:
        withGoalAlert && delta > 0
          ? {
              ...prev.radar,
              prevX: prev.radar.ballX,
              prevY: prev.radar.ballY,
              ballX: side === 'home' ? 92 : 8,
              ballY: 50,
              targetX: side === 'home' ? 99 : 1,
              targetY: 50,
              activeTeam: side,
              activeEvent: 'goal',
              actionLabel: 'BUT !',
              playerName: goalPlayer,
              minute: minuteStr,
              updatedAt: Date.now(),
            }
          : prev.radar,
    }));

    if (withGoalAlert && delta > 0) {
      triggerAlert({
        type: 'GOAL',
        team: side,
        title: 'BUT !',
        subtitle: teamObj.name,
        playerName: goalPlayer,
        minute: minuteStr,
        homeScore: nextHome,
        awayScore: nextAway,
        accentColor: teamObj.primaryColor,
        secondaryColor: teamObj.secondaryColor,
      });
    }
  };

  const handleSwapTeams = () => {
    updateState((prev) => ({
      ...prev,
      homeTeam: prev.awayTeam,
      awayTeam: prev.homeTeam,
      homeScore: prev.awayScore,
      awayScore: prev.homeScore,
      homePenalties: prev.awayPenalties,
      awayPenalties: prev.homePenalties,
      lineups: {
        ...prev.lineups,
        home: prev.lineups.away,
        away: prev.lineups.home,
      },
      scorers: prev.scorers.map((s) => ({
        ...s,
        team: s.team === 'home' ? 'away' : 'home',
      })),
      radar: {
        ...prev.radar,
        activeTeam: prev.radar.activeTeam === 'home' ? 'away' : 'home',
        ballX: Math.round((100 - prev.radar.ballX) * 10) / 10,
        prevX: Math.round((100 - prev.radar.prevX) * 10) / 10,
        targetX:
          prev.radar.targetX !== undefined
            ? Math.round((100 - prev.radar.targetX) * 10) / 10
            : undefined,
        stats: {
          homePossession: prev.radar.stats.awayPossession,
          awayPossession: prev.radar.stats.homePossession,
          homeCorners: prev.radar.stats.awayCorners,
          awayCorners: prev.radar.stats.homeCorners,
          homeShots: prev.radar.stats.awayShots,
          awayShots: prev.radar.stats.homeShots,
          homeShotsOnTarget: prev.radar.stats.awayShotsOnTarget,
          awayShotsOnTarget: prev.radar.stats.homeShotsOnTarget,
          homeFouls: prev.radar.stats.awayFouls,
          awayFouls: prev.radar.stats.homeFouls,
          homeOffsides: prev.radar.stats.awayOffsides,
          awayOffsides: prev.radar.stats.homeOffsides,
        },
        recentActions: prev.radar.recentActions.map((a) => ({
          ...a,
          team: a.team === 'home' ? 'away' : 'home',
          x: Math.round((100 - a.x) * 10) / 10,
          x2: a.x2 !== undefined ? Math.round((100 - a.x2) * 10) / 10 : undefined,
        })),
        updatedAt: Date.now(),
      },
    }));
  };

  const handleAddScorer = (e: React.FormEvent, alsoIncrementAndAlert: boolean) => {
    e.preventDefault();
    if (!scorerName.trim()) return;
    const min = scorerMinute.trim() || getCurrentMinuteString(state);
    const newScorer: Scorer = {
      id: `sc-${Date.now()}`,
      team: scorerTeam,
      playerName: scorerName.trim(),
      minute: min.endsWith("'") ? min : `${min}'`,
      type: scorerType,
    };

    const nextHome =
      alsoIncrementAndAlert && scorerTeam === 'home'
        ? state.homeScore + 1
        : state.homeScore;
    const nextAway =
      alsoIncrementAndAlert && scorerTeam === 'away'
        ? state.awayScore + 1
        : state.awayScore;

    updateState((prev) => ({
      ...prev,
      homeScore: nextHome,
      awayScore: nextAway,
      scorers: [...prev.scorers, newScorer],
      radar: alsoIncrementAndAlert
        ? {
            ...prev.radar,
            prevX: prev.radar.ballX,
            prevY: prev.radar.ballY,
            ballX: scorerTeam === 'home' ? 92 : 8,
            ballY: 50,
            targetX: scorerTeam === 'home' ? 99 : 1,
            targetY: 50,
            activeTeam: scorerTeam,
            activeEvent: 'goal',
            actionLabel: 'BUT !',
            playerName: newScorer.playerName,
            minute: newScorer.minute,
            updatedAt: Date.now(),
          }
        : prev.radar,
    }));

    if (alsoIncrementAndAlert) {
      const teamObj = scorerTeam === 'home' ? state.homeTeam : state.awayTeam;
      triggerAlert({
        type: 'GOAL',
        team: scorerTeam,
        title: 'BUT !',
        subtitle: teamObj.name,
        playerName: newScorer.playerName,
        minute: newScorer.minute,
        homeScore: nextHome,
        awayScore: nextAway,
        accentColor: teamObj.primaryColor,
        secondaryColor: teamObj.secondaryColor,
      });
    }

    setScorerName('');
    setScorerMinute('');
  };

  const triggerCard = (isRed: boolean) => {
    const teamObj = cardTeam === 'home' ? state.homeTeam : state.awayTeam;
    triggerAlert({
      type: isRed ? 'RED_CARD' : 'YELLOW_CARD',
      team: cardTeam,
      title: isRed ? 'CARTON ROUGE' : 'CARTON JAUNE',
      playerName: cardPlayer.trim() || `Joueur ${teamObj.code}`,
      minute: getCurrentMinuteString(state),
      accentColor: isRed ? '#DC2626' : '#FACC15',
    });
  };

  return (
    <div className="space-y-5">
      {/* Competition Metadata */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-4 rounded-xl bg-slate-900/90 border border-slate-800">
        <div>
          <label className="block text-xs font-semibold text-slate-400 mb-1">
            Compétition / Titre du Live
          </label>
          <input
            type="text"
            value={state.competitionName}
            onChange={(e) =>
              updateState((prev) => ({ ...prev, competitionName: e.target.value }))
            }
            className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-sm font-semibold text-white focus:outline-none focus:border-[#F59E0B]"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-slate-400 mb-1">
            Phase / Journée
          </label>
          <input
            type="text"
            value={state.matchStage}
            onChange={(e) =>
              updateState((prev) => ({ ...prev, matchStage: e.target.value }))
            }
            className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-sm font-semibold text-white focus:outline-none focus:border-[#F59E0B]"
          />
        </div>
      </div>

      {/* Teams & Live Score Controls */}
      <div className="p-4 rounded-xl bg-slate-900/90 border border-slate-800 space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-bold text-white">Équipes & Score en direct</h3>
          <button
            type="button"
            onClick={handleSwapTeams}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-slate-200 transition-colors whitespace-nowrap shrink-0"
          >
            <ArrowLeftRight className="w-3.5 h-3.5" />
            Inverser Dom / Ext
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {(['home', 'away'] as const).map((side) => {
            const team = side === 'home' ? state.homeTeam : state.awayTeam;
            const score = side === 'home' ? state.homeScore : state.awayScore;
            return (
              <div
                key={side}
                className="p-3.5 rounded-lg bg-slate-950 border border-slate-800 space-y-3"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <TeamEmblem team={team} size={38} />
                    <div className="min-w-0">
                      <div className="text-[11px] font-semibold text-slate-400">
                        {side === 'home' ? 'Équipe Domicile' : 'Équipe Extérieur'}
                      </div>
                      <div className="font-broadcast text-xl font-black uppercase text-white truncate leading-tight">
                        {team.name}
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onOpenTeamModal(side)}
                    className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-[#F59E0B] whitespace-nowrap shrink-0"
                  >
                    Changer
                  </button>
                </div>

                <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-800/80">
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => handleScoreDelta(side, -1, false)}
                      className="w-10 h-10 rounded-lg bg-slate-800 hover:bg-slate-700 text-white flex items-center justify-center transition-colors"
                      aria-label="Retirer un but"
                    >
                      <Minus className="w-4 h-4" />
                    </button>
                    <div className="w-14 text-center font-broadcast text-4xl font-black tabular-nums text-white">
                      {score}
                    </div>
                    <button
                      type="button"
                      onClick={() => handleScoreDelta(side, 1, false)}
                      className="w-10 h-10 rounded-lg bg-slate-800 hover:bg-slate-700 text-white flex items-center justify-center transition-colors"
                      aria-label="Ajouter un but"
                    >
                      <Plus className="w-4 h-4" />
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={() => handleScoreDelta(side, 1, true)}
                    className="px-3.5 py-2 rounded-lg bg-[#064E3B] hover:bg-emerald-800 border border-[#F59E0B]/50 text-xs font-extrabold uppercase tracking-wide text-[#FDE68A] transition-colors whitespace-nowrap shrink-0"
                  >
                    +1 BUT ! (Anim)
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Match Clock & Periods */}
      <div className="p-4 rounded-xl bg-slate-900/90 border border-slate-800 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-bold text-white">Chronomètre & Période</h3>
            <p className="text-xs text-slate-400">
              Synchronisé sans latence sur l&apos;overlay
            </p>
          </div>
          <div className="flex items-center gap-2 bg-slate-950 border border-slate-800 px-4 py-2 rounded-lg">
            <span className="font-clock text-2xl font-bold text-white">
              {display.main}
            </span>
            {display.stoppageLive ? (
              <span className="font-clock text-lg font-extrabold text-[#F59E0B]">
                {display.stoppageLive}
                {display.addedLabel && (
                  <span className="text-xs font-semibold text-amber-200/75 ml-1">
                    / {display.addedLabel}
                  </span>
                )}
              </span>
            ) : (
              display.addedLabel && (
                <span className="font-clock text-sm font-bold text-[#F59E0B]">
                  {display.addedLabel}
                </span>
              )
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleToggleClock}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-bold transition-colors whitespace-nowrap shrink-0 ${
              state.clockRunning
                ? 'bg-[#DC2626] hover:bg-red-700 text-white'
                : 'bg-[#064E3B] hover:bg-emerald-800 text-white border border-emerald-500/40'
            }`}
          >
            {state.clockRunning ? (
              <>
                <Pause className="w-4 h-4" /> Pause Chrono
              </>
            ) : (
              <>
                <Play className="w-4 h-4" /> Démarrer Chrono
              </>
            )}
          </button>

          <button
            type="button"
            onClick={() => handleNudgeClock(-60)}
            className="px-2.5 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-clock font-bold text-slate-200 whitespace-nowrap shrink-0"
            title="Reculer d'une minute"
          >
            -1m
          </button>

          <button
            type="button"
            onClick={() => handleNudgeClock(60)}
            className="px-2.5 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-clock font-bold text-slate-200 whitespace-nowrap shrink-0"
            title="Avancer d'une minute"
          >
            +1m
          </button>

          <button
            type="button"
            onClick={handleResetClock}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-slate-200 whitespace-nowrap shrink-0"
          >
            <RotateCcw className="w-3.5 h-3.5" /> Reset 00:00
          </button>

          <button
            type="button"
            onClick={() =>
              updateState((prev) => ({
                ...prev,
                clockBaseSeconds: 45 * 60,
                clockStartedAt: prev.clockRunning ? Date.now() : null,
                period: '2ème MT',
                addedTime: 0,
              }))
            }
            className="px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-slate-200 whitespace-nowrap shrink-0"
          >
            45:00 (2e MT)
          </button>

          <form
            onSubmit={handleApplyManualClock}
            className="flex items-center gap-1.5 ml-auto"
          >
            <input
              type="number"
              min={0}
              max={130}
              value={manualMin}
              onChange={(e) => setManualMin(e.target.value)}
              className="w-16 px-2 py-1.5 rounded-lg bg-slate-950 border border-slate-700 text-xs font-clock text-center text-white"
              aria-label="Minutes"
            />
            <span className="text-slate-400 font-bold">:</span>
            <input
              type="number"
              min={0}
              max={59}
              value={manualSec}
              onChange={(e) => setManualSec(e.target.value)}
              className="w-14 px-2 py-1.5 rounded-lg bg-slate-950 border border-slate-700 text-xs font-clock text-center text-white"
              aria-label="Secondes"
            />
            <button
              type="submit"
              className="px-3 py-1.5 rounded-lg bg-[#F59E0B] text-[#0F172A] text-xs font-bold hover:bg-amber-400 whitespace-nowrap shrink-0"
            >
              Fixer
            </button>
          </form>
        </div>

        {/* Added Time +1 to +15 */}
        <div className="space-y-1.5">
          <div className="text-xs font-semibold text-slate-400">
            Temps additionnel (0 à +15 min)
          </div>
          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={() => updateState((p) => ({ ...p, addedTime: 0 }))}
              className={`px-2.5 py-1 rounded text-xs font-clock font-bold transition-colors ${
                state.addedTime === 0
                  ? 'bg-[#F59E0B] text-[#0F172A]'
                  : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
              }`}
            >
              0
            </button>
            {Array.from({ length: 15 }, (_, i) => i + 1).map((min) => (
              <button
                key={min}
                type="button"
                onClick={() => updateState((p) => ({ ...p, addedTime: min }))}
                className={`px-2 py-1 rounded text-xs font-clock font-bold transition-colors ${
                  state.addedTime === min
                    ? 'bg-[#F59E0B] text-[#0F172A]'
                    : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                }`}
              >
                +{min}
              </button>
            ))}
          </div>
        </div>

        {/* Periods */}
        <div className="space-y-1.5">
          <div className="text-xs font-semibold text-slate-400">Période</div>
          <div className="flex flex-wrap gap-1.5">
            {PERIODS.map((p) => (
              <button
                key={p}
                type="button"
                onClick={() =>
                  updateState((prev) => {
                    const isStoppedPhase =
                      p === 'Avant-match' || p === 'Mi-temps' || p === 'Terminé';
                    const nextClockRunning = isStoppedPhase
                      ? false
                      : prev.clockRunning;
                    const nextBase =
                      p === 'Avant-match'
                        ? 0
                        : p === 'Mi-temps'
                        ? 45 * 60
                        : p === '2ème MT'
                        ? Math.max(45 * 60, prev.clockBaseSeconds)
                        : p === 'Prolongations'
                        ? Math.max(90 * 60, prev.clockBaseSeconds)
                        : isStoppedPhase
                        ? computeElapsedSeconds(prev)
                        : prev.clockBaseSeconds;
                    const nextAdded =
                      isStoppedPhase || p !== prev.period ? 0 : prev.addedTime;
                    const parkedLabel =
                      p === 'Terminé'
                        ? 'MATCH TERMINÉ'
                        : p === 'Mi-temps'
                        ? 'MI-TEMPS'
                        : 'AVANT-MATCH';
                    return {
                      ...prev,
                      period: p,
                      clockRunning: nextClockRunning,
                      clockBaseSeconds: nextBase,
                      clockStartedAt: nextClockRunning ? Date.now() : null,
                      addedTime: nextAdded,
                      radar: isStoppedPhase
                        ? {
                            ...prev.radar,
                            ballX: 50,
                            ballY: 50,
                            prevX: 50,
                            prevY: 50,
                            targetX: undefined,
                            targetY: undefined,
                            activeEvent: 'none',
                            actionLabel: parkedLabel,
                            actionDetail: undefined,
                            playerName: undefined,
                            minute: undefined,
                            updatedAt: Date.now(),
                          }
                        : {
                            ...prev.radar,
                            activeEvent:
                              prev.radar.activeEvent === 'none'
                                ? 'possession'
                                : prev.radar.activeEvent,
                            actionLabel:
                              prev.radar.activeEvent === 'none'
                                ? 'JEU EN COURS'
                                : prev.radar.actionLabel,
                            updatedAt: Date.now(),
                          },
                    };
                  })
                }
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                  state.period === p
                    ? p === 'Terminé'
                      ? 'bg-[#7F1D1D] text-[#FDE68A] border border-[#F59E0B]/60'
                      : 'bg-[#064E3B] text-[#FDE68A] border border-[#F59E0B]/50'
                    : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                }`}
              >
                {p}
              </button>
            ))}
          </div>
        </div>

        {state.period === 'Tirs au but' && (
          <div className="flex flex-wrap items-center gap-4 p-3 rounded-lg bg-slate-950 border border-[#F59E0B]/30">
            <span className="text-xs font-bold text-[#F59E0B]">
              Score Tirs au but :
            </span>
            <div className="flex items-center gap-2">
              <span className="text-xs font-semibold text-slate-300">
                {state.homeTeam.code}
              </span>
              <button
                type="button"
                onClick={() =>
                  updateState((p) => ({
                    ...p,
                    homePenalties: Math.max(0, p.homePenalties - 1),
                  }))
                }
                className="w-7 h-7 rounded bg-slate-800 text-white"
              >
                -
              </button>
              <span className="font-clock font-bold text-white w-5 text-center">
                {state.homePenalties}
              </span>
              <button
                type="button"
                onClick={() =>
                  updateState((p) => ({
                    ...p,
                    homePenalties: p.homePenalties + 1,
                  }))
                }
                className="w-7 h-7 rounded bg-slate-800 text-white"
              >
                +
              </button>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-xs font-semibold text-slate-300">
                {state.awayTeam.code}
              </span>
              <button
                type="button"
                onClick={() =>
                  updateState((p) => ({
                    ...p,
                    awayPenalties: Math.max(0, p.awayPenalties - 1),
                  }))
                }
                className="w-7 h-7 rounded bg-slate-800 text-white"
              >
                -
              </button>
              <span className="font-clock font-bold text-white w-5 text-center">
                {state.awayPenalties}
              </span>
              <button
                type="button"
                onClick={() =>
                  updateState((p) => ({
                    ...p,
                    awayPenalties: p.awayPenalties + 1,
                  }))
                }
                className="w-7 h-7 rounded bg-slate-800 text-white"
              >
                +
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Scorers List Editor */}
      <div className="p-4 rounded-xl bg-slate-900/90 border border-slate-800 space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-bold text-white">Liste des buteurs</h3>
          <label className="flex items-center gap-2 text-xs font-semibold text-slate-300 cursor-pointer">
            <input
              type="checkbox"
              checked={state.showScorers}
              onChange={(e) =>
                updateState((p) => ({ ...p, showScorers: e.target.checked }))
              }
              className="accent-[#F59E0B] w-4 h-4"
            />
            Afficher sous le scoreboard
          </label>
        </div>

        <form
          onSubmit={(e) => handleAddScorer(e, true)}
          className="grid grid-cols-1 sm:grid-cols-12 gap-2"
        >
          <select
            value={scorerTeam}
            onChange={(e) => setScorerTeam(e.target.value as 'home' | 'away')}
            className="sm:col-span-3 px-2.5 py-2 rounded-lg bg-slate-950 border border-slate-700 text-xs font-semibold text-white"
          >
            <option value="home">{state.homeTeam.name}</option>
            <option value="away">{state.awayTeam.name}</option>
          </select>
          <input
            type="text"
            value={scorerName}
            onChange={(e) => setScorerName(e.target.value)}
            placeholder="Nom du buteur"
            className="sm:col-span-3 px-2.5 py-2 rounded-lg bg-slate-950 border border-slate-700 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-[#F59E0B]"
          />
          <input
            type="text"
            value={scorerMinute}
            onChange={(e) => setScorerMinute(e.target.value)}
            placeholder={getCurrentMinuteString(state)}
            className="sm:col-span-2 px-2.5 py-2 rounded-lg bg-slate-950 border border-slate-700 text-xs font-clock text-white placeholder:text-slate-500"
          />
          <select
            value={scorerType}
            onChange={(e) => setScorerType(e.target.value as Scorer['type'])}
            className="sm:col-span-2 px-2 py-2 rounded-lg bg-slate-950 border border-slate-700 text-xs text-white"
          >
            <option value="goal">But</option>
            <option value="penalty">Penalty</option>
            <option value="own_goal">CSC</option>
          </select>
          <button
            type="submit"
            className="sm:col-span-2 px-3 py-2 rounded-lg bg-[#F59E0B] hover:bg-amber-400 text-[#0F172A] text-xs font-bold whitespace-nowrap"
          >
            +1 &amp; Anim
          </button>
        </form>

        <div className="flex justify-end">
          <button
            type="button"
            onClick={(e) => handleAddScorer(e, false)}
            className="text-xs font-semibold text-slate-400 hover:text-white underline"
          >
            Ajouter uniquement à la liste (sans changer le score)
          </button>
        </div>

        {state.scorers.length > 0 && (
          <div className="divide-y divide-slate-800 border border-slate-800 rounded-lg bg-slate-950">
            {state.scorers.map((s) => (
              <div
                key={s.id}
                className="flex items-center justify-between px-3 py-2 text-xs"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <span className="font-clock text-[#F59E0B] font-bold">
                    {s.minute}
                  </span>
                  <span className="font-bold text-slate-400">
                    {s.team === 'home' ? state.homeTeam.code : state.awayTeam.code}
                  </span>
                  <span className="text-white font-semibold truncate">
                    {s.playerName}
                  </span>
                  {s.type !== 'goal' && (
                    <span className="text-slate-400">
                      ({s.type === 'penalty' ? 'pen' : 'csc'})
                    </span>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() =>
                    updateState((prev) => ({
                      ...prev,
                      scorers: prev.scorers.filter((x) => x.id !== s.id),
                    }))
                  }
                  className="text-slate-500 hover:text-red-400 p-1"
                  aria-label="Supprimer ce buteur"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Spectacular Live Alerts Console (5s) */}
      <div className="p-4 rounded-xl bg-slate-900/90 border border-slate-800 space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-sm font-bold text-white">
              Alertes animées plein écran (5 secondes)
            </h3>
            <p className="text-xs text-slate-400">
              Bannière centrale aux couleurs de l&apos;équipe sur l&apos;overlay
            </p>
          </div>
          {state.activeAlert && (
            <button
              type="button"
              onClick={clearAlert}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-red-600/20 border border-red-500/50 text-xs font-bold text-red-300 hover:bg-red-600/30"
            >
              <X className="w-3.5 h-3.5" /> Couper l&apos;alerte
            </button>
          )}
        </div>

        {/* Cards Trigger Row */}
        <div className="grid grid-cols-1 sm:grid-cols-12 gap-2 p-3 rounded-lg bg-slate-950 border border-slate-800">
          <select
            value={cardTeam}
            onChange={(e) => setCardTeam(e.target.value as 'home' | 'away')}
            className="sm:col-span-3 px-2.5 py-2 rounded-lg bg-slate-900 border border-slate-700 text-xs font-semibold text-white"
          >
            <option value="home">{state.homeTeam.name}</option>
            <option value="away">{state.awayTeam.name}</option>
          </select>
          <input
            type="text"
            value={cardPlayer}
            onChange={(e) => setCardPlayer(e.target.value)}
            placeholder="Nom du joueur sanctionné..."
            className="sm:col-span-5 px-2.5 py-2 rounded-lg bg-slate-900 border border-slate-700 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-[#F59E0B]"
          />
          <button
            type="button"
            onClick={() => triggerCard(false)}
            className="sm:col-span-2 px-3 py-2 rounded-lg bg-[#FACC15] hover:bg-yellow-300 text-[#0F172A] text-xs font-extrabold whitespace-nowrap"
          >
            Jaune
          </button>
          <button
            type="button"
            onClick={() => triggerCard(true)}
            className="sm:col-span-2 px-3 py-2 rounded-lg bg-[#DC2626] hover:bg-red-700 text-white text-xs font-extrabold whitespace-nowrap"
          >
            Rouge
          </button>
        </div>

        {/* Referee & Phase Alerts Grid */}
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
          <button
            type="button"
            onClick={() =>
              triggerAlert({
                type: 'VAR',
                title: 'VAR EN COURS',
                subtitle: 'Vérification vidéo par l’arbitre central',
              })
            }
            className="inline-flex items-center justify-center gap-2 px-3 py-2.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-[#F59E0B]/40 text-xs font-bold text-[#FDE68A] whitespace-nowrap"
          >
            <MonitorPlay className="w-4 h-4" /> VAR EN COURS
          </button>

          <button
            type="button"
            onClick={() =>
              triggerAlert({
                type: 'GOAL_DISALLOWED',
                title: 'BUT ANNULÉ !',
                subtitle: 'Décision arbitrale après vérification',
              })
            }
            className="inline-flex items-center justify-center gap-2 px-3 py-2.5 rounded-lg bg-red-950/70 hover:bg-red-900/70 border border-red-500/40 text-xs font-bold text-red-200 whitespace-nowrap"
          >
            <ShieldAlert className="w-4 h-4" /> BUT ANNULÉ
          </button>

          <button
            type="button"
            onClick={() =>
              triggerAlert({
                type: 'PENALTY',
                title: 'PENALTY !',
                subtitle: `${
                  cardTeam === 'home' ? state.homeTeam.name : state.awayTeam.name
                } — Décision arbitrale`,
                team: cardTeam,
              })
            }
            className="inline-flex items-center justify-center gap-2 px-3 py-2.5 rounded-lg bg-amber-950/70 hover:bg-amber-900/70 border border-[#F59E0B]/50 text-xs font-bold text-[#FDE68A] whitespace-nowrap"
          >
            <Flag className="w-4 h-4" /> PENALTY
          </button>

          <button
            type="button"
            onClick={() => {
              updateState((p) => ({
                ...p,
                period: '1ère MT',
                clockRunning: true,
                clockStartedAt: Date.now(),
                addedTime: 0,
                radar: {
                  ...p.radar,
                  ballX: 50,
                  ballY: 50,
                  prevX: 50,
                  prevY: 50,
                  targetX: undefined,
                  targetY: undefined,
                  activeEvent: 'possession',
                  actionLabel: "COUP D'ENVOI",
                  actionDetail: undefined,
                  playerName: undefined,
                  minute: "1'",
                  updatedAt: Date.now(),
                },
              }));
              triggerAlert({
                type: 'KICKOFF',
                title: "COUP D'ENVOI",
                subtitle: `${state.homeTeam.name} vs ${state.awayTeam.name}`,
              });
            }}
            className="inline-flex items-center justify-center gap-2 px-3 py-2.5 rounded-lg bg-[#064E3B] hover:bg-emerald-800 text-xs font-bold text-white whitespace-nowrap"
          >
            <Play className="w-4 h-4" /> COUP D&apos;ENVOI
          </button>

          <button
            type="button"
            onClick={() => {
              updateState((p) => ({
                ...p,
                period: 'Mi-temps',
                clockRunning: false,
                clockBaseSeconds: 45 * 60,
                clockStartedAt: null,
                addedTime: 0,
                radar: {
                  ...p.radar,
                  ballX: 50,
                  ballY: 50,
                  prevX: 50,
                  prevY: 50,
                  targetX: undefined,
                  targetY: undefined,
                  activeEvent: 'none',
                  actionLabel: 'MI-TEMPS',
                  actionDetail: undefined,
                  playerName: undefined,
                  minute: undefined,
                  updatedAt: Date.now(),
                },
              }));
              triggerAlert({
                type: 'HALFTIME',
                title: 'MI-TEMPS',
                subtitle: 'Pause — Débrief en direct dans le chat',
              });
            }}
            className="inline-flex items-center justify-center gap-2 px-3 py-2.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-bold text-white whitespace-nowrap"
          >
            <Pause className="w-4 h-4" /> MI-TEMPS
          </button>

          <button
            type="button"
            onClick={() => {
              updateState((p) => ({
                ...p,
                period: 'Terminé',
                clockRunning: false,
                clockBaseSeconds: computeElapsedSeconds(p),
                clockStartedAt: null,
                addedTime: 0,
                radar: {
                  ...p.radar,
                  ballX: 50,
                  ballY: 50,
                  prevX: 50,
                  prevY: 50,
                  targetX: undefined,
                  targetY: undefined,
                  activeEvent: 'none',
                  actionLabel: 'MATCH TERMINÉ',
                  actionDetail: undefined,
                  playerName: undefined,
                  minute: undefined,
                  updatedAt: Date.now(),
                },
              }));
              triggerAlert({
                type: 'FULLTIME',
                title: 'FIN DU MATCH',
                subtitle: `Score final : ${state.homeTeam.name} ${state.homeScore} - ${state.awayScore} ${state.awayTeam.name}`,
              });
            }}
            className="inline-flex items-center justify-center gap-2 px-3 py-2.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-[#F59E0B]/40 text-xs font-bold text-[#F59E0B] whitespace-nowrap"
          >
            <Trophy className="w-4 h-4" /> FIN DU MATCH
          </button>
        </div>
      </div>
    </div>
  );
};
