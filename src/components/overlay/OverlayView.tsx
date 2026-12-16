import React, { useEffect, useRef } from 'react';
import { ArrowLeft } from 'lucide-react';
import {
  playActionSound,
  playCustomSoundPad,
  unlockBroadcastAudio,
} from '../../services/soundEngine';
import {
  AnchorPosition,
  BroadcastState,
  OverlayOrientation,
} from '../../types/broadcast';
import { getThemeCssVariables } from '../../data/themes';
import { AlertBanner } from './AlertBanner';
import { CustomCardItem } from './CustomCardItem';
import { ExtraWindowRenderer } from './ExtraWindowRenderer';
import { LineupsModule } from './LineupsModule';
import { LiveWidgetModule } from './LiveWidgetModule';
import { MultiplexModule } from './MultiplexModule';
import { PauseScreenModule } from './PauseScreenModule';
import { RadarModule } from './RadarModule';
import { ScoreboardModule } from './ScoreboardModule';
import { StandingsModule } from './StandingsModule';
import { TickerModule } from './TickerModule';

interface PositionedSlotProps {
  visible: boolean;
  anchor: AnchorPosition;
  offsetX: number;
  offsetY: number;
  scale: number;
  fullWidth?: boolean;
  zIndex?: number;
  children: React.ReactNode;
}

function getAnchorBaseClasses(anchor: AnchorPosition): {
  pos: string;
  baseTranslate: string;
  origin: string;
} {
  switch (anchor) {
    case 'top-left':
      return {
        pos: 'top-0 left-0',
        baseTranslate: '0%, 0%',
        origin: 'top left',
      };
    case 'top-center':
      return {
        pos: 'top-0 left-1/2',
        baseTranslate: '-50%, 0%',
        origin: 'top center',
      };
    case 'top-right':
      return {
        pos: 'top-0 right-0',
        baseTranslate: '0%, 0%',
        origin: 'top right',
      };
    case 'center-left':
      return {
        pos: 'top-1/2 left-0',
        baseTranslate: '0%, -50%',
        origin: 'center left',
      };
    case 'center':
      return {
        pos: 'top-1/2 left-1/2',
        baseTranslate: '-50%, -50%',
        origin: 'center center',
      };
    case 'center-right':
      return {
        pos: 'top-1/2 right-0',
        baseTranslate: '0%, -50%',
        origin: 'center right',
      };
    case 'bottom-left':
      return {
        pos: 'bottom-0 left-0',
        baseTranslate: '0%, 0%',
        origin: 'bottom left',
      };
    case 'bottom-center':
      return {
        pos: 'bottom-0 left-1/2',
        baseTranslate: '-50%, 0%',
        origin: 'bottom center',
      };
    case 'bottom-right':
      return {
        pos: 'bottom-0 right-0',
        baseTranslate: '0%, 0%',
        origin: 'bottom right',
      };
  }
}

const PositionedSlot: React.FC<PositionedSlotProps> = ({
  visible,
  anchor,
  offsetX,
  offsetY,
  scale,
  fullWidth = false,
  zIndex = 10,
  children,
}) => {
  const { pos, baseTranslate, origin } = getAnchorBaseClasses(anchor);
  const scaleFactor = Math.max(0.5, Math.min(1.5, scale / 100));

  return (
    <div
      className={`absolute ${pos} ${
        fullWidth ? 'w-full' : 'w-auto'
      } transition-[opacity,transform] duration-300 ease-out pointer-events-none ${
        visible ? 'opacity-100' : 'opacity-0'
      }`}
      style={{
        zIndex,
        transformOrigin: origin,
        transform: `translate(${baseTranslate}) translate3d(${offsetX}px, ${offsetY}px, 0) scale(${
          visible ? scaleFactor : scaleFactor * 0.94
        })`,
      }}
      aria-hidden={!visible}
    >
      {children}
    </div>
  );
};

interface OverlayCanvasProps {
  state: BroadcastState;
  /** Optional format override (e.g. ?format=landscape for OBS and ?format=portrait for TikTok simultaneously) */
  forcedOrientation?: OverlayOrientation;
  /** When true, displays subtle webcam safe-zone guide inside the Régie preview only */
  showPreviewGuides?: boolean;
}

export const OverlayCanvas: React.FC<OverlayCanvasProps> = ({
  state,
  forcedOrientation,
  showPreviewGuides = false,
}) => {
  const effectiveOrientation: OverlayOrientation =
    forcedOrientation || state.orientation;
  const isPortrait = effectiveOrientation === 'portrait';
  const canvasWidth = isPortrait ? 405 : 1280;
  const canvasHeight = 720;

  // Guarantees 100% pixel-for-pixel parity with the Régie preview for the active orientation,
  // while supporting simultaneous OBS 16:9 + TikTok 9:16 forced formats via layoutsByOrientation.
  const effectiveModules =
    effectiveOrientation === state.orientation
      ? state.modules
      : state.layoutsByOrientation?.[effectiveOrientation] || state.modules;

  const effectiveState: BroadcastState =
    effectiveOrientation === state.orientation
      ? { ...state, modules: effectiveModules }
      : {
          ...state,
          orientation: effectiveOrientation,
          modules: effectiveModules,
        };

  const themeVars = getThemeCssVariables(effectiveState.theme);

  return (
    <div
      className={`relative overflow-hidden ${
        effectiveState.chromaKeyEnabled ? 'bg-[#00FF00]' : 'bg-transparent'
      }`}
      style={{
        ...themeVars,
        width: canvasWidth,
        height: canvasHeight,
      }}
    >
      {showPreviewGuides && !effectiveState.chromaKeyEnabled && (
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
          <div
            className={`border border-dashed border-white/20 rounded-xl flex items-center justify-center text-center px-4 ${
              isPortrait ? 'w-[280px] h-[300px]' : 'w-[460px] h-[310px]'
            }`}
          >
            <span className="text-[11px] font-semibold uppercase tracking-widest text-white/30">
              Zone Webcam Centrale Dégagée ({isPortrait ? '9:16' : '16:9'})
            </span>
          </div>
        </div>
      )}

      {/* Scoreboard Module */}
      <PositionedSlot
        visible={effectiveModules.scoreboard.visible}
        anchor={effectiveModules.scoreboard.anchor}
        offsetX={effectiveModules.scoreboard.offsetX}
        offsetY={effectiveModules.scoreboard.offsetY}
        scale={effectiveModules.scoreboard.scale}
        zIndex={20}
      >
        <ScoreboardModule state={effectiveState} />
      </PositionedSlot>

      {/* Standings Module */}
      <PositionedSlot
        visible={effectiveModules.standings.visible}
        anchor={effectiveModules.standings.anchor}
        offsetX={effectiveModules.standings.offsetX}
        offsetY={effectiveModules.standings.offsetY}
        scale={effectiveModules.standings.scale}
        zIndex={18}
      >
        <StandingsModule state={effectiveState} />
      </PositionedSlot>

      {/* 2D Live FotMob-style Radar Module */}
      <PositionedSlot
        visible={effectiveModules.radar.visible}
        anchor={effectiveModules.radar.anchor}
        offsetX={effectiveModules.radar.offsetX}
        offsetY={effectiveModules.radar.offsetY}
        scale={effectiveModules.radar.scale}
        zIndex={19}
      >
        <RadarModule state={effectiveState} />
      </PositionedSlot>

      {/* Tactical Lineups Module (Compact single-team auto-switch) */}
      <PositionedSlot
        visible={effectiveModules.lineups.visible}
        anchor={effectiveModules.lineups.anchor}
        offsetX={effectiveModules.lineups.offsetX}
        offsetY={effectiveModules.lineups.offsetY}
        scale={effectiveModules.lineups.scale}
        zIndex={22}
      >
        <LineupsModule state={effectiveState} />
      </PositionedSlot>

      {/* Multiplex Other Live Matches Module */}
      <PositionedSlot
        visible={effectiveModules.multiplex?.visible ?? false}
        anchor={effectiveModules.multiplex?.anchor || 'top-right'}
        offsetX={effectiveModules.multiplex?.offsetX ?? -28}
        offsetY={effectiveModules.multiplex?.offsetY ?? 22}
        scale={effectiveModules.multiplex?.scale ?? 96}
        zIndex={20}
      >
        <MultiplexModule state={effectiveState} />
      </PositionedSlot>

      {/* Customizable Live Widget (Poll / Countdown / Socials) */}
      <PositionedSlot
        visible={effectiveModules.liveWidget?.visible ?? false}
        anchor={effectiveModules.liveWidget?.anchor || 'bottom-left'}
        offsetX={effectiveModules.liveWidget?.offsetX ?? 28}
        offsetY={effectiveModules.liveWidget?.offsetY ?? -66}
        scale={effectiveModules.liveWidget?.scale ?? 96}
        zIndex={21}
      >
        <LiveWidgetModule state={effectiveState} />
      </PositionedSlot>

      {/* Custom User Callout Cards */}
      {effectiveState.customCards.map((card) => (
        <PositionedSlot
          key={card.id}
          visible={card.visible}
          anchor={card.anchor}
          offsetX={card.offsetX}
          offsetY={card.offsetY}
          scale={card.scale}
          zIndex={21}
        >
          <CustomCardItem card={card} />
        </PositionedSlot>
      ))}

      {/* Unlimited Custom Extra Live-Synced Windows (2nd Scoreboard, Radar, Standings, Multiplex, Lineups, Free Card) */}
      {(effectiveState.extraWindows || []).map((win, idx) => (
        <PositionedSlot
          key={win.id}
          visible={win.visible}
          anchor={win.anchor}
          offsetX={win.offsetX}
          offsetY={win.offsetY}
          scale={win.scale}
          zIndex={23 + (idx % 6)}
        >
          <ExtraWindowRenderer win={win} baseState={effectiveState} />
        </PositionedSlot>
      ))}

      {/* Bottom News Ticker */}
      <PositionedSlot
        visible={effectiveModules.ticker.visible}
        anchor={effectiveModules.ticker.anchor}
        offsetX={effectiveModules.ticker.offsetX}
        offsetY={effectiveModules.ticker.offsetY}
        scale={effectiveModules.ticker.scale}
        fullWidth
        zIndex={25}
      >
        <TickerModule state={effectiveState} />
      </PositionedSlot>

      {/* Pause / Pre-Match Screen */}
      <PositionedSlot
        visible={effectiveModules.pauseScreen.visible}
        anchor={effectiveModules.pauseScreen.anchor}
        offsetX={effectiveModules.pauseScreen.offsetX}
        offsetY={effectiveModules.pauseScreen.offsetY}
        scale={effectiveModules.pauseScreen.scale}
        zIndex={35}
      >
        <PauseScreenModule state={effectiveState} />
      </PositionedSlot>

      {/* Full-impact Animated Live Alert Layer */}
      {effectiveState.activeAlert && (
        <div className="pointer-events-none absolute inset-0 z-50 flex items-center justify-center p-4">
          <AlertBanner alert={effectiveState.activeAlert} state={effectiveState} />
        </div>
      )}
    </div>
  );
};

interface OverlayViewProps {
  state: BroadcastState;
  forcedOrientation?: OverlayOrientation;
  /** Provided when launched directly inside the Régie session (no Google login required) */
  onExitDirectOverlay?: () => void;
}

/** Full-viewport responsive Overlay window for OBS Studio, TikTok LIVE Studio & Direct Capture */
export const OverlayView: React.FC<OverlayViewProps> = ({
  state,
  forcedOrientation,
  onExitDirectOverlay,
}) => {
  const [viewport, setViewport] = React.useState({
    w: window.innerWidth,
    h: window.innerHeight,
  });
  const lastPlayedSoundIdRef = useRef<string | null>(
    state.lastSoundEvent?.id || null
  );

  useEffect(() => {
    document.documentElement.classList.add('overlay-mode');
    const onResize = () =>
      setViewport({ w: window.innerWidth, h: window.innerHeight });
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && onExitDirectOverlay) {
        onExitDirectOverlay();
      }
    };
    const onUnlock = () => unlockBroadcastAudio();

    window.addEventListener('resize', onResize);
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('pointerdown', onUnlock, { once: true });
    return () => {
      document.documentElement.classList.remove('overlay-mode');
      window.removeEventListener('resize', onResize);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('pointerdown', onUnlock);
    };
  }, [onExitDirectOverlay]);

  // Play real-time match action sounds & custom soundboard pads inside Overlay
  useEffect(() => {
    const evt = state.lastSoundEvent;
    if (!evt || evt.id === lastPlayedSoundIdRef.current) return;
    lastPlayedSoundIdRef.current = evt.id;

    // Ignore stale sound events from earlier sessions (> 4.5s old)
    if (Date.now() - evt.triggeredAt > 4500) return;

    const target = state.soundSettings?.outputTarget || 'both';
    if (target === 'both' || target === 'overlay') {
      if (evt.customSoundId) {
        playCustomSoundPad(state.soundSettings, evt.customSoundId);
      } else if (evt.action) {
        playActionSound(state.soundSettings, evt.action);
      }
    }
  }, [state.lastSoundEvent, state.soundSettings]);

  const effectiveOrientation: OverlayOrientation =
    forcedOrientation || state.orientation;
  const isPortrait = effectiveOrientation === 'portrait';
  const baseW = isPortrait ? 405 : 1280;
  const baseH = 720;
  const fitScale = Math.min(viewport.w / baseW, viewport.h / baseH);

  return (
    <div
      className={`relative w-screen h-screen overflow-hidden flex items-center justify-center ${
        state.chromaKeyEnabled ? 'bg-[#00FF00]' : 'bg-transparent'
      }`}
    >
      {/* Discreet hover-only exit control when in Direct Fullscreen Overlay mode */}
      {onExitDirectOverlay && (
        <div className="fixed top-3 left-3 z-[100] opacity-0 hover:opacity-100 focus-within:opacity-100 transition-opacity duration-200 p-1">
          <button
            type="button"
            onClick={onExitDirectOverlay}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0F172A]/90 hover:bg-[#064E3B] border border-[#F59E0B]/60 text-xs font-bold text-[#FDE68A] shadow-xl"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Retour Régie (Échap)
          </button>
        </div>
      )}

      <div
        style={{
          width: baseW,
          height: baseH,
          transform: `scale(${fitScale})`,
          transformOrigin: 'center center',
        }}
      >
        <OverlayCanvas
          state={state}
          forcedOrientation={forcedOrientation}
        />
      </div>
    </div>
  );
};
