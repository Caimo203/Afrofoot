import React, { useState } from 'react';
import {
  ArrowUpDown,
  Globe,
  Plus,
  RefreshCw,
  Trash2,
  Unlink,
} from 'lucide-react';
import {
  ESPN_STANDINGS_PRESETS,
  StandingsGroupResult,
} from '../../services/sportsApi';
import { BroadcastState, StandingRow } from '../../types/broadcast';

interface StandingsTickerTabProps {
  state: BroadcastState;
  updateState: (updater: (prev: BroadcastState) => BroadcastState) => void;
  onSyncMainStandings: (
    leagueSlug?: string,
    groupIndex?: number,
    maxRows?: number
  ) => Promise<StandingsGroupResult[]>;
  isSyncingStandings: boolean;
}

const MAX_ROWS_OPTIONS: { value: number; label: string }[] = [
  { value: 4, label: 'Top 4' },
  { value: 6, label: 'Top 6' },
  { value: 8, label: 'Top 8' },
  { value: 10, label: 'Top 10' },
  { value: 12, label: 'Top 12' },
  { value: 0, label: 'Toutes' },
];

export const StandingsTickerTab: React.FC<StandingsTickerTabProps> = ({
  state,
  updateState,
  onSyncMainStandings,
  isSyncingStandings,
}) => {
  const [newTickerMsg, setNewTickerMsg] = useState('');
  const [availableGroups, setAvailableGroups] = useState<
    StandingsGroupResult[]
  >([]);
  const [loadingSlug, setLoadingSlug] = useState<string | null>(null);
  const [statusFeedback, setStatusFeedback] = useState<string | null>(null);

  const activeLeagueSlug = state.standingsLeagueSlug;
  const activeGroupIndex = state.standingsGroupIndex ?? 0;
  const activeMaxRows = state.standingsMaxRows ?? 8;

  const handleLoadChampionship = async (
    slug: string,
    groupIdx = 0,
    maxRows = activeMaxRows
  ) => {
    setLoadingSlug(slug);
    setStatusFeedback(null);
    try {
      const groups = await onSyncMainStandings(slug, groupIdx, maxRows);
      setAvailableGroups(groups);
      const preset = ESPN_STANDINGS_PRESETS.find((p) => p.slug === slug);
      if (groups.length > 0) {
        setStatusFeedback(
          `Classement « ${preset?.shortLabel || slug} » chargé et synchronisé automatiquement en temps réel (30s) !`
        );
      } else {
        setStatusFeedback(
          `Aucun classement actif actuellement pour « ${preset?.shortLabel || slug} » (hors saison ou non publié).`
        );
      }
    } catch {
      setStatusFeedback(
        'Impossible de charger ce classement pour le moment. Réessayez dans un instant.'
      );
    } finally {
      setLoadingSlug(null);
    }
  };

  const handleChangeMaxRows = async (nextMax: number) => {
    updateState((prev) => ({
      ...prev,
      standingsMaxRows: nextMax,
    }));
    if (activeLeagueSlug) {
      await handleLoadChampionship(activeLeagueSlug, activeGroupIndex, nextMax);
    }
  };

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

  const lastSyncStr = state.standingsLastSyncedAt
    ? new Date(state.standingsLastSyncedAt).toLocaleTimeString('fr-FR', {
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
      })
    : null;

  return (
    <div className="space-y-5">
      {/* Live Ready-Made Championship Standings Presets */}
      <div className="p-4 rounded-xl bg-slate-900/90 border border-slate-800 space-y-3.5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <Globe className="w-4 h-4 text-[#F59E0B]" />
              <h3 className="text-sm font-bold text-white">
                Classements Prêts en Direct (Synchronisation Temps Réel)
              </h3>
            </div>
            <p className="text-xs text-slate-400 mt-0.5">
              Cliquez sur un championnat pour charger instantanément son classement officiel avec logos et mise à jour automatique en direct.
            </p>
          </div>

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
            className={`px-3 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap shrink-0 ${
              state.modules.standings.visible
                ? 'bg-[#F59E0B] text-[#0F172A]'
                : 'bg-slate-800 text-slate-200 hover:bg-slate-700'
            }`}
          >
            {state.modules.standings.visible
              ? 'Masquer le Classement'
              : 'Afficher le Classement'}
          </button>
        </div>

        {/* 1-Click Championship Grid */}
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-1.5">
          {ESPN_STANDINGS_PRESETS.map((league) => {
            const isActive = activeLeagueSlug === league.slug;
            const isBusy = loadingSlug === league.slug;
            return (
              <button
                key={league.slug}
                type="button"
                disabled={Boolean(loadingSlug) || isSyncingStandings}
                onClick={() => void handleLoadChampionship(league.slug, 0)}
                className={`px-2.5 py-2 rounded-lg text-xs font-bold border transition-colors text-center truncate disabled:opacity-60 ${
                  isActive
                    ? 'bg-[#064E3B] border-[#F59E0B] text-[#FDE68A]'
                    : 'bg-slate-950 border-slate-800 text-slate-200 hover:bg-slate-800 hover:border-slate-700'
                }`}
                title={league.label}
              >
                {isBusy ? 'Chargement...' : league.shortLabel}
              </button>
            );
          })}
        </div>

        {/* Multi-Group Switcher (automatically shown for CAN / Group Stage competitions) */}
        {availableGroups.length > 1 && activeLeagueSlug && (
          <div className="flex flex-wrap items-center gap-1.5 pt-1">
            <span className="text-[11px] font-bold text-slate-400 mr-1">
              Groupe :
            </span>
            {availableGroups.map((g) => (
              <button
                key={g.index}
                type="button"
                disabled={isSyncingStandings}
                onClick={() =>
                  void handleLoadChampionship(activeLeagueSlug, g.index)
                }
                className={`px-2.5 py-1 rounded text-[11px] font-bold transition-colors ${
                  activeGroupIndex === g.index
                    ? 'bg-[#F59E0B] text-[#0F172A]'
                    : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                }`}
              >
                {g.name}
              </button>
            ))}
          </div>
        )}

        {/* Sync Controls + Display Row Count */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-800">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[11px] font-semibold text-slate-400">
              Afficher sur l’overlay :
            </span>
            <div className="inline-flex flex-wrap items-center gap-1">
              {MAX_ROWS_OPTIONS.map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => void handleChangeMaxRows(opt.value)}
                  className={`px-2 py-1 rounded text-[11px] font-bold transition-colors ${
                    activeMaxRows === opt.value
                      ? 'bg-[#064E3B] text-[#FDE68A] border border-[#F59E0B]/50'
                      : 'bg-slate-950 text-slate-400 border border-slate-800 hover:text-white'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {activeLeagueSlug && (
            <div className="flex flex-wrap items-center gap-2">
              <label className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-200 cursor-pointer">
                <input
                  type="checkbox"
                  checked={Boolean(state.standingsAutoSync)}
                  onChange={(e) =>
                    updateState((p) => ({
                      ...p,
                      standingsAutoSync: e.target.checked,
                    }))
                  }
                  className="accent-[#F59E0B]"
                />
                Sync Auto (30s)
              </label>

              <button
                type="button"
                disabled={isSyncingStandings}
                onClick={() =>
                  void handleLoadChampionship(
                    activeLeagueSlug,
                    activeGroupIndex,
                    activeMaxRows
                  )
                }
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-bold text-white disabled:opacity-50"
              >
                <RefreshCw
                  className={`w-3.5 h-3.5 ${
                    isSyncingStandings ? 'animate-spin' : ''
                  }`}
                />
                Actualiser
              </button>

              <button
                type="button"
                onClick={() => {
                  setAvailableGroups([]);
                  setStatusFeedback(null);
                  updateState((p) => ({
                    ...p,
                    standingsLeagueSlug: undefined,
                    standingsAutoSync: false,
                  }));
                }}
                className="inline-flex items-center gap-1 px-2 py-1.5 rounded-lg bg-slate-800 hover:bg-red-950/70 text-[11px] font-semibold text-slate-300 hover:text-red-200"
                title="Passer en mode 100 % manuel"
              >
                <Unlink className="w-3 h-3" /> Manuel
              </button>
            </div>
          )}
        </div>

        {(statusFeedback || (activeLeagueSlug && lastSyncStr)) && (
          <div className="p-2.5 rounded-lg bg-[#064E3B]/35 border border-[#F59E0B]/40 text-xs text-[#FDE68A] flex flex-wrap items-center justify-between gap-2">
            <span>
              {statusFeedback ||
                `Synchronisé avec ${
                  ESPN_STANDINGS_PRESETS.find(
                    (p) => p.slug === activeLeagueSlug
                  )?.label || activeLeagueSlug
                }`}
            </span>
            {lastSyncStr && (
              <span className="font-clock text-[11px] text-emerald-300 shrink-0">
                Dernière sync : {lastSyncStr}
              </span>
            )}
          </div>
        )}
      </div>

      {/* Manual Standings Table Editor */}
      <div className="p-4 rounded-xl bg-slate-900/90 border border-slate-800 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-bold text-white">
              Éditeur Manuel du Classement ({state.standings.length} équipes)
            </h3>
            <p className="text-xs text-slate-400">
              Modifiable librement à la main à tout moment même après import en direct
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
                    <div className="flex items-center gap-1.5">
                      {row.logoUrl && (
                        <img
                          src={row.logoUrl}
                          alt=""
                          className="w-4 h-4 object-contain shrink-0"
                        />
                      )}
                      <input
                        type="text"
                        value={row.teamName}
                        onChange={(e) =>
                          updateRow(row.id, { teamName: e.target.value })
                        }
                        className="w-full px-2 py-1 rounded bg-slate-950 border border-slate-700 text-xs font-semibold text-white"
                      />
                    </div>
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
