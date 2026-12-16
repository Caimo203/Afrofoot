import React, { useState } from 'react';
import { ArrowDownUp, Plus, RotateCcw, Trash2 } from 'lucide-react';
import { FORMATION_LIST, FORMATIONS } from '../../data/formations';
import { createDefaultLineupForTeam } from '../../data/teams';
import {
  BroadcastAlert,
  BroadcastState,
  FormationName,
  Player,
} from '../../types/broadcast';
import { getCurrentMinuteString } from '../../hooks/useBroadcastSync';

interface LineupsTabProps {
  state: BroadcastState;
  updateState: (updater: (prev: BroadcastState) => BroadcastState) => void;
  triggerAlert: (
    alert: Omit<BroadcastAlert, 'id' | 'createdAt' | 'durationMs'>
  ) => void;
}

export const LineupsTab: React.FC<LineupsTabProps> = ({
  state,
  updateState,
  triggerAlert,
}) => {
  const [activeSide, setActiveSide] = useState<'home' | 'away'>('home');
  const [subOutId, setSubOutId] = useState('');
  const [subInId, setSubInId] = useState('');
  const [subMinute, setSubMinute] = useState('');
  const [newBenchNum, setNewBenchNum] = useState('22');
  const [newBenchName, setNewBenchName] = useState('');

  const team = activeSide === 'home' ? state.homeTeam : state.awayTeam;
  const lineup = activeSide === 'home' ? state.lineups.home : state.lineups.away;
  const slots = FORMATIONS[lineup.formation] || FORMATIONS['4-3-3'];

  const updateLineup = (updater: (l: typeof lineup) => typeof lineup) => {
    updateState((prev) => ({
      ...prev,
      lineups: {
        ...prev.lineups,
        [activeSide]: updater(prev.lineups[activeSide]),
      },
    }));
  };

  const handlePerformSubstitution = (e: React.FormEvent) => {
    e.preventDefault();
    const outIdx = lineup.starters.findIndex((p) => p.id === subOutId);
    const inIdx = lineup.bench.findIndex((p) => p.id === subInId);
    if (outIdx === -1 || inIdx === -1) return;

    const minRaw = subMinute.trim() || getCurrentMinuteString(state);
    const minute = minRaw.endsWith("'") ? minRaw : `${minRaw}'`;
    const outgoing = lineup.starters[outIdx];
    const incoming = lineup.bench[inIdx];

    updateLineup((prevLineup) => {
      const nextStarters = [...prevLineup.starters];
      const nextBench = [...prevLineup.bench];
      nextStarters[outIdx] = {
        ...incoming,
        subbedInMinute: minute,
        subbedOutMinute: undefined,
      };
      nextBench[inIdx] = {
        ...outgoing,
        subbedOutMinute: minute,
      };
      return {
        ...prevLineup,
        starters: nextStarters,
        bench: nextBench,
      };
    });

    triggerAlert({
      type: 'SUBSTITUTION',
      team: activeSide,
      title: 'REMPLACEMENT',
      playerOut: `${outgoing.number} · ${outgoing.name}`,
      playerIn: `${incoming.number} · ${incoming.name}`,
      minute,
      accentColor: team.primaryColor,
      secondaryColor: team.secondaryColor,
    });

    setSubOutId('');
    setSubInId('');
    setSubMinute('');
  };

  const updatePlayer = (
    listType: 'starters' | 'bench',
    playerId: string,
    patch: Partial<Player>
  ) => {
    updateLineup((prev) => ({
      ...prev,
      [listType]: prev[listType].map((p) =>
        p.id === playerId ? { ...p, ...patch } : p
      ),
    }));
  };

  const handleAddBenchPlayer = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newBenchName.trim()) return;
    const p: Player = {
      id: `bench-${Date.now()}`,
      number: parseInt(newBenchNum, 10) || 22,
      name: newBenchName.trim(),
      role: 'MID',
      goals: 0,
      yellowCards: 0,
      redCard: false,
    };
    updateLineup((prev) => ({
      ...prev,
      bench: [...prev.bench, p],
    }));
    setNewBenchName('');
  };

  return (
    <div className="space-y-5">
      {/* Visibility + Side Switcher */}
      <div className="p-4 rounded-xl bg-slate-900/90 border border-slate-800 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setActiveSide('home');
                setSubOutId('');
                setSubInId('');
              }}
              className={`px-3.5 py-2 rounded-lg text-xs font-bold transition-colors whitespace-nowrap shrink-0 ${
                activeSide === 'home'
                  ? 'bg-[#064E3B] text-[#FDE68A] border border-[#F59E0B]/50'
                  : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
              }`}
            >
              Éditer : {state.homeTeam.name}
            </button>
            <button
              type="button"
              onClick={() => {
                setActiveSide('away');
                setSubOutId('');
                setSubInId('');
              }}
              className={`px-3.5 py-2 rounded-lg text-xs font-bold transition-colors whitespace-nowrap shrink-0 ${
                activeSide === 'away'
                  ? 'bg-[#064E3B] text-[#FDE68A] border border-[#F59E0B]/50'
                  : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
              }`}
            >
              Éditer : {state.awayTeam.name}
            </button>
          </div>

          <button
            type="button"
            onClick={() =>
              updateState((prev) => ({
                ...prev,
                modules: {
                  ...prev.modules,
                  lineups: {
                    ...prev.modules.lineups,
                    visible: !prev.modules.lineups.visible,
                  },
                },
              }))
            }
            className={`px-3.5 py-2 rounded-lg text-xs font-bold transition-colors whitespace-nowrap shrink-0 ${
              state.modules.lineups.visible
                ? 'bg-[#F59E0B] text-[#0F172A]'
                : 'bg-slate-800 text-slate-200 hover:bg-slate-700'
            }`}
          >
            {state.modules.lineups.visible
              ? 'Masquer sur l’Overlay'
              : 'Afficher sur l’Overlay'}
          </button>
        </div>

        {/* Single-Team Auto-Switch Controls (Landscape & Portrait) */}
        <div className="pt-3 border-t border-slate-800 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-semibold text-slate-400">
              Affichage Overlay (1 équipe à la fois) :
            </span>
            <button
              type="button"
              onClick={() =>
                updateState((p) => ({
                  ...p,
                  lineups: {
                    ...p.lineups,
                    autoSwitchEnabled: !(p.lineups.autoSwitchEnabled ?? true),
                  },
                }))
              }
              className={`px-3 py-1.5 rounded-md text-xs font-bold transition-colors whitespace-nowrap ${
                state.lineups.autoSwitchEnabled ?? true
                  ? 'bg-[#064E3B] text-[#FDE68A] border border-[#F59E0B]/50'
                  : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
              }`}
            >
              {state.lineups.autoSwitchEnabled ?? true
                ? 'Rotation auto : ACTIVE'
                : 'Rotation auto : PAUSE (Fixe)'}
            </button>
          </div>

          {state.lineups.autoSwitchEnabled ?? true ? (
            <div className="flex items-center gap-1.5">
              <span className="text-xs text-slate-400">Durée :</span>
              {[5, 8, 10, 15, 20].map((sec) => (
                <button
                  key={sec}
                  type="button"
                  onClick={() =>
                    updateState((p) => ({
                      ...p,
                      lineups: { ...p.lineups, autoSwitchSeconds: sec },
                    }))
                  }
                  className={`px-2 py-1 rounded text-xs font-clock font-bold transition-colors ${
                    (state.lineups.autoSwitchSeconds || 10) === sec
                      ? 'bg-[#F59E0B] text-[#0F172A]'
                      : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                  }`}
                >
                  {sec}s
                </button>
              ))}
            </div>
          ) : (
            <div className="flex items-center gap-1.5">
              <span className="text-xs text-slate-400">Équipe affichée :</span>
              <button
                type="button"
                onClick={() =>
                  updateState((p) => ({
                    ...p,
                    lineups: { ...p.lineups, portraitTeam: 'home' },
                  }))
                }
                className={`px-2.5 py-1 rounded text-xs font-bold ${
                  state.lineups.portraitTeam === 'home'
                    ? 'bg-[#F59E0B] text-[#0F172A]'
                    : 'bg-slate-800 text-slate-300'
                }`}
              >
                {state.homeTeam.code}
              </button>
              <button
                type="button"
                onClick={() =>
                  updateState((p) => ({
                    ...p,
                    lineups: { ...p.lineups, portraitTeam: 'away' },
                  }))
                }
                className={`px-2.5 py-1 rounded text-xs font-bold ${
                  state.lineups.portraitTeam === 'away'
                    ? 'bg-[#F59E0B] text-[#0F172A]'
                    : 'bg-slate-800 text-slate-300'
                }`}
              >
                {state.awayTeam.code}
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Formation & Coach */}
      <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 p-4 rounded-xl bg-slate-900/90 border border-slate-800 items-end">
        <div className="sm:col-span-5">
          <label className="block text-xs font-semibold text-slate-400 mb-1.5">
            Dispositif tactique
          </label>
          <div className="flex flex-wrap gap-1.5">
            {FORMATION_LIST.map((f: FormationName) => (
              <button
                key={f}
                type="button"
                onClick={() => updateLineup((prev) => ({ ...prev, formation: f }))}
                className={`px-2.5 py-1.5 rounded-md text-xs font-clock font-bold transition-colors ${
                  lineup.formation === f
                    ? 'bg-[#F59E0B] text-[#0F172A]'
                    : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                }`}
              >
                {f}
              </button>
            ))}
          </div>
        </div>

        <div className="sm:col-span-4">
          <label className="block text-xs font-semibold text-slate-400 mb-1">
            Entraîneur
          </label>
          <input
            type="text"
            value={lineup.coach}
            onChange={(e) =>
              updateLineup((prev) => ({ ...prev, coach: e.target.value }))
            }
            className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-xs font-semibold text-white focus:outline-none focus:border-[#F59E0B]"
          />
        </div>

        <div className="sm:col-span-3 flex justify-end">
          <button
            type="button"
            onClick={() =>
              updateLineup(() => createDefaultLineupForTeam(team))
            }
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-slate-200 whitespace-nowrap"
          >
            <RotateCcw className="w-3.5 h-3.5" /> Compo par défaut
          </button>
        </div>
      </div>

      {/* Animated Manual Substitution */}
      <form
        onSubmit={handlePerformSubstitution}
        className="p-4 rounded-xl bg-[#064E3B]/25 border border-[#F59E0B]/40 space-y-3"
      >
        <div className="flex items-center gap-2">
          <ArrowDownUp className="w-4 h-4 text-[#F59E0B]" />
          <h3 className="text-sm font-bold text-white">
            Faire un Remplacement Animé ({team.name})
          </h3>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
          <select
            value={subOutId}
            onChange={(e) => setSubOutId(e.target.value)}
            required
            className="sm:col-span-4 px-2.5 py-2 rounded-lg bg-slate-950 border border-red-500/40 text-xs text-white"
          >
            <option value="">Sortant (Titulaire)...</option>
            {lineup.starters.map((p) => (
              <option key={p.id} value={p.id}>
                #{p.number} {p.name}
              </option>
            ))}
          </select>

          <select
            value={subInId}
            onChange={(e) => setSubInId(e.target.value)}
            required
            className="sm:col-span-4 px-2.5 py-2 rounded-lg bg-slate-950 border border-emerald-500/40 text-xs text-white"
          >
            <option value="">Entrant (Banc)...</option>
            {lineup.bench.map((p) => (
              <option key={p.id} value={p.id}>
                #{p.number} {p.name}
              </option>
            ))}
          </select>

          <input
            type="text"
            value={subMinute}
            onChange={(e) => setSubMinute(e.target.value)}
            placeholder={getCurrentMinuteString(state)}
            className="sm:col-span-2 px-2.5 py-2 rounded-lg bg-slate-950 border border-slate-700 text-xs font-clock text-white placeholder:text-slate-500"
          />

          <button
            type="submit"
            disabled={!subOutId || !subInId}
            className="sm:col-span-2 px-3 py-2 rounded-lg bg-[#F59E0B] hover:bg-amber-400 disabled:opacity-40 text-[#0F172A] text-xs font-extrabold whitespace-nowrap"
          >
            Valider
          </button>
        </div>
      </form>

      {/* 11 Starters Editor */}
      <div className="p-4 rounded-xl bg-slate-900/90 border border-slate-800 space-y-3">
        <h3 className="text-sm font-bold text-white">
          11 Titulaires — {team.name} ({lineup.formation})
        </h3>
        <div className="space-y-1.5">
          {lineup.starters.map((p, idx) => (
            <div
              key={p.id}
              className="grid grid-cols-12 items-center gap-2 p-2 rounded-lg bg-slate-950 border border-slate-800"
            >
              <span className="col-span-1 text-[11px] font-clock font-bold text-[#F59E0B] text-center">
                {slots[idx]?.label || 'J'}
              </span>
              <input
                type="number"
                value={p.number}
                onChange={(e) =>
                  updatePlayer('starters', p.id, {
                    number: parseInt(e.target.value, 10) || 1,
                  })
                }
                className="col-span-2 px-2 py-1 rounded bg-slate-900 border border-slate-700 text-xs font-clock text-center text-white"
              />
              <input
                type="text"
                value={p.name}
                onChange={(e) =>
                  updatePlayer('starters', p.id, { name: e.target.value })
                }
                className="col-span-5 px-2.5 py-1 rounded bg-slate-900 border border-slate-700 text-xs font-semibold text-white"
              />
              <div className="col-span-4 flex items-center justify-end gap-1">
                <button
                  type="button"
                  onClick={() =>
                    updatePlayer('starters', p.id, {
                      goals: (p.goals + 1) % 5,
                    })
                  }
                  className={`px-2 py-1 rounded text-[11px] font-bold ${
                    p.goals > 0
                      ? 'bg-white text-[#0F172A]'
                      : 'bg-slate-800 text-slate-400 hover:text-white'
                  }`}
                  title="Buts (cliquer pour incrémenter)"
                >
                  ⚽{p.goals > 0 ? p.goals : ''}
                </button>
                <button
                  type="button"
                  onClick={() =>
                    updatePlayer('starters', p.id, {
                      yellowCards: p.yellowCards > 0 ? 0 : 1,
                    })
                  }
                  className={`px-2 py-1 rounded text-[11px] font-bold ${
                    p.yellowCards > 0
                      ? 'bg-[#FACC15] text-[#0F172A]'
                      : 'bg-slate-800 text-slate-400 hover:text-white'
                  }`}
                  title="Carton jaune"
                >
                  J
                </button>
                <button
                  type="button"
                  onClick={() =>
                    updatePlayer('starters', p.id, { redCard: !p.redCard })
                  }
                  className={`px-2 py-1 rounded text-[11px] font-bold ${
                    p.redCard
                      ? 'bg-[#DC2626] text-white'
                      : 'bg-slate-800 text-slate-400 hover:text-white'
                  }`}
                  title="Carton rouge"
                >
                  R
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Bench Editor */}
      <div className="p-4 rounded-xl bg-slate-900/90 border border-slate-800 space-y-3">
        <h3 className="text-sm font-bold text-white">Banc des remplaçants</h3>
        <div className="space-y-1.5">
          {lineup.bench.map((p) => (
            <div
              key={p.id}
              className="flex items-center gap-2 p-2 rounded-lg bg-slate-950 border border-slate-800"
            >
              <input
                type="number"
                value={p.number}
                onChange={(e) =>
                  updatePlayer('bench', p.id, {
                    number: parseInt(e.target.value, 10) || 12,
                  })
                }
                className="w-14 px-2 py-1 rounded bg-slate-900 border border-slate-700 text-xs font-clock text-center text-white"
              />
              <input
                type="text"
                value={p.name}
                onChange={(e) =>
                  updatePlayer('bench', p.id, { name: e.target.value })
                }
                className="flex-1 px-2.5 py-1 rounded bg-slate-900 border border-slate-700 text-xs font-semibold text-white"
              />
              {p.subbedOutMinute && (
                <span className="font-clock text-[11px] text-red-400">
                  Sorti {p.subbedOutMinute}
                </span>
              )}
              <button
                type="button"
                onClick={() =>
                  updateLineup((prev) => ({
                    ...prev,
                    bench: prev.bench.filter((x) => x.id !== p.id),
                  }))
                }
                className="p-1 text-slate-500 hover:text-red-400"
                aria-label="Retirer du banc"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}
        </div>

        <form onSubmit={handleAddBenchPlayer} className="flex items-center gap-2">
          <input
            type="number"
            value={newBenchNum}
            onChange={(e) => setNewBenchNum(e.target.value)}
            className="w-16 px-2 py-1.5 rounded-lg bg-slate-950 border border-slate-700 text-xs font-clock text-center text-white"
            placeholder="#"
          />
          <input
            type="text"
            value={newBenchName}
            onChange={(e) => setNewBenchName(e.target.value)}
            placeholder="Ajouter un remplaçant..."
            className="flex-1 px-3 py-1.5 rounded-lg bg-slate-950 border border-slate-700 text-xs text-white placeholder:text-slate-500"
          />
          <button
            type="submit"
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-white whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5" /> Ajouter
          </button>
        </form>
      </div>
    </div>
  );
};
