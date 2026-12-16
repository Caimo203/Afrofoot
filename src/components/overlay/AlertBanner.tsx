import React from 'react';
import {
  ArrowDown,
  ArrowUp,
  Flag,
  MonitorPlay,
  Pause,
  Play,
  ShieldAlert,
  Trophy,
} from 'lucide-react';
import { BroadcastAlert, BroadcastState } from '../../types/broadcast';
import { TeamEmblem } from '../common/TeamEmblem';

interface AlertBannerProps {
  alert: BroadcastAlert;
  state: BroadcastState;
}

export const AlertBanner: React.FC<AlertBannerProps> = ({ alert, state }) => {
  const isPortrait = state.orientation === 'portrait';
  const actingTeam =
    alert.team === 'home'
      ? state.homeTeam
      : alert.team === 'away'
      ? state.awayTeam
      : null;

  const primaryColor =
    alert.accentColor ||
    actingTeam?.primaryColor ||
    (alert.type === 'RED_CARD' || alert.type === 'GOAL_DISALLOWED'
      ? '#DC2626'
      : alert.type === 'YELLOW_CARD' || alert.type === 'VAR'
      ? '#F59E0B'
      : '#064E3B');

  const secondaryColor =
    alert.secondaryColor || actingTeam?.secondaryColor || '#F59E0B';

  // === GOAL CELEBRATION ===
  if (alert.type === 'GOAL') {
    return (
      <div
        key={alert.id}
        className={`animate-alert-banner relative overflow-hidden rounded-xl border-2 border-[#F59E0B] broadcast-card-shadow select-none ${
          isPortrait ? 'w-[356px]' : 'w-[680px]'
        }`}
        style={{
          background: `linear-gradient(135deg, ${primaryColor} 0%, #0F172A 62%, ${primaryColor}CC 100%)`,
        }}
      >
        {/* Kinetic light sweep */}
        <div className="pointer-events-none absolute inset-y-0 left-0 w-36 bg-gradient-to-r from-transparent via-white/30 to-transparent animate-goal-sweep" />
        <div className="h-1.5 w-full kente-ribbon" />

        <div className={`relative z-10 ${isPortrait ? 'px-4 py-4' : 'px-6 py-5'} pattern-bogolan`}>
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              {actingTeam && (
                <TeamEmblem team={actingTeam} size={isPortrait ? 46 : 68} />
              )}
              <div className="min-w-0">
                <div
                  className="font-broadcast font-black uppercase italic tracking-wider leading-none text-[#F59E0B] broadcast-shadow"
                  style={{ fontSize: isPortrait ? '2.6rem' : '4.25rem' }}
                >
                  {alert.title || 'BUT !'}
                </div>
                <div
                  className={`font-broadcast ${
                    isPortrait ? 'text-lg' : 'text-2xl'
                  } font-extrabold uppercase tracking-wide text-white truncate broadcast-shadow`}
                >
                  {actingTeam ? actingTeam.name : alert.subtitle}
                </div>
              </div>
            </div>

            {/* Huge Updated Score */}
            <div className="flex flex-col items-end shrink-0">
              <div
                className={`font-broadcast ${
                  isPortrait ? 'text-4xl px-3 py-1' : 'text-6xl px-4 py-1.5'
                } font-black tabular-nums text-white bg-black/55 border border-[#F59E0B]/60 rounded-lg leading-none broadcast-shadow`}
              >
                {alert.homeScore ?? state.homeScore} -{' '}
                {alert.awayScore ?? state.awayScore}
              </div>
              <div className="mt-1 font-broadcast text-xs font-bold uppercase tracking-widest text-slate-200">
                {state.homeTeam.code} — {state.awayTeam.code}
              </div>
            </div>
          </div>

          {(alert.playerName || alert.minute) && (
            <div
              className="mt-4 flex items-center justify-between px-4 py-2 rounded-lg bg-[#0F172A]/90 border"
              style={{ borderColor: secondaryColor }}
            >
              <span className="font-broadcast text-2xl font-black uppercase tracking-wide text-white truncate">
                ⚽ {alert.playerName || 'Buteur'}
              </span>
              {alert.minute && (
                <span className="font-clock text-lg font-bold text-[#F59E0B] shrink-0 ml-3">
                  {alert.minute}
                </span>
              )}
            </div>
          )}
        </div>

        <div className="h-1.5 w-full kente-ribbon" />
      </div>
    );
  }

  // === SUBSTITUTION ===
  if (alert.type === 'SUBSTITUTION') {
    return (
      <div
        key={alert.id}
        className={`animate-alert-banner relative overflow-hidden rounded-xl bg-[#0F172A]/96 pattern-bogolan border-2 border-[#F59E0B]/70 broadcast-card-shadow select-none ${
          isPortrait ? 'w-[356px]' : 'w-[560px]'
        }`}
      >
        <div className="h-1.5 w-full kente-ribbon" />
        <div
          className="flex items-center justify-between px-4 py-2 border-b border-white/15"
          style={{
            background: `linear-gradient(90deg, ${primaryColor} 0%, #0F172A 100%)`,
          }}
        >
          <div className="flex items-center gap-2.5">
            {actingTeam && <TeamEmblem team={actingTeam} size={30} />}
            <span className="font-broadcast text-xl font-black uppercase tracking-wider text-white broadcast-shadow">
              REMPLACEMENT — {actingTeam?.name}
            </span>
          </div>
          {alert.minute && (
            <span className="font-clock text-sm font-bold text-[#F59E0B] bg-black/50 px-2 py-0.5 rounded">
              {alert.minute}
            </span>
          )}
        </div>

        <div
          className={`grid ${
            isPortrait
              ? 'grid-cols-1 divide-y'
              : 'grid-cols-2 divide-x'
          } divide-white/15`}
        >
          {/* Incoming */}
          <div className="flex items-center gap-3 px-4 py-3.5 bg-[#064E3B]/40">
            <div className="w-9 h-9 rounded-lg bg-[#16A34A] flex items-center justify-center text-white shrink-0 shadow">
              <ArrowUp className="w-5 h-5 stroke-[3]" />
            </div>
            <div className="min-w-0">
              <div className="text-[10px] font-bold uppercase tracking-widest text-emerald-300">
                Entrant
              </div>
              <div className="font-broadcast text-2xl font-black uppercase text-white truncate leading-tight">
                {alert.playerIn || 'Remplaçant'}
              </div>
            </div>
          </div>

          {/* Outgoing */}
          <div className="flex items-center gap-3 px-4 py-3.5 bg-[#7F1D1D]/35">
            <div className="w-9 h-9 rounded-lg bg-[#DC2626] flex items-center justify-center text-white shrink-0 shadow">
              <ArrowDown className="w-5 h-5 stroke-[3]" />
            </div>
            <div className="min-w-0">
              <div className="text-[10px] font-bold uppercase tracking-widest text-red-300">
                Sortant
              </div>
              <div className="font-broadcast text-2xl font-black uppercase text-slate-200 truncate leading-tight">
                {alert.playerOut || 'Titulaire'}
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // === YELLOW / RED CARD ===
  if (alert.type === 'RED_CARD' || alert.type === 'YELLOW_CARD') {
    const isRed = alert.type === 'RED_CARD';
    return (
      <div
        key={alert.id}
        className={`animate-alert-banner relative overflow-hidden rounded-xl bg-[#0F172A]/96 pattern-bogolan border-2 broadcast-card-shadow select-none ${
          isPortrait ? 'w-[356px]' : 'w-[540px]'
        }`}
        style={{ borderColor: isRed ? '#DC2626' : '#FACC15' }}
      >
        <div className="h-1.5 w-full kente-ribbon" />
        <div className="flex items-center gap-4 px-5 py-4">
          <div
            className="animate-card-flip w-12 h-16 rounded-md border-2 border-white/80 shadow-xl shrink-0"
            style={{
              backgroundColor: isRed ? '#DC2626' : '#FACC15',
            }}
          />
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2">
              <span
                className={`font-broadcast ${
                  isPortrait ? 'text-2xl' : 'text-4xl'
                } font-black uppercase tracking-wide leading-none broadcast-shadow`}
                style={{ color: isRed ? '#F87171' : '#FDE047' }}
              >
                {isRed ? 'CARTON ROUGE' : 'CARTON JAUNE'}
              </span>
              {alert.minute && (
                <span className="font-clock text-sm font-bold text-white bg-white/10 px-2 py-0.5 rounded">
                  {alert.minute}
                </span>
              )}
            </div>
            <div className="mt-1.5 flex items-center gap-2">
              {actingTeam && <TeamEmblem team={actingTeam} size={24} />}
              <span className="font-broadcast text-2xl font-extrabold uppercase text-white truncate">
                {alert.playerName || actingTeam?.name || 'Joueur sanctionné'}
              </span>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // === VAR / GOAL DISALLOWED / PENALTY / KICKOFF / HALFTIME / FULLTIME ===
  const iconMap = {
    VAR: <MonitorPlay className="w-8 h-8 text-[#F59E0B]" />,
    GOAL_DISALLOWED: <ShieldAlert className="w-8 h-8 text-red-400" />,
    PENALTY: <Flag className="w-8 h-8 text-[#F59E0B]" />,
    KICKOFF: <Play className="w-8 h-8 text-[#F59E0B]" />,
    HALFTIME: <Pause className="w-8 h-8 text-[#F59E0B]" />,
    FULLTIME: <Trophy className="w-8 h-8 text-[#F59E0B]" />,
  };

  const isPhase =
    alert.type === 'KICKOFF' ||
    alert.type === 'HALFTIME' ||
    alert.type === 'FULLTIME';

  return (
    <div
      key={alert.id}
      className={`animate-alert-banner relative overflow-hidden rounded-xl bg-[#0F172A]/96 pattern-bogolan border-2 border-[#F59E0B] broadcast-card-shadow select-none ${
        isPortrait ? 'w-[356px]' : 'w-[580px]'
      }`}
    >
      <div className="h-1.5 w-full kente-ribbon" />
      <div
        className="px-6 py-4 flex items-center justify-between gap-4"
        style={{
          background:
            alert.type === 'GOAL_DISALLOWED'
              ? 'linear-gradient(135deg, #7F1D1D 0%, #0F172A 100%)'
              : 'linear-gradient(135deg, #064E3B 0%, #0F172A 100%)',
        }}
      >
        <div className="flex items-center gap-3 min-w-0">
          <div
            className={`${
              isPortrait ? 'w-11 h-11' : 'w-14 h-14'
            } rounded-lg bg-black/45 border border-[#F59E0B]/40 flex items-center justify-center shrink-0`}
          >
            {iconMap[alert.type]}
          </div>
          <div className="min-w-0">
            <div
              className={`font-broadcast ${
                isPortrait ? 'text-2xl' : 'text-4xl'
              } font-black uppercase tracking-wider text-white leading-none broadcast-shadow`}
            >
              {alert.title}
            </div>
            {alert.subtitle && (
              <div className="mt-1 text-xs font-bold text-[#FDE68A] truncate">
                {alert.subtitle}
              </div>
            )}
          </div>
        </div>

        {isPhase && (
          <div className="flex items-center gap-2 shrink-0 bg-black/50 border border-white/15 rounded-lg px-3 py-1.5">
            <TeamEmblem team={state.homeTeam} size={28} />
            <span className="font-broadcast text-3xl font-black tabular-nums text-white">
              {state.homeScore} - {state.awayScore}
            </span>
            <TeamEmblem team={state.awayTeam} size={28} />
          </div>
        )}
      </div>
      <div className="h-1.5 w-full kente-ribbon" />
    </div>
  );
};
