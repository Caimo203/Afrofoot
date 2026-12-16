import React, { useMemo, useState } from 'react';
import { Pencil, Plus, Search, X } from 'lucide-react';
import { BUILTIN_TEAMS, CATEGORY_LABELS } from '../../data/teams';
import { TeamCategory, TeamProfile } from '../../types/broadcast';
import { TeamEmblem } from '../common/TeamEmblem';

interface TeamSelectorModalProps {
  open: boolean;
  side: 'home' | 'away';
  currentTeam: TeamProfile;
  customTeams: TeamProfile[];
  onClose: () => void;
  onSelectTeam: (team: TeamProfile, loadDefaultLineup: boolean) => void;
  onSaveCustomTeam: (team: TeamProfile, applyToCurrentSide: boolean) => void;
}

export const TeamSelectorModal: React.FC<TeamSelectorModalProps> = ({
  open,
  side,
  currentTeam,
  customTeams,
  onClose,
  onSelectTeam,
  onSaveCustomTeam,
}) => {
  const [mode, setMode] = useState<'browse' | 'edit'>('browse');
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<'all' | TeamCategory>('all');
  const [loadLineupOnPick, setLoadLineupOnPick] = useState(true);

  const [draft, setDraft] = useState<TeamProfile>(currentTeam);

  const allTeams = useMemo(
    () => [...customTeams, ...BUILTIN_TEAMS],
    [customTeams]
  );

  const filteredByCategory = useMemo(() => {
    const q = search.trim().toLowerCase();
    const matching = allTeams.filter((t) => {
      if (categoryFilter !== 'all' && t.category !== categoryFilter) return false;
      if (!q) return true;
      return (
        t.name.toLowerCase().includes(q) || t.code.toLowerCase().includes(q)
      );
    });

    const groups: Record<TeamCategory, TeamProfile[]> = {
      africa: [],
      world: [],
      clubs: [],
      custom: [],
    };
    matching.forEach((t) => groups[t.category].push(t));
    return groups;
  }, [allTeams, search, categoryFilter]);

  if (!open) return null;

  const openEditorFor = (team: TeamProfile, isNew: boolean) => {
    setDraft(
      isNew
        ? {
            id: `custom-${Date.now()}`,
            name: '',
            code: '',
            category: 'custom',
            primaryColor: '#064E3B',
            secondaryColor: '#F59E0B',
            textColor: '#FFFFFF',
            flagStyle: 'club-solid',
            logoUrl: '',
            coach: '',
          }
        : { ...team }
    );
    setMode('edit');
  };

  const handleSaveDraft = (e: React.FormEvent) => {
    e.preventDefault();
    if (!draft.name.trim()) return;
    const normalized: TeamProfile = {
      ...draft,
      name: draft.name.trim(),
      code: (draft.code.trim() || draft.name.trim().slice(0, 3)).toUpperCase().slice(0, 3),
      logoUrl: draft.logoUrl?.trim() || undefined,
    };
    onSaveCustomTeam(normalized, true);
    setMode('browse');
    onClose();
  };

  const orderedCategories: TeamCategory[] = ['custom', 'africa', 'world', 'clubs'];

  return (
    <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="w-full max-w-3xl max-h-[86vh] flex flex-col bg-[#0F172A] border border-slate-700 rounded-xl overflow-hidden shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-3.5 bg-[#064E3B] border-b border-[#F59E0B]/30">
          <div>
            <h2 className="font-broadcast text-2xl font-black uppercase tracking-wide text-white leading-none">
              {mode === 'browse'
                ? `Choisir l'équipe ${side === 'home' ? 'Domicile' : 'Extérieur'}`
                : "Créer / Modifier l'équipe"}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-200 hover:bg-black/30 transition-colors"
            aria-label="Fermer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Mode Switcher */}
        <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-3 border-b border-slate-800 bg-slate-900/70">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setMode('browse')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                mode === 'browse'
                  ? 'bg-[#F59E0B] text-[#0F172A]'
                  : 'bg-slate-800 text-slate-300 hover:text-white'
              }`}
            >
              Base d&apos;équipes (41+)
            </button>
            <button
              type="button"
              onClick={() => openEditorFor(currentTeam, false)}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                mode === 'edit' && draft.id === currentTeam.id
                  ? 'bg-[#F59E0B] text-[#0F172A]'
                  : 'bg-slate-800 text-slate-300 hover:text-white'
              }`}
            >
              <Pencil className="w-3.5 h-3.5" />
              Modifier {currentTeam.code}
            </button>
            <button
              type="button"
              onClick={() => openEditorFor(currentTeam, true)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-[#064E3B] text-white hover:bg-emerald-800 transition-colors whitespace-nowrap shrink-0"
            >
              <Plus className="w-3.5 h-3.5" />
              Nouvelle équipe
            </button>
          </div>

          {mode === 'browse' && (
            <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={loadLineupOnPick}
                onChange={(e) => setLoadLineupOnPick(e.target.checked)}
                className="accent-[#F59E0B] w-3.5 h-3.5"
              />
              Charger la compo associée
            </label>
          )}
        </div>

        {mode === 'browse' ? (
          <div className="flex-1 overflow-hidden flex flex-col">
            {/* Search & Category Tabs */}
            <div className="px-5 py-3 space-y-2.5 border-b border-slate-800">
              <div className="relative">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Rechercher un pays, un club ou un code (ex: Mali, PSG, MAR)..."
                  className="w-full pl-9 pr-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-[#F59E0B]"
                />
              </div>
              <div className="flex flex-wrap gap-1.5">
                {(
                  [
                    ['all', 'Toutes'],
                    ['africa', 'Sélections Africaines'],
                    ['world', 'Europe & Monde'],
                    ['clubs', 'Grands Clubs'],
                    ['custom', 'Personnalisées'],
                  ] as const
                ).map(([key, label]) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setCategoryFilter(key)}
                    className={`px-3 py-1 rounded-md text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                      categoryFilter === key
                        ? 'bg-[#064E3B] text-[#FDE68A] border border-[#F59E0B]/50'
                        : 'bg-slate-800/80 text-slate-300 hover:bg-slate-800'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            {/* Teams Grid */}
            <div className="flex-1 overflow-y-auto p-5 space-y-5">
              {orderedCategories.map((cat) => {
                const list = filteredByCategory[cat];
                if (list.length === 0) return null;
                return (
                  <div key={cat}>
                    <h3 className="text-xs font-bold uppercase tracking-wider text-[#F59E0B] mb-2.5">
                      {CATEGORY_LABELS[cat]} ({list.length})
                    </h3>
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                      {list.map((team) => {
                        const isSelected = team.id === currentTeam.id;
                        return (
                          <button
                            key={team.id}
                            type="button"
                            onClick={() => {
                              onSelectTeam(team, loadLineupOnPick);
                              onClose();
                            }}
                            className={`flex items-center gap-2.5 p-2.5 rounded-lg border text-left transition-colors ${
                              isSelected
                                ? 'bg-[#064E3B]/60 border-[#F59E0B] text-white'
                                : 'bg-slate-900/90 border-slate-800 hover:border-slate-600 text-slate-100'
                            }`}
                          >
                            <TeamEmblem team={team} size={32} />
                            <div className="min-w-0 flex-1">
                              <div className="text-sm font-bold truncate leading-tight">
                                {team.name}
                              </div>
                              <div className="text-[11px] font-clock text-slate-400">
                                {team.code}
                              </div>
                            </div>
                            <span
                              className="w-2.5 h-6 rounded-xs shrink-0"
                              style={{ backgroundColor: team.primaryColor }}
                            />
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        ) : (
          <form onSubmit={handleSaveDraft} className="p-5 space-y-4 overflow-y-auto">
            <div className="flex items-center gap-4 p-3.5 rounded-lg bg-slate-900 border border-slate-800">
              <TeamEmblem team={draft} size={52} />
              <div>
                <div className="font-broadcast text-2xl font-black uppercase text-white leading-none">
                  {draft.name || 'Nom de l’équipe'}
                </div>
                <div className="text-xs text-slate-400 mt-1">
                  Code : {draft.code || 'EQP'} · Aperçu en direct
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-slate-300 mb-1">
                  Nom complet
                </label>
                <input
                  type="text"
                  required
                  value={draft.name}
                  onChange={(e) => setDraft({ ...draft, name: e.target.value })}
                  placeholder="ex: Olympique de Marseille"
                  className="w-full px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-sm text-white focus:outline-none focus:border-[#F59E0B]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">
                  Code (3 lettres)
                </label>
                <input
                  type="text"
                  maxLength={3}
                  required
                  value={draft.code}
                  onChange={(e) =>
                    setDraft({ ...draft, code: e.target.value.toUpperCase() })
                  }
                  placeholder="OM"
                  className="w-full px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-sm font-clock uppercase text-white focus:outline-none focus:border-[#F59E0B]"
                />
              </div>
            </div>

            <div className="grid grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">
                  Couleur principale
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type="color"
                    value={draft.primaryColor}
                    onChange={(e) =>
                      setDraft({ ...draft, primaryColor: e.target.value })
                    }
                    className="w-10 h-9 rounded bg-transparent border border-slate-700 cursor-pointer"
                  />
                  <span className="font-clock text-xs text-slate-400">
                    {draft.primaryColor}
                  </span>
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">
                  Couleur secondaire
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type="color"
                    value={draft.secondaryColor}
                    onChange={(e) =>
                      setDraft({ ...draft, secondaryColor: e.target.value })
                    }
                    className="w-10 h-9 rounded bg-transparent border border-slate-700 cursor-pointer"
                  />
                  <span className="font-clock text-xs text-slate-400">
                    {draft.secondaryColor}
                  </span>
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">
                  Texte maillot
                </label>
                <select
                  value={draft.textColor}
                  onChange={(e) =>
                    setDraft({ ...draft, textColor: e.target.value })
                  }
                  className="w-full px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-sm text-white"
                >
                  <option value="#FFFFFF">Blanc</option>
                  <option value="#0F172A">Noir</option>
                  <option value="#F59E0B">Or</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">
                  URL du Logo (PNG / SVG, optionnel)
                </label>
                <input
                  type="url"
                  value={draft.logoUrl || ''}
                  onChange={(e) => setDraft({ ...draft, logoUrl: e.target.value })}
                  placeholder="https://..."
                  className="w-full px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-sm text-white focus:outline-none focus:border-[#F59E0B]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">
                  Entraîneur
                </label>
                <input
                  type="text"
                  value={draft.coach || ''}
                  onChange={(e) => setDraft({ ...draft, coach: e.target.value })}
                  placeholder="Nom de l'entraîneur"
                  className="w-full px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-sm text-white focus:outline-none focus:border-[#F59E0B]"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-slate-800">
              <button
                type="button"
                onClick={() => setMode('browse')}
                className="px-4 py-2 rounded-lg text-xs font-semibold bg-slate-800 text-slate-200 hover:bg-slate-700"
              >
                Annuler
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-lg text-xs font-bold bg-[#F59E0B] text-[#0F172A] hover:bg-amber-400"
              >
                Enregistrer et appliquer
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};
