import React, { useRef, useState } from 'react';
import { Download, FolderOpen, RotateCcw, Save, Trash2, Upload, X } from 'lucide-react';
import {
  createInitialBroadcastState,
  loadSavedProfiles,
  persistSavedProfiles,
} from '../../hooks/useBroadcastSync';
import { BroadcastState, SavedBroadcastProfile } from '../../types/broadcast';

interface ProfilesModalProps {
  open: boolean;
  state: BroadcastState;
  onClose: () => void;
  onLoadState: (next: BroadcastState) => void;
}

export const ProfilesModal: React.FC<ProfilesModalProps> = ({
  open,
  state,
  onClose,
  onLoadState,
}) => {
  const [profiles, setProfiles] = useState<SavedBroadcastProfile[]>(() =>
    loadSavedProfiles()
  );
  const [profileName, setProfileName] = useState(
    `${state.homeTeam.code} vs ${state.awayTeam.code}`
  );
  const [feedback, setFeedback] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  if (!open) return null;

  const handleSaveBrowserProfile = (e: React.FormEvent) => {
    e.preventDefault();
    const label =
      profileName.trim() || `${state.homeTeam.name} vs ${state.awayTeam.name}`;
    const entry: SavedBroadcastProfile = {
      id: `prof-${Date.now()}`,
      name: label,
      savedAt: Date.now(),
      state,
    };
    const next = [entry, ...profiles];
    setProfiles(next);
    persistSavedProfiles(next);
    setFeedback(`Profil « ${label} » enregistré dans le navigateur.`);
  };

  const handleDeleteProfile = (id: string) => {
    const next = profiles.filter((p) => p.id !== id);
    setProfiles(next);
    persistSavedProfiles(next);
  };

  const handleExportJson = () => {
    const blob = new Blob([JSON.stringify(state, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `afrofoot-match-${state.homeTeam.code}-${state.awayTeam.code}.json`;
    a.click();
    URL.revokeObjectURL(url);
    setFeedback('Fichier JSON exporté avec succès.');
  };

  const handleImportJson = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result)) as BroadcastState;
        if (!parsed || !parsed.homeTeam || !parsed.awayTeam) {
          setFeedback('Fichier JSON invalide pour AfroFoot Régie.');
          return;
        }
        onLoadState(parsed);
        setFeedback(`Configuration « ${file.name} » chargée !`);
      } catch {
        setFeedback('Erreur lors de la lecture du fichier JSON.');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="w-full max-w-2xl bg-[#0F172A] border border-slate-700 rounded-xl overflow-hidden shadow-2xl">
        <div className="flex items-center justify-between px-5 py-3.5 bg-[#064E3B] border-b border-[#F59E0B]/30">
          <h2 className="font-broadcast text-2xl font-black uppercase tracking-wide text-white leading-none">
            Sauvegarde &amp; Profils de Match
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-200 hover:bg-black/30"
            aria-label="Fermer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 space-y-5 max-h-[80vh] overflow-y-auto">
          {feedback && (
            <div className="px-3.5 py-2.5 rounded-lg bg-[#064E3B]/40 border border-[#F59E0B]/50 text-xs font-semibold text-[#FDE68A]">
              {feedback}
            </div>
          )}

          {/* Export / Import JSON File */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <button
              type="button"
              onClick={handleExportJson}
              className="inline-flex items-center justify-center gap-2 px-3.5 py-2.5 rounded-lg bg-[#F59E0B] hover:bg-amber-400 text-[#0F172A] text-xs font-extrabold whitespace-nowrap"
            >
              <Download className="w-4 h-4" /> Exporter JSON
            </button>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center justify-center gap-2 px-3.5 py-2.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-white text-xs font-bold whitespace-nowrap"
            >
              <Upload className="w-4 h-4" /> Importer JSON
            </button>
            <button
              type="button"
              onClick={() => {
                onLoadState(createInitialBroadcastState());
                setFeedback('Match réinitialisé aux valeurs par défaut.');
              }}
              className="inline-flex items-center justify-center gap-2 px-3.5 py-2.5 rounded-lg bg-red-950/70 hover:bg-red-900/70 border border-red-500/40 text-red-200 text-xs font-bold whitespace-nowrap"
            >
              <RotateCcw className="w-4 h-4" /> Réinitialiser tout
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept="application/json"
              onChange={handleImportJson}
              className="hidden"
            />
          </div>

          {/* Save Profile to Browser */}
          <form
            onSubmit={handleSaveBrowserProfile}
            className="p-4 rounded-xl bg-slate-900 border border-slate-800 space-y-2.5"
          >
            <label className="block text-xs font-bold text-white">
              Sauvegarder dans le navigateur (localStorage)
            </label>
            <div className="flex items-center gap-2">
              <input
                type="text"
                value={profileName}
                onChange={(e) => setProfileName(e.target.value)}
                placeholder="Ex: CAN Finale Mali - Sénégal"
                className="flex-1 px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-xs text-white focus:outline-none focus:border-[#F59E0B]"
              />
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#064E3B] hover:bg-emerald-800 text-xs font-bold text-white whitespace-nowrap"
              >
                <Save className="w-3.5 h-3.5" /> Sauvegarder
              </button>
            </div>
          </form>

          {/* Saved Profiles List */}
          <div className="space-y-2">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400">
              Profils enregistrés ({profiles.length})
            </h3>
            {profiles.length === 0 ? (
              <div className="p-4 rounded-lg bg-slate-900 border border-slate-800 text-xs text-slate-400 text-center">
                Aucun profil enregistré pour le moment. Votre état actuel est
                automatiquement conservé même après rafraîchissement.
              </div>
            ) : (
              <div className="divide-y divide-slate-800 border border-slate-800 rounded-lg bg-slate-950">
                {profiles.map((p) => (
                  <div
                    key={p.id}
                    className="flex items-center justify-between gap-3 px-3.5 py-2.5"
                  >
                    <div className="min-w-0">
                      <div className="text-sm font-bold text-white truncate">
                        {p.name}
                      </div>
                      <div className="text-[11px] text-slate-400">
                        {p.state.homeTeam.name} {p.state.homeScore}–
                        {p.state.awayScore} {p.state.awayTeam.name} ·{' '}
                        {new Date(p.savedAt).toLocaleString('fr-FR')}
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          onLoadState(p.state);
                          setFeedback(`Profil « ${p.name} » chargé !`);
                        }}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#F59E0B] hover:bg-amber-400 text-[#0F172A] text-xs font-extrabold"
                      >
                        <FolderOpen className="w-3.5 h-3.5" /> Charger
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteProfile(p.id)}
                        className="p-1.5 rounded-lg bg-slate-800 hover:bg-red-900/60 text-slate-400 hover:text-red-200"
                        aria-label="Supprimer profil"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
