import React, { useCallback, useEffect, useState } from 'react';
import {
  CheckCircle2,
  Download,
  RefreshCw,
  Search,
  Unlink,
  Zap,
} from 'lucide-react';
import {
  ApiMatchSummary,
  ESPN_LEAGUE_PRESETS,
  fetchApiFootballFullMatch,
  fetchEspnFullMatch,
  fetchTheSportsDbFullMatch,
  searchApiFootballMatches,
  searchEspnMatches,
  searchTheSportsDbMatches,
} from '../../services/sportsApi';
import { SyncHealth } from '../../hooks/useBroadcastSync';
import { BroadcastState } from '../../types/broadcast';

interface ApiSyncTabProps {
  state: BroadcastState;
  updateState: (updater: (prev: BroadcastState) => BroadcastState) => void;
  onManualSyncNow: () => Promise<void>;
  connectMatchOnServer?: (
    fixtureId: string,
    leagueSlug?: string
  ) => Promise<{ ok: boolean; state?: BroadcastState; error?: string }>;
  syncHealth?: SyncHealth;
  isSyncingNow: boolean;
  syncLog: string[];
}

export const ApiSyncTab: React.FC<ApiSyncTabProps> = ({
  state,
  updateState,
  onManualSyncNow,
  connectMatchOnServer,
  syncHealth,
  isSyncingNow,
  syncLog,
}) => {
  const todayStr = new Date().toISOString().slice(0, 10);
  const [dateStr, setDateStr] = useState(todayStr);
  const [leagueSlug, setLeagueSlug] = useState('all');
  const [query, setQuery] = useState('');
  const [liveOnly, setLiveOnly] = useState(false);
  const [loading, setLoading] = useState(false);
  const [importingId, setImportingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [matches, setMatches] = useState<ApiMatchSummary[]>([]);

  const { apiSync } = state;

  const runSearch = useCallback(
    async (
      targetDate = dateStr,
      targetLeague = leagueSlug,
      targetQuery = query
    ) => {
      setLoading(true);
      setError(null);
      try {
        let results: ApiMatchSummary[] = [];
        if (apiSync.provider === 'espn') {
          results = await searchEspnMatches(
            targetDate,
            targetLeague,
            targetQuery
          );
        } else if (apiSync.provider === 'thesportsdb') {
          results = await searchTheSportsDbMatches(
            apiSync.theSportsDbKey,
            targetDate,
            targetQuery
          );
        } else {
          results = await searchApiFootballMatches(
            apiSync.apiFootballKey,
            targetDate,
            liveOnly,
            targetQuery
          );
        }
        setMatches(results);
        if (results.length === 0) {
          setError(
            'Aucun match trouvé pour ces critères. Essayez une autre compétition, une autre date ou videz la recherche.'
          );
        }
      } catch (err) {
        setError(
          err instanceof Error
            ? err.message
            : 'Impossible de charger les matchs du jour.'
        );
      } finally {
        setLoading(false);
      }
    },
    [
      apiSync.provider,
      apiSync.theSportsDbKey,
      apiSync.apiFootballKey,
      dateStr,
      leagueSlug,
      query,
      liveOnly,
    ]
  );

  // Automatically load today's real matches on open when using free zero-key ESPN provider
  useEffect(() => {
    if (apiSync.provider === 'espn') {
      void runSearch(dateStr, leagueSlug, '');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [apiSync.provider, leagueSlug]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void runSearch(dateStr, leagueSlug, query);
  };

  const handleImportMatch = async (m: ApiMatchSummary) => {
    setImportingId(m.id);
    setError(null);
    setSuccessMsg(null);
    try {
      // For ESPN zero-key live matches, connect directly on the server so autonomous polling
      // keeps running continuously even when the Régie browser tab is closed or disconnected.
      if (m.provider === 'espn' && connectMatchOnServer) {
        const serverRes = await connectMatchOnServer(m.id, m.leagueSlug);
        if (serverRes.ok && serverRes.state) {
          const st = serverRes.state;
          setSuccessMsg(
            st.period === 'Terminé'
              ? `Match terminé connecté sur le serveur — Score final affiché et radar arrêté.`
              : st.period === 'Avant-match'
              ? `Match à venir connecté sur le serveur — Passage auto en compo officielle et direct au coup d’envoi !`
              : `Match connecté en synchro serveur autonome (${Math.max(
                  5,
                  st.apiSync.syncIntervalSeconds || 5
                )}s) — Continue même si la régie est fermée.`
          );
          return;
        }
      }

      const imported =
        m.provider === 'espn'
          ? await fetchEspnFullMatch(m.id, m.leagueSlug)
          : m.provider === 'thesportsdb'
          ? await fetchTheSportsDbFullMatch(apiSync.theSportsDbKey, m)
          : await fetchApiFootballFullMatch(
              apiSync.apiFootballKey,
              m.id,
              m.leagueId,
              m.season
            );

      const latestRadar = imported.radarActions?.[0];
      const isFinishedImport = imported.period === 'Terminé';
      const isPreMatchImport = imported.period === 'Avant-match';
      const isHalftimeImport = imported.period === 'Mi-temps';
      const isStoppedImport =
        isFinishedImport || isPreMatchImport || isHalftimeImport;

      const emptyStats = {
        homePossession: 50,
        awayPossession: 50,
        homeCorners: 0,
        awayCorners: 0,
        homeShots: 0,
        awayShots: 0,
        homeShotsOnTarget: 0,
        awayShotsOnTarget: 0,
        homeFouls: 0,
        awayFouls: 0,
        homeOffsides: 0,
        awayOffsides: 0,
      };

      updateState((prev) => ({
        ...prev,
        competitionName: imported.competitionName,
        matchStage: imported.matchStage,
        kickoffIso: imported.kickoffIso,
        homeTeam: imported.homeTeam,
        awayTeam: imported.awayTeam,
        homeScore: isPreMatchImport ? 0 : imported.homeScore,
        awayScore: isPreMatchImport ? 0 : imported.awayScore,
        period: imported.period,
        addedTime: isPreMatchImport ? 0 : imported.stoppageMinutes || 0,
        clockBaseSeconds: isPreMatchImport ? 0 : imported.elapsedSeconds || 0,
        clockRunning: imported.isClockRunning,
        clockStartedAt: imported.isClockRunning ? Date.now() : null,
        scorers: isPreMatchImport ? [] : imported.scorers,
        lineups: {
          ...prev.lineups,
          home: imported.homeLineup || prev.lineups.home,
          away: imported.awayLineup || prev.lineups.away,
        },
        liveWidget: {
          ...prev.liveWidget,
          countdownTargetIso: imported.kickoffIso || prev.liveWidget.countdownTargetIso,
          pollQuestion: `Qui remporte ${imported.homeTeam.name} vs ${imported.awayTeam.name} ?`,
          pollOptions: [
            {
              id: 'opt-home',
              label: imported.homeTeam.name,
              votes: 0,
              color: imported.homeTeam.primaryColor,
            },
            {
              id: 'opt-draw',
              label: 'Match nul',
              votes: 0,
              color: '#64748B',
            },
            {
              id: 'opt-away',
              label: imported.awayTeam.name,
              votes: 0,
              color: imported.awayTeam.primaryColor,
            },
          ],
        },
        radar: isStoppedImport
          ? {
              ...prev.radar,
              prevX: 50,
              prevY: 50,
              ballX: 50,
              ballY: 50,
              targetX: undefined,
              targetY: undefined,
              activeTeam: 'home',
              activeEvent: 'none',
              actionLabel: isFinishedImport
                ? 'MATCH TERMINÉ'
                : isHalftimeImport
                ? 'MI-TEMPS'
                : 'AVANT-MATCH',
              actionDetail: undefined,
              playerName: undefined,
              minute: undefined,
              lastActionId: undefined,
              autoSyncRadar: true,
              showStats: true,
              stats: isPreMatchImport
                ? emptyStats
                : imported.radarStats || emptyStats,
              recentActions: [],
              updatedAt: Date.now(),
            }
          : {
              ...prev.radar,
              prevX: 50,
              prevY: 50,
              ballX: latestRadar ? latestRadar.x : 50,
              ballY: latestRadar ? latestRadar.y : 50,
              targetX: latestRadar?.x2,
              targetY: latestRadar?.y2,
              activeTeam: latestRadar ? latestRadar.team : 'home',
              activeEvent: latestRadar ? latestRadar.eventType : 'possession',
              actionLabel: latestRadar ? latestRadar.label : 'JEU EN COURS',
              actionDetail: latestRadar?.detail,
              playerName: latestRadar?.playerName,
              minute: latestRadar?.minute,
              lastActionId: latestRadar?.id,
              autoSyncRadar: true,
              showStats: true,
              stats: imported.radarStats || emptyStats,
              recentActions: imported.radarActions,
              updatedAt: Date.now(),
            },
        standings: imported.standings || prev.standings,
        standingsTitle: imported.standingsTitle || prev.standingsTitle,
        apiSync: {
          ...prev.apiSync,
          connectedFixtureId: m.id,
          connectedLeagueSlug: imported.leagueSlug || m.leagueSlug,
          connectedFixtureLabel: `${m.homeName} vs ${m.awayName} (${m.leagueName})`,
          autoSyncEnabled: !isFinishedImport,
          syncRadar: true,
          syncIntervalSeconds: Math.max(5, prev.apiSync.syncIntervalSeconds || 5),
          lastSyncedAt: Date.now(),
          processedEventKeys: imported.events.map((ev) => ev.key),
        },
      }));

      const parts = ['équipes, score, statut'];
      if (imported.radarStats) parts.push('possession & stats');
      if (!isStoppedImport && imported.radarActions && imported.radarActions.length > 0) {
        parts.push('radar live');
      }
      if (imported.homeLineup || imported.awayLineup) {
        const isOfficial = imported.homeLineup?.source === 'official';
        parts.push(isOfficial ? 'compos officielles' : 'compos probables');
      }
      if (imported.standings && imported.standings.length > 0) parts.push('classement');
      setSuccessMsg(
        isFinishedImport
          ? `Match terminé importé (${parts.join(', ')}) — Score final affiché et radar arrêté.`
          : isPreMatchImport
          ? `Match à venir synchronisé (${parts.join(', ')}) — Passage auto en compo officielle et direct au coup d’envoi !`
          : `Match importé (${parts.join(', ')}) et synchronisation intelligente (${Math.max(
              5,
              apiSync.syncIntervalSeconds || 5
            )}s) activée ! Tout reste modifiable à la main.`
      );
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Échec de l’importation des données du match.'
      );
    } finally {
      setImportingId(null);
    }
  };

  return (
    <div className="space-y-5">
      {/* Provider Selector */}
      <div className="p-4 rounded-xl bg-slate-900/90 border border-slate-800 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-bold text-white">
              Vrais Matchs du Jour &amp; Synchronisation en Direct
            </h3>
            <p className="text-xs text-slate-400">
              Choisissez un match réel pour synchroniser score, joueurs, compos et
              classement — tout reste modifiable manuellement
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-1 bg-slate-950 p-1 rounded-lg border border-slate-800">
            <button
              type="button"
              onClick={() =>
                updateState((p) => ({
                  ...p,
                  apiSync: { ...p.apiSync, provider: 'espn' },
                }))
              }
              className={`px-3 py-1.5 rounded-md text-xs font-bold transition-colors whitespace-nowrap ${
                apiSync.provider === 'espn'
                  ? 'bg-[#064E3B] text-[#FDE68A]'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              Direct Gratuit (Sans clé)
            </button>
            <button
              type="button"
              onClick={() =>
                updateState((p) => ({
                  ...p,
                  apiSync: { ...p.apiSync, provider: 'thesportsdb' },
                }))
              }
              className={`px-3 py-1.5 rounded-md text-xs font-bold transition-colors whitespace-nowrap ${
                apiSync.provider === 'thesportsdb'
                  ? 'bg-[#064E3B] text-[#FDE68A]'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              TheSportsDB (Clé 3)
            </button>
            <button
              type="button"
              onClick={() =>
                updateState((p) => ({
                  ...p,
                  apiSync: { ...p.apiSync, provider: 'apifootball' },
                }))
              }
              className={`px-3 py-1.5 rounded-md text-xs font-bold transition-colors whitespace-nowrap ${
                apiSync.provider === 'apifootball'
                  ? 'bg-[#F59E0B] text-[#0F172A]'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              API-Football v3
            </button>
          </div>
        </div>

        {apiSync.provider === 'thesportsdb' && (
          <div>
            <label className="block text-xs font-semibold text-slate-400 mb-1">
              Clé TheSportsDB (clé publique gratuite &laquo; 3 &raquo; préremplie)
            </label>
            <input
              type="text"
              value={apiSync.theSportsDbKey}
              onChange={(e) =>
                updateState((p) => ({
                  ...p,
                  apiSync: { ...p.apiSync, theSportsDbKey: e.target.value },
                }))
              }
              className="w-full sm:w-64 px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-xs font-clock text-white"
            />
          </div>
        )}

        {apiSync.provider === 'apifootball' && (
          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-slate-400">
              Clé gratuite API-Football (v3.football.api-sports.io — 100
              requêtes/jour gratuites)
            </label>
            <input
              type="password"
              value={apiSync.apiFootballKey}
              onChange={(e) =>
                updateState((p) => ({
                  ...p,
                  apiSync: { ...p.apiSync, apiFootballKey: e.target.value },
                }))
              }
              placeholder="Collez votre clé x-apisports-key ici..."
              className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-xs font-clock text-white placeholder:text-slate-500 focus:outline-none focus:border-[#F59E0B]"
            />
          </div>
        )}
      </div>

      {/* Connected Match + Granular Auto-Sync Controls (Keep Full Manual Control!) */}
      <div className="p-4 rounded-xl bg-[#064E3B]/25 border border-[#F59E0B]/40 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <Zap className="w-4 h-4 text-[#F59E0B]" />
              <h3 className="text-sm font-bold text-white">
                Synchronisation Automatique en Direct
              </h3>
            </div>
            <p className="text-xs text-slate-300 mt-0.5 truncate">
              {apiSync.connectedFixtureLabel
                ? `Match actif : ${apiSync.connectedFixtureLabel}`
                : 'Sélectionnez un match ci-dessous pour activer la mise à jour automatique.'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {apiSync.connectedFixtureId && (
              <>
                <button
                  type="button"
                  onClick={onManualSyncNow}
                  disabled={isSyncingNow}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-white whitespace-nowrap disabled:opacity-50"
                >
                  <RefreshCw
                    className={`w-3.5 h-3.5 ${isSyncingNow ? 'animate-spin' : ''}`}
                  />
                  Actualiser maintenant
                </button>
                <button
                  type="button"
                  onClick={() =>
                    updateState((p) => ({
                      ...p,
                      apiSync: {
                        ...p.apiSync,
                        connectedFixtureId: undefined,
                        connectedLeagueSlug: undefined,
                        connectedFixtureLabel: undefined,
                        autoSyncEnabled: false,
                        processedEventKeys: [],
                      },
                    }))
                  }
                  className="p-1.5 rounded-lg bg-slate-800 hover:bg-red-900/60 text-slate-300 hover:text-red-200"
                  title="Déconnecter le match"
                >
                  <Unlink className="w-4 h-4" />
                </button>
              </>
            )}

            <button
              type="button"
              disabled={!apiSync.connectedFixtureId}
              onClick={() =>
                updateState((p) => ({
                  ...p,
                  apiSync: {
                    ...p.apiSync,
                    autoSyncEnabled: !p.apiSync.autoSyncEnabled,
                  },
                }))
              }
              className={`px-3.5 py-2 rounded-lg text-xs font-extrabold transition-colors whitespace-nowrap disabled:opacity-40 ${
                apiSync.autoSyncEnabled
                  ? 'bg-[#F59E0B] text-[#0F172A]'
                  : 'bg-slate-800 text-slate-200 hover:bg-slate-700'
              }`}
            >
              {apiSync.autoSyncEnabled
                ? `Auto-Sync (${Math.max(5, apiSync.syncIntervalSeconds || 5)}s) : ACTIF`
                : 'Activer Auto-Sync'}
            </button>
          </div>
        </div>

        {/* Granular Checkboxes so Manual Edits are Never Lost */}
        <div className="pt-2.5 border-t border-white/10 flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex flex-wrap items-center gap-4">
            <label className="inline-flex items-center gap-1.5 text-slate-200 cursor-pointer">
              <input
                type="checkbox"
                checked={apiSync.syncScoreAndClock ?? true}
                onChange={(e) =>
                  updateState((p) => ({
                    ...p,
                    apiSync: { ...p.apiSync, syncScoreAndClock: e.target.checked },
                  }))
                }
                className="accent-[#F59E0B]"
              />
              Score &amp; chrono
            </label>
            <label className="inline-flex items-center gap-1.5 text-slate-200 cursor-pointer">
              <input
                type="checkbox"
                checked={apiSync.syncRadar ?? true}
                onChange={(e) =>
                  updateState((p) => ({
                    ...p,
                    apiSync: { ...p.apiSync, syncRadar: e.target.checked },
                  }))
                }
                className="accent-[#F59E0B]"
              />
              Radar 2D FotMob
            </label>
            <label className="inline-flex items-center gap-1.5 text-slate-200 cursor-pointer">
              <input
                type="checkbox"
                checked={apiSync.syncLineups ?? true}
                onChange={(e) =>
                  updateState((p) => ({
                    ...p,
                    apiSync: { ...p.apiSync, syncLineups: e.target.checked },
                  }))
                }
                className="accent-[#F59E0B]"
              />
              Compos &amp; joueurs
            </label>
            <label className="inline-flex items-center gap-1.5 text-slate-200 cursor-pointer">
              <input
                type="checkbox"
                checked={apiSync.syncStandings ?? true}
                onChange={(e) =>
                  updateState((p) => ({
                    ...p,
                    apiSync: { ...p.apiSync, syncStandings: e.target.checked },
                  }))
                }
                className="accent-[#F59E0B]"
              />
              Classement
            </label>
            <label className="inline-flex items-center gap-1.5 text-slate-200 cursor-pointer">
              <input
                type="checkbox"
                checked={apiSync.syncAlerts ?? true}
                onChange={(e) =>
                  updateState((p) => ({
                    ...p,
                    apiSync: { ...p.apiSync, syncAlerts: e.target.checked },
                  }))
                }
                className="accent-[#F59E0B]"
              />
              Alertes animées
            </label>
          </div>

          <div className="flex items-center gap-1.5">
            <span className="text-slate-400">Fréquence :</span>
            {[5, 10, 15, 30].map((sec) => (
              <button
                key={sec}
                type="button"
                onClick={() =>
                  updateState((p) => ({
                    ...p,
                    apiSync: { ...p.apiSync, syncIntervalSeconds: sec },
                  }))
                }
                className={`px-2 py-0.5 rounded font-clock font-bold ${
                  Math.max(5, apiSync.syncIntervalSeconds || 5) === sec
                    ? 'bg-[#F59E0B] text-[#0F172A]'
                    : 'bg-slate-800 text-slate-300'
                }`}
              >
                {sec}s
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
            <span className="text-emerald-300 font-semibold">
              {syncHealth?.mode === 'server-auto'
                ? 'Synchro serveur autonome active — le direct, le chrono, le radar et les alertes continuent même si la régie est fermée.'
                : syncHealth?.mode === 'stopped'
                ? 'Match terminé — suivi automatique mis en pause.'
                : 'Mode manuel — connectez un match pour lancer la synchro serveur autonome.'}
            </span>
            {syncHealth?.lastOkAt && (
              <span className="font-clock text-slate-400">
                Dernière vérif. :{' '}
                {new Date(syncHealth.lastOkAt).toLocaleTimeString('fr-FR', {
                  hour: '2-digit',
                  minute: '2-digit',
                  second: '2-digit',
                })}
              </span>
            )}
          </div>
          {syncHealth?.lastError && (
            <div className="px-2.5 py-1.5 rounded-md bg-amber-950/60 border border-amber-500/40 text-[11px] text-amber-200">
              Reconnexion auto en cours : {syncHealth.lastError}
            </div>
          )}
        </div>

        {syncLog.length > 0 && (
          <div className="p-2.5 rounded-lg bg-slate-950/90 border border-slate-800 space-y-1 max-h-28 overflow-y-auto">
            {syncLog.map((line, i) => (
              <div key={i} className="text-[11px] font-clock text-slate-300">
                {line}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Real Matches Browser */}
      <form
        onSubmit={handleSearchSubmit}
        className="p-4 rounded-xl bg-slate-900/90 border border-slate-800 space-y-3"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-bold text-white">
            Matchs du jour disponibles ({matches.length})
          </h3>
          {apiSync.provider === 'espn' && (
            <button
              type="button"
              onClick={() => void runSearch(dateStr, leagueSlug, query)}
              disabled={loading}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-slate-200"
            >
              <RefreshCw
                className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`}
              />
              Recharger la liste
            </button>
          )}
        </div>

        {/* Quick Competition Filter Chips for ESPN */}
        {apiSync.provider === 'espn' && (
          <div className="flex flex-wrap gap-1.5">
            {ESPN_LEAGUE_PRESETS.map((lg) => (
              <button
                key={lg.slug}
                type="button"
                onClick={() => setLeagueSlug(lg.slug)}
                className={`px-2.5 py-1 rounded-md text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                  leagueSlug === lg.slug
                    ? 'bg-[#064E3B] text-[#FDE68A] border border-[#F59E0B]/50'
                    : 'bg-slate-950 text-slate-300 border border-slate-800 hover:border-slate-700'
                }`}
              >
                {lg.label}
              </button>
            ))}
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
          <input
            type="date"
            value={dateStr}
            onChange={(e) => setDateStr(e.target.value)}
            className="sm:col-span-3 px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-xs font-clock text-white"
          />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Filtrer par équipe ou ligue (ex: PSG, Real, Mali, Arsenal)..."
            className="sm:col-span-6 px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-[#F59E0B]"
          />
          <button
            type="submit"
            disabled={loading}
            className="sm:col-span-3 inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg bg-[#F59E0B] hover:bg-amber-400 text-[#0F172A] text-xs font-extrabold whitespace-nowrap disabled:opacity-50"
          >
            <Search className="w-3.5 h-3.5" />
            {loading ? 'Chargement...' : 'Rechercher'}
          </button>
        </div>

        {apiSync.provider === 'apifootball' && (
          <label className="inline-flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
            <input
              type="checkbox"
              checked={liveOnly}
              onChange={(e) => setLiveOnly(e.target.checked)}
              className="accent-[#F59E0B]"
            />
            Uniquement les matchs en direct maintenant
          </label>
        )}

        {successMsg && (
          <div className="flex items-start gap-2 p-3 rounded-lg bg-[#064E3B]/45 border border-[#F59E0B]/50 text-xs text-[#FDE68A]">
            <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-[#F59E0B]" />
            <span>{successMsg}</span>
          </div>
        )}

        {error && (
          <div className="p-3 rounded-lg bg-red-950/60 border border-red-500/40 text-xs text-red-200">
            {error}
          </div>
        )}

        {matches.length > 0 && (
          <div className="divide-y divide-slate-800 border border-slate-800 rounded-lg bg-slate-950 max-h-[420px] overflow-y-auto">
            {matches.map((m) => {
              const isConnected = apiSync.connectedFixtureId === m.id;
              return (
                <div
                  key={m.id}
                  className={`flex flex-wrap items-center justify-between gap-3 px-3.5 py-2.5 transition-colors ${
                    isConnected ? 'bg-[#064E3B]/30' : 'hover:bg-slate-900/70'
                  }`}
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 text-[11px] font-semibold">
                      {m.isLive && (
                        <span className="text-[#DC2626] font-extrabold uppercase">
                          EN DIRECT
                        </span>
                      )}
                      {!m.isLive && m.isFinished && (
                        <span className="text-slate-400 font-extrabold uppercase">
                          TERMINÉ
                        </span>
                      )}
                      <span className="text-[#F59E0B] truncate">
                        {m.leagueName}
                      </span>
                      <span className="text-slate-500">·</span>
                      <span className="text-slate-300 font-clock">
                        {m.statusLabel}
                      </span>
                    </div>

                    <div className="mt-1 flex items-center gap-2 text-sm font-bold text-white">
                      {m.homeLogo && (
                        <img
                          src={m.homeLogo}
                          alt={m.homeName}
                          referrerPolicy="no-referrer"
                          className="w-5 h-5 object-contain shrink-0"
                        />
                      )}
                      <span className="truncate">{m.homeName}</span>
                      <span className="font-clock text-[#F59E0B] shrink-0 px-1">
                        {m.homeScore} - {m.awayScore}
                      </span>
                      <span className="truncate">{m.awayName}</span>
                      {m.awayLogo && (
                        <img
                          src={m.awayLogo}
                          alt={m.awayName}
                          referrerPolicy="no-referrer"
                          className="w-5 h-5 object-contain shrink-0"
                        />
                      )}
                    </div>
                  </div>

                  <button
                    type="button"
                    disabled={importingId === m.id}
                    onClick={() => handleImportMatch(m)}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap shrink-0 disabled:opacity-50 ${
                      isConnected
                        ? 'bg-[#F59E0B] text-[#0F172A]'
                        : 'bg-[#064E3B] hover:bg-emerald-800 border border-[#F59E0B]/40 text-white'
                    }`}
                  >
                    <Download className="w-3.5 h-3.5" />
                    {importingId === m.id
                      ? 'Sync...'
                      : isConnected
                      ? 'Synchronisé'
                      : 'Choisir & Sync'}
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </form>
    </div>
  );
};
