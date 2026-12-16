import React, { useState } from 'react';
import { ArrowUpDown, Plus, Trash2 } from 'lucide-react';
import { BroadcastState, StandingRow } from '../../types/broadcast';

interface StandingsTickerTabProps {
  state: BroadcastState;
  updateState: (updater: (prev: BroadcastState) => BroadcastState) => void;
}

export const StandingsTickerTab: React.FC<StandingsTickerTabProps> = ({
  state,
  updateState,
}) => {
  const [newTickerMsg, setNewTickerMsg] = useState('');

  const updateRow = (id: string, patch: Partial<StandingRow>) => {
    updateState((prev) => ({
      ...prev,
      standings: prev.standings.map((r) =>
        r.id === id ? { ...r, ...patch } : r
      ),
    }));
  };

  const handleSortStandings = () => {
    updateState((prev) => {
      const sorted = [...prev.standings]
        .sort((a, b) => b.points - a.points || b.goalDiff - a.goalDiff)
        .map((r, i) => ({ ...r, position: i + 1 }));
      return { ...prev, standings: sorted };
    });
  };

  const handleAddRow = () => {
    const pos = state.standings.length + 1;
    const row: StandingRow = {
      id: `st-${Date.now()}`,
      position: pos,
      teamName: 'Nouvelle Équipe',
      teamCode: 'EQP',
      teamColor: '#14833B',
      played: 0,
      won: 0,
      drawn: 0,
      lost: 0,
      goalDiff: 0,
      points: 0,
    };
    updateState((prev) => ({
      ...prev,
      standings: [...prev.standings, row],
    }));
  };

  const handleAddTicker = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTickerMsg.trim()) return;
    updateState((prev) => ({
      ...prev,
      tickerMessages: [...prev.tickerMessages, newTickerMsg.trim()],
    }));
    setNewTickerMsg('');
  };

  return (
    <div className="space-y-5">
      {/* Standings Editor */}
      <div className="p-4 rounded-xl bg-slate-900/90 border border-slate-800 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-bold text-white">Éditeur de Classement</h3>
            <p className="text-xs text-slate-400">
              Modifiable à la main ou rempli automatiquement via Sync API Live
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleSortStandings}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-slate-200 whitespace-nowrap"
            >
              <ArrowUpDown className="w-3.5 h-3.5" /> Trier par Pts
            </button>
            <button
              type="button"
              onClick={() =>
                updateState((p) => ({
                  ...p,
                  modules: {
                    ...p.modules,
                    standings: {
                      ...p.modules.standings,
                      visible: !p.modules.standings.visible,
                    },
                  },
                }))
              }
              className={`px-3 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap ${
                state.modules.standings.visible
                  ? 'bg-[#F59E0B] text-[#0F172A]'
                  : 'bg-slate-800 text-slate-200 hover:bg-slate-700'
              }`}
            >
              {state.modules.standings.visible ? 'Masquer' : 'Afficher'}
            </button>
          </div>
        </div>

        <input
          type="text"
          value={state.standingsTitle}
          onChange={(e) =>
            updateState((p) => ({ ...p, standingsTitle: e.target.value }))
          }
          placeholder="Titre du classement"
          className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-xs font-bold text-white focus:outline-none focus:border-[#F59E0B]"
        />

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="text-[11px] text-slate-400 border-b border-slate-800">
                <th className="py-1.5 pr-2">#</th>
                <th className="py-1.5 px-1">Couleur</th>
                <th className="py-1.5 px-1">Équipe</th>
                <th className="py-1.5 px-1 text-center">MJ</th>
                <th className="py-1.5 px-1 text-center">G</th>
                <th className="py-1.5 px-1 text-center">N</th>
                <th className="py-1.5 px-1 text-center">P</th>
                <th className="py-1.5 px-1 text-center">Diff</th>
                <th className="py-1.5 px-1 text-center text-[#F59E0B]">Pts</th>
                <th className="py-1.5 pl-1 w-8"></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/80">
              {state.standings.map((row) => (
                <tr key={row.id}>
                  <td className="py-1.5 pr-2 font-clock font-bold text-slate-400">
                    {row.position}
                  </td>
                  <td className="py-1.5 px-1">
                    <input
                      type="color"
                      value={row.teamColor}
                      onChange={(e) =>
                        updateRow(row.id, { teamColor: e.target.value })
                      }
                      className="w-7 h-7 rounded bg-transparent border border-slate-700 cursor-pointer"
                    />
                  </td>
                  <td className="py-1.5 px-1 min-w-[140px]">
                    <input
                      type="text"
                      value={row.teamName}
                      onChange={(e) =>
                        updateRow(row.id, { teamName: e.target.value })
                      }
                      className="w-full px-2 py-1 rounded bg-slate-950 border border-slate-700 text-xs font-semibold text-white"
                    />
                  </td>
                  {(
                    [
                      ['played', row.played],
                      ['won', row.won],
                      ['drawn', row.drawn],
                      ['lost', row.lost],
                      ['goalDiff', row.goalDiff],
                      ['points', row.points],
                    ] as const
                  ).map(([field, val]) => (
                    <td key={field} className="py-1.5 px-1">
                      <input
                        type="number"
                        value={val}
                        onChange={(e) =>
                          updateRow(row.id, {
                            [field]: parseInt(e.target.value, 10) || 0,
                          })
                        }
                        className={`w-12 px-1 py-1 rounded bg-slate-950 border border-slate-700 text-xs font-clock text-center ${
                          field === 'points'
                            ? 'text-[#F59E0B] font-bold'
                            : 'text-white'
                        }`}
                      />
                    </td>
                  ))}
                  <td className="py-1.5 pl-1 text-right">
                    <button
                      type="button"
                      onClick={() =>
                        updateState((p) => ({
                          ...p,
                          standings: p.standings
                            .filter((r) => r.id !== row.id)
                            .map((r, i) => ({ ...r, position: i + 1 })),
                        }))
                      }
                      className="p-1 text-slate-500 hover:text-red-400"
                      aria-label="Supprimer ligne"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <button
          type="button"
          onClick={handleAddRow}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-white"
        >
          <Plus className="w-3.5 h-3.5" /> Ajouter une équipe au classement
        </button>
      </div>

      {/* Ticker Editor */}
      <div className="p-4 rounded-xl bg-slate-900/90 border border-slate-800 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-bold text-white">
              Bandeau d&apos;actualité défilant (Ticker)
            </h3>
            <p className="text-xs text-slate-400">
              Messages diffusés en boucle en bas de l&apos;écran
            </p>
          </div>
          <button
            type="button"
            onClick={() =>
              updateState((p) => ({
                ...p,
                modules: {
                  ...p.modules,
                  ticker: {
                    ...p.modules.ticker,
                    visible: !p.modules.ticker.visible,
                  },
                },
              }))
            }
            className={`px-3 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap ${
              state.modules.ticker.visible
                ? 'bg-[#F59E0B] text-[#0F172A]'
                : 'bg-slate-800 text-slate-200 hover:bg-slate-700'
            }`}
          >
            {state.modules.ticker.visible ? 'Masquer' : 'Afficher'}
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-semibold text-slate-400 mb-1">
              Étiquette de gauche
            </label>
            <input
              type="text"
              value={state.tickerLabel}
              onChange={(e) =>
                updateState((p) => ({ ...p, tickerLabel: e.target.value }))
              }
              className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-xs font-bold text-white"
            />
          </div>
          <div>
            <div className="flex justify-between text-xs mb-1">
              <span className="font-semibold text-slate-400">
                Durée d&apos;un cycle (vitesse)
              </span>
              <span className="font-clock text-[#F59E0B] font-bold">
                {state.tickerSpeed}s
              </span>
            </div>
            <input
              type="range"
              min={12}
              max={60}
              value={state.tickerSpeed}
              onChange={(e) =>
                updateState((p) => ({
                  ...p,
                  tickerSpeed: Number(e.target.value),
                }))
              }
              className="w-full accent-[#F59E0B] mt-1.5"
            />
          </div>
        </div>

        <div className="space-y-2">
          {state.tickerMessages.map((msg, idx) => (
            <div key={idx} className="flex items-center gap-2">
              <span className="font-clock text-[11px] text-slate-500 w-5">
                {idx + 1}.
              </span>
              <input
                type="text"
                value={msg}
                onChange={(e) =>
                  updateState((p) => ({
                    ...p,
                    tickerMessages: p.tickerMessages.map((m, i) =>
                      i === idx ? e.target.value : m
                    ),
                  }))
                }
                className="flex-1 px-3 py-1.5 rounded-lg bg-slate-950 border border-slate-700 text-xs text-white"
              />
              <button
                type="button"
                onClick={() =>
                  updateState((p) => ({
                    ...p,
                    tickerMessages: p.tickerMessages.filter((_, i) => i !== idx),
                  }))
                }
                className="p-1.5 text-slate-500 hover:text-red-400"
                aria-label="Supprimer ce message"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}
        </div>

        <form onSubmit={handleAddTicker} className="flex items-center gap-2">
          <input
            type="text"
            value={newTickerMsg}
            onChange={(e) => setNewTickerMsg(e.target.value)}
            placeholder="Ajouter un message flash au bandeau..."
            className="flex-1 px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-xs text-white placeholder:text-slate-500"
          />
          <button
            type="submit"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#064E3B] hover:bg-emerald-800 text-xs font-bold text-white whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5" /> Ajouter
          </button>
        </form>
      </div>
    </div>
  );
};
