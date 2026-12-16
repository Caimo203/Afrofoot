import React, { useMemo } from 'react';
import { getThemeCssVariables } from '../../data/themes';
import {
  BroadcastState,
  ExtraOverlayWindow,
} from '../../types/broadcast';
import { LineupsModule } from './LineupsModule';
import { MultiplexModule } from './MultiplexModule';
import { RadarModule } from './RadarModule';
import { ScoreboardModule } from './ScoreboardModule';
import { StandingsModule } from './StandingsModule';

interface ExtraWindowRendererProps {
  win: ExtraOverlayWindow;
  baseState: BroadcastState;
}

/**
 * Renders any user-created ExtraOverlayWindow using the exact same broadcast modules
 * (Scoreboard, Radar 2D, Standings, Multiplex, Lineups, or Custom Note/Stat)
 * with independent live data and optional per-window theme overrides.
 */
export const ExtraWindowRenderer: React.FC<ExtraWindowRendererProps> = ({
  win,
  baseState,
}) => {
  const customVars = useMemo(() => {
    if (!win.accentColor && typeof win.surfaceOpacity !== 'number') {
      return undefined;
    }
    return getThemeCssVariables({
      ...baseState.theme,
      accentColor: win.accentColor || baseState.theme.accentColor,
      surfaceOpacity:
        typeof win.surfaceOpacity === 'number'
          ? win.surfaceOpacity
          : baseState.theme.surfaceOpacity,
    });
  }, [baseState.theme, win.accentColor, win.surfaceOpacity]);

  const syntheticState: BroadcastState = useMemo(() => {
    const homeTeam = win.homeTeam || baseState.homeTeam;
    const awayTeam = win.awayTeam || baseState.awayTeam;

    return {
      ...baseState,
      competitionName: win.competitionName ?? baseState.competitionName,
      matchStage: win.matchStage ?? baseState.matchStage,
      kickoffIso: win.kickoffIso,
      homeTeam,
      awayTeam,
      homeScore: win.homeScore ?? 0,
      awayScore: win.awayScore ?? 0,
      homePenalties: win.homePenalties ?? 0,
      awayPenalties: win.awayPenalties ?? 0,
      period: win.period || '1ère MT',
      addedTime: win.addedTime ?? 0,
      clockRunning: win.clockRunning ?? false,
      clockBaseSeconds: win.clockBaseSeconds ?? 0,
      clockStartedAt: win.clockStartedAt ?? null,
      showScorers: win.showScorers ?? true,
      scorers: win.scorers || [],
      radar: win.radar || baseState.radar,
      lineups: win.lineups || baseState.lineups,
      standingsTitle: win.standingsTitle || win.title.toUpperCase(),
      standings: win.standings || baseState.standings,
      multiplex: win.multiplex || {
        ...baseState.multiplex,
        title: win.title.toUpperCase(),
      },
    };
  }, [baseState, win]);

  if (win.kind === 'note') {
    const isPortrait = baseState.orientation === 'portrait';
    const accent = win.accentColor || baseState.theme.accentColor;
    return (
      <div
        className={`select-none overflow-hidden border border-white/15 broadcast-card-shadow ${
          isPortrait ? 'w-[344px]' : 'w-[340px]'
        }`}
        style={{
          ...customVars,
          backgroundColor: 'var(--bf-surface)',
          borderRadius: 'var(--bf-radius)',
        }}
      >
        {baseState.theme.showRibbon && (
          <div className="h-[3px] w-full kente-ribbon" />
        )}
        <div
          className="px-3.5 py-2 border-b border-white/10 flex items-center justify-between gap-2"
          style={{
            background: `linear-gradient(90deg, ${accent}33 0%, rgba(15,23,42,0.85) 100%)`,
          }}
        >
          <span className="font-broadcast text-[14px] font-black uppercase tracking-wider text-white truncate">
            {win.title || 'INFO LIVE'}
          </span>
          {win.noteBadge && (
            <span
              className="px-2 py-0.5 rounded text-[10px] font-broadcast font-black uppercase tracking-wider text-[#0F172A] shrink-0"
              style={{ backgroundColor: accent }}
            >
              {win.noteBadge}
            </span>
          )}
        </div>
        <div className="px-3.5 py-3 space-y-1.5">
          {win.noteValue && (
            <div
              className="font-clock text-[26px] font-black leading-none"
              style={{ color: accent }}
            >
              {win.noteValue}
            </div>
          )}
          {win.noteBody && (
            <p className="text-[12px] font-semibold text-slate-100 leading-snug whitespace-pre-line">
              {win.noteBody}
            </p>
          )}
        </div>
      </div>
    );
  }

  return (
    <div style={customVars}>
      {win.kind === 'scoreboard' && <ScoreboardModule state={syntheticState} />}
      {win.kind === 'radar' && <RadarModule state={syntheticState} />}
      {win.kind === 'standings' && <StandingsModule state={syntheticState} />}
      {win.kind === 'multiplex' && <MultiplexModule state={syntheticState} />}
      {win.kind === 'lineups' && <LineupsModule state={syntheticState} />}
    </div>
  );
};
