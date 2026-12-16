import React, { useState } from 'react';
import {
  Check,
  Copy,
  Edit3,
  Layers,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import { getDefaultModuleLayouts } from '../../hooks/useBroadcastSync';
import {
  BroadcastScene,
  BroadcastState,
  ModuleId,
  SceneItemLayout,
} from '../../types/broadcast';

interface SceneBarProps {
  state: BroadcastState;
  updateState: (updater: (prev: BroadcastState) => BroadcastState) => void;
}

type SceneTemplateId =
  | 'duplicate'
  | 'match_live'
  | 'pre_match_pause'
  | 'lineups_focus'
  | 'multiplex_standings'
  | 'clean_webcam';

interface SceneTemplateMeta {
  id: SceneTemplateId;
  label: string;
  desc: string;
  defaultName: string;
}

const SCENE_TEMPLATES: SceneTemplateMeta[] = [
  {
    id: 'duplicate',
    label: 'Dupliquer la scène actuelle',
    desc: 'Copie exactement les positions et modules actifs',
    defaultName: 'Scène copie',
  },
  {
    id: 'match_live',
    label: 'Match Direct (Score + Radar)',
    desc: 'Scoreboard, Radar 2D et bandeau news actif',
    defaultName: 'Match Direct',
  },
  {
    id: 'pre_match_pause',
    label: 'Avant-Match / Pause',
    desc: 'Écran Pause central + Scoreboard + Bandeau',
    defaultName: 'Avant-Match / Pause',
  },
  {
    id: 'lineups_focus',
    label: 'Compositions Tactiques',
    desc: 'Scoreboard + Feuille de match tactique auto-alternée',
    defaultName: 'Compositions',
  },
  {
    id: 'multiplex_standings',
    label: 'Multiplex & Classement',
    desc: 'Scoreboard + Classement direct + Autres matchs',
    defaultName: 'Multiplex & Classement',
  },
  {
    id: 'clean_webcam',
    label: 'Webcam Libre (Épuré)',
    desc: 'Scoreboard seul pour laisser 100% place à la caméra',
    defaultName: 'Webcam Libre',
  },
];

function snapshotActiveScene(prev: BroadcastState): BroadcastScene {
  const extraWindowsLayout: Record<string, SceneItemLayout> = {};
  (prev.extraWindows || []).forEach((w) => {
    extraWindowsLayout[w.id] = {
      visible: w.visible,
      anchor: w.anchor,
      offsetX: w.offsetX,
      offsetY: w.offsetY,
      scale: w.scale,
    };
  });
  const customCardsLayout: Record<string, SceneItemLayout> = {};
  (prev.customCards || []).forEach((c) => {
    customCardsLayout[c.id] = {
      visible: c.visible,
      anchor: c.anchor,
      offsetX: c.offsetX,
      offsetY: c.offsetY,
      scale: c.scale,
    };
  });

  const existing = (prev.scenes || []).find((s) => s.id === prev.activeSceneId);
  return {
    id: existing?.id || prev.activeSceneId || 'scene-main',
    name: existing?.name || 'Scène Principale',
    modules: prev.modules,
    layoutsByOrientation: prev.layoutsByOrientation,
    extraWindowsLayout,
    customCardsLayout,
  };
}

function buildSceneFromTemplate(
  prev: BroadcastState,
  templateId: SceneTemplateId,
  customName?: string
): BroadcastScene {
  const newId = `scene-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`;
  const meta = SCENE_TEMPLATES.find((t) => t.id === templateId)!;
  const count = (prev.scenes || []).length + 1;
  const name =
    customName?.trim() ||
    (templateId === 'duplicate'
      ? `${
          (prev.scenes || []).find((s) => s.id === prev.activeSceneId)?.name ||
          'Scène'
        } (${count})`
      : `${meta.defaultName}`);

  if (templateId === 'duplicate') {
    const snap = snapshotActiveScene(prev);
    return {
      ...snap,
      id: newId,
      name,
      modules: JSON.parse(JSON.stringify(prev.modules)),
      layoutsByOrientation: JSON.parse(JSON.stringify(prev.layoutsByOrientation)),
    };
  }

  const landscape = getDefaultModuleLayouts('landscape');
  const portrait = getDefaultModuleLayouts('portrait');

  const visibilityPreset: Record<Exclude<SceneTemplateId, 'duplicate'>, Record<ModuleId, boolean>> = {
    match_live: {
      scoreboard: true,
      radar: true,
      ticker: true,
      standings: false,
      lineups: false,
      multiplex: false,
      liveWidget: false,
      pauseScreen: false,
    },
    pre_match_pause: {
      scoreboard: true,
      pauseScreen: true,
      ticker: true,
      radar: false,
      standings: false,
      lineups: false,
      multiplex: false,
      liveWidget: false,
    },
    lineups_focus: {
      scoreboard: true,
      lineups: true,
      ticker: true,
      radar: false,
      standings: false,
      multiplex: false,
      liveWidget: false,
      pauseScreen: false,
    },
    multiplex_standings: {
      scoreboard: true,
      standings: true,
      multiplex: true,
      ticker: true,
      radar: false,
      lineups: false,
      liveWidget: false,
      pauseScreen: false,
    },
    clean_webcam: {
      scoreboard: true,
      radar: false,
      standings: false,
      lineups: false,
      multiplex: false,
      liveWidget: false,
      ticker: false,
      pauseScreen: false,
    },
  };

  const vis = visibilityPreset[templateId];
  (Object.keys(vis) as ModuleId[]).forEach((modId) => {
    landscape[modId] = { ...landscape[modId], visible: vis[modId] };
    portrait[modId] = { ...portrait[modId], visible: vis[modId] };
  });

  const extraWindowsLayout: Record<string, SceneItemLayout> = {};
  (prev.extraWindows || []).forEach((w) => {
    extraWindowsLayout[w.id] = {
      visible: templateId === 'multiplex_standings' ? w.visible : false,
      anchor: w.anchor,
      offsetX: w.offsetX,
      offsetY: w.offsetY,
      scale: w.scale,
    };
  });

  const customCardsLayout: Record<string, SceneItemLayout> = {};
  (prev.customCards || []).forEach((c) => {
    customCardsLayout[c.id] = {
      visible: false,
      anchor: c.anchor,
      offsetX: c.offsetX,
      offsetY: c.offsetY,
      scale: c.scale,
    };
  });

  return {
    id: newId,
    name,
    modules: prev.orientation === 'portrait' ? portrait : landscape,
    layoutsByOrientation: { landscape, portrait },
    extraWindowsLayout,
    customCardsLayout,
  };
}

export function switchBroadcastScene(
  prev: BroadcastState,
  targetSceneId: string
): BroadcastState {
  const currentScenes = prev.scenes || [];
  if (targetSceneId === prev.activeSceneId) return prev;

  // Save current scene snapshot before switching
  const currentSnap = snapshotActiveScene(prev);
  const updatedScenes = currentScenes.map((s) =>
    s.id === prev.activeSceneId ? currentSnap : s
  );
  const target = updatedScenes.find((s) => s.id === targetSceneId);
  if (!target) return prev;

  const targetLayouts = target.layoutsByOrientation || prev.layoutsByOrientation;
  const rawModules =
    targetLayouts?.[prev.orientation] || target.modules || prev.modules;

  // Sync visibility from target.modules into the active orientation layout
  const nextModules = { ...rawModules };
  (Object.keys(nextModules) as ModuleId[]).forEach((k) => {
    if (target.modules?.[k]) {
      nextModules[k] = {
        ...nextModules[k],
        visible: target.modules[k].visible,
      };
    }
  });

  // Apply scene layout overrides to extraWindows & customCards while preserving live match data!
  const nextExtraWindows = (prev.extraWindows || []).map((w) => {
    const saved = target.extraWindowsLayout?.[w.id];
    if (!saved) return w;
    return {
      ...w,
      visible: saved.visible,
      anchor: saved.anchor,
      offsetX: saved.offsetX,
      offsetY: saved.offsetY,
      scale: saved.scale,
    };
  });

  const nextCustomCards = (prev.customCards || []).map((c) => {
    const saved = target.customCardsLayout?.[c.id];
    if (!saved) return c;
    return {
      ...c,
      visible: saved.visible,
      anchor: saved.anchor,
      offsetX: saved.offsetX,
      offsetY: saved.offsetY,
      scale: saved.scale,
    };
  });

  return {
    ...prev,
    activeSceneId: target.id,
    scenes: updatedScenes,
    modules: nextModules,
    layoutsByOrientation: {
      landscape:
        prev.orientation === 'landscape'
          ? nextModules
          : targetLayouts?.landscape || prev.layoutsByOrientation.landscape,
      portrait:
        prev.orientation === 'portrait'
          ? nextModules
          : targetLayouts?.portrait || prev.layoutsByOrientation.portrait,
    },
    extraWindows: nextExtraWindows,
    customCards: nextCustomCards,
  };
}

export const SceneBar: React.FC<SceneBarProps> = ({ state, updateState }) => {
  const [menuOpen, setMenuOpen] = useState(false);
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameValue, setRenameValue] = useState('');

  const scenes = state.scenes || [];
  const activeScene = scenes.find((s) => s.id === state.activeSceneId) || scenes[0];

  const handleSelectScene = (sceneId: string) => {
    if (sceneId === state.activeSceneId) return;
    updateState((prev) => switchBroadcastScene(prev, sceneId));
  };

  const handleAddScene = (templateId: SceneTemplateId) => {
    updateState((prev) => {
      const currentSnap = snapshotActiveScene(prev);
      const updatedScenes = (prev.scenes || []).map((s) =>
        s.id === prev.activeSceneId ? currentSnap : s
      );
      const created = buildSceneFromTemplate(prev, templateId);
      const withNew: BroadcastState = {
        ...prev,
        scenes: [...updatedScenes, created],
      };
      return switchBroadcastScene(withNew, created.id);
    });
    setMenuOpen(false);
  };

  const handleStartRename = () => {
    if (!activeScene) return;
    setRenamingId(activeScene.id);
    setRenameValue(activeScene.name);
  };

  const handleCommitRename = (e: React.FormEvent) => {
    e.preventDefault();
    if (!renamingId || !renameValue.trim()) {
      setRenamingId(null);
      return;
    }
    const clean = renameValue.trim().slice(0, 32);
    updateState((prev) => ({
      ...prev,
      scenes: (prev.scenes || []).map((s) =>
        s.id === renamingId ? { ...s, name: clean } : s
      ),
    }));
    setRenamingId(null);
  };

  const handleDeleteActiveScene = () => {
    if (scenes.length <= 1 || !activeScene) return;
    updateState((prev) => {
      const remaining = (prev.scenes || []).filter((s) => s.id !== activeScene.id);
      if (remaining.length === 0) return prev;
      const nextTarget = remaining[0];
      const cleaned: BroadcastState = {
        ...prev,
        scenes: remaining,
      };
      return switchBroadcastScene(cleaned, nextTarget.id);
    });
  };

  return (
    <div className="px-5 py-2 bg-[#0B1221] border-b border-slate-800/90 flex flex-wrap items-center justify-between gap-2 relative">
      <div className="flex items-center gap-2 flex-wrap min-w-0">
        <div className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-400 mr-1 shrink-0">
          <Layers className="w-3.5 h-3.5 text-[#F59E0B]" />
          <span>Scènes</span>
        </div>

        <div className="flex items-center gap-1.5 flex-wrap">
          {scenes.map((scene, idx) => {
            const isActive = scene.id === state.activeSceneId;
            if (renamingId === scene.id) {
              return (
                <form
                  key={scene.id}
                  onSubmit={handleCommitRename}
                  className="inline-flex items-center gap-1 bg-slate-900 border border-[#F59E0B] rounded-lg px-2 py-1"
                >
                  <input
                    type="text"
                    value={renameValue}
                    onChange={(e) => setRenameValue(e.target.value)}
                    autoFocus
                    className="w-32 bg-transparent text-xs font-bold text-white focus:outline-none"
                    maxLength={32}
                  />
                  <button
                    type="submit"
                    className="text-emerald-400 hover:text-emerald-300"
                    title="Valider"
                  >
                    <Check className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setRenamingId(null)}
                    className="text-slate-400 hover:text-white"
                    title="Annuler"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </form>
              );
            }

            return (
              <button
                key={scene.id}
                type="button"
                onClick={() => handleSelectScene(scene.id)}
                onDoubleClick={isActive ? handleStartRename : undefined}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-colors whitespace-nowrap shrink-0 border ${
                  isActive
                    ? 'bg-[#064E3B] text-[#FDE68A] border-[#F59E0B]/70 shadow-sm'
                    : 'bg-slate-900/90 text-slate-300 border-slate-800 hover:bg-slate-800 hover:text-white'
                }`}
                title={
                  isActive
                    ? 'Scène active (double-cliquez pour renommer)'
                    : `Basculer instantanément sur « ${scene.name} »`
                }
              >
                <span className="font-clock text-[10px] opacity-65">
                  {idx + 1}
                </span>
                <span>{scene.name}</span>
              </button>
            );
          })}

          {/* Add New Scene Popover Trigger */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setMenuOpen((o) => !o)}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-dashed border-[#F59E0B]/50 text-xs font-bold text-[#F59E0B] transition-colors whitespace-nowrap shrink-0"
            >
              <Plus className="w-3.5 h-3.5" />
              Ajouter scène
            </button>

            {menuOpen && (
              <>
                <div
                  className="fixed inset-0 z-40"
                  onClick={() => setMenuOpen(false)}
                />
                <div className="absolute left-0 top-full mt-1.5 w-72 rounded-xl bg-[#0F172A] border border-slate-700 shadow-2xl p-1.5 z-50 space-y-1">
                  <div className="px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    Créer une nouvelle scène
                  </div>
                  {SCENE_TEMPLATES.map((tpl) => (
                    <button
                      key={tpl.id}
                      type="button"
                      onClick={() => handleAddScene(tpl.id)}
                      className="w-full text-left px-2.5 py-2 rounded-lg hover:bg-slate-800 transition-colors"
                    >
                      <div className="text-xs font-bold text-white">
                        {tpl.label}
                      </div>
                      <div className="text-[11px] text-slate-400">
                        {tpl.desc}
                      </div>
                    </button>
                  ))}
                </div>
              </>
            )}
          </div>
        </div>
      </div>

      {/* Active Scene Quick Actions */}
      {activeScene && (
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={handleStartRename}
            className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-slate-900 hover:bg-slate-800 border border-slate-800 text-[11px] font-semibold text-slate-300 hover:text-white"
            title="Renommer la scène active"
          >
            <Edit3 className="w-3 h-3" /> Renommer
          </button>
          <button
            type="button"
            onClick={() => handleAddScene('duplicate')}
            className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-slate-900 hover:bg-slate-800 border border-slate-800 text-[11px] font-semibold text-slate-300 hover:text-white"
            title="Dupliquer la scène active"
          >
            <Copy className="w-3 h-3" /> Dupliquer
          </button>
          {scenes.length > 1 && (
            <button
              type="button"
              onClick={handleDeleteActiveScene}
              className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-slate-900 hover:bg-red-950/70 border border-slate-800 hover:border-red-500/40 text-[11px] font-semibold text-slate-400 hover:text-red-300"
              title="Supprimer cette scène"
            >
              <Trash2 className="w-3 h-3" />
            </button>
          )}
        </div>
      )}
    </div>
  );
};
