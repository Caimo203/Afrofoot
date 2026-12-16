import React from 'react';
import { getThemePatternClass } from '../../data/themes';
import { BroadcastState } from '../../types/broadcast';
import { TeamEmblem } from '../common/TeamEmblem';

interface PauseScreenModuleProps {
  state: BroadcastState;
}

export const PauseScreenModule: React.FC<PauseScreenModuleProps> = ({
  state,
}) => {
  const { pauseScreen, homeTeam, awayTeam, orientation, theme } = state;
  const isPortrait = orientation === 'portrait';
  const patternClass = getThemePatternClass(theme);

  return (
    <div
      className={`select-none overflow-hidden border border-white/20 broadcast-card-shadow ${patternClass} ${
        isPortrait ? 'w-[356px]' : 'w-[760px]'
      }`}
      style={{
        backgroundColor: 'var(--bf-surface)',
        borderRadius: 'var(--bf-radius)',
      }}
    >
      {theme.showRibbon && <div className="h-1.5 w-full kente-ribbon" />}
      <div
        className={`flex flex-col items-center text-center ${
          isPortrait ? 'px-5 py-7' : 'px-10 py-9'
        }`}
      >
        <div
          className="text-xs font-extrabold uppercase tracking-[0.22em]"
          style={{ color: 'var(--bf-accent)' }}
        >
          {pauseScreen.channelName} · {pauseScreen.badgeText}
        </div>

        <h1
          className={`mt-2 font-broadcast font-black uppercase tracking-wide text-white leading-tight broadcast-shadow text-balance ${
            isPortrait ? 'text-4xl' : 'text-6xl'
          }`}
        >
          {pauseScreen.title}
        </h1>

        <p
          className={`mt-2 font-medium text-slate-300 max-w-xl ${
            isPortrait ? 'text-sm' : 'text-base'
          }`}
        >
          {pauseScreen.subtitle}
        </p>

        {pauseScreen.showMatchup && (
          <div className="mt-6 w-full max-w-lg rounded-lg bg-[#064E3B]/75 border border-[#F59E0B]/35 px-4 py-4">
            <div className="text-[11px] font-bold uppercase tracking-widest text-[#FDE68A] mb-3">
              {state.competitionName} — {state.matchStage}
            </div>
            <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-3">
              <div className="flex flex-col items-center gap-1.5 min-w-0">
                <TeamEmblem team={homeTeam} size={isPortrait ? 48 : 60} />
                <div
                  className={`font-broadcast font-black uppercase text-white tracking-wide broadcast-shadow truncate max-w-full ${
                    isPortrait ? 'text-lg' : 'text-2xl'
                  }`}
                >
                  {homeTeam.name}
                </div>
              </div>

              <div className="flex flex-col items-center">
                <div
                  className={`font-broadcast font-black tabular-nums text-white broadcast-shadow ${
                    isPortrait ? 'text-3xl' : 'text-5xl'
                  }`}
                >
                  {state.period === 'Avant-match'
                    ? 'VS'
                    : `${state.homeScore} - ${state.awayScore}`}
                </div>
                <div
                  className={`mt-1 text-[11px] font-bold uppercase tracking-wider ${
                    state.period === 'Terminé'
                      ? 'text-red-300'
                      : 'text-[#F59E0B]'
                  }`}
                >
                  {state.period === 'Terminé' ? 'SCORE FINAL' : state.period}
                </div>
              </div>

              <div className="flex flex-col items-center gap-1.5 min-w-0">
                <TeamEmblem team={awayTeam} size={isPortrait ? 48 : 60} />
                <div
                  className={`font-broadcast font-black uppercase text-white tracking-wide broadcast-shadow truncate max-w-full ${
                    isPortrait ? 'text-lg' : 'text-2xl'
                  }`}
                >
                  {awayTeam.name}
                </div>
              </div>
            </div>
          </div>
        )}

        {pauseScreen.footerNote && (
          <div className="mt-5 text-xs font-bold uppercase tracking-wider text-slate-300">
            {pauseScreen.footerNote}
          </div>
        )}
      </div>
      <div className="h-1.5 w-full kente-ribbon" />
    </div>
  );
};
