import React, { useEffect, useState } from 'react';
import { ArrowDown, ArrowUp } from 'lucide-react';
import { FORMATIONS } from '../../data/formations';
import { getThemePatternClass } from '../../data/themes';
import { BroadcastState, TeamLineup, TeamProfile } from '../../types/broadcast';
import { JerseyIcon, TeamEmblem } from '../common/TeamEmblem';

interface SinglePitchProps {
  team: TeamProfile;
  lineup: TeamLineup;
  compact?: boolean;
}

const SingleTeamPitch: React.FC<SinglePitchProps> = ({
  team,
  lineup,
  compact = false,
}) => {
  const slots = FORMATIONS[lineup.formation] || FORMATIONS['4-3-3'];

  return (
    <div
      className="flex flex-col border border-white/15 overflow-hidden broadcast-card-shadow"
      style={{
        backgroundColor: 'var(--bf-surface)',
        borderBottomLeftRadius: 'var(--bf-radius)',
        borderBottomRightRadius: 'var(--bf-radius)',
      }}
    >
      {/* Team Lineup Header */}
      <div
        className="flex items-center justify-between px-3 py-2 border-b border-white/10"
        style={{
          background: `linear-gradient(90deg, ${team.primaryColor}E6 0%, #0F172A 100%)`,
        }}
      >
        <div className="flex items-center gap-2 min-w-0">
          <TeamEmblem team={team} size={26} />
          <div className="min-w-0">
            <div className="font-broadcast text-lg font-black uppercase tracking-wide text-white leading-none truncate broadcast-shadow">
              {team.name}
            </div>
            <div className="text-[10px] font-semibold text-slate-200/85 truncate mt-0.5">
              Entraîneur : {lineup.coach || '—'}
            </div>
          </div>
        </div>
        <div className="font-clock text-xs font-bold text-[#F59E0B] bg-[#0F172A]/90 border border-[#F59E0B]/40 px-2 py-0.5 rounded shrink-0 ml-2">
          {lineup.formation}
        </div>
      </div>

      {/* Vertical 2D Tactical Pitch */}
      <div
        className={`relative w-full ${
          compact ? 'h-[268px]' : 'h-[304px]'
        } bg-[#065F46] overflow-hidden`}
      >
        <svg
          viewBox="0 0 100 130"
          className="w-full h-full block"
          preserveAspectRatio="none"
        >
          {[0, 18.5, 37, 55.5, 74, 92.5, 111].map((y, idx) => (
            <rect
              key={y}
              x="0"
              y={y}
              width="100"
              height="19"
              fill={idx % 2 === 0 ? '#065F46' : '#047857'}
            />
          ))}
          <rect
            x="3"
            y="3"
            width="94"
            height="124"
            fill="none"
            stroke="rgba(255,255,255,0.55)"
            strokeWidth="0.9"
          />
          <line
            x1="3"
            y1="65"
            x2="97"
            y2="65"
            stroke="rgba(255,255,255,0.5)"
            strokeWidth="0.8"
          />
          <circle
            cx="50"
            cy="65"
            r="12"
            fill="none"
            stroke="rgba(255,255,255,0.5)"
            strokeWidth="0.8"
          />
          <rect
            x="24"
            y="3"
            width="52"
            height="18"
            fill="none"
            stroke="rgba(255,255,255,0.5)"
            strokeWidth="0.8"
          />
          <rect
            x="24"
            y="109"
            width="52"
            height="18"
            fill="none"
            stroke="rgba(255,255,255,0.5)"
            strokeWidth="0.8"
          />
        </svg>

        {/* 11 Starting Players */}
        {slots.map((slot, idx) => {
          const player = lineup.starters[idx];
          if (!player) return null;
          return (
            <div
              key={player.id}
              className="absolute -translate-x-1/2 -translate-y-1/2 flex flex-col items-center transition-all duration-300"
              style={{
                left: `${slot.x}%`,
                top: `${slot.y}%`,
              }}
            >
              <div className="relative">
                <JerseyIcon
                  primaryColor={idx === 0 ? '#F59E0B' : team.primaryColor}
                  secondaryColor={idx === 0 ? '#0F172A' : team.secondaryColor}
                  textColor={idx === 0 ? '#0F172A' : team.textColor}
                  number={player.number}
                  size={compact ? 29 : 33}
                />
                <div className="absolute -top-1.5 -right-2.5 flex items-center gap-0.5">
                  {player.goals > 0 && (
                    <span className="inline-flex items-center justify-center min-w-[14px] h-[14px] px-0.5 rounded-full bg-white text-[#0F172A] text-[9px] font-black shadow">
                      {player.goals > 1 ? `⚽${player.goals}` : '⚽'}
                    </span>
                  )}
                  {player.yellowCards > 0 && !player.redCard && (
                    <span className="w-2.5 h-3.5 rounded-[1px] bg-[#FACC15] border border-black/70 shadow" />
                  )}
                  {player.redCard && (
                    <span className="w-2.5 h-3.5 rounded-[1px] bg-[#DC2626] border border-white/70 shadow" />
                  )}
                </div>
                {player.subbedInMinute && (
                  <span className="absolute -bottom-1 -left-2.5 inline-flex items-center bg-[#16A34A] text-white text-[8px] font-bold px-1 rounded shadow">
                    <ArrowUp className="w-2.5 h-2.5" />
                    {player.subbedInMinute}
                  </span>
                )}
              </div>
              <div className="mt-0.5 px-1.5 py-0.5 rounded bg-[#0F172A]/90 border border-white/15 text-[10px] font-bold text-white leading-none whitespace-nowrap max-w-[82px] truncate shadow">
                {player.name}
              </div>
            </div>
          );
        })}
      </div>

      {/* Bench strip */}
      <div className="px-2.5 py-1.5 bg-[#0F172A] border-t border-white/10">
        <div className="text-[10px] font-bold uppercase tracking-wider text-[#F59E0B] mb-1">
          Remplaçants
        </div>
        <div className="flex flex-wrap gap-x-2.5 gap-y-1 text-[10px] text-slate-200">
          {lineup.bench.slice(0, 7).map((p) => (
            <span
              key={p.id}
              className={`inline-flex items-center gap-1 ${
                p.subbedOutMinute ? 'text-slate-400 line-through' : 'font-medium'
              }`}
            >
              <span className="font-clock text-slate-400">{p.number}</span>
              <span>{p.name}</span>
              {p.subbedOutMinute && (
                <span className="inline-flex items-center text-red-400 no-underline font-clock text-[9px]">
                  <ArrowDown className="w-2.5 h-2.5" />
                  {p.subbedOutMinute}
                </span>
              )}
            </span>
          ))}
        </div>
      </div>
    </div>
  );
};

interface LineupsModuleProps {
  state: BroadcastState;
}

export const LineupsModule: React.FC<LineupsModuleProps> = ({ state }) => {
  const isPortrait = state.orientation === 'portrait';
  const autoEnabled = state.lineups.autoSwitchEnabled ?? true;
  const intervalSec = Math.max(4, state.lineups.autoSwitchSeconds || 10);
  const intervalMs = intervalSec * 1000;

  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    if (!autoEnabled || !state.modules.lineups.visible) return;
    setNowMs(Date.now());
    const id = window.setInterval(() => {
      setNowMs(Date.now());
    }, 200);
    return () => window.clearInterval(id);
  }, [autoEnabled, intervalMs, state.modules.lineups.visible]);

  // Deterministic synchronized rotation between Home and Away across Régie & OBS Overlay
  const activeSide: 'home' | 'away' = autoEnabled
    ? Math.floor(nowMs / intervalMs) % 2 === 0
      ? 'home'
      : 'away'
    : state.lineups.portraitTeam;

  const progressPct = autoEnabled
    ? ((nowMs % intervalMs) / intervalMs) * 100
    : 100;

  const team = activeSide === 'home' ? state.homeTeam : state.awayTeam;
  const lineup =
    activeSide === 'home' ? state.lineups.home : state.lineups.away;

  const patternClass = getThemePatternClass(state.theme);
  const sourceLabel =
    lineup.source === 'official'
      ? 'OFFICIELLE'
      : lineup.source === 'probable'
      ? 'PROBABLE'
      : 'COMPO';

  return (
    <div
      className={`select-none ${patternClass} ${isPortrait ? 'w-[344px]' : 'w-[364px]'}`}
    >
      {/* Top Switch Status Bar */}
      <div
        className="flex items-center justify-between px-3 py-1 border-x border-t border-white/20 text-[10px] font-bold uppercase tracking-wider"
        style={{
          backgroundColor: 'var(--bf-primary)',
          borderTopLeftRadius: 'var(--bf-radius)',
          borderTopRightRadius: 'var(--bf-radius)',
        }}
      >
        <div className="flex items-center gap-2">
          <span
            style={{
              color:
                activeSide === 'home'
                  ? 'var(--bf-accent)'
                  : 'rgba(226,232,240,0.6)',
            }}
            className={activeSide === 'home' ? 'font-black' : ''}
          >
            {state.homeTeam.code}
          </span>
          <span className="text-slate-400" aria-hidden="true">
            /
          </span>
          <span
            style={{
              color:
                activeSide === 'away'
                  ? 'var(--bf-accent)'
                  : 'rgba(226,232,240,0.6)',
            }}
            className={activeSide === 'away' ? 'font-black' : ''}
          >
            {state.awayTeam.code}
          </span>
        </div>
        <span
          className="font-clock"
          style={{ color: 'var(--bf-accent)' }}
        >
          {sourceLabel} · {activeSide === 'home' ? '1/2' : '2/2'}
        </span>
      </div>

      {/* Smooth Rotation Progress Strip */}
      {state.theme.showRibbon && (
        <div className="relative h-[3px] w-full bg-slate-900 overflow-hidden">
          <div
            className="h-full kente-ribbon transition-[width] duration-200 ease-linear"
            style={{ width: `${progressPct}%` }}
          />
        </div>
      )}

      {/* Active Team Pitch */}
      <div key={activeSide} className="transition-opacity duration-300">
        <SingleTeamPitch
          team={team}
          lineup={lineup}
          compact={isPortrait}
        />
      </div>
    </div>
  );
};
