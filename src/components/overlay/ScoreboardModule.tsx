import React from 'react';
import { getThemePatternClass } from '../../data/themes';
import { BroadcastState } from '../../types/broadcast';
import { useMatchClock } from '../../hooks/useBroadcastSync';
import { TeamEmblem } from '../common/TeamEmblem';

interface ScoreboardModuleProps {
  state: BroadcastState;
}

function formatKickoffClock(iso?: string): string | null {
  if (!iso) return null;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return null;
  return d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
}

export const ScoreboardModule: React.FC<ScoreboardModuleProps> = ({ state }) => {
  const { display } = useMatchClock(state);
  const isPortrait = state.orientation === 'portrait';
  const patternClass = getThemePatternClass(state.theme);
  const kickoffClock = formatKickoffClock(state.kickoffIso);

  const isFinished = state.period === 'Terminé';
  const isHalftime = state.period === 'Mi-temps';
  const isPreMatch = state.period === 'Avant-match';
  const isPenalties = state.period === 'Tirs au but';
  const isInPlayClock = !isFinished && !isHalftime && !isPreMatch && !isPenalties;

  const homeScorers = state.scorers.filter((s) => s.team === 'home');
  const awayScorers = state.scorers.filter((s) => s.team === 'away');
  const hasScorers =
    !isPreMatch &&
    state.showScorers &&
    (homeScorers.length > 0 || awayScorers.length > 0);

  const centerBgStyle: React.CSSProperties = isFinished
    ? { backgroundColor: '#7F1D1D', borderColor: 'var(--bf-accent)' }
    : isHalftime
    ? { backgroundColor: '#78350F', borderColor: 'var(--bf-accent)' }
    : { backgroundColor: 'var(--bf-primary)', borderColor: 'rgba(255,255,255,0.2)' };

  if (isPortrait) {
    // Dedicated Portrait 9:16 Broadcast Scoreboard (386px wide inside 405px canvas: zero clipping)
    return (
      <div className="select-none w-[386px]">
        {/* Top Competition Strip */}
        <div
          className="flex items-center justify-between gap-2 px-3 py-1 border-x border-t border-white/20 text-[10px] font-bold tracking-wider uppercase text-white"
          style={{
            backgroundColor: 'var(--bf-primary)',
            borderTopLeftRadius: 'var(--bf-radius)',
            borderTopRightRadius: 'var(--bf-radius)',
          }}
        >
          <span className="truncate" style={{ color: 'var(--bf-accent)' }}>
            {state.competitionName}
          </span>
          <span className="text-white/90 shrink-0">
            {isFinished ? 'SCORE FINAL' : state.matchStage}
          </span>
        </div>

        {/* Theme Accent Ribbon */}
        {state.theme.showRibbon && <div className="h-[3px] w-full kente-ribbon" />}

        {/* Main Portrait Scoreboard Bar */}
        <div
          className={`relative overflow-hidden ${patternClass} border-x border-b border-white/15 broadcast-card-shadow`}
          style={{
            backgroundColor: 'var(--bf-surface)',
            borderBottomLeftRadius: 'var(--bf-radius)',
            borderBottomRightRadius: 'var(--bf-radius)',
          }}
        >
          <div className="grid grid-cols-[minmax(0,1fr)_82px_minmax(0,1fr)] items-stretch">
            {/* Home Team */}
            <div className="relative flex items-center justify-between gap-1.5 pl-2.5 pr-1.5 py-2 min-w-0">
              <div
                className="absolute inset-y-0 left-0 w-1"
                style={{ backgroundColor: state.homeTeam.primaryColor }}
              />
              <div className="flex items-center gap-1.5 min-w-0 flex-1">
                <TeamEmblem team={state.homeTeam} size={32} />
                <div className="min-w-0 flex-1">
                  <div className="font-broadcast text-[19px] font-black tracking-wide uppercase text-white leading-none broadcast-shadow truncate">
                    {state.homeTeam.code}
                  </div>
                  <div className="text-[9px] font-bold uppercase tracking-tight text-slate-300 leading-tight truncate mt-0.5">
                    {state.homeTeam.name}
                  </div>
                </div>
              </div>
              <div className="font-broadcast text-[30px] font-black tabular-nums leading-none text-white bg-black/40 border border-white/15 rounded min-w-[34px] text-center px-1.5 py-1 shrink-0 broadcast-shadow">
                {isPreMatch ? '-' : state.homeScore}
              </div>
            </div>

            {/* Center Clock / Match Status */}
            <div
              className="flex flex-col items-center justify-center px-1 py-1.5 w-[82px] shrink-0 border-x"
              style={centerBgStyle}
            >
              {isFinished ? (
                <>
                  <div
                    className="font-broadcast text-[15px] font-black uppercase tracking-wider leading-none broadcast-shadow"
                    style={{ color: 'var(--bf-accent)' }}
                  >
                    TERMINÉ
                  </div>
                  <div className="text-[9px] font-extrabold uppercase tracking-widest text-white/90 leading-none mt-1">
                    SCORE FINAL
                  </div>
                  {(state.homePenalties > 0 || state.awayPenalties > 0) && (
                    <div
                      className="mt-1 font-clock text-[10px] font-bold bg-black/50 px-1 py-0.5 rounded leading-none"
                      style={{ color: 'var(--bf-accent)' }}
                    >
                      TAB {state.homePenalties}-{state.awayPenalties}
                    </div>
                  )}
                </>
              ) : isHalftime ? (
                <>
                  <div
                    className="font-broadcast text-[15px] font-black uppercase tracking-wider leading-none broadcast-shadow"
                    style={{ color: 'var(--bf-accent)' }}
                  >
                    MI-TEMPS
                  </div>
                  <div className="text-[9px] font-extrabold uppercase tracking-widest text-white/85 leading-none mt-1">
                    PAUSE
                  </div>
                </>
              ) : isPreMatch ? (
                <>
                  <div
                    className="font-clock text-[14px] font-black uppercase tracking-wider leading-none broadcast-shadow"
                    style={{ color: 'var(--bf-accent)' }}
                  >
                    {kickoffClock || 'BIENTÔT'}
                  </div>
                  <div className="text-[8px] font-bold uppercase tracking-wider text-white/85 leading-none mt-1">
                    AVANT-MATCH
                  </div>
                </>
              ) : isPenalties ? (
                <>
                  <div className="text-[9px] font-extrabold uppercase tracking-wider text-[#FDE68A] leading-none">
                    TIRS AU BUT
                  </div>
                  <div className="mt-1 font-clock text-[14px] font-extrabold text-white bg-black/45 px-1.5 py-0.5 rounded leading-none">
                    {state.homePenalties}-{state.awayPenalties}
                  </div>
                </>
              ) : (
                <>
                  <div className="text-[9px] font-extrabold uppercase tracking-wider text-[#FDE68A] leading-none truncate max-w-[74px]">
                    {state.period}
                  </div>
                  <div className="font-clock text-[17px] font-extrabold text-white leading-none mt-1 broadcast-shadow">
                    {display.main}
                  </div>
                  {isInPlayClock && display.stoppageLive ? (
                    <div className="font-clock text-[10px] font-black text-[#F59E0B] leading-none mt-0.5 whitespace-nowrap">
                      {display.stoppageLive}
                      {state.addedTime > 0 ? ` (${state.addedTime}')` : ''}
                    </div>
                  ) : (
                    isInPlayClock &&
                    display.addedLabel && (
                      <div className="font-clock text-[10px] font-bold text-[#F59E0B] leading-none mt-0.5">
                        {display.addedLabel}
                      </div>
                    )
                  )}
                </>
              )}
            </div>

            {/* Away Team */}
            <div className="relative flex items-center justify-between gap-1.5 pl-1.5 pr-2.5 py-2 min-w-0">
              <div
                className="absolute inset-y-0 right-0 w-1"
                style={{ backgroundColor: state.awayTeam.primaryColor }}
              />
              <div className="font-broadcast text-[30px] font-black tabular-nums leading-none text-white bg-[#1E293B] border border-white/15 rounded min-w-[34px] text-center px-1.5 py-1 shrink-0 broadcast-shadow">
                {isPreMatch ? '-' : state.awayScore}
              </div>
              <div className="flex items-center justify-end gap-1.5 min-w-0 flex-1">
                <div className="min-w-0 flex-1 text-right">
                  <div className="font-broadcast text-[19px] font-black tracking-wide uppercase text-white leading-none broadcast-shadow truncate">
                    {state.awayTeam.code}
                  </div>
                  <div className="text-[9px] font-bold uppercase tracking-tight text-slate-300 leading-tight truncate mt-0.5">
                    {state.awayTeam.name}
                  </div>
                </div>
                <TeamEmblem team={state.awayTeam} size={32} />
              </div>
            </div>
          </div>
        </div>

        {/* Compact Portrait Scorers Drawer */}
        {hasScorers && (
          <div className="mt-1 grid grid-cols-2 gap-2 px-2.5 py-1.5 bg-[#0F172A]/92 border border-white/10 rounded-md broadcast-card-shadow text-[10px]">
            <div className="space-y-0.5 min-w-0">
              {homeScorers.map((s) => (
                <div
                  key={s.id}
                  className="flex items-center gap-1 text-slate-100 font-semibold leading-tight min-w-0"
                >
                  <span className="font-clock text-[#F59E0B] font-bold shrink-0">
                    {s.minute}
                  </span>
                  <span className="truncate">{s.playerName}</span>
                  {s.type === 'penalty' && (
                    <span className="text-[9px] text-amber-300 shrink-0">(p)</span>
                  )}
                  {s.type === 'own_goal' && (
                    <span className="text-[9px] text-red-400 shrink-0">(csc)</span>
                  )}
                </div>
              ))}
            </div>
            <div className="space-y-0.5 text-right min-w-0">
              {awayScorers.map((s) => (
                <div
                  key={s.id}
                  className="flex items-center justify-end gap-1 text-slate-100 font-semibold leading-tight min-w-0"
                >
                  {s.type === 'penalty' && (
                    <span className="text-[9px] text-amber-300 shrink-0">(p)</span>
                  )}
                  {s.type === 'own_goal' && (
                    <span className="text-[9px] text-red-400 shrink-0">(csc)</span>
                  )}
                  <span className="truncate">{s.playerName}</span>
                  <span className="font-clock text-[#F59E0B] font-bold shrink-0">
                    {s.minute}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    );
  }

  // Landscape 16:9 Broadcast Scoreboard (fixed pixel metrics, zero viewport sm: leakage)
  return (
    <div className="select-none w-[556px]">
      {/* Top Competition Strip */}
      <div
        className="flex items-center justify-between px-3 py-1 border-x border-t border-white/20 text-[11px] font-bold tracking-wider uppercase text-white"
        style={{
          backgroundColor: 'var(--bf-primary)',
          borderTopLeftRadius: 'var(--bf-radius)',
          borderTopRightRadius: 'var(--bf-radius)',
        }}
      >
        <span className="truncate" style={{ color: 'var(--bf-accent)' }}>
          {state.competitionName}
        </span>
        <span className="text-white/90 shrink-0 ml-2">
          {isFinished ? 'MATCH TERMINÉ' : state.matchStage}
        </span>
      </div>

      {/* Theme Accent Ribbon */}
      {state.theme.showRibbon && <div className="h-[3px] w-full kente-ribbon" />}

      {/* Main Landscape Scoreboard Bar */}
      <div
        className={`relative overflow-hidden ${patternClass} border-x border-b border-white/15 broadcast-card-shadow`}
        style={{
          backgroundColor: 'var(--bf-surface)',
          borderBottomLeftRadius: 'var(--bf-radius)',
          borderBottomRightRadius: 'var(--bf-radius)',
        }}
      >
        <div className="grid grid-cols-[minmax(0,1fr)_104px_minmax(0,1fr)] items-stretch">
          {/* Home Team */}
          <div className="relative flex items-center justify-between gap-2 px-3 py-2.5 min-w-0">
            <div
              className="absolute inset-y-0 left-0 w-1.5"
              style={{ backgroundColor: state.homeTeam.primaryColor }}
            />
            <div className="flex items-center gap-2.5 pl-1 min-w-0 flex-1">
              <TeamEmblem team={state.homeTeam} size={38} />
              <div className="min-w-0 flex-1">
                <div className="font-broadcast text-[22px] font-black tracking-wide uppercase text-white leading-none broadcast-shadow truncate">
                  {state.homeTeam.name}
                </div>
                <div className="text-[10px] font-bold tracking-widest uppercase text-slate-400 mt-0.5">
                  {state.homeTeam.code}
                </div>
              </div>
            </div>
            <div className="font-broadcast text-[40px] font-black tabular-nums leading-none text-white bg-black/40 border border-white/15 rounded min-w-[44px] text-center px-2 py-1 shrink-0 broadcast-shadow">
              {isPreMatch ? '-' : state.homeScore}
            </div>
          </div>

          {/* Center Clock / Status */}
          <div
            className="flex flex-col items-center justify-center px-2 py-1.5 w-[104px] shrink-0 border-x"
            style={centerBgStyle}
          >
            {isFinished ? (
              <>
                <div
                  className="font-broadcast text-[20px] font-black uppercase tracking-wider leading-none broadcast-shadow"
                  style={{ color: 'var(--bf-accent)' }}
                >
                  TERMINÉ
                </div>
                <div className="text-[9px] font-extrabold uppercase tracking-widest text-white/90 mt-1">
                  FIN DU MATCH
                </div>
                {(state.homePenalties > 0 || state.awayPenalties > 0) && (
                  <div
                    className="mt-1 font-clock text-[11px] font-bold bg-black/50 px-1.5 py-0.5 rounded"
                    style={{ color: 'var(--bf-accent)' }}
                  >
                    TAB {state.homePenalties}-{state.awayPenalties}
                  </div>
                )}
              </>
            ) : isHalftime ? (
              <>
                <div
                  className="font-broadcast text-[19px] font-black uppercase tracking-wider leading-none broadcast-shadow"
                  style={{ color: 'var(--bf-accent)' }}
                >
                  MI-TEMPS
                </div>
                <div className="text-[9px] font-extrabold uppercase tracking-widest text-white/85 mt-1">
                  PAUSE
                </div>
              </>
            ) : isPreMatch ? (
              <>
                <div
                  className="font-clock text-[18px] font-black uppercase tracking-wider leading-none broadcast-shadow"
                  style={{ color: 'var(--bf-accent)' }}
                >
                  {kickoffClock || 'BIENTÔT'}
                </div>
                <div className="text-[9px] font-bold uppercase tracking-widest text-white/85 mt-1">
                  AVANT-MATCH
                </div>
              </>
            ) : isPenalties ? (
              <>
                <div className="text-[10px] font-extrabold uppercase tracking-wider text-[#FDE68A] leading-tight whitespace-nowrap">
                  TIRS AU BUT
                </div>
                <div className="mt-1 font-clock text-base font-extrabold text-white bg-black/50 px-2 py-0.5 rounded">
                  {state.homePenalties} - {state.awayPenalties}
                </div>
              </>
            ) : (
              <>
                <div className="text-[10px] font-bold uppercase tracking-wider text-[#FDE68A] leading-tight whitespace-nowrap">
                  {state.period}
                </div>
                <div className="flex items-baseline gap-1 mt-0.5">
                  <span className="font-clock text-xl font-bold text-white leading-none broadcast-shadow">
                    {display.main}
                  </span>
                  {isInPlayClock && !display.stoppageLive && display.addedLabel && (
                    <span className="font-clock text-xs font-bold text-[#F59E0B]">
                      {display.addedLabel}
                    </span>
                  )}
                </div>
                {isInPlayClock && display.stoppageLive && (
                  <div className="font-clock text-[11px] font-black text-[#F59E0B] bg-black/45 px-1.5 py-0.5 rounded leading-none mt-0.5 whitespace-nowrap">
                    {display.stoppageLive}
                    {state.addedTime > 0 ? ` / +${state.addedTime}'` : ''}
                  </div>
                )}
              </>
            )}
          </div>

          {/* Away Team */}
          <div className="relative flex items-center justify-between gap-2 px-3 py-2.5 min-w-0">
            <div
              className="absolute inset-y-0 right-0 w-1.5"
              style={{ backgroundColor: state.awayTeam.primaryColor }}
            />
            <div className="font-broadcast text-[40px] font-black tabular-nums leading-none text-white bg-[#1E293B]/95 border border-white/15 rounded min-w-[44px] text-center px-2 py-1 shrink-0 broadcast-shadow">
              {isPreMatch ? '-' : state.awayScore}
            </div>
            <div className="flex items-center justify-end gap-2.5 pr-1 min-w-0 flex-1">
              <div className="min-w-0 flex-1 text-right">
                <div className="font-broadcast text-[22px] font-black tracking-wide uppercase text-white leading-none broadcast-shadow truncate">
                  {state.awayTeam.name}
                </div>
                <div className="text-[10px] font-bold tracking-widest uppercase text-slate-400 mt-0.5">
                  {state.awayTeam.code}
                </div>
              </div>
              <TeamEmblem team={state.awayTeam} size={38} />
            </div>
          </div>
        </div>
      </div>

      {/* Scorers Drawer */}
      {hasScorers && (
        <div className="mt-1 grid grid-cols-2 gap-3 px-3 py-1.5 bg-[#0F172A]/90 border border-white/10 rounded-md broadcast-card-shadow text-[11px]">
          <div className="space-y-0.5 min-w-0">
            {homeScorers.map((s) => (
              <div
                key={s.id}
                className="flex items-center gap-1.5 text-slate-100 font-semibold leading-tight min-w-0"
              >
                <span className="font-clock text-[#F59E0B] font-bold shrink-0">
                  {s.minute}
                </span>
                <span className="truncate">{s.playerName}</span>
                {s.type === 'penalty' && (
                  <span className="text-[10px] text-amber-300 shrink-0">(pen)</span>
                )}
                {s.type === 'own_goal' && (
                  <span className="text-[10px] text-red-400 shrink-0">(csc)</span>
                )}
              </div>
            ))}
          </div>
          <div className="space-y-0.5 text-right min-w-0">
            {awayScorers.map((s) => (
              <div
                key={s.id}
                className="flex items-center justify-end gap-1.5 text-slate-100 font-semibold leading-tight min-w-0"
              >
                {s.type === 'penalty' && (
                  <span className="text-[10px] text-amber-300 shrink-0">(pen)</span>
                )}
                {s.type === 'own_goal' && (
                  <span className="text-[10px] text-red-400 shrink-0">(csc)</span>
                )}
                <span className="truncate">{s.playerName}</span>
                <span className="font-clock text-[#F59E0B] font-bold shrink-0">
                  {s.minute}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
