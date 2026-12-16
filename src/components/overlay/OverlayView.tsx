import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  EyeOff,
  Layers,
  Move,
  RotateCcw,
} from 'lucide-react';
import { getThemeCssVariables } from '../../data/themes';
import { getDefaultModuleLayouts } from '../../hooks/useBroadcastSync';
import {
  playActionSound,
  playCustomSoundPad,
  unlockBroadcastAudio,
} from '../../services/soundEngine';
import {
  AnchorPosition,
  BroadcastState,
  ModuleId,
  OverlayOrientation,
} from '../../types/broadcast';
import { switchBroadcastScene } from '../admin/SceneBar';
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

export type OverlayEditTarget =
  | { kind: 'module'; id: ModuleId }
  | { kind: 'extra'; id: string }
  | { kind: 'card'; id: string };

export function getTargetKey(target: OverlayEditTarget): string {
  return `${target.kind}:${target.id}`;
}

interface PositionedSlotProps {
  visible: boolean;
  anchor: AnchorPosition;
  offsetX: number;
  offsetY: number;
  scale: number;
  fullWidth?: boolean;
  zIndex?: number;
  interactive?: boolean;
  canvasScale?: number;
  label?: string;
  selected?: boolean;
  onSelect?: () => void;
  onMove?: (nextOffsetX: number, nextOffsetY: number) => void;
  onResize?: (nextScale: number) => void;
  onReset?: () => void;
  onHide?: () => void;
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
  interactive = false,
  canvasScale = 1,
  label,
  selected = false,
  onSelect,
  onMove,
  onResize,
  onReset,
  onHide,
  children,
}) => {
  const { pos, baseTranslate, origin } = getAnchorBaseClasses(anchor);
  const scaleFactor = Math.max(0.5, Math.min(1.5, scale / 100));
  const [isManipulating, setIsManipulating] = useState(false);

  const dragRef = useRef<{
    mode: 'move' | 'resize';
    startClientX: number;
    startClientY: number;
    startOffsetX: number;
    startOffsetY: number;
    startScale: number;
  } | null>(null);

  const canInteract = interactive && visible;
  const compactToolbar = canvasScale < 0.55;

  const handleMovePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!canInteract) return;
    e.stopPropagation();
    e.preventDefault();
    onSelect?.();
    e.currentTarget.setPointerCapture(e.pointerId);
    setIsManipulating(true);
    dragRef.current = {
      mode: 'move',
      startClientX: e.clientX,
      startClientY: e.clientY,
      startOffsetX: offsetX,
      startOffsetY: offsetY,
      startScale: scale,
    };
  };

  const handleResizePointerDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (!canInteract) return;
    e.stopPropagation();
    e.preventDefault();
    onSelect?.();
    e.currentTarget.setPointerCapture(e.pointerId);
    setIsManipulating(true);
    dragRef.current = {
      mode: 'resize',
      startClientX: e.clientX,
      startClientY: e.clientY,
      startOffsetX: offsetX,
      startOffsetY: offsetY,
      startScale: scale,
    };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLElement>) => {
    const active = dragRef.current;
    if (!active) return;
    e.stopPropagation();
    const safeScale = Math.max(0.15, canvasScale);
    const dx = (e.clientX - active.startClientX) / safeScale;
    const dy = (e.clientY - active.startClientY) / safeScale;

    if (active.mode === 'move') {
      const nextX = Math.round(
        Math.max(-600, Math.min(600, active.startOffsetX + dx))
      );
      const nextY = Math.round(
        Math.max(-600, Math.min(600, active.startOffsetY + dy))
      );
      onMove?.(nextX, nextY);
    } else {
      const delta = (dx + dy) / 2;
      const nextScale = Math.round(
        Math.max(50, Math.min(150, active.startScale + delta * 0.45))
      );
      onResize?.(nextScale);
    }
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLElement>) => {
    if (!dragRef.current) return;
    e.stopPropagation();
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // ignore if already released
    }
    dragRef.current = null;
    setIsManipulating(false);
  };

  return (
    <div
      onPointerDown={canInteract ? handleMovePointerDown : undefined}
      onPointerMove={canInteract ? handlePointerMove : undefined}
      onPointerUp={canInteract ? handlePointerUp : undefined}
      onPointerCancel={canInteract ? handlePointerUp : undefined}
      className={`group/slot absolute ${pos} ${
        fullWidth ? 'w-full' : 'w-auto'
      } ${
        isManipulating
          ? 'transition-none'
          : 'transition-[opacity,transform] duration-300 ease-out'
      } ${
        canInteract
          ? 'pointer-events-auto cursor-grab active:cursor-grabbing touch-none select-none'
          : 'pointer-events-none'
      } ${visible ? 'opacity-100' : 'opacity-0'}`}
      style={{
        zIndex: selected && canInteract ? Math.max(zIndex, 42) : zIndex,
        transformOrigin: origin,
        transform: `translate(${baseTranslate}) translate3d(${offsetX}px, ${offsetY}px, 0) scale(${
          visible ? scaleFactor : scaleFactor * 0.94
        })`,
      }}
      aria-hidden={!visible}
    >
      {/* Interactive Selection Frame & Direct Manipulation Chrome */}
      {canInteract && (
        <div
          className={`pointer-events-none absolute -inset-1.5 rounded-xl border-2 transition-colors ${
            selected || isManipulating
              ? 'border-[#F59E0B] bg-[#F59E0B]/8 shadow-[0_0_0_2px_rgba(15,23,42,0.85)]'
              : 'border-dashed border-white/25 group-hover/slot:border-[#F59E0B]/75'
          }`}
        />
      )}

      {canInteract && (
        <div
          onPointerDown={(e) => e.stopPropagation()}
          className={`absolute -top-9 left-0 z-50 flex items-center gap-1.5 rounded-lg bg-[#0F172A]/95 border border-[#F59E0B]/80 px-2.5 py-1 shadow-xl transition-opacity ${
            selected || isManipulating
              ? 'opacity-100 pointer-events-auto'
              : 'opacity-0 group-hover/slot:opacity-100 group-hover/slot:pointer-events-auto pointer-events-none'
          }`}
          style={{
            transform: compactToolbar ? 'scale(1.45)' : 'scale(1)',
            transformOrigin: 'bottom left',
          }}
        >
          <span className="text-[11px] font-bold text-[#FDE68A] whitespace-nowrap">
            {label || 'Élément'}
          </span>
          <span className="font-clock text-[10px] font-bold text-slate-300 whitespace-nowrap">
            {Math.round(scale)}%
          </span>
          {onReset && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onReset();
              }}
              className="p-0.5 rounded hover:bg-slate-700 text-slate-200 hover:text-white"
              title="Réinitialiser la position et taille"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
          )}
          {onHide && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onHide();
              }}
              className="p-0.5 rounded hover:bg-red-900/70 text-slate-200 hover:text-red-200"
              title="Masquer cet élément"
            >
              <EyeOff className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      )}

      {/* Corner Drag-to-Resize Handle */}
      {canInteract && onResize && (
        <button
          type="button"
          onPointerDown={handleResizePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          className={`absolute -bottom-2.5 -right-2.5 z-50 flex items-center justify-center rounded-md bg-[#F59E0B] text-[#0F172A] border-2 border-[#0F172A] shadow-lg cursor-nwse-resize transition-opacity ${
            compactToolbar ? 'w-7 h-7' : 'w-5 h-5'
          } ${
            selected || isManipulating
              ? 'opacity-100'
              : 'opacity-0 group-hover/slot:opacity-100'
          }`}
          title="Glisser pour redimensionner"
          aria-label="Redimensionner"
        >
          <span className="block w-2 h-2 border-r-2 border-b-2 border-[#0F172A]" />
        </button>
      )}

      <div className={canInteract ? 'pointer-events-none' : undefined}>
        {children}
      </div>
    </div>
  );
};

interface OverlayCanvasProps {
  state: BroadcastState;
  /** Optional format override (e.g. ?format=landscape for OBS and ?format=portrait for TikTok simultaneously) */
  forcedOrientation?: OverlayOrientation;
  /** When true, displays subtle webcam safe-zone guide inside the Régie preview only */
  showPreviewGuides?: boolean;
  /** Enables direct drag-to-move & corner drag-to-resize manipulation */
  interactiveEdit?: boolean;
  /** Visual scale ratio of the canvas container so dragging stays 1:1 with the cursor */
  canvasScale?: number;
  selectedTargetKey?: string | null;
  onSelectTarget?: (target: OverlayEditTarget | null) => void;
  onMoveTarget?: (
    target: OverlayEditTarget,
    offsetX: number,
    offsetY: number
  ) => void;
  onResizeTarget?: (target: OverlayEditTarget, scale: number) => void;
  onResetTarget?: (target: OverlayEditTarget) => void;
  onHideTarget?: (target: OverlayEditTarget) => void;
}

export const OverlayCanvas: React.FC<OverlayCanvasProps> = ({
  state,
  forcedOrientation,
  showPreviewGuides = false,
  interactiveEdit = false,
  canvasScale = 1,
  selectedTargetKey = null,
  onSelectTarget,
  onMoveTarget,
  onResizeTarget,
  onResetTarget,
  onHideTarget,
}) => {
  const effectiveOrientation: OverlayOrientation =
    forcedOrientation || state.orientation;
  const isPortrait = effectiveOrientation === 'portrait';
  const canvasWidth = isPortrait ? 405 : 1280;
  const canvasHeight = 720;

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

  const bindSlot = (target: OverlayEditTarget, label: string) => {
    const key = getTargetKey(target);
    return {
      interactive: interactiveEdit,
      canvasScale,
      label,
      selected: selectedTargetKey === key,
      onSelect: () => onSelectTarget?.(target),
      onMove: (x: number, y: number) => onMoveTarget?.(target, x, y),
      onResize: (sc: number) => onResizeTarget?.(target, sc),
      onReset: () => onResetTarget?.(target),
      onHide: () => onHideTarget?.(target),
    };
  };

  return (
    <div
      onPointerDown={
        interactiveEdit ? () => onSelectTarget?.(null) : undefined
      }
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
        {...bindSlot({ kind: 'module', id: 'scoreboard' }, 'Scoreboard')}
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
        {...bindSlot({ kind: 'module', id: 'standings' }, 'Classement')}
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
        {...bindSlot({ kind: 'module', id: 'radar' }, 'Radar 2D')}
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
        {...bindSlot({ kind: 'module', id: 'lineups' }, 'Compositions')}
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
        {...bindSlot({ kind: 'module', id: 'multiplex' }, 'Multiplex')}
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
        {...bindSlot({ kind: 'module', id: 'liveWidget' }, 'Widget Live')}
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
          {...bindSlot({ kind: 'card', id: card.id }, card.title || 'Carte')}
        >
          <CustomCardItem card={card} />
        </PositionedSlot>
      ))}

      {/* Unlimited Custom Extra Live-Synced Windows */}
      {(effectiveState.extraWindows || []).map((win, idx) => (
        <PositionedSlot
          key={win.id}
          visible={win.visible}
          anchor={win.anchor}
          offsetX={win.offsetX}
          offsetY={win.offsetY}
          scale={win.scale}
          zIndex={23 + (idx % 6)}
          {...bindSlot({ kind: 'extra', id: win.id }, win.title || 'Fenêtre +')}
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
        {...bindSlot({ kind: 'module', id: 'ticker' }, 'Bandeau News')}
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
        {...bindSlot({ kind: 'module', id: 'pauseScreen' }, 'Écran Pause')}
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
  /** Provided when launched directly inside the Régie session (enables direct drag/resize + scene switcher without affecting OBS/TikTok Browser Source) */
  onExitDirectOverlay?: () => void;
  updateState?: (updater: (prev: BroadcastState) => BroadcastState) => void;
}

/** Full-viewport responsive Overlay window for OBS Studio, TikTok LIVE Studio & Direct Capture */
export const OverlayView: React.FC<OverlayViewProps> = ({
  state,
  forcedOrientation,
  onExitDirectOverlay,
  updateState,
}) => {
  const [viewport, setViewport] = React.useState({
    w: window.innerWidth,
    h: window.innerHeight,
  });
  const [editMode, setEditMode] = useState(false);
  const [selectedKey, setSelectedKey] = useState<string | null>(null);
  const lastPlayedSoundIdRef = useRef<string | null>(
    state.lastSoundEvent?.id || null
  );

  useEffect(() => {
    document.documentElement.classList.add('overlay-mode');
    const onResize = () =>
      setViewport({ w: window.innerWidth, h: window.innerHeight });
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && onExitDirectOverlay) {
        if (editMode) {
          setEditMode(false);
          setSelectedKey(null);
        } else {
          onExitDirectOverlay();
        }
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
  }, [onExitDirectOverlay, editMode]);

  // Play real-time match action sounds & custom soundboard pads inside Overlay
  useEffect(() => {
    const evt = state.lastSoundEvent;
    if (!evt || evt.id === lastPlayedSoundIdRef.current) return;
    lastPlayedSoundIdRef.current = evt.id;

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

  const handleMoveTarget = (
    target: OverlayEditTarget,
    offsetX: number,
    offsetY: number
  ) => {
    if (!updateState) return;
    updateState((prev) => {
      if (target.kind === 'module') {
        return {
          ...prev,
          modules: {
            ...prev.modules,
            [target.id]: { ...prev.modules[target.id], offsetX, offsetY },
          },
        };
      }
      if (target.kind === 'extra') {
        return {
          ...prev,
          extraWindows: (prev.extraWindows || []).map((w) =>
            w.id === target.id ? { ...w, offsetX, offsetY } : w
          ),
        };
      }
      return {
        ...prev,
        customCards: prev.customCards.map((c) =>
          c.id === target.id ? { ...c, offsetX, offsetY } : c
        ),
      };
    });
  };

  const handleResizeTarget = (target: OverlayEditTarget, scale: number) => {
    if (!updateState) return;
    updateState((prev) => {
      if (target.kind === 'module') {
        return {
          ...prev,
          modules: {
            ...prev.modules,
            [target.id]: { ...prev.modules[target.id], scale },
          },
        };
      }
      if (target.kind === 'extra') {
        return {
          ...prev,
          extraWindows: (prev.extraWindows || []).map((w) =>
            w.id === target.id ? { ...w, scale } : w
          ),
        };
      }
      return {
        ...prev,
        customCards: prev.customCards.map((c) =>
          c.id === target.id ? { ...c, scale } : c
        ),
      };
    });
  };

  const handleResetTarget = (target: OverlayEditTarget) => {
    if (!updateState) return;
    updateState((prev) => {
      if (target.kind === 'module') {
        const def = getDefaultModuleLayouts(prev.orientation)[target.id];
        return {
          ...prev,
          modules: {
            ...prev.modules,
            [target.id]: {
              ...def,
              visible: prev.modules[target.id].visible,
            },
          },
        };
      }
      if (target.kind === 'extra') {
        return {
          ...prev,
          extraWindows: (prev.extraWindows || []).map((w) =>
            w.id === target.id
              ? { ...w, offsetX: 0, offsetY: 0, scale: 92 }
              : w
          ),
        };
      }
      return {
        ...prev,
        customCards: prev.customCards.map((c) =>
          c.id === target.id ? { ...c, offsetX: 0, offsetY: 0, scale: 100 } : c
        ),
      };
    });
  };

  const handleHideTarget = (target: OverlayEditTarget) => {
    if (!updateState) return;
    setSelectedKey(null);
    updateState((prev) => {
      if (target.kind === 'module') {
        return {
          ...prev,
          modules: {
            ...prev.modules,
            [target.id]: { ...prev.modules[target.id], visible: false },
          },
        };
      }
      if (target.kind === 'extra') {
        return {
          ...prev,
          extraWindows: (prev.extraWindows || []).map((w) =>
            w.id === target.id ? { ...w, visible: false } : w
          ),
        };
      }
      return {
        ...prev,
        customCards: prev.customCards.map((c) =>
          c.id === target.id ? { ...c, visible: false } : c
        ),
      };
    });
  };

  const canDirectEdit = Boolean(onExitDirectOverlay && updateState);

  return (
    <div
      className={`relative w-screen h-screen overflow-hidden flex items-center justify-center ${
        state.chromaKeyEnabled ? 'bg-[#00FF00]' : 'bg-transparent'
      }`}
    >
      {/* Discreet hover-only floating control bar when in Direct Fullscreen Overlay mode */}
      {onExitDirectOverlay && (
        <div
          className={`fixed top-3 left-3 z-[100] flex flex-wrap items-center gap-2 transition-opacity duration-200 p-1 ${
            editMode
              ? 'opacity-100'
              : 'opacity-0 hover:opacity-100 focus-within:opacity-100'
          }`}
        >
          <button
            type="button"
            onClick={onExitDirectOverlay}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0F172A]/90 hover:bg-[#064E3B] border border-[#F59E0B]/60 text-xs font-bold text-[#FDE68A] shadow-xl"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Retour Régie (Échap)
          </button>

          {canDirectEdit && (
            <button
              type="button"
              onClick={() => {
                setEditMode((v) => !v);
                setSelectedKey(null);
              }}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-bold shadow-xl transition-colors ${
                editMode
                  ? 'bg-[#F59E0B] text-[#0F172A] border-amber-300'
                  : 'bg-[#0F172A]/90 hover:bg-slate-800 text-white border-slate-600'
              }`}
            >
              <Move className="w-3.5 h-3.5" />
              {editMode ? 'Édition Active (Glisser / Redimensionner)' : 'Déplacer à la main'}
            </button>
          )}

          {canDirectEdit && (state.scenes || []).length > 1 && (
            <div className="flex items-center gap-1 bg-[#0F172A]/90 border border-slate-700 rounded-lg p-1 shadow-xl">
              <Layers className="w-3.5 h-3.5 text-[#F59E0B] mx-1" />
              {state.scenes.map((sc) => (
                <button
                  key={sc.id}
                  type="button"
                  onClick={() =>
                    updateState?.((prev) => switchBroadcastScene(prev, sc.id))
                  }
                  className={`px-2 py-1 rounded text-[11px] font-bold transition-colors ${
                    sc.id === state.activeSceneId
                      ? 'bg-[#064E3B] text-[#FDE68A]'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  {sc.name}
                </button>
              ))}
            </div>
          )}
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
          interactiveEdit={canDirectEdit && editMode}
          canvasScale={fitScale}
          selectedTargetKey={selectedKey}
          onSelectTarget={(t) => setSelectedKey(t ? getTargetKey(t) : null)}
          onMoveTarget={handleMoveTarget}
          onResizeTarget={handleResizeTarget}
          onResetTarget={handleResetTarget}
          onHideTarget={handleHideTarget}
        />
      </div>
    </div>
  );
};
