import React, { useEffect, useState } from 'react';
import {
  BarChart3,
  Clock,
  Eye,
  EyeOff,
  Plus,
  RefreshCw,
  RotateCcw,
  Share2,
  Trash2,
  Tv,
} from 'lucide-react';
import {
  ApiMatchSummary,
  ESPN_LEAGUE_PRESETS,
  searchEspnMatches,
  summaryToMultiplexItem,
} from '../../services/sportsApi';
import {
  BroadcastState,
  LiveWidgetMode,
  MultiplexMatchItem,
} from '../../types/broadcast';

interface MultiplexWidgetsTabProps {
  state: BroadcastState;
  updateState: (updater: (prev: BroadcastState) => BroadcastState) => void;
  onRefreshMultiplexNow: () => Promise<void>;
  isRefreshingMultiplex: boolean;
}

export const MultiplexWidgetsTab: React.FC<MultiplexWidgetsTabProps> = ({
  state,
  updateState,
  onRefreshMultiplexNow,
  isRefreshingMultiplex,
}) => {
  const todayStr = new Date().toISOString().slice(0, 10);
  const [leagueSlug, setLeagueSlug] = useState('all');
  const [searchTerm, setSearchTerm] = useState('');
  const [loadingMatches, setLoadingMatches] = useState(false);
  const [availableMatches, setAvailableMatches] = useState<ApiMatchSummary[]>([]);
  const [pickerOpen, setPickerOpen] = useState(false);

  // Manual multiplex match form
  const [manualLeague, setManualLeague] = useState('LDC');
  const [manualHome, setManualHome] = useState('');
  const [manualAway, setManualAway] = useState('');
  const [manualScoreH, setManualScoreH] = useState(0);
  const [manualScoreA, setManualScoreA] = useState(0);
  const [manualStatus, setManualStatus] = useState("65'");

  const loadMatches = async (targetLeague = leagueSlug, q = searchTerm) => {
    setLoadingMatches(true);
    try {
      const list = await searchEspnMatches(todayStr, targetLeague, q);
      setAvailableMatches(list);
    } catch {
      setAvailableMatches([]);
    } finally {
      setLoadingMatches(false);
    }
  };

  useEffect(() => {
    if (pickerOpen) {
      void loadMatches(leagueSlug, searchTerm);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pickerOpen, leagueSlug]);

  const multiplexVisible = state.modules.multiplex?.visible ?? false;
  const widgetVisible = state.modules.liveWidget?.visible ?? false;

  const toggleModuleVisible = (id: 'multiplex' | 'liveWidget') => {
    updateState((prev) => ({
      ...prev,
      modules: {
        ...prev.modules,
        [id]: {
          ...prev.modules[id],
          visible: !prev.modules[id].visible,
        },
      },
    }));
  };

  const addApiMatchToMultiplex = (m: ApiMatchSummary) => {
    const item = summaryToMultiplexItem(m);
    updateState((prev) => {
      if (prev.multiplex.matches.some((x) => x.fixtureId === m.id)) {
        return prev;
      }
      return {
        ...prev,
        modules: {
          ...prev.modules,
          multiplex: {
            ...prev.modules.multiplex,
            visible: true,
          },
        },
        multiplex: {
          ...prev.multiplex,
          matches: [...prev.multiplex.matches, item].slice(0, 8),
        },
      };
    });
  };

  const addManualMultiplexMatch = (e: React.FormEvent) => {
    e.preventDefault();
    if (!manualHome.trim() || !manualAway.trim()) return;
    const item: MultiplexMatchItem = {
      id: `mx-manual-${Date.now()}`,
      leagueName: manualLeague.trim() || 'LIVE',
      homeName: manualHome.trim(),
      homeCode: manualHome.trim().slice(0, 3).toUpperCase(),
      homeColor: '#064E3B',
      awayName: manualAway.trim(),
      awayCode: manualAway.trim().slice(0, 3).toUpperCase(),
      awayColor: '#DC2626',
      homeScore: manualScoreH,
      awayScore: manualScoreA,
      statusLabel: manualStatus.trim() || 'LIVE',
      isLive:
        manualStatus.trim().toUpperCase() !== 'FIN' &&
        !manualStatus.includes(':'),
      isFinished: manualStatus.trim().toUpperCase() === 'FIN',
    };
    updateState((prev) => ({
      ...prev,
      modules: {
        ...prev.modules,
        multiplex: { ...prev.modules.multiplex, visible: true },
      },
      multiplex: {
        ...prev.multiplex,
        matches: [...prev.multiplex.matches, item].slice(0, 8),
      },
    }));
    setManualHome('');
    setManualAway('');
    setManualScoreH(0);
    setManualScoreA(0);
  };

  const updateMultiplexMatch = (
    id: string,
    patch: Partial<MultiplexMatchItem>
  ) => {
    updateState((prev) => ({
      ...prev,
      multiplex: {
        ...prev.multiplex,
        matches: prev.multiplex.matches.map((m) =>
          m.id === id ? { ...m, ...patch } : m
        ),
      },
    }));
  };

  const removeMultiplexMatch = (id: string) => {
    updateState((prev) => ({
      ...prev,
      multiplex: {
        ...prev.multiplex,
        matches: prev.multiplex.matches.filter((m) => m.id !== id),
      },
    }));
  };

  const setWidgetMode = (mode: LiveWidgetMode) => {
    updateState((prev) => ({
      ...prev,
      liveWidget: {
        ...prev.liveWidget,
        mode,
      },
    }));
  };

  const syncPollToCurrentTeams = () => {
    updateState((prev) => ({
      ...prev,
      liveWidget: {
        ...prev.liveWidget,
        pollQuestion: `Qui remporte ${prev.homeTeam.name} vs ${prev.awayTeam.name} ?`,
        pollOptions: [
          {
            id: 'opt-home',
            label: prev.homeTeam.name,
            votes: 0,
            color: prev.homeTeam.primaryColor,
          },
          {
            id: 'opt-draw',
            label: 'Match nul',
            votes: 0,
            color: '#64748B',
          },
          {
            id: 'opt-away',
            label: prev.awayTeam.name,
            votes: 0,
            color: prev.awayTeam.primaryColor,
          },
        ],
      },
    }));
  };

  const setCountdownInMinutes = (minutesFromNow: number) => {
    const target = new Date(Date.now() + minutesFromNow * 60_000).toISOString();
    updateState((prev) => ({
      ...prev,
      liveWidget: {
        ...prev.liveWidget,
        mode: 'countdown',
        countdownTargetIso: target,
      },
    }));
  };

  return (
    <div className="space-y-5">
      {/* SECTION 1: MULTIPLEX — OTHER LIVE MATCHES */}
      <div className="p-4 rounded-xl bg-slate-900/90 border border-slate-800 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Tv className="w-4 h-4 text-[#F59E0B]" />
            <div>
              <h3 className="text-sm font-bold text-white">
                Multiplex — Scores d&apos;autres matchs en direct
              </h3>
              <p className="text-xs text-slate-400">
                Affichez d&apos;autres rencontres en temps réel dans une fenêtre dédiée &amp; positionnable
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={isRefreshingMultiplex || state.multiplex.matches.length === 0}
              onClick={() => void onRefreshMultiplexNow()}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 disabled:opacity-45 text-xs font-semibold text-slate-100 whitespace-nowrap"
            >
              <RefreshCw
                className={`w-3.5 h-3.5 ${isRefreshingMultiplex ? 'animate-spin' : ''}`}
              />
              Actualiser
            </button>

            <button
              type="button"
              onClick={() => toggleModuleVisible('multiplex')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap ${
                multiplexVisible
                  ? 'bg-[#F59E0B] text-[#0F172A]'
                  : 'bg-slate-800 text-slate-300 hover:text-white'
              }`}
            >
              {multiplexVisible ? (
                <>
                  <Eye className="w-3.5 h-3.5" /> Visible sur Overlay
                </>
              ) : (
                <>
                  <EyeOff className="w-3.5 h-3.5" /> Masqué
                </>
              )}
            </button>
          </div>
        </div>

        {/* Multiplex Settings Row */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
          <input
            type="text"
            value={state.multiplex.title}
            onChange={(e) =>
              updateState((p) => ({
                ...p,
                multiplex: { ...p.multiplex, title: e.target.value },
              }))
            }
            placeholder="Titre de la fenêtre (ex: MULTIPLEX LIVE)"
            className="px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-xs font-bold text-white"
          />

          <div className="inline-flex items-center p-0.5 rounded-lg bg-slate-950 border border-slate-800">
            <button
              type="button"
              onClick={() =>
                updateState((p) => ({
                  ...p,
                  multiplex: { ...p.multiplex, displayMode: 'list' },
                }))
              }
              className={`flex-1 px-2.5 py-1.5 rounded text-xs font-bold transition-colors ${
                state.multiplex.displayMode === 'list'
                  ? 'bg-[#064E3B] text-[#FDE68A]'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              Liste
            </button>
            <button
              type="button"
              onClick={() =>
                updateState((p) => ({
                  ...p,
                  multiplex: { ...p.multiplex, displayMode: 'carousel' },
                }))
              }
              className={`flex-1 px-2.5 py-1.5 rounded text-xs font-bold transition-colors ${
                state.multiplex.displayMode === 'carousel'
                  ? 'bg-[#064E3B] text-[#FDE68A]'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              Carrousel ({state.multiplex.carouselSeconds}s)
            </button>
          </div>

          <label className="flex items-center justify-between px-3 py-2 rounded-lg bg-slate-950 border border-slate-800 text-xs text-slate-200 cursor-pointer">
            <span>Auto-sync scores (15s)</span>
            <input
              type="checkbox"
              checked={state.multiplex.autoSync}
              onChange={(e) =>
                updateState((p) => ({
                  ...p,
                  multiplex: { ...p.multiplex, autoSync: e.target.checked },
                }))
              }
              className="accent-[#F59E0B]"
            />
          </label>
        </div>

        {/* Picker for Real Today's Matches */}
        <div className="space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => setPickerOpen((v) => !v)}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#064E3B] hover:bg-emerald-800 border border-[#F59E0B]/40 text-xs font-bold text-white"
            >
              <Plus className="w-3.5 h-3.5" />
              {pickerOpen
                ? 'Fermer la liste des matchs du jour'
                : 'Ajouter des vrais matchs du jour (Auto-sync)'}
            </button>
            <span className="text-[11px] text-slate-400">
              {state.multiplex.matches.length} / 8 match(s) dans le multiplex
            </span>
          </div>

          {pickerOpen && (
            <div className="p-3 rounded-lg bg-slate-950 border border-slate-800 space-y-2.5">
              <div className="flex flex-wrap gap-2">
                <select
                  value={leagueSlug}
                  onChange={(e) => setLeagueSlug(e.target.value)}
                  className="px-2.5 py-1.5 rounded bg-slate-900 border border-slate-700 text-xs text-white"
                >
                  {ESPN_LEAGUE_PRESETS.map((l) => (
                    <option key={l.slug} value={l.slug}>
                      {l.label}
                    </option>
                  ))}
                </select>
                <input
                  type="text"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  placeholder="Filtrer une équipe..."
                  className="flex-1 min-w-[150px] px-2.5 py-1.5 rounded bg-slate-900 border border-slate-700 text-xs text-white"
                />
                <button
                  type="button"
                  onClick={() => void loadMatches(leagueSlug, searchTerm)}
                  className="px-3 py-1.5 rounded bg-slate-800 hover:bg-slate-700 text-xs font-bold text-[#F59E0B]"
                >
                  {loadingMatches ? 'Chargement...' : 'Chercher'}
                </button>
              </div>

              {availableMatches.length === 0 ? (
                <div className="text-xs text-slate-400 py-3 text-center">
                  {loadingMatches
                    ? 'Chargement des matchs réels...'
                    : 'Aucun match trouvé pour ce filtre.'}
                </div>
              ) : (
                <div className="divide-y divide-slate-800 border border-slate-800 rounded max-h-52 overflow-y-auto">
                  {availableMatches.map((m) => {
                    const alreadyAdded = state.multiplex.matches.some(
                      (x) => x.fixtureId === m.id
                    );
                    return (
                      <div
                        key={m.id}
                        className="flex items-center justify-between gap-2 px-2.5 py-2 hover:bg-slate-900"
                      >
                        <div className="min-w-0">
                          <div className="text-[10px] font-bold flex items-center gap-1.5">
                            {m.isLive && (
                              <span className="text-[#DC2626] uppercase">LIVE</span>
                            )}
                            {!m.isLive && m.isFinished && (
                              <span className="text-slate-400 uppercase">FIN</span>
                            )}
                            <span className="text-[#F59E0B] truncate">
                              {m.leagueName}
                            </span>
                            <span className="text-slate-400 font-clock">
                              {m.statusLabel}
                            </span>
                          </div>
                          <div className="text-xs font-bold text-white truncate">
                            {m.homeName}{' '}
                            <span className="font-clock text-[#F59E0B]">
                              {m.isLive || m.isFinished
                                ? `${m.homeScore}-${m.awayScore}`
                                : 'vs'}
                            </span>{' '}
                            {m.awayName}
                          </div>
                        </div>
                        <button
                          type="button"
                          disabled={alreadyAdded}
                          onClick={() => addApiMatchToMultiplex(m)}
                          className={`px-2.5 py-1 rounded text-[11px] font-bold shrink-0 ${
                            alreadyAdded
                              ? 'bg-slate-800 text-emerald-400'
                              : 'bg-[#F59E0B] hover:bg-amber-400 text-[#0F172A]'
                          }`}
                        >
                          {alreadyAdded ? 'Ajouté' : '+ Multiplex'}
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Active Multiplex Matches List */}
        {state.multiplex.matches.length > 0 && (
          <div className="space-y-1.5">
            {state.multiplex.matches.map((m) => (
              <div
                key={m.id}
                className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-lg bg-slate-950 border border-slate-800"
              >
                <div className="min-w-0 flex-1">
                  <div className="text-[10px] font-bold text-[#F59E0B] truncate">
                    {m.leagueName} {m.fixtureId ? '· Auto-Sync' : '· Manuel'}
                  </div>
                  <div className="text-xs font-bold text-white truncate">
                    {m.homeName} vs {m.awayName}
                  </div>
                </div>
                <div className="flex items-center gap-1.5">
                  <input
                    type="number"
                    min={0}
                    max={99}
                    value={m.homeScore}
                    onChange={(e) =>
                      updateMultiplexMatch(m.id, {
                        homeScore: Math.max(0, Number(e.target.value) || 0),
                      })
                    }
                    className="w-11 px-1.5 py-1 rounded bg-slate-900 border border-slate-700 text-center text-xs font-clock font-bold text-white"
                  />
                  <span className="text-slate-500 font-bold">-</span>
                  <input
                    type="number"
                    min={0}
                    max={99}
                    value={m.awayScore}
                    onChange={(e) =>
                      updateMultiplexMatch(m.id, {
                        awayScore: Math.max(0, Number(e.target.value) || 0),
                      })
                    }
                    className="w-11 px-1.5 py-1 rounded bg-slate-900 border border-slate-700 text-center text-xs font-clock font-bold text-white"
                  />
                  <input
                    type="text"
                    value={m.statusLabel}
                    onChange={(e) =>
                      updateMultiplexMatch(m.id, {
                        statusLabel: e.target.value,
                        isFinished: e.target.value.toUpperCase() === 'FIN',
                      })
                    }
                    className="w-16 px-1.5 py-1 rounded bg-slate-900 border border-slate-700 text-center text-xs font-clock text-[#FDE68A]"
                  />
                  <button
                    type="button"
                    onClick={() => removeMultiplexMatch(m.id)}
                    className="p-1.5 text-slate-500 hover:text-red-400"
                    aria-label="Supprimer du multiplex"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Quick Manual Match Addition */}
        <form
          onSubmit={addManualMultiplexMatch}
          className="grid grid-cols-2 sm:grid-cols-6 gap-2 pt-2 border-t border-slate-800"
        >
          <input
            type="text"
            value={manualLeague}
            onChange={(e) => setManualLeague(e.target.value)}
            placeholder="Compét."
            className="px-2 py-1.5 rounded bg-slate-950 border border-slate-700 text-xs text-white"
          />
          <input
            type="text"
            value={manualHome}
            onChange={(e) => setManualHome(e.target.value)}
            placeholder="Équipe Dom."
            className="px-2 py-1.5 rounded bg-slate-950 border border-slate-700 text-xs text-white"
          />
          <input
            type="text"
            value={manualAway}
            onChange={(e) => setManualAway(e.target.value)}
            placeholder="Équipe Ext."
            className="px-2 py-1.5 rounded bg-slate-950 border border-slate-700 text-xs text-white"
          />
          <div className="flex items-center gap-1">
            <input
              type="number"
              min={0}
              value={manualScoreH}
              onChange={(e) => setManualScoreH(Number(e.target.value) || 0)}
              className="w-full px-1.5 py-1.5 rounded bg-slate-950 border border-slate-700 text-center text-xs font-clock text-white"
            />
            <span className="text-slate-500">-</span>
            <input
              type="number"
              min={0}
              value={manualScoreA}
              onChange={(e) => setManualScoreA(Number(e.target.value) || 0)}
              className="w-full px-1.5 py-1.5 rounded bg-slate-950 border border-slate-700 text-center text-xs font-clock text-white"
            />
          </div>
          <input
            type="text"
            value={manualStatus}
            onChange={(e) => setManualStatus(e.target.value)}
            placeholder="65' / FIN"
            className="px-2 py-1.5 rounded bg-slate-950 border border-slate-700 text-xs font-clock text-white"
          />
          <button
            type="submit"
            className="px-3 py-1.5 rounded bg-slate-800 hover:bg-slate-700 text-xs font-bold text-[#F59E0B] whitespace-nowrap"
          >
            + Manuel
          </button>
        </form>
      </div>

      {/* SECTION 2: CUSTOMIZABLE LIVE WIDGET WINDOW (POLL / COUNTDOWN / SOCIALS) */}
      <div className="p-4 rounded-xl bg-slate-900/90 border border-slate-800 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-bold text-white">
              Fenêtre Widget Live (Sondage · Compte à rebours · Réseaux)
            </h3>
            <p className="text-xs text-slate-400">
              Choisissez le module interactif à afficher dans votre fenêtre personnalisable
            </p>
          </div>
          <button
            type="button"
            onClick={() => toggleModuleVisible('liveWidget')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap ${
              widgetVisible
                ? 'bg-[#F59E0B] text-[#0F172A]'
                : 'bg-slate-800 text-slate-300 hover:text-white'
            }`}
          >
            {widgetVisible ? (
              <>
                <Eye className="w-3.5 h-3.5" /> Visible sur Overlay
              </>
            ) : (
              <>
                <EyeOff className="w-3.5 h-3.5" /> Masqué
              </>
            )}
          </button>
        </div>

        {/* Mode Selector */}
        <div className="grid grid-cols-3 gap-2">
          {(
            [
              { id: 'poll', label: 'Sondage / Pronos', icon: BarChart3 },
              { id: 'countdown', label: 'Compte à rebours', icon: Clock },
              { id: 'socials', label: 'Réseaux & Objectif', icon: Share2 },
            ] as const
          ).map((item) => {
            const Icon = item.icon;
            const active = state.liveWidget.mode === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setWidgetMode(item.id)}
                className={`flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-xs font-bold border transition-colors ${
                  active
                    ? 'bg-[#064E3B] text-[#FDE68A] border-[#F59E0B]/60'
                    : 'bg-slate-950 text-slate-300 border-slate-800 hover:border-slate-700'
                }`}
              >
                <Icon className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </div>

        {/* POLL EDITOR */}
        {state.liveWidget.mode === 'poll' && (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 flex-1">
                <input
                  type="text"
                  value={state.liveWidget.pollTitle}
                  onChange={(e) =>
                    updateState((p) => ({
                      ...p,
                      liveWidget: { ...p.liveWidget, pollTitle: e.target.value },
                    }))
                  }
                  placeholder="Titre (ex: PRONOSTIC EN DIRECT)"
                  className="px-3 py-1.5 rounded bg-slate-950 border border-slate-700 text-xs font-bold text-white"
                />
                <input
                  type="text"
                  value={state.liveWidget.pollQuestion}
                  onChange={(e) =>
                    updateState((p) => ({
                      ...p,
                      liveWidget: {
                        ...p.liveWidget,
                        pollQuestion: e.target.value,
                      },
                    }))
                  }
                  placeholder="Question du sondage"
                  className="px-3 py-1.5 rounded bg-slate-950 border border-slate-700 text-xs text-white"
                />
              </div>
              <button
                type="button"
                onClick={syncPollToCurrentTeams}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-[#FDE68A] whitespace-nowrap"
              >
                <RotateCcw className="w-3.5 h-3.5" /> Synchroniser aux équipes
              </button>
            </div>

            <div className="space-y-2">
              {state.liveWidget.pollOptions.map((opt) => (
                <div
                  key={opt.id}
                  className="flex flex-wrap items-center gap-2 p-2.5 rounded-lg bg-slate-950 border border-slate-800"
                >
                  <input
                    type="color"
                    value={opt.color}
                    onChange={(e) =>
                      updateState((p) => ({
                        ...p,
                        liveWidget: {
                          ...p.liveWidget,
                          pollOptions: p.liveWidget.pollOptions.map((o) =>
                            o.id === opt.id ? { ...o, color: e.target.value } : o
                          ),
                        },
                      }))
                    }
                    className="w-7 h-7 rounded bg-transparent border-0 cursor-pointer shrink-0"
                  />
                  <input
                    type="text"
                    value={opt.label}
                    onChange={(e) =>
                      updateState((p) => ({
                        ...p,
                        liveWidget: {
                          ...p.liveWidget,
                          pollOptions: p.liveWidget.pollOptions.map((o) =>
                            o.id === opt.id ? { ...o, label: e.target.value } : o
                          ),
                        },
                      }))
                    }
                    className="flex-1 min-w-[120px] px-2.5 py-1 rounded bg-slate-900 border border-slate-700 text-xs font-bold text-white"
                  />
                  <input
                    type="number"
                    min={0}
                    value={opt.votes}
                    onChange={(e) =>
                      updateState((p) => ({
                        ...p,
                        liveWidget: {
                          ...p.liveWidget,
                          pollOptions: p.liveWidget.pollOptions.map((o) =>
                            o.id === opt.id
                              ? { ...o, votes: Math.max(0, Number(e.target.value) || 0) }
                              : o
                          ),
                        },
                      }))
                    }
                    className="w-16 px-2 py-1 rounded bg-slate-900 border border-slate-700 text-center text-xs font-clock font-bold text-[#F59E0B]"
                  />
                  {[1, 5, 10].map((inc) => (
                    <button
                      key={inc}
                      type="button"
                      onClick={() =>
                        updateState((p) => ({
                          ...p,
                          liveWidget: {
                            ...p.liveWidget,
                            pollOptions: p.liveWidget.pollOptions.map((o) =>
                              o.id === opt.id ? { ...o, votes: o.votes + inc } : o
                            ),
                          },
                        }))
                      }
                      className="px-2 py-1 rounded bg-slate-800 hover:bg-[#064E3B] text-[11px] font-clock font-bold text-white"
                    >
                      +{inc}
                    </button>
                  ))}
                </div>
              ))}
            </div>
          </div>
        )}

        {/* COUNTDOWN EDITOR */}
        {state.liveWidget.mode === 'countdown' && (
          <div className="space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <input
                type="text"
                value={state.liveWidget.countdownTitle}
                onChange={(e) =>
                  updateState((p) => ({
                    ...p,
                    liveWidget: {
                      ...p.liveWidget,
                      countdownTitle: e.target.value,
                    },
                  }))
                }
                placeholder="Titre (ex: COUP D'ENVOI DANS)"
                className="px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-xs font-bold text-white"
              />
              <input
                type="text"
                value={state.liveWidget.countdownSubtitle}
                onChange={(e) =>
                  updateState((p) => ({
                    ...p,
                    liveWidget: {
                      ...p.liveWidget,
                      countdownSubtitle: e.target.value,
                    },
                  }))
                }
                placeholder="Sous-titre"
                className="px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-xs text-white"
              />
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs text-slate-400">Raccourcis :</span>
              {[5, 10, 15, 30, 60].map((min) => (
                <button
                  key={min}
                  type="button"
                  onClick={() => setCountdownInMinutes(min)}
                  className="px-2.5 py-1.5 rounded bg-slate-800 hover:bg-[#064E3B] text-xs font-clock font-bold text-white"
                >
                  +{min} min
                </button>
              ))}
              {state.kickoffIso && (
                <button
                  type="button"
                  onClick={() =>
                    updateState((p) => ({
                      ...p,
                      liveWidget: {
                        ...p.liveWidget,
                        countdownTargetIso: p.kickoffIso,
                      },
                    }))
                  }
                  className="px-3 py-1.5 rounded bg-[#064E3B] border border-[#F59E0B]/40 text-xs font-bold text-[#FDE68A]"
                >
                  Synchroniser heure réelle du match
                </button>
              )}
            </div>
          </div>
        )}

        {/* SOCIALS & GOAL EDITOR */}
        {state.liveWidget.mode === 'socials' && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <input
              type="text"
              value={state.liveWidget.socialsTitle}
              onChange={(e) =>
                updateState((p) => ({
                  ...p,
                  liveWidget: { ...p.liveWidget, socialsTitle: e.target.value },
                }))
              }
              placeholder="Titre de la fenêtre"
              className="sm:col-span-2 px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-xs font-bold text-white"
            />
            <input
              type="text"
              value={state.liveWidget.tiktokHandle}
              onChange={(e) =>
                updateState((p) => ({
                  ...p,
                  liveWidget: { ...p.liveWidget, tiktokHandle: e.target.value },
                }))
              }
              placeholder="TikTok (ex: @afrofootlive)"
              className="px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-xs text-white"
            />
            <input
              type="text"
              value={state.liveWidget.youtubeHandle}
              onChange={(e) =>
                updateState((p) => ({
                  ...p,
                  liveWidget: { ...p.liveWidget, youtubeHandle: e.target.value },
                }))
              }
              placeholder="YouTube"
              className="px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-xs text-white"
            />
            <input
              type="text"
              value={state.liveWidget.instagramHandle}
              onChange={(e) =>
                updateState((p) => ({
                  ...p,
                  liveWidget: {
                    ...p.liveWidget,
                    instagramHandle: e.target.value,
                  },
                }))
              }
              placeholder="Instagram"
              className="px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-xs text-white"
            />
            <input
              type="text"
              value={state.liveWidget.goalLabel}
              onChange={(e) =>
                updateState((p) => ({
                  ...p,
                  liveWidget: { ...p.liveWidget, goalLabel: e.target.value },
                }))
              }
              placeholder="Objectif (ex: Objectif Likes)"
              className="px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-xs text-white"
            />
            <div className="flex items-center gap-2">
              <span className="text-xs text-slate-400">Actuel :</span>
              <input
                type="number"
                min={0}
                value={state.liveWidget.goalCurrent}
                onChange={(e) =>
                  updateState((p) => ({
                    ...p,
                    liveWidget: {
                      ...p.liveWidget,
                      goalCurrent: Math.max(0, Number(e.target.value) || 0),
                    },
                  }))
                }
                className="flex-1 px-2.5 py-1.5 rounded bg-slate-950 border border-slate-700 text-xs font-clock text-white"
              />
            </div>
            <div className="flex items-center gap-2">
              <span className="text-xs text-slate-400">Objectif :</span>
              <input
                type="number"
                min={1}
                value={state.liveWidget.goalTarget}
                onChange={(e) =>
                  updateState((p) => ({
                    ...p,
                    liveWidget: {
                      ...p.liveWidget,
                      goalTarget: Math.max(1, Number(e.target.value) || 1),
                    },
                  }))
                }
                className="flex-1 px-2.5 py-1.5 rounded bg-slate-950 border border-slate-700 text-xs font-clock text-white"
              />
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
