import React from 'react';
import { getThemePatternClass } from '../../data/themes';
import { BroadcastState } from '../../types/broadcast';

interface StandingsModuleProps {
  state: BroadcastState;
}

export const StandingsModule: React.FC<StandingsModuleProps> = ({ state }) => {
  const isPortrait = state.orientation === 'portrait';
  const patternClass = getThemePatternClass(state.theme);

  return (
    <div
      className={`select-none overflow-hidden border border-white/15 broadcast-card-shadow ${patternClass} ${
        isPortrait ? 'w-[344px]' : 'w-[380px]'
      }`}
      style={{
        backgroundColor: 'var(--bf-surface)',
        borderRadius: 'var(--bf-radius)',
      }}
    >
      {state.theme.showRibbon && <div className="h-[3px] w-full kente-ribbon" />}
      <div
        className="px-3.5 py-2 border-b border-white/15 flex items-center justify-between"
        style={{ backgroundColor: 'var(--bf-primary)' }}
      >
        <span className="font-broadcast text-base font-black uppercase tracking-wider text-white broadcast-shadow truncate">
          {state.standingsTitle}
        </span>
        <span
          className="text-[10px] font-bold uppercase tracking-widest shrink-0 ml-2"
          style={{ color: 'var(--bf-accent)' }}
        >
          PTS
        </span>
      </div>

      <table className="w-full text-left border-collapse">
        <thead>
          <tr className="border-b border-white/10 text-[10px] font-bold uppercase tracking-wider text-slate-400 bg-black/25">
            <th className="py-1.5 pl-3 pr-1 w-6">#</th>
            <th className="py-1.5 px-1">Équipe</th>
            <th className="py-1.5 px-1.5 text-right">MJ</th>
            <th className="py-1.5 px-1.5 text-right">G</th>
            <th className="py-1.5 px-1.5 text-right">N</th>
            <th className="py-1.5 px-1.5 text-right">P</th>
            <th className="py-1.5 px-1.5 text-right">Diff</th>
            <th className="py-1.5 pl-1.5 pr-3 text-right text-[#F59E0B]">Pts</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-white/8 text-xs">
          {state.standings.map((row, idx) => {
            const isQualifying = idx < 2;
            return (
              <tr
                key={row.id}
                className={idx % 2 === 0 ? 'bg-white/[0.02]' : 'bg-transparent'}
              >
                <td className="py-1.5 pl-3 pr-1 font-clock font-bold text-slate-300">
                  <span className={isQualifying ? 'text-[#F59E0B]' : 'text-slate-400'}>
                    {row.position}
                  </span>
                </td>
                <td className="py-1.5 px-1">
                  <div className="flex items-center gap-2 min-w-0">
                    {row.logoUrl ? (
                      <img
                        src={row.logoUrl}
                        alt=""
                        className="w-4 h-4 object-contain shrink-0"
                      />
                    ) : (
                      <span
                        className="w-2 h-4 rounded-xs shrink-0"
                        style={{ backgroundColor: row.teamColor || '#14833B' }}
                      />
                    )}
                    <span className="font-bold text-white truncate">
                      {row.teamName}
                    </span>
                  </div>
                </td>
                <td className="py-1.5 px-1.5 text-right font-clock text-slate-300">
                  {row.played}
                </td>
                <td className="py-1.5 px-1.5 text-right font-clock text-slate-300">
                  {row.won}
                </td>
                <td className="py-1.5 px-1.5 text-right font-clock text-slate-300">
                  {row.drawn}
                </td>
                <td className="py-1.5 px-1.5 text-right font-clock text-slate-300">
                  {row.lost}
                </td>
                <td className="py-1.5 px-1.5 text-right font-clock text-slate-200">
                  {row.goalDiff > 0 ? `+${row.goalDiff}` : row.goalDiff}
                </td>
                <td className="py-1.5 pl-1.5 pr-3 text-right font-clock font-black text-sm text-[#F59E0B]">
                  {row.points}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
};
