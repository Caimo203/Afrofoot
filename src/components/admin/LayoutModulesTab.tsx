import React, { useState } from 'react';
import { Eye, EyeOff, Palette, Plus, RotateCcw, Trash2 } from 'lucide-react';
import {
  BROADCAST_THEME_PRESETS,
  DEFAULT_BROADCAST_THEME,
} from '../../data/themes';
import {
  AnchorPosition,
  BroadcastState,
  BroadcastThemeConfig,
  CustomCard,
  CustomCardAccent,
  ModuleId,
  ThemeCornerStyle,
  ThemePatternStyle,
} from '../../types/broadcast';
import { getDefaultModuleLayouts } from '../../hooks/useBroadcastSync';

const MODULE_META: { id: ModuleId; label: string; desc: string }[] = [
  { id: 'scoreboard', label: 'Scoreboard & Chrono', desc: 'Score, temps, période et buteurs' },
  { id: 'radar', label: 'Radar 2D', desc: 'Terrain vu du dessus et ballon en direct' },
  { id: 'lineups', label: 'Compositions', desc: 'Schémas tactiques 11 titulaires & banc' },
  { id: 'standings', label: 'Classement', desc: 'Tableau des points du groupe / ligue' },
  { id: 'multiplex', label: 'Multiplex (Autres matchs)', desc: 'Scores en direct d’autres rencontres' },
  { id: 'liveWidget', label: 'Widget Live (Sondage / Chrono)', desc: 'Pronos, compte à rebours ou réseaux' },
  { id: 'ticker', label: 'Bandeau News', desc: 'Flash infos défilant en bas d’écran' },
  { id: 'pauseScreen', label: 'Écran Pause / Avant-Match', desc: 'Habillage plein cadre pour pauses' },
];

const ANCHOR_OPTIONS: { value: AnchorPosition; label: string }[] = [
  { value: 'top-left', label: 'Haut-Gauche' },
  { value: 'top-center', label: 'Haut' },
  { value: 'top-right', label: 'Haut-Droite' },
  { value: 'center-left', label: 'Gauche' },
  { value: 'center', label: 'Centre' },
  { value: 'center-right', label: 'Droite' },
  { value: 'bottom-left', label: 'Bas-Gauche' },
  { value: 'bottom-center', label: 'Bas' },
  { value: 'bottom-right', label: 'Bas-Droite' },
];

interface LayoutModulesTabProps {
  state: BroadcastState;
  updateState: (updater: (prev: BroadcastState) => BroadcastState) => void;
}

export const LayoutModulesTab: React.FC<LayoutModulesTabProps> = ({
  state,
  updateState,
}) => {
  const [selectedModule, setSelectedModule] = useState<ModuleId>('scoreboard');
  const activeLayout = state.modules[selectedModule];

  const updateModule = (
    id: ModuleId,
    patch: Partial<BroadcastState['modules'][ModuleId]>
  ) => {
    updateState((prev) => ({
      ...prev,
      modules: {
        ...prev.modules,
        [id]: {
          ...prev.modules[id],
          ...patch,
        },
      },
    }));
  };

  const handleAddCustomCard = () => {
    const newCard: CustomCard = {
      id: `card-${Date.now()}`,
      title: 'ABONNEZ-VOUS !',
      body: 'Lâchez vos pronostics en commentaire !',
      accent: 'gold',
      visible: true,
      scale: 100,
      anchor: state.orientation === 'portrait' ? 'top-center' : 'bottom-left',
      offsetX: state.orientation === 'portrait' ? 0 : 28,
      offsetY: state.orientation === 'portrait' ? 140 : -70,
    };
    updateState((prev) => ({
      ...prev,
      customCards: [...prev.customCards, newCard],
    }));
  };

  const updateCustomCard = (id: string, patch: Partial<CustomCard>) => {
    updateState((prev) => ({
      ...prev,
      customCards: prev.customCards.map((c) =>
        c.id === id ? { ...c, ...patch } : c
      ),
    }));
  };

  const updateTheme = (patch: Partial<BroadcastThemeConfig>) => {
    updateState((prev) => ({
      ...prev,
      theme: {
        ...prev.theme,
        ...patch,
      },
    }));
  };

  return (
    <div className="space-y-5">
      {/* Broadcast Theme & Visual Identity Customizer */}
      <div className="p-4 rounded-xl bg-slate-900/90 border border-slate-800 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Palette className="w-4 h-4 text-[#F59E0B]" />
            <div>
              <h3 className="text-sm font-bold text-white">
                Thème &amp; Identité Visuelle de l&apos;Overlay
              </h3>
              <p className="text-xs text-slate-400">
                Changez instantanément les couleurs, motifs, transparence et style de toutes les fenêtres
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => updateTheme({ ...DEFAULT_BROADCAST_THEME })}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-slate-200 whitespace-nowrap"
          >
            <RotateCcw className="w-3.5 h-3.5" /> Thème Afrique
          </button>
        </div>

        {/* 5 Curated Theme Presets */}
        <div className="grid grid-cols-1 sm:grid-cols-3 lg:grid-cols-5 gap-2">
          {BROADCAST_THEME_PRESETS.map((preset) => {
            const isSelected = state.theme.presetId === preset.id;
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() => updateTheme({ ...preset.config })}
                className={`p-2.5 rounded-lg border text-left transition-colors ${
                  isSelected
                    ? 'bg-[#064E3B]/35 border-[#F59E0B]'
                    : 'bg-slate-950 border-slate-800 hover:border-slate-700'
                }`}
              >
                <div className="flex items-center gap-1 mb-1.5">
                  <span
                    className="w-4 h-3 rounded-xs border border-white/15"
                    style={{ backgroundColor: preset.config.primaryColor }}
                  />
                  <span
                    className="w-4 h-3 rounded-xs border border-white/15"
                    style={{ backgroundColor: preset.config.accentColor }}
                  />
                  <span
                    className="w-4 h-3 rounded-xs border border-white/15"
                    style={{ backgroundColor: preset.config.liveColor }}
                  />
                  <span
                    className="w-4 h-3 rounded-xs border border-white/15"
                    style={{ backgroundColor: preset.config.surfaceColor }}
                  />
                </div>
                <div className="text-xs font-bold text-white truncate">
                  {preset.name}
                </div>
                <div className="text-[10px] text-slate-400 truncate">
                  {preset.subtitle}
                </div>
              </button>
            );
          })}
        </div>

        {/* Custom Color Pickers + Opacity + Style */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 pt-2 border-t border-slate-800">
          {(
            [
              ['Principale', 'primaryColor'],
              ['Accent / Or', 'accentColor'],
              ['Badge Direct', 'liveColor'],
              ['Fond Fenêtre', 'surfaceColor'],
            ] as const
          ).map(([label, key]) => (
            <label
              key={key}
              className="flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg bg-slate-950 border border-slate-800 cursor-pointer"
            >
              <span className="text-[11px] font-semibold text-slate-300 truncate">
                {label}
              </span>
              <input
                type="color"
                value={state.theme[key]}
                onChange={(e) =>
                  updateTheme({ presetId: 'custom', [key]: e.target.value })
                }
                className="w-6 h-6 rounded bg-transparent border-0 cursor-pointer shrink-0"
              />
            </label>
          ))}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 items-center">
          <div>
            <div className="flex justify-between text-[11px] mb-1">
              <span className="text-slate-400 font-semibold">Opacité fenêtres</span>
              <span className="font-clock text-[#F59E0B]">
                {state.theme.surfaceOpacity}%
              </span>
            </div>
            <input
              type="range"
              min={65}
              max={100}
              value={state.theme.surfaceOpacity}
              onChange={(e) =>
                updateTheme({ surfaceOpacity: Number(e.target.value) })
              }
              className="w-full accent-[#F59E0B]"
            />
          </div>

          <select
            value={state.theme.pattern}
            onChange={(e) =>
              updateTheme({ pattern: e.target.value as ThemePatternStyle })
            }
            className="px-2.5 py-2 rounded-lg bg-slate-950 border border-slate-800 text-xs text-white"
          >
            <option value="bogolan">Motif : Bogolan Africain</option>
            <option value="carbon">Motif : Carbone discret</option>
            <option value="none">Motif : Aucun (Uni)</option>
          </select>

          <select
            value={state.theme.cornerStyle}
            onChange={(e) =>
              updateTheme({ cornerStyle: e.target.value as ThemeCornerStyle })
            }
            className="px-2.5 py-2 rounded-lg bg-slate-950 border border-slate-800 text-xs text-white"
          >
            <option value="broadcast">Coins : Broadcast (8px)</option>
            <option value="sharp">Coins : Carrés TV (2px)</option>
            <option value="rounded">Coins : Arrondis (14px)</option>
          </select>

          <label className="flex items-center justify-between px-3 py-2 rounded-lg bg-slate-950 border border-slate-800 text-xs text-slate-200 cursor-pointer">
            <span>Ruban supérieur</span>
            <input
              type="checkbox"
              checked={state.theme.showRibbon}
              onChange={(e) => updateTheme({ showRibbon: e.target.checked })}
              className="accent-[#F59E0B]"
            />
          </label>
        </div>
      </div>

      {/* Modular Visibility Matrix */}
      <div className="p-4 rounded-xl bg-slate-900/90 border border-slate-800 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-bold text-white">
              Modules de l&apos;Overlay (Afficher / Masquer)
            </h3>
            <p className="text-xs text-slate-400">
              Cliquez sur un module pour régler sa taille et sa position ci-dessous
            </p>
          </div>
          <button
            type="button"
            onClick={() =>
              updateState((prev) => ({
                ...prev,
                modules: getDefaultModuleLayouts(prev.orientation),
              }))
            }
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-slate-200 whitespace-nowrap"
          >
            <RotateCcw className="w-3.5 h-3.5" /> Réinitialiser la mise en page
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {MODULE_META.map((m) => {
            const mod = state.modules[m.id];
            const isSelected = selectedModule === m.id;
            return (
              <div
                key={m.id}
                onClick={() => setSelectedModule(m.id)}
                className={`flex items-center justify-between gap-3 p-3 rounded-lg border cursor-pointer transition-colors ${
                  isSelected
                    ? 'bg-[#064E3B]/35 border-[#F59E0B]'
                    : 'bg-slate-950 border-slate-800 hover:border-slate-700'
                }`}
              >
                <div className="min-w-0">
                  <div className="text-xs font-bold text-white truncate">
                    {m.label}
                  </div>
                  <div className="text-[11px] text-slate-400 truncate">
                    {m.desc}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    updateModule(m.id, { visible: !mod.visible });
                  }}
                  className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md text-xs font-bold shrink-0 transition-colors ${
                    mod.visible
                      ? 'bg-[#F59E0B] text-[#0F172A]'
                      : 'bg-slate-800 text-slate-400 hover:text-white'
                  }`}
                >
                  {mod.visible ? (
                    <>
                      <Eye className="w-3.5 h-3.5" /> Visible
                    </>
                  ) : (
                    <>
                      <EyeOff className="w-3.5 h-3.5" /> Masqué
                    </>
                  )}
                </button>
              </div>
            );
          })}
        </div>
      </div>

      {/* Mise en page & Tailles Sliders */}
      <div className="p-4 rounded-xl bg-slate-900/90 border border-slate-800 space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-sm font-bold text-white">
              Mise en page &amp; Tailles —{' '}
              <span className="text-[#F59E0B]">
                {MODULE_META.find((m) => m.id === selectedModule)?.label}
              </span>
            </h3>
            <p className="text-xs text-slate-400">
              Ajustement en temps réel de l&apos;échelle (50%–150%) et de la position
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              const def = getDefaultModuleLayouts(state.orientation)[selectedModule];
              updateModule(selectedModule, {
                scale: def.scale,
                anchor: def.anchor,
                offsetX: def.offsetX,
                offsetY: def.offsetY,
              });
            }}
            className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-slate-200 whitespace-nowrap"
          >
            Reset module
          </button>
        </div>

        {/* Scale Slider */}
        <div>
          <div className="flex justify-between text-xs mb-1">
            <span className="font-semibold text-slate-300">Échelle</span>
            <span className="font-clock font-bold text-[#F59E0B]">
              {activeLayout.scale}%
            </span>
          </div>
          <input
            type="range"
            min={50}
            max={150}
            value={activeLayout.scale}
            onChange={(e) =>
              updateModule(selectedModule, { scale: Number(e.target.value) })
            }
            className="w-full accent-[#F59E0B]"
          />
        </div>

        {/* Anchor Grid */}
        <div>
          <div className="text-xs font-semibold text-slate-300 mb-1.5">
            Position d&apos;ancrage
          </div>
          <div className="grid grid-cols-3 gap-1.5">
            {ANCHOR_OPTIONS.map((opt) => (
              <button
                key={opt.value}
                type="button"
                onClick={() =>
                  updateModule(selectedModule, {
                    anchor: opt.value,
                    offsetX: 0,
                    offsetY: 0,
                  })
                }
                className={`px-2 py-1.5 rounded-md text-xs font-semibold transition-colors ${
                  activeLayout.anchor === opt.value
                    ? 'bg-[#064E3B] text-[#FDE68A] border border-[#F59E0B]/60'
                    : 'bg-slate-950 text-slate-300 border border-slate-800 hover:border-slate-700'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        {/* Fine X/Y Offset Sliders */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <div className="flex justify-between text-xs mb-1">
              <span className="font-semibold text-slate-300">Décalage X</span>
              <span className="font-clock text-slate-200">
                {activeLayout.offsetX} px
              </span>
            </div>
            <input
              type="range"
              min={-400}
              max={400}
              value={activeLayout.offsetX}
              onChange={(e) =>
                updateModule(selectedModule, { offsetX: Number(e.target.value) })
              }
              className="w-full accent-[#F59E0B]"
            />
          </div>
          <div>
            <div className="flex justify-between text-xs mb-1">
              <span className="font-semibold text-slate-300">Décalage Y</span>
              <span className="font-clock text-slate-200">
                {activeLayout.offsetY} px
              </span>
            </div>
            <input
              type="range"
              min={-400}
              max={400}
              value={activeLayout.offsetY}
              onChange={(e) =>
                updateModule(selectedModule, { offsetY: Number(e.target.value) })
              }
              className="w-full accent-[#F59E0B]"
            />
          </div>
        </div>
      </div>

      {/* Custom Free-Text Callout Cards */}
      <div className="p-4 rounded-xl bg-slate-900/90 border border-slate-800 space-y-3">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-sm font-bold text-white">Encarts personnalisés</h3>
            <p className="text-xs text-slate-400">
              Blocs de texte libres à afficher à la volée sur l&apos;overlay
            </p>
          </div>
          <button
            type="button"
            onClick={handleAddCustomCard}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#064E3B] hover:bg-emerald-800 border border-[#F59E0B]/40 text-xs font-bold text-white whitespace-nowrap shrink-0"
          >
            <Plus className="w-3.5 h-3.5" /> Ajouter un encart personnalisé
          </button>
        </div>

        {state.customCards.length === 0 ? (
          <div className="p-4 rounded-lg bg-slate-950 border border-slate-800 text-center text-xs text-slate-400">
            Aucun encart personnalisé. Cliquez sur &laquo; Ajouter un encart
            personnalisé &raquo; pour afficher un appel à l&apos;action ou un
            message.
          </div>
        ) : (
          <div className="space-y-3">
            {state.customCards.map((card) => (
              <div
                key={card.id}
                className="p-3.5 rounded-lg bg-slate-950 border border-slate-800 space-y-3"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        updateCustomCard(card.id, { visible: !card.visible })
                      }
                      className={`inline-flex items-center gap-1 px-2.5 py-1 rounded text-xs font-bold ${
                        card.visible
                          ? 'bg-[#F59E0B] text-[#0F172A]'
                          : 'bg-slate-800 text-slate-400'
                      }`}
                    >
                      {card.visible ? (
                        <>
                          <Eye className="w-3.5 h-3.5" /> Visible
                        </>
                      ) : (
                        <>
                          <EyeOff className="w-3.5 h-3.5" /> Masqué
                        </>
                      )}
                    </button>
                    <select
                      value={card.accent}
                      onChange={(e) =>
                        updateCustomCard(card.id, {
                          accent: e.target.value as CustomCardAccent,
                        })
                      }
                      className="px-2 py-1 rounded bg-slate-900 border border-slate-700 text-xs text-white"
                    >
                      <option value="gold">Style Or</option>
                      <option value="emerald">Style Émeraude</option>
                      <option value="red">Style Rouge</option>
                      <option value="carbon">Style Carbone</option>
                    </select>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      updateState((prev) => ({
                        ...prev,
                        customCards: prev.customCards.filter(
                          (c) => c.id !== card.id
                        ),
                      }))
                    }
                    className="p-1.5 text-slate-500 hover:text-red-400"
                    aria-label="Supprimer cet encart"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <input
                    type="text"
                    value={card.title}
                    onChange={(e) =>
                      updateCustomCard(card.id, { title: e.target.value })
                    }
                    placeholder="Titre de l'encart"
                    className="px-2.5 py-1.5 rounded bg-slate-900 border border-slate-700 text-xs font-bold text-white"
                  />
                  <input
                    type="text"
                    value={card.body}
                    onChange={(e) =>
                      updateCustomCard(card.id, { body: e.target.value })
                    }
                    placeholder="Texte du message"
                    className="px-2.5 py-1.5 rounded bg-slate-900 border border-slate-700 text-xs text-white"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-4 gap-2 items-center">
                  <select
                    value={card.anchor}
                    onChange={(e) =>
                      updateCustomCard(card.id, {
                        anchor: e.target.value as AnchorPosition,
                      })
                    }
                    className="px-2 py-1.5 rounded bg-slate-900 border border-slate-700 text-xs text-white"
                  >
                    {ANCHOR_OPTIONS.map((a) => (
                      <option key={a.value} value={a.value}>
                        {a.label}
                      </option>
                    ))}
                  </select>
                  <label className="text-[11px] text-slate-400 flex items-center gap-1.5">
                    <span>{card.scale}%</span>
                    <input
                      type="range"
                      min={50}
                      max={150}
                      value={card.scale}
                      onChange={(e) =>
                        updateCustomCard(card.id, {
                          scale: Number(e.target.value),
                        })
                      }
                      className="w-full accent-[#F59E0B]"
                    />
                  </label>
                  <label className="text-[11px] text-slate-400 flex items-center gap-1.5">
                    <span>X:{card.offsetX}</span>
                    <input
                      type="range"
                      min={-300}
                      max={300}
                      value={card.offsetX}
                      onChange={(e) =>
                        updateCustomCard(card.id, {
                          offsetX: Number(e.target.value),
                        })
                      }
                      className="w-full accent-[#F59E0B]"
                    />
                  </label>
                  <label className="text-[11px] text-slate-400 flex items-center gap-1.5">
                    <span>Y:{card.offsetY}</span>
                    <input
                      type="range"
                      min={-300}
                      max={300}
                      value={card.offsetY}
                      onChange={(e) =>
                        updateCustomCard(card.id, {
                          offsetY: Number(e.target.value),
                        })
                      }
                      className="w-full accent-[#F59E0B]"
                    />
                  </label>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Pause / Pre-Match Screen Configuration */}
      <div className="p-4 rounded-xl bg-slate-900/90 border border-slate-800 space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-bold text-white">
            Textes de l&apos;Écran Pause / Avant-Match
          </h3>
          <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
            <input
              type="checkbox"
              checked={state.pauseScreen.showMatchup}
              onChange={(e) =>
                updateState((p) => ({
                  ...p,
                  pauseScreen: { ...p.pauseScreen, showMatchup: e.target.checked },
                }))
              }
              className="accent-[#F59E0B]"
            />
            Afficher l&apos;affiche du match
          </label>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <input
            type="text"
            value={state.pauseScreen.channelName}
            onChange={(e) =>
              updateState((p) => ({
                ...p,
                pauseScreen: { ...p.pauseScreen, channelName: e.target.value },
              }))
            }
            placeholder="Nom de votre chaîne"
            className="px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-xs text-white"
          />
          <input
            type="text"
            value={state.pauseScreen.badgeText}
            onChange={(e) =>
              updateState((p) => ({
                ...p,
                pauseScreen: { ...p.pauseScreen, badgeText: e.target.value },
              }))
            }
            placeholder="Surtitre (ex: AVANT-MATCH)"
            className="px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-xs text-white"
          />
          <input
            type="text"
            value={state.pauseScreen.title}
            onChange={(e) =>
              updateState((p) => ({
                ...p,
                pauseScreen: { ...p.pauseScreen, title: e.target.value },
              }))
            }
            placeholder="Titre principal"
            className="sm:col-span-2 px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-xs font-bold text-white"
          />
          <input
            type="text"
            value={state.pauseScreen.subtitle}
            onChange={(e) =>
              updateState((p) => ({
                ...p,
                pauseScreen: { ...p.pauseScreen, subtitle: e.target.value },
              }))
            }
            placeholder="Sous-titre"
            className="sm:col-span-2 px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-xs text-white"
          />
          <input
            type="text"
            value={state.pauseScreen.footerNote}
            onChange={(e) =>
              updateState((p) => ({
                ...p,
                pauseScreen: { ...p.pauseScreen, footerNote: e.target.value },
              }))
            }
            placeholder="Message en pied de carte"
            className="sm:col-span-2 px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-xs text-white"
          />
        </div>
      </div>
    </div>
  );
};
