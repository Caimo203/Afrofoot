import React, { useEffect, useState } from 'react';
import { getThemePatternClass } from '../../data/themes';
import { BroadcastState } from '../../types/broadcast';

interface LiveWidgetModuleProps {
  state: BroadcastState;
}

function formatCountdownParts(targetIso?: string): {
  active: boolean;
  hh: string;
  mm: string;
  ss: string;
  expired: boolean;
  kickoffClock: string;
} {
  if (!targetIso) {
    return {
      active: false,
      hh: '00',
      mm: '00',
      ss: '00',
      expired: false,
      kickoffClock: '--:--',
    };
  }
  const targetMs = new Date(targetIso).getTime();
  if (Number.isNaN(targetMs)) {
    return {
      active: false,
      hh: '00',
      mm: '00',
      ss: '00',
      expired: false,
      kickoffClock: '--:--',
    };
  }
  const kickoffClock = new Date(targetMs).toLocaleTimeString('fr-FR', {
    hour: '2-digit',
    minute: '2-digit',
  });
  const diffSec = Math.floor((targetMs - Date.now()) / 1000);
  if (diffSec <= 0) {
    return {
      active: true,
      hh: '00',
      mm: '00',
      ss: '00',
      expired: true,
      kickoffClock,
    };
  }
  const hours = Math.floor(diffSec / 3600);
  const mins = Math.floor((diffSec % 3600) / 60);
  const secs = diffSec % 60;
  return {
    active: true,
    hh: String(Math.min(99, hours)).padStart(2, '0'),
    mm: String(mins).padStart(2, '0'),
    ss: String(secs).padStart(2, '0'),
    expired: false,
    kickoffClock,
  };
}

export const LiveWidgetModule: React.FC<LiveWidgetModuleProps> = ({ state }) => {
  const { liveWidget, theme } = state;
  const isPortrait = state.orientation === 'portrait';
  const patternClass = getThemePatternClass(theme);

  const effectiveTargetIso = liveWidget.countdownTargetIso || state.kickoffIso;
  const [, setTick] = useState(0);

  useEffect(() => {
    if (liveWidget.mode !== 'countdown' || !state.modules.liveWidget.visible) {
      return;
    }
    const id = window.setInterval(() => setTick((t) => t + 1), 1000);
    return () => window.clearInterval(id);
  }, [liveWidget.mode, state.modules.liveWidget.visible]);

  const widthClass = isPortrait ? 'w-[356px]' : 'w-[336px]';

  if (liveWidget.mode === 'countdown') {
    const cd = formatCountdownParts(effectiveTargetIso);
    return (
      <div
        className={`select-none overflow-hidden border border-white/15 broadcast-card-shadow ${patternClass} ${widthClass}`}
        style={{
          backgroundColor: 'var(--bf-surface)',
          borderRadius: 'var(--bf-radius)',
        }}
      >
        {theme.showRibbon && <div className="h-[3px] w-full kente-ribbon" />}
        <div
          className="px-3 py-1.5 flex items-center justify-between border-b border-white/15"
          style={{ backgroundColor: 'var(--bf-primary)' }}
        >
          <span className="font-broadcast text-[15px] font-black uppercase tracking-wider text-white broadcast-shadow truncate">
            {liveWidget.countdownTitle || 'COUP D’ENVOI DANS'}
          </span>
          <span
            className="font-clock text-[11px] font-extrabold shrink-0"
            style={{ color: 'var(--bf-accent)' }}
          >
            {cd.kickoffClock}
          </span>
        </div>

        <div className="px-3.5 py-3 text-center">
          <div className="text-[11px] font-bold uppercase tracking-wider text-slate-300 truncate">
            {state.homeTeam.code} vs {state.awayTeam.code} · {state.competitionName}
          </div>

          {cd.expired ? (
            <div
              className="mt-2 font-broadcast text-2xl font-black uppercase tracking-wider broadcast-shadow"
              style={{ color: 'var(--bf-accent)' }}
            >
              C’EST PARTI !
            </div>
          ) : (
            <div className="mt-2 flex items-center justify-center gap-2 font-clock">
              {[
                { v: cd.hh, lbl: 'H' },
                { v: cd.mm, lbl: 'MIN' },
                { v: cd.ss, lbl: 'SEC' },
              ].map((unit, i) => (
                <React.Fragment key={unit.lbl}>
                  <div className="bg-black/45 border border-white/15 rounded px-2.5 py-1.5 min-w-[60px]">
                    <div className="text-2xl font-black text-white leading-none tabular-nums broadcast-shadow">
                      {unit.v}
                    </div>
                    <div
                      className="text-[9px] font-bold tracking-widest mt-1"
                      style={{ color: 'var(--bf-accent)' }}
                    >
                      {unit.lbl}
                    </div>
                  </div>
                  {i < 2 && (
                    <span className="text-xl font-black text-white/60">:</span>
                  )}
                </React.Fragment>
              ))}
            </div>
          )}

          {liveWidget.countdownSubtitle && (
            <div className="mt-2 text-[11px] font-semibold text-slate-300 truncate">
              {liveWidget.countdownSubtitle}
            </div>
          )}
        </div>
      </div>
    );
  }

  if (liveWidget.mode === 'socials') {
    const pct =
      liveWidget.goalTarget > 0
        ? Math.min(
            100,
            Math.round((liveWidget.goalCurrent / liveWidget.goalTarget) * 100)
          )
        : 0;
    const handles = [
      { label: 'TikTok', value: liveWidget.tiktokHandle },
      { label: 'YouTube', value: liveWidget.youtubeHandle },
      { label: 'Instagram', value: liveWidget.instagramHandle },
    ].filter((h) => h.value && h.value.trim().length > 0);

    return (
      <div
        className={`select-none overflow-hidden border border-white/15 broadcast-card-shadow ${patternClass} ${widthClass}`}
        style={{
          backgroundColor: 'var(--bf-surface)',
          borderRadius: 'var(--bf-radius)',
        }}
      >
        {theme.showRibbon && <div className="h-[3px] w-full kente-ribbon" />}
        <div
          className="px-3 py-1.5 flex items-center justify-between border-b border-white/15"
          style={{ backgroundColor: 'var(--bf-primary)' }}
        >
          <span className="font-broadcast text-[15px] font-black uppercase tracking-wider text-white broadcast-shadow truncate">
            {liveWidget.socialsTitle || 'REJOIGNEZ LA COMMUNAUTÉ'}
          </span>
          <span
            className="text-[10px] font-extrabold uppercase shrink-0"
            style={{ color: 'var(--bf-accent)' }}
          >
            LIVE
          </span>
        </div>

        <div className="px-3.5 py-2.5 space-y-2.5">
          {handles.length > 0 && (
            <div className="space-y-1">
              {handles.map((h) => (
                <div
                  key={h.label}
                  className="flex items-center justify-between text-xs border-b border-white/8 pb-1 last:border-b-0 last:pb-0"
                >
                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    {h.label}
                  </span>
                  <span className="font-bold text-white truncate ml-2">
                    {h.value}
                  </span>
                </div>
              ))}
            </div>
          )}

          {liveWidget.goalLabel && liveWidget.goalTarget > 0 && (
            <div className="pt-1 border-t border-white/10">
              <div className="flex items-center justify-between text-[11px] mb-1">
                <span className="font-bold text-slate-200 truncate">
                  {liveWidget.goalLabel}
                </span>
                <span
                  className="font-clock font-extrabold shrink-0 ml-2"
                  style={{ color: 'var(--bf-accent)' }}
                >
                  {liveWidget.goalCurrent.toLocaleString('fr-FR')} /{' '}
                  {liveWidget.goalTarget.toLocaleString('fr-FR')}
                </span>
              </div>
              <div className="h-2 w-full rounded-full bg-black/50 overflow-hidden border border-white/10">
                <div
                  className="h-full transition-[width] duration-300"
                  style={{
                    width: `${pct}%`,
                    backgroundColor: 'var(--bf-accent)',
                  }}
                />
              </div>
            </div>
          )}
        </div>
      </div>
    );
  }

  // Default Mode: Live Interactive Poll / Pronos
  const totalVotes = liveWidget.pollOptions.reduce(
    (sum, opt) => sum + Math.max(0, opt.votes),
    0
  );

  return (
    <div
      className={`select-none overflow-hidden border border-white/15 broadcast-card-shadow ${patternClass} ${widthClass}`}
      style={{
        backgroundColor: 'var(--bf-surface)',
        borderRadius: 'var(--bf-radius)',
      }}
    >
      {theme.showRibbon && <div className="h-[3px] w-full kente-ribbon" />}
      <div
        className="px-3 py-1.5 flex items-center justify-between border-b border-white/15"
        style={{ backgroundColor: 'var(--bf-primary)' }}
      >
        <span className="font-broadcast text-[15px] font-black uppercase tracking-wider text-white broadcast-shadow truncate">
          {liveWidget.pollTitle || 'PRONOSTIC EN DIRECT'}
        </span>
        <span
          className="font-clock text-[10px] font-bold shrink-0"
          style={{ color: 'var(--bf-accent)' }}
        >
          {totalVotes.toLocaleString('fr-FR')} VOTES
        </span>
      </div>

      <div className="px-3.5 py-2.5 space-y-2">
        <div className="text-xs font-extrabold text-white leading-snug">
          {liveWidget.pollQuestion || 'Qui va gagner ce match ?'}
        </div>

        <div className="space-y-1.5">
          {liveWidget.pollOptions.map((opt) => {
            const pct =
              totalVotes > 0 ? Math.round((opt.votes / totalVotes) * 100) : 0;
            return (
              <div key={opt.id} className="space-y-0.5">
                <div className="flex items-center justify-between text-[11px] font-bold">
                  <span className="text-slate-100 truncate pr-2">
                    {opt.label}
                  </span>
                  <span className="font-clock text-white shrink-0 tabular-nums">
                    {pct}%
                  </span>
                </div>
                <div className="h-2.5 w-full rounded bg-black/50 overflow-hidden border border-white/10">
                  <div
                    className="h-full transition-[width] duration-300"
                    style={{
                      width: `${pct}%`,
                      backgroundColor: opt.color || 'var(--bf-accent)',
                    }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
