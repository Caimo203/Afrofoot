import React, { useEffect, useState } from 'react';
import { getThemePatternClass } from '../../data/themes';
import { BroadcastState, MultiplexMatchItem } from '../../types/broadcast';

interface MultiplexModuleProps {
  state: BroadcastState;
}

const MiniCrest: React.FC<{
  logo?: string;
  code: string;
  color: string;
}> = ({ logo, code, color }) => {
  const [failed, setFailed] = useState(false);

  if (logo && !failed) {
    return (
      <img
        src={logo}
        alt={code}
        referrerPolicy="no-referrer"
        onError={() => setFailed(true)}
        className="w-5 h-5 object-contain shrink-0"
      />
    );
  }

  return (
    <span
      className="w-5 h-5 rounded-sm inline-flex items-center justify-center text-[9px] font-black text-white shrink-0 border border-white/20"
      style={{ backgroundColor: color || '#064E3B' }}
    >
      {code.slice(0, 2)}
    </span>
  );
};

export const MultiplexModule: React.FC<MultiplexModuleProps> = ({ state }) => {
  const { multiplex, theme } = state;
  const isPortrait = state.orientation === 'portrait';
  const patternClass = getThemePatternClass(theme);
  const matches = multiplex.matches || [];

  const isCarousel = multiplex.displayMode === 'carousel' && matches.length > 1;
  const cycleSec = Math.max(3, multiplex.carouselSeconds || 6);
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    if (!isCarousel || !state.modules.multiplex.visible) return;
    setNowMs(Date.now());
    const id = window.setInterval(() => setNowMs(Date.now()), 500);
    return () => window.clearInterval(id);
  }, [isCarousel, state.modules.multiplex.visible]);

  const activeIdx = isCarousel
    ? Math.floor(nowMs / (cycleSec * 1000)) % matches.length
    : 0;
  const visibleMatches: MultiplexMatchItem[] = isCarousel
    ? [matches[activeIdx]]
    : matches.slice(0, 6);

  return (
    <div
      className={`select-none overflow-hidden border border-white/15 broadcast-card-shadow ${patternClass} ${
        isPortrait ? 'w-[356px]' : 'w-[340px]'
      }`}
      style={{
        backgroundColor: 'var(--bf-surface)',
        borderRadius: 'var(--bf-radius)',
      }}
    >
      {theme.showRibbon && <div className="h-[3px] w-full kente-ribbon" />}

      {/* Header */}
      <div
        className="px-3 py-1.5 flex items-center justify-between gap-2 border-b border-white/15"
        style={{ backgroundColor: 'var(--bf-primary)' }}
      >
        <span className="font-broadcast text-[15px] font-black uppercase tracking-wider text-white broadcast-shadow truncate">
          {multiplex.title || 'MULTIPLEX — AUTRES SCORES'}
        </span>
        {isCarousel ? (
          <span
            className="font-clock text-[10px] font-bold shrink-0"
            style={{ color: 'var(--bf-accent)' }}
          >
            {activeIdx + 1}/{matches.length}
          </span>
        ) : (
          <span
            className="text-[10px] font-extrabold uppercase tracking-wider shrink-0"
            style={{ color: 'var(--bf-accent)' }}
          >
            {matches.filter((m) => m.isLive).length > 0
              ? `${matches.filter((m) => m.isLive).length} LIVE`
              : `${matches.length} MATCH${matches.length > 1 ? 'S' : ''}`}
          </span>
        )}
      </div>

      {/* Matches List */}
      {visibleMatches.length === 0 ? (
        <div className="px-3 py-4 text-center text-[11px] font-semibold text-slate-300">
          Ajoutez d’autres matchs du jour dans l’onglet Multiplex &amp; Widgets
        </div>
      ) : (
        <div className="divide-y divide-white/10">
          {visibleMatches.map((m) => {
            const isPre = !m.isLive && !m.isFinished;
            return (
              <div
                key={m.id}
                className="px-2.5 py-2 flex items-center justify-between gap-2"
              >
                {/* Status / Minute Column */}
                <div className="w-[46px] shrink-0 text-left">
                  <div
                    className="font-clock text-[11px] font-extrabold uppercase leading-none truncate"
                    style={{
                      color: m.isLive
                        ? 'var(--bf-live)'
                        : m.isFinished
                        ? '#CBD5E1'
                        : 'var(--bf-accent)',
                    }}
                  >
                    {m.isFinished
                      ? 'FIN'
                      : m.isLive
                      ? m.statusLabel || 'LIVE'
                      : m.kickoffTime || m.statusLabel || 'À VENIR'}
                  </div>
                  <div className="text-[8px] font-bold uppercase tracking-tight text-slate-400 truncate mt-0.5">
                    {m.leagueName}
                  </div>
                </div>

                {/* Home vs Away + Score */}
                <div className="flex-1 min-w-0 grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-1.5">
                  <div className="flex items-center justify-end gap-1.5 min-w-0">
                    <span className="font-broadcast text-[14px] font-extrabold uppercase text-white truncate broadcast-shadow">
                      {m.homeCode}
                    </span>
                    <MiniCrest
                      logo={m.homeLogo}
                      code={m.homeCode}
                      color={m.homeColor}
                    />
                  </div>

                  <div
                    className="font-clock text-[13px] font-black tabular-nums px-1.5 py-0.5 rounded bg-black/50 border border-white/15 text-white shrink-0 text-center min-w-[42px]"
                    style={{
                      borderColor: m.isLive
                        ? 'var(--bf-accent)'
                        : 'rgba(255,255,255,0.14)',
                    }}
                  >
                    {isPre ? 'vs' : `${m.homeScore}-${m.awayScore}`}
                  </div>

                  <div className="flex items-center gap-1.5 min-w-0">
                    <MiniCrest
                      logo={m.awayLogo}
                      code={m.awayCode}
                      color={m.awayColor}
                    />
                    <span className="font-broadcast text-[14px] font-extrabold uppercase text-white truncate broadcast-shadow">
                      {m.awayCode}
                    </span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
