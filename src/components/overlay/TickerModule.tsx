import React from 'react';
import { BroadcastState } from '../../types/broadcast';

interface TickerModuleProps {
  state: BroadcastState;
}

export const TickerModule: React.FC<TickerModuleProps> = ({ state }) => {
  const messages =
    state.tickerMessages.filter((m) => m.trim().length > 0).length > 0
      ? state.tickerMessages.filter((m) => m.trim().length > 0)
      : ['AfroFoot Régie Live — Ajoutez vos flashs infos dans la régie.'];

  const renderTrack = (keyPrefix: string) => (
    <div className="inline-flex items-center shrink-0">
      {messages.map((msg, idx) => (
        <span
          key={`${keyPrefix}-${idx}`}
          className="inline-flex items-center text-sm font-bold text-white tracking-wide"
        >
          <span className="px-4">{msg}</span>
          <span className="text-[#F59E0B] text-xs select-none" aria-hidden="true">
            ◆
          </span>
        </span>
      ))}
    </div>
  );

  return (
    <div className="w-full select-none">
      {state.theme.showRibbon && <div className="h-[3px] w-full kente-ribbon" />}
      <div
        className="flex items-stretch h-10 border-t border-white/15 broadcast-card-shadow overflow-hidden"
        style={{ backgroundColor: 'var(--bf-surface)' }}
      >
        <div
          className="relative z-10 flex items-center px-4 shrink-0"
          style={{ backgroundColor: 'var(--bf-live)' }}
        >
          <span className="font-broadcast text-base font-black uppercase tracking-wider text-white whitespace-nowrap broadcast-shadow">
            {state.tickerLabel || 'FLASH LIVE'}
          </span>
        </div>
        <div className="relative flex-1 overflow-hidden flex items-center">
          <div
            className="animate-broadcast-ticker"
            style={
              {
                '--ticker-duration': `${Math.max(10, state.tickerSpeed || 28)}s`,
              } as React.CSSProperties
            }
          >
            {renderTrack('a')}
            {renderTrack('b')}
          </div>
        </div>
      </div>
    </div>
  );
};
