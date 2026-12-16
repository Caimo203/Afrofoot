import React, { useEffect, useId, useMemo, useState } from 'react';
import { BroadcastState, RadarEventType } from '../../types/broadcast';
import { TeamEmblem } from '../common/TeamEmblem';

export const RADAR_EVENT_LABELS: Record<RadarEventType, string> = {
  none: 'JEU EN COURS',
  dangerous_attack: 'ATTAQUE DANGEREUSE',
  possession: 'POSSESSION',
  shot_on_target: 'TIR CADRÉ',
  shot_off_target: 'TIR NON CADRÉ',
  shot_blocked: 'TIR CONTRÉ',
  save: 'ARRÊT DU GARDIEN',
  goal: 'BUT !',
  corner: 'CORNER',
  free_kick: 'COUP FRANC',
  foul: 'FAUTE',
  offside: 'HORS-JEU',
  goal_kick: 'SORTIE DE BUT',
};

interface RadarModuleProps {
  state: BroadcastState;
}

interface TrailPoint {
  x: number;
  y: number;
}

const ACTION_EXPIRE_MS = 10_000;
const GOAL_EXPIRE_MS = 14_000;
const FEED_ITEM_MAX_AGE_MS = 3 * 60 * 1000; // Hide stale mini-feed entries older than 3 minutes

export const RadarModule: React.FC<RadarModuleProps> = ({ state }) => {
  const gradId = useId().replace(/:/g, '');
  const { radar, homeTeam, awayTeam, orientation, period, homeScore, awayScore } =
    state;
  const isPortrait = orientation === 'portrait';
  const activeTeamObj = radar.activeTeam === 'home' ? homeTeam : awayTeam;
  const isHomeAttacking = radar.activeTeam === 'home';

  const isFinished = period === 'Terminé';
  const isHalftime = period === 'Mi-temps';
  const isPreMatch = period === 'Avant-match';
  const isPenalties = period === 'Tirs au but';
  const isMatchPausedOrEnded = isFinished || isHalftime || isPreMatch;

  const [nowMs, setNowMs] = useState(() => Date.now());
  const [livePos, setLivePos] = useState<TrailPoint>({
    x: isMatchPausedOrEnded ? 50 : radar.ballX,
    y: isMatchPausedOrEnded ? 50 : radar.ballY,
  });
  const [trail, setTrail] = useState<TrailPoint[]>([]);
  const [actionFlash, setActionFlash] = useState(false);

  // 1s heartbeat to auto-expire momentary action banners/callouts so stale info disappears cleanly
  useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, []);

  // Determine whether the current momentary action is still fresh and relevant to display
  const isMomentaryEvent =
    radar.activeEvent !== 'none' && radar.activeEvent !== 'possession';
  const expireWindowMs =
    radar.activeEvent === 'goal' ? GOAL_EXPIRE_MS : ACTION_EXPIRE_MS;
  const ageMs = Math.max(0, nowMs - (radar.updatedAt || 0));
  const isActionFresh = !isMatchPausedOrEnded && ageMs < expireWindowMs;
  const showActiveEventDetails = isMomentaryEvent && isActionFresh;

  // Park ball cleanly at center & clear trails whenever match is Avant-match, Mi-temps, or Terminé
  useEffect(() => {
    if (isMatchPausedOrEnded) {
      setLivePos({ x: 50, y: 50 });
      setTrail([]);
      setActionFlash(false);
      return;
    }

    const nextPt = { x: radar.ballX, y: radar.ballY };
    setLivePos(nextPt);
    setTrail((prev) => {
      const last = prev[prev.length - 1];
      if (
        last &&
        Math.abs(last.x - nextPt.x) < 0.5 &&
        Math.abs(last.y - nextPt.y) < 0.5
      ) {
        return prev;
      }
      return [...prev.slice(-3), nextPt];
    });
    setActionFlash(true);
    const t = window.setTimeout(() => setActionFlash(false), 1200);
    return () => window.clearTimeout(t);
  }, [
    isMatchPausedOrEnded,
    radar.ballX,
    radar.ballY,
    radar.lastActionId,
    radar.updatedAt,
  ]);

  // Coherent display mode & ball toggle (no random synthetic ball jitter)
  const displayMode = radar.displayMode || 'hybrid';
  const showBall =
    !isMatchPausedOrEnded &&
    displayMode !== 'possession_zone' &&
    radar.showBall !== false;
  const showZoneLayer = !isMatchPausedOrEnded && displayMode !== 'ball';

  const stats = radar.stats;
  const homePoss = Math.max(0, Math.min(100, Math.round(stats.homePossession)));
  const awayPoss = Math.max(0, Math.min(100, Math.round(stats.awayPossession)));

  // Active team for territorial possession display: uses real active event team when fresh,
  // or falls back to the team with dominant possession % if no recent event.
  const dominantPossTeam: 'home' | 'away' =
    showActiveEventDetails ||
    (radar.activeEvent === 'possession' && isActionFresh)
      ? radar.activeTeam
      : homePoss >= awayPoss
      ? 'home'
      : 'away';
  const zoneTeamObj = dominantPossTeam === 'home' ? homeTeam : awayTeam;
  const zoneIsHome = dominantPossTeam === 'home';
  const zonePossPct = zoneIsHome ? homePoss : awayPoss;

  // Phase-aware header title & subtitle (auto-clears stale action/player info after expiry!)
  const headerTitle = isFinished
    ? 'MATCH TERMINÉ'
    : isHalftime
    ? 'MI-TEMPS'
    : isPreMatch
    ? 'AVANT-MATCH'
    : isPenalties
    ? 'TIRS AU BUT'
    : showActiveEventDetails
    ? radar.actionLabel || RADAR_EVENT_LABELS[radar.activeEvent] || 'JEU EN COURS'
    : !showBall
    ? `POSSESSION · ${zoneTeamObj.code}`
    : radar.activeEvent === 'possession' && radar.actionLabel && isActionFresh
    ? radar.actionLabel
    : 'JEU EN COURS';

  const headerSubtitle = isFinished
    ? `Score final · ${homeTeam.code} ${homeScore} - ${awayScore} ${awayTeam.code}`
    : isHalftime
    ? 'Pause · Reprise imminente'
    : isPreMatch
    ? `${homeTeam.name} vs ${awayTeam.name}`
    : showActiveEventDetails
    ? radar.playerName || radar.actionDetail
    : !showBall
    ? `${zoneTeamObj.name} (${zonePossPct}% possession)`
    : undefined;

  const isHighDanger =
    showActiveEventDetails &&
    (radar.activeEvent === 'dangerous_attack' ||
      radar.activeEvent === 'shot_on_target' ||
      radar.activeEvent === 'shot_blocked' ||
      radar.activeEvent === 'corner' ||
      radar.activeEvent === 'goal' ||
      radar.activeEvent === 'save');

  const isSetPieceWarning =
    showActiveEventDetails &&
    (radar.activeEvent === 'free_kick' ||
      radar.activeEvent === 'foul' ||
      radar.activeEvent === 'offside');

  const hasTarget =
    showBall &&
    showActiveEventDetails &&
    typeof radar.targetX === 'number' &&
    typeof radar.targetY === 'number';

  const toSvgX = (pct: number) => 4 + (pct / 100) * 152;
  const toSvgY = (pct: number) => 4 + (pct / 100) * 92;

  const ballSvgX = toSvgX(livePos.x);
  const ballSvgY = toSvgY(livePos.y);
  const targetSvgX = hasTarget ? toSvgX(radar.targetX as number) : ballSvgX;
  const targetSvgY = hasTarget ? toSvgY(radar.targetY as number) : ballSvgY;

  const hasMeaningfulStats =
    stats.homeCorners > 0 ||
    stats.awayCorners > 0 ||
    stats.homeShots > 0 ||
    stats.awayShots > 0 ||
    stats.homeShotsOnTarget > 0 ||
    stats.awayShotsOnTarget > 0 ||
    stats.homeFouls > 0 ||
    stats.awayFouls > 0 ||
    homePoss !== 50 ||
    awayPoss !== 50;

  // Hide empty 0-0 stats before match kicks off so the radar stays crisp and uncluttered
  const showStatsBlock = radar.showStats && (!isPreMatch || hasMeaningfulStats);

  // Real-time weighted match pressure / momentum %
  const homeMomentumPct = useMemo(() => {
    const homePower =
      homePoss * 0.6 +
      stats.homeShots * 4 +
      stats.homeShotsOnTarget * 7 +
      stats.homeCorners * 5;
    const awayPower =
      awayPoss * 0.6 +
      stats.awayShots * 4 +
      stats.awayShotsOnTarget * 7 +
      stats.awayCorners * 5;
    const total = homePower + awayPower;
    if (total <= 0) return 50;
    return Math.max(12, Math.min(88, Math.round((homePower / total) * 100)));
  }, [
    homePoss,
    awayPoss,
    stats.homeShots,
    stats.awayShots,
    stats.homeShotsOnTarget,
    stats.awayShotsOnTarget,
    stats.homeCorners,
    stats.awayCorners,
  ]);

  const calloutOnLeft = livePos.x > 52;

  // Only show live mini-feed entries while match is live AND they are recent (< 3 min)
  const latestFeed = useMemo(() => {
    if (isMatchPausedOrEnded) return [];
    return radar.recentActions
      .filter((a) => nowMs - (a.timestamp || 0) <= FEED_ITEM_MAX_AGE_MS)
      .slice(0, 2);
  }, [isMatchPausedOrEnded, radar.recentActions, nowMs]);

  const headerBackground = isFinished
    ? 'linear-gradient(90deg, #7F1D1D 0%, var(--bf-surface-solid) 100%)'
    : isHalftime
    ? 'linear-gradient(90deg, #78350F 0%, var(--bf-surface-solid) 100%)'
    : isPreMatch
    ? 'var(--bf-primary)'
    : showActiveEventDetails
    ? `linear-gradient(90deg, ${activeTeamObj.primaryColor}EE 0%, var(--bf-surface-solid) 100%)`
    : 'var(--bf-primary)';

  return (
    <div
      className={`select-none overflow-hidden border border-white/15 broadcast-card-shadow ${
        isPortrait ? 'w-[344px]' : 'w-[384px]'
      }`}
      style={{
        backgroundColor: 'var(--bf-surface)',
        borderRadius: 'var(--bf-radius)',
      }}
    >
      {/* Top Theme Ribbon */}
      {state.theme.showRibbon && <div className="h-[3px] w-full kente-ribbon" />}

      {/* Dynamic Phase-Aware Action Header */}
      <div
        className="flex items-center justify-between px-3 py-1.5 border-b border-white/10 transition-colors duration-300"
        style={{ background: headerBackground }}
      >
        <div className="flex items-center gap-2 min-w-0">
          {!isMatchPausedOrEnded && (
            <TeamEmblem
              team={showActiveEventDetails ? activeTeamObj : zoneTeamObj}
              size={24}
            />
          )}
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <span className="font-broadcast text-[15px] font-black uppercase tracking-wider text-white truncate leading-none broadcast-shadow">
                {headerTitle}
              </span>
              {showActiveEventDetails && radar.minute && (
                <span className="font-clock text-[10px] font-extrabold text-[#F59E0B] bg-black/50 px-1.5 py-0.5 rounded leading-none shrink-0">
                  {radar.minute}
                </span>
              )}
            </div>
            {headerSubtitle && (
              <div className="text-[10px] font-semibold text-[#FDE68A] truncate leading-tight mt-0.5">
                {headerSubtitle}
              </div>
            )}
          </div>
        </div>

        <div className="text-right shrink-0 ml-2">
          {isFinished ? (
            <span className="font-broadcast text-[11px] font-black uppercase tracking-widest text-[#FDE68A] bg-black/40 px-2 py-0.5 rounded">
              FIN
            </span>
          ) : isHalftime ? (
            <span className="font-broadcast text-[11px] font-black uppercase tracking-widest text-[#FDE68A] bg-black/40 px-2 py-0.5 rounded">
              PAUSE
            </span>
          ) : isPreMatch ? (
            <span className="font-broadcast text-[11px] font-black uppercase tracking-widest text-[#FDE68A] bg-black/40 px-2 py-0.5 rounded">
              BIENTÔT
            </span>
          ) : (
            <>
              <span className="font-broadcast text-xs font-extrabold uppercase tracking-widest text-[#F59E0B]">
                {(showActiveEventDetails ? activeTeamObj : zoneTeamObj).code}
              </span>
              <div className="text-[9px] font-bold uppercase text-slate-300 leading-none">
                {(showActiveEventDetails ? isHomeAttacking : zoneIsHome)
                  ? 'ATT →'
                  : '← ATT'}
              </div>
            </>
          )}
        </div>
      </div>

      {/* 2D Dynamic FotMob-Style Pitch */}
      <div className="relative w-full aspect-[16/9.4] bg-[#065F46] overflow-hidden">
        <svg
          viewBox="0 0 160 100"
          className="w-full h-full block"
          preserveAspectRatio="none"
        >
          <defs>
            <linearGradient
              id={`atk-${gradId}`}
              x1={(showActiveEventDetails ? isHomeAttacking : zoneIsHome) ? '0%' : '100%'}
              y1="0%"
              x2={(showActiveEventDetails ? isHomeAttacking : zoneIsHome) ? '100%' : '0%'}
              y2="0%"
            >
              <stop
                offset="0%"
                stopColor={(showActiveEventDetails ? activeTeamObj : zoneTeamObj).primaryColor}
                stopOpacity="0.06"
              />
              <stop
                offset="100%"
                stopColor={(showActiveEventDetails ? activeTeamObj : zoneTeamObj).primaryColor}
                stopOpacity={isHighDanger ? '0.68' : '0.42'}
              />
            </linearGradient>
            <radialGradient id={`danger-${gradId}`} cx="50%" cy="50%" r="50%">
              <stop
                offset="0%"
                stopColor={
                  radar.activeEvent === 'goal'
                    ? '#16A34A'
                    : isSetPieceWarning
                    ? '#F59E0B'
                    : '#DC2626'
                }
                stopOpacity="0.58"
              />
              <stop offset="100%" stopColor="#DC2626" stopOpacity="0" />
            </radialGradient>
          </defs>

          {/* Mowed grass stripes */}
          {[0, 20, 40, 60, 80, 100, 120, 140].map((x, idx) => (
            <rect
              key={x}
              x={x}
              y="0"
              width="20"
              height="100"
              fill={idx % 2 === 0 ? '#065F46' : '#047857'}
            />
          ))}

          {/* Coherent Territorial Possession / Attacking Zone Wave */}
          {showZoneLayer && (
            <rect
              x={
                showActiveEventDetails
                  ? isHomeAttacking
                    ? 72
                    : 4
                  : zoneIsHome
                  ? 42
                  : 4
              }
              y="4"
              width={
                showActiveEventDetails
                  ? 84
                  : Math.max(58, Math.min(110, Math.round(52 + zonePossPct * 0.65)))
              }
              height="92"
              fill={`url(#atk-${gradId})`}
            />
          )}

          {/* Penalty Box Danger Glow during fresh high-danger events */}
          {isHighDanger && (
            <ellipse
              cx={isHomeAttacking ? 144 : 16}
              cy="50"
              rx="22"
              ry="34"
              fill={`url(#danger-${gradId})`}
            />
          )}

          {/* Set-piece / Foul / Offside Zone Highlight */}
          {isSetPieceWarning && (
            <ellipse
              cx={ballSvgX}
              cy={ballSvgY}
              rx="16"
              ry="16"
              fill={`url(#danger-${gradId})`}
            />
          )}

          {/* Corner Highlight Arc */}
          {showActiveEventDetails && radar.activeEvent === 'corner' && (
            <circle
              cx={ballSvgX}
              cy={ballSvgY}
              r="12"
              fill="#F59E0B"
              fillOpacity="0.28"
              stroke="#F59E0B"
              strokeWidth="1.4"
            />
          )}

          {/* Directional Attacking / Possession Chevrons */}
          {((isHighDanger && radar.activeEvent !== 'corner') ||
            (!showBall && showZoneLayer)) && (
            <g
              stroke={isHighDanger ? '#F59E0B' : 'rgba(255,255,255,0.55)'}
              strokeWidth={isHighDanger ? '1.6' : '1.3'}
              fill="none"
              strokeOpacity={isHighDanger ? '0.82' : '0.52'}
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              {(showActiveEventDetails ? isHomeAttacking : zoneIsHome) ? (
                <>
                  <polyline points="90,38 99,50 90,62" />
                  <polyline points="103,38 112,50 103,62" />
                  <polyline points="116,38 125,50 116,62" />
                </>
              ) : (
                <>
                  <polyline points="70,38 61,50 70,62" />
                  <polyline points="57,38 48,50 57,62" />
                  <polyline points="44,38 35,50 44,62" />
                </>
              )}
            </g>
          )}

          {/* Pitch Markings */}
          <rect
            x="4"
            y="4"
            width="152"
            height="92"
            fill="none"
            stroke="rgba(255,255,255,0.78)"
            strokeWidth="1.2"
          />
          <line
            x1="80"
            y1="4"
            x2="80"
            y2="96"
            stroke="rgba(255,255,255,0.78)"
            strokeWidth="1.1"
          />
          <circle
            cx="80"
            cy="50"
            r="14"
            fill="none"
            stroke="rgba(255,255,255,0.78)"
            strokeWidth="1.1"
          />
          <circle cx="80" cy="50" r="1.4" fill="rgba(255,255,255,0.88)" />

          {/* Left Penalty Box + Goal */}
          <rect
            x="4"
            y="22"
            width="24"
            height="56"
            fill="none"
            stroke="rgba(255,255,255,0.78)"
            strokeWidth="1.1"
          />
          <rect
            x="4"
            y="36"
            width="9"
            height="28"
            fill="none"
            stroke="rgba(255,255,255,0.78)"
            strokeWidth="1.1"
          />
          <rect
            x="1.5"
            y="42"
            width="2.5"
            height="16"
            fill={
              showActiveEventDetails &&
              radar.activeEvent === 'goal' &&
              !isHomeAttacking
                ? '#F59E0B'
                : 'rgba(255,255,255,0.6)'
            }
          />

          {/* Right Penalty Box + Goal */}
          <rect
            x="132"
            y="22"
            width="24"
            height="56"
            fill="none"
            stroke="rgba(255,255,255,0.78)"
            strokeWidth="1.1"
          />
          <rect
            x="147"
            y="36"
            width="9"
            height="28"
            fill="none"
            stroke="rgba(255,255,255,0.78)"
            strokeWidth="1.1"
          />
          <rect
            x="156"
            y="42"
            width="2.5"
            height="16"
            fill={
              showActiveEventDetails &&
              radar.activeEvent === 'goal' &&
              isHomeAttacking
                ? '#F59E0B'
                : 'rgba(255,255,255,0.6)'
            }
          />

          {/* Dynamic Multi-Pass Ball Trail (only when ball is shown and match is live) */}
          {showBall &&
            trail.length >= 2 &&
            trail.slice(0, -1).map((pt, i) => {
              const next = trail[i + 1];
              const opacity = 0.22 + (i / trail.length) * 0.52;
              return (
                <g key={i}>
                  <line
                    x1={toSvgX(pt.x)}
                    y1={toSvgY(pt.y)}
                    x2={toSvgX(next.x)}
                    y2={toSvgY(next.y)}
                    stroke="#FFFFFF"
                    strokeWidth="1.2"
                    strokeDasharray="2.5 2"
                    strokeOpacity={opacity}
                  />
                  <circle
                    cx={toSvgX(pt.x)}
                    cy={toSvgY(pt.y)}
                    r="1.3"
                    fill="#FDE68A"
                    fillOpacity={opacity}
                  />
                </g>
              );
            })}

          {/* Shot / Corner / Pass Target Trajectory Vector (auto-clears after 10s) */}
          {hasTarget && (
            <>
              <line
                x1={ballSvgX}
                y1={ballSvgY}
                x2={targetSvgX}
                y2={targetSvgY}
                stroke="#F59E0B"
                strokeWidth="2"
                strokeDasharray="3.2 2"
              />
              <circle
                cx={targetSvgX}
                cy={targetSvgY}
                r="2.8"
                fill="#F59E0B"
                fillOpacity="0.95"
              />
            </>
          )}
        </svg>

        {/* Match Paused / Pre-Match / Finished Centered Pitch Status Overlay */}
        {isMatchPausedOrEnded && (
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center bg-[#0F172A]/60 backdrop-blur-[1px] px-4">
            <div className="px-4 py-2.5 rounded-lg bg-[#0F172A]/92 border border-[#F59E0B]/60 text-center shadow-xl">
              <div className="font-broadcast text-[18px] font-black uppercase tracking-wider text-[#FDE68A] leading-none broadcast-shadow">
                {isFinished
                  ? 'MATCH TERMINÉ'
                  : isHalftime
                  ? 'MI-TEMPS — PAUSE'
                  : 'MATCH PAS ENCORE COMMENCÉ'}
              </div>
              <div className="mt-1 font-clock text-[11px] font-bold text-white/95">
                {isFinished
                  ? `${homeTeam.code} ${homeScore} – ${awayScore} ${awayTeam.code}`
                  : isHalftime
                  ? `${homeTeam.code} ${homeScore} – ${awayScore} ${awayTeam.code} · Reprise bientôt`
                  : `${homeTeam.code} vs ${awayTeam.code} · En attente du coup d’envoi`}
              </div>
            </div>
          </div>
        )}

        {/* Smart On-Pitch Live Event Callout (when ball is shown) */}
        {showBall && showActiveEventDetails && (
          <div
            className={`pointer-events-none absolute top-2 ${
              calloutOnLeft ? 'left-2' : 'right-2'
            } max-w-[54%] px-2 py-1 rounded bg-[#0F172A]/88 border transition-all duration-300 ${
              actionFlash ? 'border-[#F59E0B] scale-105' : 'border-white/20'
            }`}
          >
            <div className="font-broadcast text-[11px] font-black uppercase tracking-wider text-[#F59E0B] leading-none truncate">
              {headerTitle}
            </div>
            <div className="text-[9px] font-bold text-white/90 truncate leading-tight mt-0.5">
              {radar.playerName
                ? `${radar.playerName} (${activeTeamObj.code})`
                : activeTeamObj.name}
            </div>
          </div>
        )}

        {/* Possession & Attack Zone Broadcast Banner (when ball is hidden / Possession Zone mode) */}
        {!isMatchPausedOrEnded && !showBall && (
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center px-3">
            <div
              className="flex items-center gap-2.5 px-3.5 py-2 rounded-lg bg-[#0F172A]/88 border shadow-xl max-w-[90%]"
              style={{
                borderColor: isHighDanger
                  ? '#DC2626'
                  : (showActiveEventDetails ? activeTeamObj : zoneTeamObj)
                      .primaryColor,
              }}
            >
              <TeamEmblem
                team={showActiveEventDetails ? activeTeamObj : zoneTeamObj}
                size={26}
              />
              <div className="min-w-0">
                <div className="font-broadcast text-[14px] font-black uppercase tracking-wider text-white leading-none truncate">
                  {showActiveEventDetails
                    ? `${headerTitle} · ${activeTeamObj.code}`
                    : `POSSESSION · ${zoneTeamObj.name}`}
                </div>
                <div className="mt-0.5 text-[10px] font-bold text-[#FDE68A] truncate">
                  {showActiveEventDetails
                    ? radar.playerName ||
                      radar.actionDetail ||
                      `${activeTeamObj.name} ${isHomeAttacking ? '→' : '←'}`
                    : `${zonePossPct}% possession · ${
                        zoneIsHome ? 'Vers la droite →' : '← Vers la gauche'
                      }`}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Team Side Markers */}
        <div className="absolute left-2 bottom-1.5 text-[10px] font-broadcast font-black uppercase tracking-wider text-white/95 bg-black/65 px-1.5 py-0.5 rounded">
          {homeTeam.code}
        </div>
        <div className="absolute right-2 bottom-1.5 text-[10px] font-broadcast font-black uppercase tracking-wider text-white/95 bg-black/65 px-1.5 py-0.5 rounded">
          {awayTeam.code}
        </div>

        {/* Live Ball (event-driven only; hidden when user disables ball or chooses Possession Zone mode) */}
        {showBall && (
          <div
            className="absolute top-0 left-0 pointer-events-none transition-transform duration-500 ease-out"
            style={{
              transform: `translate(${livePos.x * 0.92 + 4}%, ${
                livePos.y * 0.92 + 4
              }%)`,
              width: '100%',
              height: '100%',
            }}
          >
            <div className="relative -translate-x-1/2 -translate-y-1/2 w-7 h-7 flex items-center justify-center">
              <span
                className="absolute inset-0 rounded-full animate-radar-ripple"
                style={{
                  backgroundColor:
                    showActiveEventDetails && radar.activeEvent === 'goal'
                      ? '#16A34A'
                      : isHighDanger
                      ? '#DC2626'
                      : '#F59E0B',
                }}
              />
              <span className="relative w-3.5 h-3.5 rounded-full bg-white border-2 border-[#0F172A] shadow-[0_0_14px_rgba(245,158,11,1)]" />
            </div>
          </div>
        )}
      </div>

      {/* Real-Time Match Telemetry & Fresh Mini Play-by-Play Feed */}
      {showStatsBlock && (
        <div className="px-3 py-2 bg-[#0B1220] border-t border-white/10 space-y-2">
          {/* Possession + Live Dominance Bars */}
          <div className="grid grid-cols-2 gap-2.5">
            <div className="space-y-1">
              <div className="flex items-center justify-between text-[10px] leading-none">
                <span className="font-clock font-extrabold text-white">
                  {homePoss}%
                </span>
                <span className="font-broadcast text-[9px] font-bold uppercase tracking-wider text-slate-300">
                  POSSESSION
                </span>
                <span className="font-clock font-extrabold text-white">
                  {awayPoss}%
                </span>
              </div>
              <div className="h-1.5 w-full rounded-full overflow-hidden flex bg-slate-800">
                <div
                  className="h-full transition-all duration-500"
                  style={{
                    width: `${homePoss}%`,
                    backgroundColor: homeTeam.primaryColor,
                  }}
                />
                <div className="w-[2px] h-full bg-[#0F172A] shrink-0" />
                <div
                  className="h-full transition-all duration-500 flex-1"
                  style={{
                    backgroundColor: awayTeam.primaryColor,
                  }}
                />
              </div>
            </div>

            <div className="space-y-1">
              <div className="flex items-center justify-between text-[10px] leading-none">
                <span className="font-clock font-extrabold text-[#F59E0B]">
                  {homeMomentumPct}%
                </span>
                <span className="font-broadcast text-[9px] font-bold uppercase tracking-wider text-slate-300">
                  PRESSION
                </span>
                <span className="font-clock font-extrabold text-[#F59E0B]">
                  {100 - homeMomentumPct}%
                </span>
              </div>
              <div className="h-1.5 w-full rounded-full overflow-hidden flex bg-slate-800">
                <div
                  className="h-full transition-all duration-500 bg-[#F59E0B]"
                  style={{ width: `${homeMomentumPct}%` }}
                />
                <div className="w-[2px] h-full bg-[#0F172A] shrink-0" />
                <div className="h-full transition-all duration-500 flex-1 bg-slate-500" />
              </div>
            </div>
          </div>

          {/* 4-Column Compact Real Stats Grid */}
          <div className="grid grid-cols-4 gap-1.5 text-center">
            <div className="rounded bg-slate-900/90 border border-white/8 px-1 py-1">
              <div className="font-clock text-[11px] font-extrabold text-white">
                {stats.homeCorners}
                <span className="text-slate-500 mx-0.5">-</span>
                {stats.awayCorners}
              </div>
              <div className="font-broadcast text-[9px] font-bold uppercase tracking-wider text-[#F59E0B] leading-tight">
                CORNERS
              </div>
            </div>
            <div className="rounded bg-slate-900/90 border border-white/8 px-1 py-1">
              <div className="font-clock text-[11px] font-extrabold text-white">
                {stats.homeShots}
                <span className="text-slate-500 mx-0.5">-</span>
                {stats.awayShots}
              </div>
              <div className="font-broadcast text-[9px] font-bold uppercase tracking-wider text-slate-300 leading-tight">
                TIRS
              </div>
            </div>
            <div className="rounded bg-slate-900/90 border border-white/8 px-1 py-1">
              <div className="font-clock text-[11px] font-extrabold text-white">
                {stats.homeShotsOnTarget}
                <span className="text-slate-500 mx-0.5">-</span>
                {stats.awayShotsOnTarget}
              </div>
              <div className="font-broadcast text-[9px] font-bold uppercase tracking-wider text-slate-300 leading-tight">
                CADRÉS
              </div>
            </div>
            <div className="rounded bg-slate-900/90 border border-white/8 px-1 py-1">
              <div className="font-clock text-[11px] font-extrabold text-white">
                {stats.homeFouls}
                <span className="text-slate-500 mx-0.5">-</span>
                {stats.awayFouls}
              </div>
              <div className="font-broadcast text-[9px] font-bold uppercase tracking-wider text-slate-300 leading-tight">
                FAUTES
              </div>
            </div>
          </div>

          {/* Live Mini Action Feed (Only recent actions during active play; disappears cleanly when old/ended) */}
          {latestFeed.length > 0 && (
            <div className="pt-1 border-t border-white/8 space-y-0.5">
              {latestFeed.map((act, idx) => (
                <div
                  key={act.id}
                  className={`flex items-center justify-between gap-2 text-[10px] leading-tight ${
                    idx === 0 ? 'text-white font-bold' : 'text-slate-400 font-medium'
                  }`}
                >
                  <div className="flex items-center gap-1.5 min-w-0">
                    <span className="font-clock font-bold text-[#F59E0B] shrink-0">
                      {act.minute}
                    </span>
                    <span className="font-broadcast uppercase text-slate-300 shrink-0">
                      {act.team === 'home' ? homeTeam.code : awayTeam.code}
                    </span>
                    <span className="truncate">
                      {act.label}
                      {act.playerName ? ` · ${act.playerName}` : ''}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
