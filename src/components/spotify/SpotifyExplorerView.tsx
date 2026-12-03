import {
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Download,
  Filter,
  GitCompare,
  Plus,
  Search,
  Sparkles,
  X,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  buildExplorerIndex,
  compareEntities,
  computeCuriosities,
  DEFAULT_QUERY,
  getPeriodBreakdown,
  recordsToCsv,
  runStructuredQuery,
  searchEntities,
  type ExplorerEntityKind,
  type IndexedEntity,
  type PeriodMode,
  type QueryGroupBy,
  type QuerySortBy,
  type RelativeDirection,
  type RelativeUnit,
  type StructuredQuery,
  type TriStateBool,
} from '../../lib/spotify/explorer';
import { MONTH_NAMES_ES, WEEKDAY_NAMES_ES } from '../../lib/spotify/stats';
import type { SpotifyHistoryDataset } from '../../types/spotify';
import { SpotifyEntityDetail } from './SpotifyEntityDetail';

export type ExplorerSubTab =
  | 'search'
  | 'dates'
  | 'queries'
  | 'compare'
  | 'curiosities';

interface SpotifyExplorerViewProps {
  dataset: SpotifyHistoryDataset;
  initialEntityRequest?: {
    kind: 'artist' | 'track' | 'album';
    name: string;
    artistSub?: string;
    nonce: number;
  } | null;
}

const COMPARE_COLORS = ['#1DB954', '#06B6D4', '#A855F7', '#F59E0B'];

const KIND_BADGE: Record<ExplorerEntityKind, string> = {
  artist: 'Artista',
  track: 'Canción',
  album: 'Álbum',
  show: 'Pódcast',
  episode: 'Episodio',
};

export function SpotifyExplorerView({
  dataset,
  initialEntityRequest,
}: SpotifyExplorerViewProps) {
  const [subTab, setSubTab] = useState<ExplorerSubTab>('search');

  const index = useMemo(
    () => buildExplorerIndex(dataset.records),
    [dataset.records],
  );

  // Search & Entity Detail state
  const [searchQuery, setSearchQuery] = useState('');
  const [kindFilter, setKindFilter] = useState<ExplorerEntityKind | 'all'>('all');
  const [selectedEntity, setSelectedEntity] = useState<IndexedEntity | null>(
    null,
  );

  useEffect(() => {
    if (!initialEntityRequest) return;
    const candidates = searchEntities(
      index,
      initialEntityRequest.name,
      initialEntityRequest.kind,
      20,
    );
    const exact =
      candidates.find(
        (c) =>
          c.name.toLowerCase() === initialEntityRequest.name.toLowerCase() &&
          (!initialEntityRequest.artistSub ||
            c.subtitle
              .toLowerCase()
              .includes(initialEntityRequest.artistSub.toLowerCase())),
      ) ?? candidates[0];
    if (exact) {
      setSubTab('search');
      setSelectedEntity(exact);
    }
  }, [initialEntityRequest, index]);

  const searchResults = useMemo(
    () => searchEntities(index, searchQuery, kindFilter, 48),
    [index, searchQuery, kindFilter],
  );

  // Dates / Period state
  const [periodMode, setPeriodMode] = useState<PeriodMode>('day');
  const [anchorDay, setAnchorDay] = useState<string>(
    () => index.maxDay || '2025-01-01',
  );
  const [customFrom, setCustomFrom] = useState<string>(index.minDay);
  const [customTo, setCustomTo] = useState<string>(index.maxDay);
  const [relDir, setRelDir] = useState<RelativeDirection>('last');
  const [relCount, setRelCount] = useState<number>(14);
  const [relUnit, setRelUnit] = useState<RelativeUnit>('days');
  const [calMonth, setCalMonth] = useState<string>(
    () => (index.maxDay || '2025-01-01').slice(0, 7),
  );

  const periodBreakdown = useMemo(
    () =>
      getPeriodBreakdown(dataset.records, {
        mode: periodMode,
        anchorDay,
        customFrom,
        customTo,
        relativeDir: relDir,
        relativeCount: relCount,
        relativeUnit: relUnit,
      }),
    [
      dataset.records,
      periodMode,
      anchorDay,
      customFrom,
      customTo,
      relDir,
      relCount,
      relUnit,
    ],
  );

  const calendarDays = useMemo(() => {
    const [yrStr, moStr] = calMonth.split('-');
    const yr = Number(yrStr);
    const mo = Number(moStr);
    if (!yr || !mo) return [];
    const first = new Date(yr, mo - 1, 1);
    const daysInMonth = new Date(yr, mo, 0).getDate();
    const startOffset = first.getDay() === 0 ? 6 : first.getDay() - 1;
    const cells: Array<{
      dayKey?: string;
      dayNum?: number;
      minutes: number;
    }> = [];
    for (let i = 0; i < startOffset; i++) {
      cells.push({ minutes: 0 });
    }
    for (let d = 1; d <= daysInMonth; d++) {
      const dk = `${yrStr}-${moStr}-${String(d).padStart(2, '0')}`;
      cells.push({
        dayKey: dk,
        dayNum: d,
        minutes: index.activeDayMinutes.get(dk)?.minutes ?? 0,
      });
    }
    return cells;
  }, [calMonth, index.activeDayMinutes]);

  const shiftCalMonth = (delta: number) => {
    const [y, m] = calMonth.split('-').map(Number);
    const dt = new Date(y, m - 1 + delta, 1);
    setCalMonth(
      `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}`,
    );
  };

  // Queries state
  const [queryState, setQueryState] = useState<StructuredQuery>(DEFAULT_QUERY);
  const queryResult = useMemo(
    () => runStructuredQuery(dataset.records, queryState),
    [dataset.records, queryState],
  );

  const applyQueryPreset = (
    preset: 'night' | 'weekend' | 'skips' | 'podcasts',
  ) => {
    if (preset === 'night') {
      setQueryState({
        ...DEFAULT_QUERY,
        hourFrom: '0',
        hourTo: '5',
        groupBy: 'track',
        sortBy: 'plays',
      });
    } else if (preset === 'weekend') {
      setQueryState({
        ...DEFAULT_QUERY,
        weekday: 'weekend',
        groupBy: 'artist',
        sortBy: 'minutes',
      });
    } else if (preset === 'skips') {
      setQueryState({
        ...DEFAULT_QUERY,
        skipped: 'yes',
        groupBy: 'track',
        sortBy: 'plays',
      });
    } else {
      setQueryState({
        ...DEFAULT_QUERY,
        contentType: 'episode',
        groupBy: 'artist',
        sortBy: 'minutes',
      });
    }
  };

  const handleExportQueryCsv = () => {
    const csv = recordsToCsv(queryResult.matchedRecords);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `spotify-consulta-${queryResult.matchedRecords.length}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  // Compare state (up to 4)
  const [compareSearch, setCompareSearch] = useState('');
  const [compareIds, setCompareIds] = useState<string[]>(() =>
    index.entities
      .filter((e) => e.kind === 'artist')
      .slice(0, 2)
      .map((e) => e.id),
  );

  const compareEntitiesList = useMemo(
    () =>
      compareIds
        .map((id) => index.byId.get(id))
        .filter((e): e is IndexedEntity => Boolean(e)),
    [compareIds, index.byId],
  );

  const compareResult = useMemo(
    () => compareEntities(dataset.records, compareEntitiesList),
    [dataset.records, compareEntitiesList],
  );

  const compareCandidates = useMemo(() => {
    const base = searchEntities(index, compareSearch, 'all', 12).filter(
      (e) =>
        (e.kind === 'artist' || e.kind === 'track' || e.kind === 'album') &&
        !compareIds.includes(e.id),
    );
    return base.slice(0, 8);
  }, [index, compareSearch, compareIds]);

  // Curiosities
  const curiosities = useMemo(
    () => computeCuriosities(dataset.records, dataset.hasExtendedMetadata),
    [dataset.records, dataset.hasExtendedMetadata],
  );

  const handleSelectRelated = (
    kind: 'artist' | 'track' | 'album',
    name: string,
    artistSub?: string,
  ) => {
    const candidates = searchEntities(index, name, kind, 15);
    const match =
      candidates.find(
        (c) =>
          c.name.toLowerCase() === name.toLowerCase() &&
          (!artistSub ||
            c.subtitle.toLowerCase().includes(artistSub.toLowerCase())),
      ) ?? candidates[0];
    if (match) setSelectedEntity(match);
  };

  return (
    <div className="space-y-6">
      {/* Explorer Sub-Tabs */}
      <div className="flex flex-wrap gap-2 rounded-2xl border border-white/10 bg-zinc-900/65 p-2">
        {(
          [
            { id: 'search', label: 'Buscador y Fichas', icon: Search },
            { id: 'dates', label: 'Por fechas', icon: CalendarDays },
            { id: 'queries', label: 'Consultas', icon: Filter },
            { id: 'compare', label: 'Comparar (hasta 4)', icon: GitCompare },
            { id: 'curiosities', label: 'Curiosidades', icon: Sparkles },
          ] as const
        ).map((tab) => {
          const Icon = tab.icon;
          const active = subTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setSubTab(tab.id)}
              className={`inline-flex items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
                active
                  ? 'bg-emerald-500 text-black'
                  : 'text-zinc-300 hover:bg-white/10 hover:text-white'
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* 1. BUSCADOR & FICHA */}
      {subTab === 'search' && (
        <>
          {selectedEntity ? (
            <SpotifyEntityDetail
              entity={selectedEntity}
              records={dataset.records}
              hasExtendedMetadata={dataset.hasExtendedMetadata}
              onBack={() => setSelectedEntity(null)}
              onSelectRelated={handleSelectRelated}
            />
          ) : (
            <div className="space-y-5">
              <div className="rounded-3xl border border-white/10 bg-zinc-900/65 p-5">
                <div className="flex flex-col gap-3 sm:flex-row">
                  <div className="relative flex-1">
                    <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" />
                    <input
                      type="text"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Buscar artista, canción, álbum, pódcast o episodio (sin tildes ni mayúsculas)..."
                      className="w-full rounded-xl border border-white/15 bg-black/40 py-2.5 pl-10 pr-4 text-sm text-white placeholder:text-zinc-500 focus:border-emerald-500 focus:outline-none"
                    />
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {(
                      [
                        { id: 'all', label: 'Todos' },
                        { id: 'artist', label: 'Artistas' },
                        { id: 'track', label: 'Canciones' },
                        { id: 'album', label: 'Álbumes' },
                        { id: 'show', label: 'Pódcasts' },
                        { id: 'episode', label: 'Episodios' },
                      ] as const
                    ).map((k) => (
                      <button
                        key={k.id}
                        type="button"
                        onClick={() => setKindFilter(k.id)}
                        className={`rounded-xl px-3 py-2 text-xs font-semibold transition ${
                          kindFilter === k.id
                            ? 'bg-emerald-500 text-black'
                            : 'border border-white/10 bg-white/5 text-zinc-300 hover:bg-white/10'
                        }`}
                      >
                        {k.label}
                      </button>
                    ))}
                  </div>
                </div>
                <p className="mt-2.5 text-[11px] text-zinc-400">
                  Índice local en memoria:{' '}
                  {index.entities.length.toLocaleString('es-ES')} elementos
                  indexados. Haz clic en cualquiera para abrir su ficha
                  detallada.
                </p>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {searchResults.map((ent) => (
                  <button
                    key={ent.id}
                    type="button"
                    onClick={() => setSelectedEntity(ent)}
                    className="group flex flex-col justify-between rounded-2xl border border-white/10 bg-zinc-900/65 p-4 text-left transition hover:border-emerald-400/50 hover:bg-zinc-900"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="rounded-md border border-white/10 bg-white/5 px-2 py-0.5 text-[10px] font-bold uppercase text-zinc-300">
                          {KIND_BADGE[ent.kind]}
                        </span>
                        <span className="font-mono text-[11px] text-emerald-400">
                          {ent.plays.toLocaleString('es-ES')} plays
                        </span>
                      </div>
                      <p className="mt-2 truncate font-display text-base font-bold text-white group-hover:text-emerald-300">
                        {ent.name}
                      </p>
                      <p className="truncate text-xs text-zinc-400">
                        {ent.subtitle}
                      </p>
                    </div>
                    <div className="mt-3 flex items-center justify-between border-t border-white/5 pt-2.5 text-[11px] text-zinc-500">
                      <span>{ent.minutes.toLocaleString('es-ES')} min</span>
                      <span>
                        {ent.firstDay} → {ent.lastDay}
                      </span>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}
        </>
      )}

      {/* 2. POR FECHAS */}
      {subTab === 'dates' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
            {/* Controls + Calendar */}
            <div className="space-y-4 rounded-3xl border border-white/10 bg-zinc-900/65 p-5">
              <div className="flex flex-wrap gap-1.5">
                {(
                  [
                    { id: 'day', label: 'Día' },
                    { id: 'week', label: 'Semana' },
                    { id: 'month', label: 'Mes' },
                    { id: 'year', label: 'Año' },
                    { id: 'relative', label: 'Últimos/Sig. N' },
                    { id: 'custom', label: 'Rango manual' },
                  ] as const
                ).map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setPeriodMode(m.id)}
                    className={`rounded-lg px-2.5 py-1.5 text-xs font-semibold transition ${
                      periodMode === m.id
                        ? 'bg-emerald-500 text-black'
                        : 'border border-white/10 bg-white/5 text-zinc-300 hover:bg-white/10'
                    }`}
                  >
                    {m.label}
                  </button>
                ))}
              </div>

              {periodMode === 'custom' ? (
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="text-[11px] text-zinc-400">Desde</label>
                    <input
                      type="date"
                      value={customFrom}
                      onChange={(e) => setCustomFrom(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-white/15 bg-black/40 px-2.5 py-1.5 text-xs text-white"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] text-zinc-400">Hasta</label>
                    <input
                      type="date"
                      value={customTo}
                      onChange={(e) => setCustomTo(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-white/15 bg-black/40 px-2.5 py-1.5 text-xs text-white"
                    />
                  </div>
                </div>
              ) : (
                <div className="space-y-2">
                  <label className="text-[11px] text-zinc-400">
                    Fecha de referencia
                  </label>
                  <input
                    type="date"
                    value={anchorDay}
                    onChange={(e) => {
                      setAnchorDay(e.target.value);
                      if (e.target.value.length >= 7) {
                        setCalMonth(e.target.value.slice(0, 7));
                      }
                    }}
                    className="w-full rounded-xl border border-white/15 bg-black/40 px-3 py-1.5 text-xs text-white"
                  />
                </div>
              )}

              {periodMode === 'relative' && (
                <div className="grid grid-cols-3 gap-2">
                  <select
                    value={relDir}
                    onChange={(e) =>
                      setRelDir(e.target.value as RelativeDirection)
                    }
                    className="rounded-xl border border-white/15 bg-black/40 px-2 py-1.5 text-xs text-white"
                  >
                    <option value="last">Últimos</option>
                    <option value="next">Siguientes</option>
                  </select>
                  <input
                    type="number"
                    min={1}
                    max={365}
                    value={relCount}
                    onChange={(e) => setRelCount(Number(e.target.value) || 1)}
                    className="rounded-xl border border-white/15 bg-black/40 px-2 py-1.5 text-xs text-white"
                  />
                  <select
                    value={relUnit}
                    onChange={(e) => setRelUnit(e.target.value as RelativeUnit)}
                    className="rounded-xl border border-white/15 bg-black/40 px-2 py-1.5 text-xs text-white"
                  >
                    <option value="days">Días</option>
                    <option value="weeks">Semanas</option>
                    <option value="months">Meses</option>
                    <option value="years">Años</option>
                  </select>
                </div>
              )}

              {/* Activity Calendar */}
              <div className="rounded-2xl border border-white/10 bg-black/30 p-3">
                <div className="mb-2 flex items-center justify-between">
                  <button
                    type="button"
                    onClick={() => shiftCalMonth(-1)}
                    className="rounded-lg p-1 text-zinc-400 hover:bg-white/10 hover:text-white"
                  >
                    <ChevronLeft className="h-4 w-4" />
                  </button>
                  <span className="text-xs font-bold text-white">
                    {MONTH_NAMES_ES[Number(calMonth.split('-')[1]) - 1]}{' '}
                    {calMonth.split('-')[0]}
                  </span>
                  <button
                    type="button"
                    onClick={() => shiftCalMonth(1)}
                    className="rounded-lg p-1 text-zinc-400 hover:bg-white/10 hover:text-white"
                  >
                    <ChevronRight className="h-4 w-4" />
                  </button>
                </div>
                <div className="grid grid-cols-7 gap-1 text-center text-[10px] text-zinc-500">
                  {WEEKDAY_NAMES_ES.map((d) => (
                    <span key={d}>{d[0]}</span>
                  ))}
                </div>
                <div className="mt-1 grid grid-cols-7 gap-1">
                  {calendarDays.map((c, idx) =>
                    c.dayKey ? (
                      <button
                        key={c.dayKey}
                        type="button"
                        onClick={() => setAnchorDay(c.dayKey!)}
                        title={`${c.dayKey}: ${c.minutes} min`}
                        className={`aspect-square rounded-md text-[11px] font-medium transition ${
                          c.dayKey === anchorDay
                            ? 'ring-2 ring-white bg-emerald-500 text-black font-bold'
                            : c.minutes > 0
                              ? 'bg-emerald-500/30 text-emerald-100 hover:bg-emerald-500/50'
                              : 'bg-white/[0.03] text-zinc-500 hover:bg-white/10'
                        }`}
                      >
                        {c.dayNum}
                      </button>
                    ) : (
                      <div key={`empty-${idx}`} />
                    ),
                  )}
                </div>
              </div>
            </div>

            {/* Period Breakdown */}
            <div className="space-y-5 lg:col-span-2">
              <div className="rounded-3xl border border-white/10 bg-zinc-900/65 p-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="font-display text-xl font-bold text-white">
                      {periodBreakdown.label}
                    </h3>
                    <p className="text-xs text-zinc-400">
                      {periodBreakdown.fromDay} → {periodBreakdown.toDay}
                    </p>
                  </div>
                  <div className="flex gap-3 text-xs">
                    <span className="rounded-xl bg-black/40 px-3 py-1.5 text-emerald-300 font-semibold">
                      {periodBreakdown.totalMinutes.toLocaleString('es-ES')} min
                    </span>
                    <span className="rounded-xl bg-black/40 px-3 py-1.5 text-white font-semibold">
                      {periodBreakdown.validPlays} plays
                    </span>
                    <span className="rounded-xl bg-black/40 px-3 py-1.5 text-zinc-300">
                      {periodBreakdown.uniqueArtists} artistas
                    </span>
                  </div>
                </div>

                <div className="mt-4 h-44 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={periodBreakdown.evolution}>
                      <XAxis
                        dataKey="key"
                        tick={{ fill: '#a1a1aa', fontSize: 10 }}
                        tickLine={false}
                        axisLine={false}
                      />
                      <YAxis
                        tick={{ fill: '#71717a', fontSize: 10 }}
                        tickLine={false}
                        axisLine={false}
                        width={36}
                      />
                      <Tooltip
                        contentStyle={{
                          backgroundColor: '#0d1018',
                          borderColor: 'rgba(255,255,255,0.15)',
                          borderRadius: '10px',
                          fontSize: '12px',
                        }}
                        formatter={(v: number) => [`${v} min`, 'Escucha']}
                      />
                      <Bar
                        dataKey="minutes"
                        fill="#1DB954"
                        radius={[4, 4, 0, 0]}
                      />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                <div className="rounded-2xl border border-white/10 bg-zinc-900/65 p-4">
                  <p className="text-xs font-bold text-white">
                    Top Artistas del tramo
                  </p>
                  <div className="mt-2.5 space-y-1.5">
                    {periodBreakdown.topArtists.slice(0, 6).map((a, i) => (
                      <div
                        key={a.name}
                        className="flex justify-between text-xs text-zinc-300"
                      >
                        <span className="truncate">
                          {i + 1}. {a.name}
                        </span>
                        <span className="shrink-0 font-mono text-zinc-400">
                          {a.plays} ({a.minutes}m)
                        </span>
                      </div>
                    ))}
                    {periodBreakdown.topArtists.length === 0 && (
                      <p className="text-xs text-zinc-500">
                        Sin escuchas en estas fechas.
                      </p>
                    )}
                  </div>
                </div>

                <div className="rounded-2xl border border-white/10 bg-zinc-900/65 p-4">
                  <p className="text-xs font-bold text-white">
                    Top Canciones del tramo
                  </p>
                  <div className="mt-2.5 space-y-1.5">
                    {periodBreakdown.topTracks.slice(0, 6).map((t, i) => (
                      <div
                        key={`${t.title}-${i}`}
                        className="flex justify-between gap-2 text-xs text-zinc-300"
                      >
                        <span className="truncate">
                          {i + 1}. {t.title} — {t.artist}
                        </span>
                        <span className="shrink-0 font-mono text-zinc-400">
                          {t.plays}
                        </span>
                      </div>
                    ))}
                    {periodBreakdown.topTracks.length === 0 && (
                      <p className="text-xs text-zinc-500">
                        Sin escuchas en estas fechas.
                      </p>
                    )}
                  </div>
                </div>
              </div>

              {periodMode === 'day' &&
                periodBreakdown.onThisDayYears.length > 0 && (
                  <div className="rounded-2xl border border-emerald-500/20 bg-emerald-500/5 p-4">
                    <p className="text-xs font-bold text-emerald-300">
                      Un día como este ({anchorDay.slice(5)}) en otros años
                    </p>
                    <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-3">
                      {periodBreakdown.onThisDayYears.map((y) => (
                        <div
                          key={y.year}
                          className="rounded-xl border border-white/10 bg-black/30 p-3 text-xs"
                        >
                          <p className="font-mono font-bold text-white">
                            {y.year}
                          </p>
                          <p className="text-zinc-400">
                            {y.minutes} min • {y.plays} plays
                          </p>
                          {y.topTrack && (
                            <p className="mt-1 truncate text-[11px] text-emerald-300">
                              Top: {y.topTrack}
                            </p>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                )}
            </div>
          </div>

          {/* Chronological log for the selected period */}
          {periodBreakdown.records.length > 0 && (
            <div className="rounded-3xl border border-white/10 bg-zinc-900/65 p-5">
              <p className="mb-3 text-sm font-bold text-white">
                Registro cronológico del tramo ({periodBreakdown.records.length}{' '}
                eventos)
              </p>
              <div className="max-h-72 overflow-y-auto rounded-2xl border border-white/10">
                <table className="w-full text-left text-xs">
                  <thead className="sticky top-0 bg-zinc-900 text-zinc-400">
                    <tr>
                      <th className="px-3 py-2">Hora</th>
                      <th className="px-3 py-2">Canción / Episodio</th>
                      <th className="px-3 py-2">Artista / Show</th>
                      <th className="px-3 py-2">Duración</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/5">
                    {periodBreakdown.records.slice(0, 150).map((r) => (
                      <tr key={r.id}>
                        <td className="whitespace-nowrap px-3 py-1.5 font-mono text-[11px] text-zinc-400">
                          {r.dayKey} {String(r.hour).padStart(2, '0')}:
                          {String(new Date(r.ts).getMinutes()).padStart(2, '0')}
                        </td>
                        <td className="max-w-[220px] truncate px-3 py-1.5 text-white">
                          {r.title}
                        </td>
                        <td className="max-w-[180px] truncate px-3 py-1.5 text-zinc-300">
                          {r.artist}
                        </td>
                        <td className="px-3 py-1.5 font-mono text-zinc-400">
                          {Math.round(r.msPlayed / 1000)}s
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}

      {/* 3. CONSULTAS COMBINADAS */}
      {subTab === 'queries' && (
        <div className="space-y-6">
          <div className="rounded-3xl border border-white/10 bg-zinc-900/65 p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-semibold text-zinc-300">
                  Consultas rápidas:
                </span>
                <button
                  type="button"
                  onClick={() => applyQueryPreset('night')}
                  className="rounded-lg border border-white/10 bg-white/5 px-2.5 py-1 text-xs text-zinc-200 hover:bg-white/10"
                >
                  De madrugada
                </button>
                <button
                  type="button"
                  onClick={() => applyQueryPreset('weekend')}
                  className="rounded-lg border border-white/10 bg-white/5 px-2.5 py-1 text-xs text-zinc-200 hover:bg-white/10"
                >
                  Fines de semana
                </button>
                {dataset.hasExtendedMetadata && (
                  <button
                    type="button"
                    onClick={() => applyQueryPreset('skips')}
                    className="rounded-lg border border-white/10 bg-white/5 px-2.5 py-1 text-xs text-zinc-200 hover:bg-white/10"
                  >
                    Lo que más salto
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => applyQueryPreset('podcasts')}
                  className="rounded-lg border border-white/10 bg-white/5 px-2.5 py-1 text-xs text-zinc-200 hover:bg-white/10"
                >
                  Pódcasts
                </button>
              </div>
              <button
                type="button"
                onClick={() => setQueryState(DEFAULT_QUERY)}
                className="text-xs text-zinc-400 hover:text-white"
              >
                Limpiar filtros
              </button>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <input
                type="text"
                placeholder="Texto libre..."
                value={queryState.text}
                onChange={(e) =>
                  setQueryState((q) => ({ ...q, text: e.target.value }))
                }
                className="rounded-xl border border-white/15 bg-black/40 px-3 py-2 text-xs text-white placeholder:text-zinc-500"
              />
              <input
                type="text"
                placeholder="Artista..."
                value={queryState.artistFilter}
                onChange={(e) =>
                  setQueryState((q) => ({ ...q, artistFilter: e.target.value }))
                }
                className="rounded-xl border border-white/15 bg-black/40 px-3 py-2 text-xs text-white placeholder:text-zinc-500"
              />
              <input
                type="text"
                placeholder="Canción..."
                value={queryState.trackFilter}
                onChange={(e) =>
                  setQueryState((q) => ({ ...q, trackFilter: e.target.value }))
                }
                className="rounded-xl border border-white/15 bg-black/40 px-3 py-2 text-xs text-white placeholder:text-zinc-500"
              />
              <input
                type="text"
                placeholder="Álbum..."
                value={queryState.albumFilter}
                onChange={(e) =>
                  setQueryState((q) => ({ ...q, albumFilter: e.target.value }))
                }
                className="rounded-xl border border-white/15 bg-black/40 px-3 py-2 text-xs text-white placeholder:text-zinc-500"
              />

              <input
                type="date"
                value={queryState.fromDay}
                onChange={(e) =>
                  setQueryState((q) => ({ ...q, fromDay: e.target.value }))
                }
                className="rounded-xl border border-white/15 bg-black/40 px-3 py-2 text-xs text-white"
              />
              <input
                type="date"
                value={queryState.toDay}
                onChange={(e) =>
                  setQueryState((q) => ({ ...q, toDay: e.target.value }))
                }
                className="rounded-xl border border-white/15 bg-black/40 px-3 py-2 text-xs text-white"
              />
              <select
                value={queryState.contentType}
                onChange={(e) =>
                  setQueryState((q) => ({
                    ...q,
                    contentType: e.target.value as StructuredQuery['contentType'],
                  }))
                }
                className="rounded-xl border border-white/15 bg-black/40 px-3 py-2 text-xs text-white"
              >
                <option value="all">Tipo: Todos</option>
                <option value="track">Solo música</option>
                <option value="episode">Solo pódcasts</option>
                <option value="audiobook">Solo audiolibros</option>
              </select>
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="number"
                  placeholder="Mín (s)"
                  value={queryState.minSeconds}
                  onChange={(e) =>
                    setQueryState((q) => ({ ...q, minSeconds: e.target.value }))
                  }
                  className="rounded-xl border border-white/15 bg-black/40 px-2.5 py-2 text-xs text-white placeholder:text-zinc-500"
                />
                <input
                  type="number"
                  placeholder="Máx (s)"
                  value={queryState.maxSeconds}
                  onChange={(e) =>
                    setQueryState((q) => ({ ...q, maxSeconds: e.target.value }))
                  }
                  className="rounded-xl border border-white/15 bg-black/40 px-2.5 py-2 text-xs text-white placeholder:text-zinc-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <input
                  type="number"
                  min={0}
                  max={23}
                  placeholder="Hora desde"
                  value={queryState.hourFrom}
                  onChange={(e) =>
                    setQueryState((q) => ({ ...q, hourFrom: e.target.value }))
                  }
                  className="rounded-xl border border-white/15 bg-black/40 px-2.5 py-2 text-xs text-white placeholder:text-zinc-500"
                />
                <input
                  type="number"
                  min={0}
                  max={23}
                  placeholder="Hora hasta"
                  value={queryState.hourTo}
                  onChange={(e) =>
                    setQueryState((q) => ({ ...q, hourTo: e.target.value }))
                  }
                  className="rounded-xl border border-white/15 bg-black/40 px-2.5 py-2 text-xs text-white placeholder:text-zinc-500"
                />
              </div>
              <select
                value={queryState.weekday}
                onChange={(e) =>
                  setQueryState((q) => ({ ...q, weekday: e.target.value }))
                }
                className="rounded-xl border border-white/15 bg-black/40 px-3 py-2 text-xs text-white"
              >
                <option value="">Día semana: Cualquiera</option>
                <option value="weekend">Fines de semana (Sáb-Dom)</option>
                {WEEKDAY_NAMES_ES.map((d, idx) => (
                  <option key={d} value={String(idx)}>
                    {d}
                  </option>
                ))}
              </select>
              <select
                value={queryState.month}
                onChange={(e) =>
                  setQueryState((q) => ({ ...q, month: e.target.value }))
                }
                className="rounded-xl border border-white/15 bg-black/40 px-3 py-2 text-xs text-white"
              >
                <option value="">Mes: Cualquiera</option>
                {MONTH_NAMES_ES.map((m, idx) => (
                  <option key={m} value={String(idx + 1).padStart(2, '0')}>
                    {m}
                  </option>
                ))}
              </select>

              <div className="grid grid-cols-2 gap-2">
                <select
                  value={queryState.groupBy}
                  onChange={(e) =>
                    setQueryState((q) => ({
                      ...q,
                      groupBy: e.target.value as QueryGroupBy,
                    }))
                  }
                  className="rounded-xl border border-emerald-500/40 bg-black/40 px-2 py-2 text-xs text-emerald-300"
                >
                  <option value="track">Agrupar: Canción</option>
                  <option value="artist">Artista</option>
                  <option value="album">Álbum</option>
                  <option value="play">Reproducción</option>
                  <option value="year">Año</option>
                  <option value="month">Mes</option>
                  <option value="day">Día</option>
                  <option value="hour">Hora</option>
                  <option value="weekday">Día semana</option>
                  {dataset.hasExtendedMetadata && (
                    <>
                      <option value="device">Dispositivo</option>
                      <option value="country">País</option>
                      <option value="reasonEnd">Motivo fin</option>
                    </>
                  )}
                </select>
                <select
                  value={queryState.sortBy}
                  onChange={(e) =>
                    setQueryState((q) => ({
                      ...q,
                      sortBy: e.target.value as QuerySortBy,
                    }))
                  }
                  className="rounded-xl border border-emerald-500/40 bg-black/40 px-2 py-2 text-xs text-emerald-300"
                >
                  <option value="plays">Orden: Plays</option>
                  <option value="minutes">Minutos</option>
                  <option value="skipRate">% Saltos</option>
                  <option value="firstPlay">1ª escucha</option>
                  <option value="lastPlay">Últ. escucha</option>
                  <option value="natural">Cronológico</option>
                </select>
              </div>
            </div>

            {dataset.hasExtendedMetadata && (
              <div className="grid grid-cols-2 gap-3 border-t border-white/10 pt-3 sm:grid-cols-4 lg:grid-cols-7">
                <select
                  value={queryState.device}
                  onChange={(e) =>
                    setQueryState((q) => ({ ...q, device: e.target.value }))
                  }
                  className="rounded-xl border border-white/15 bg-black/40 px-2.5 py-1.5 text-xs text-white"
                >
                  <option value="">Dispositivo: Todos</option>
                  {index.availableDevices.map((d) => (
                    <option key={d} value={d}>
                      {d}
                    </option>
                  ))}
                </select>
                <select
                  value={queryState.country}
                  onChange={(e) =>
                    setQueryState((q) => ({ ...q, country: e.target.value }))
                  }
                  className="rounded-xl border border-white/15 bg-black/40 px-2.5 py-1.5 text-xs text-white"
                >
                  <option value="">País: Todos</option>
                  {index.availableCountries.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
                <select
                  value={queryState.reasonEnd}
                  onChange={(e) =>
                    setQueryState((q) => ({ ...q, reasonEnd: e.target.value }))
                  }
                  className="rounded-xl border border-white/15 bg-black/40 px-2.5 py-1.5 text-xs text-white"
                >
                  <option value="">Motivo fin: Todos</option>
                  {index.availableEndReasons.map((r) => (
                    <option key={r} value={r}>
                      {r}
                    </option>
                  ))}
                </select>
                {(
                  [
                    { key: 'skipped', label: 'Saltada' },
                    { key: 'shuffle', label: 'Aleatorio' },
                    { key: 'offline', label: 'Sin conexión' },
                    { key: 'incognito', label: 'Privada' },
                  ] as const
                ).map((item) => (
                  <select
                    key={item.key}
                    value={queryState[item.key]}
                    onChange={(e) =>
                      setQueryState((q) => ({
                        ...q,
                        [item.key]: e.target.value as TriStateBool,
                      }))
                    }
                    className="rounded-xl border border-white/15 bg-black/40 px-2.5 py-1.5 text-xs text-white"
                  >
                    <option value="any">{item.label}: Todo</option>
                    <option value="yes">{item.label}: Sí</option>
                    <option value="no">{item.label}: No</option>
                  </select>
                ))}
              </div>
            )}
          </div>

          <div className="rounded-3xl border border-white/10 bg-zinc-900/65 p-5">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <div className="text-xs text-zinc-300">
                <strong>
                  {queryResult.matchedRecords.length.toLocaleString('es-ES')}
                </strong>{' '}
                registros ({queryResult.validPlays.toLocaleString('es-ES')}{' '}
                plays válidas •{' '}
                {queryResult.totalMinutes.toLocaleString('es-ES')} min •{' '}
                {queryResult.skipRatePct}% saltos) •{' '}
                <strong>{queryResult.rows.length}</strong> grupos
              </div>
              <button
                type="button"
                onClick={handleExportQueryCsv}
                disabled={queryResult.matchedRecords.length === 0}
                className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/10 px-3.5 py-1.5 text-xs font-semibold text-white transition hover:bg-white/20 disabled:opacity-40"
              >
                <Download className="h-3.5 w-3.5" />
                Exportar CSV
              </button>
            </div>

            <div className="max-h-[420px] overflow-y-auto rounded-2xl border border-white/10">
              <table className="w-full text-left text-xs">
                <thead className="sticky top-0 bg-zinc-900 text-zinc-400">
                  <tr>
                    <th className="px-3 py-2">#</th>
                    <th className="px-3 py-2">Elemento</th>
                    <th className="px-3 py-2">Plays</th>
                    <th className="px-3 py-2">Minutos</th>
                    <th className="px-3 py-2">Saltos</th>
                    <th className="px-3 py-2">Rango</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5">
                  {queryResult.rows.slice(0, 150).map((row, idx) => (
                    <tr key={row.key} className="hover:bg-white/[0.03]">
                      <td className="px-3 py-2 font-mono text-zinc-500">
                        {idx + 1}
                      </td>
                      <td className="max-w-[260px] px-3 py-2">
                        <p className="truncate font-semibold text-white">
                          {row.label}
                        </p>
                        {row.sublabel && (
                          <p className="truncate text-[11px] text-zinc-400">
                            {row.sublabel}
                          </p>
                        )}
                      </td>
                      <td className="px-3 py-2 font-mono text-emerald-300">
                        {row.plays}
                      </td>
                      <td className="px-3 py-2 font-mono text-zinc-300">
                        {row.minutes}
                      </td>
                      <td className="px-3 py-2 font-mono text-zinc-400">
                        {row.skipRatePct}%
                      </td>
                      <td className="whitespace-nowrap px-3 py-2 font-mono text-[11px] text-zinc-500">
                        {row.firstDay} → {row.lastDay}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* 4. COMPARAR (HASTA 4) */}
      {subTab === 'compare' && (
        <div className="space-y-6">
          <div className="rounded-3xl border border-white/10 bg-zinc-900/65 p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="font-display text-lg font-bold text-white">
                  Comparar artistas, canciones o álbumes (máx. 4)
                </h3>
                <p className="text-xs text-zinc-400">
                  Añade elementos para comparar sus métricas globales y
                  evolución anual.
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                {compareEntitiesList.map((ent, idx) => (
                  <span
                    key={ent.id}
                    className="inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold text-white"
                    style={{
                      borderColor: COMPARE_COLORS[idx],
                      backgroundColor: `${COMPARE_COLORS[idx]}20`,
                    }}
                  >
                    {ent.name}
                    <button
                      type="button"
                      onClick={() =>
                        setCompareIds((ids) => ids.filter((i) => i !== ent.id))
                      }
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </span>
                ))}
              </div>
            </div>

            {compareIds.length < 4 && (
              <div className="space-y-2">
                <input
                  type="text"
                  value={compareSearch}
                  onChange={(e) => setCompareSearch(e.target.value)}
                  placeholder="Buscar artista, canción o álbum para añadir a la comparación..."
                  className="w-full rounded-xl border border-white/15 bg-black/40 px-3.5 py-2 text-xs text-white placeholder:text-zinc-500"
                />
                <div className="flex flex-wrap gap-1.5">
                  {compareCandidates.map((cand) => (
                    <button
                      key={cand.id}
                      type="button"
                      onClick={() =>
                        setCompareIds((ids) =>
                          ids.length < 4 ? [...ids, cand.id] : ids,
                        )
                      }
                      className="inline-flex items-center gap-1 rounded-lg border border-white/10 bg-white/5 px-2.5 py-1 text-[11px] text-zinc-200 hover:bg-white/15"
                    >
                      <Plus className="h-3 w-3 text-emerald-400" />
                      {cand.name} ({KIND_BADGE[cand.kind]})
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          {compareResult.items.length > 0 && (
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
              <div className="overflow-x-auto rounded-3xl border border-white/10 bg-zinc-900/65 p-5">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-white/10 text-zinc-400">
                      <th className="py-2 pr-3">Métrica</th>
                      {compareResult.items.map((it, idx) => (
                        <th
                          key={it.entity.id}
                          className="py-2 px-2 font-bold"
                          style={{ color: COMPARE_COLORS[idx] }}
                        >
                          {it.entity.name}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/5 text-zinc-200">
                    <tr>
                      <td className="py-2 text-zinc-400">Reproducciones</td>
                      {compareResult.items.map((it) => (
                        <td key={it.entity.id} className="px-2 py-2 font-mono">
                          {it.plays.toLocaleString('es-ES')}
                        </td>
                      ))}
                    </tr>
                    <tr>
                      <td className="py-2 text-zinc-400">Tiempo (min)</td>
                      {compareResult.items.map((it) => (
                        <td key={it.entity.id} className="px-2 py-2 font-mono">
                          {it.minutes.toLocaleString('es-ES')}
                        </td>
                      ))}
                    </tr>
                    <tr>
                      <td className="py-2 text-zinc-400">Días activos</td>
                      {compareResult.items.map((it) => (
                        <td key={it.entity.id} className="px-2 py-2 font-mono">
                          {it.activeDays}
                        </td>
                      ))}
                    </tr>
                    <tr>
                      <td className="py-2 text-zinc-400">Racha máx</td>
                      {compareResult.items.map((it) => (
                        <td key={it.entity.id} className="px-2 py-2 font-mono">
                          {it.longestStreakDays}d
                        </td>
                      ))}
                    </tr>
                    <tr>
                      <td className="py-2 text-zinc-400">Mejor día</td>
                      {compareResult.items.map((it) => (
                        <td key={it.entity.id} className="px-2 py-2 font-mono text-[11px]">
                          {it.bestDay
                            ? `${it.bestDay.day} (${it.bestDay.plays})`
                            : '-'}
                        </td>
                      ))}
                    </tr>
                    <tr>
                      <td className="py-2 text-zinc-400">1ª → Última</td>
                      {compareResult.items.map((it) => (
                        <td key={it.entity.id} className="px-2 py-2 font-mono text-[11px]">
                          {it.firstDate} → {it.lastDate}
                        </td>
                      ))}
                    </tr>
                    {dataset.hasExtendedMetadata && (
                      <tr>
                        <td className="py-2 text-zinc-400">% Saltos</td>
                        {compareResult.items.map((it) => (
                          <td key={it.entity.id} className="px-2 py-2 font-mono">
                            {it.skipRatePct}%
                          </td>
                        ))}
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>

              <div className="rounded-3xl border border-white/10 bg-zinc-900/65 p-5">
                <h4 className="font-display text-base font-bold text-white">
                  Evolución anual comparada (minutos)
                </h4>
                <div className="mt-4 h-64 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={compareResult.yearlySeries}>
                      <CartesianGrid
                        strokeDasharray="3 3"
                        stroke="rgba(255,255,255,0.06)"
                        vertical={false}
                      />
                      <XAxis
                        dataKey="year"
                        tick={{ fill: '#a1a1aa', fontSize: 11 }}
                        tickLine={false}
                        axisLine={false}
                      />
                      <YAxis
                        tick={{ fill: '#71717a', fontSize: 11 }}
                        tickLine={false}
                        axisLine={false}
                        width={40}
                      />
                      <Tooltip
                        contentStyle={{
                          backgroundColor: '#0d1018',
                          borderColor: 'rgba(255,255,255,0.15)',
                          borderRadius: '10px',
                          fontSize: '12px',
                        }}
                      />
                      <Legend />
                      {compareResult.items.map((it, idx) => (
                        <Bar
                          key={it.entity.id}
                          dataKey={`e${idx}`}
                          name={it.entity.name}
                          fill={COMPARE_COLORS[idx]}
                          radius={[4, 4, 0, 0]}
                        />
                      ))}
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* 5. CURIOSIDADES */}
      {subTab === 'curiosities' && (
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
          <div className="rounded-3xl border border-white/10 bg-zinc-900/65 p-5">
            <h4 className="font-display text-base font-bold text-white">
              Canciones repetidas seguidas
            </h4>
            <div className="mt-3 space-y-2 text-xs">
              {curiosities.consecutiveRepeats.map((c, i) => (
                <div
                  key={i}
                  className="flex justify-between gap-2 rounded-xl bg-black/30 px-3 py-2"
                >
                  <span className="truncate text-white">
                    {c.title} — <span className="text-zinc-400">{c.artist}</span>
                  </span>
                  <span className="shrink-0 font-mono text-emerald-300">
                    {c.count}x ({c.day})
                  </span>
                </div>
              ))}
              {curiosities.consecutiveRepeats.length === 0 && (
                <p className="text-xs text-zinc-500">Sin rachas de 3+ seguidas.</p>
              )}
            </div>
          </div>

          <div className="rounded-3xl border border-white/10 bg-zinc-900/65 p-5">
            <h4 className="font-display text-base font-bold text-white">
              Maratones de un artista
            </h4>
            <div className="mt-3 space-y-2 text-xs">
              {curiosities.artistMarathons.map((m, i) => (
                <div
                  key={i}
                  className="flex justify-between gap-2 rounded-xl bg-black/30 px-3 py-2"
                >
                  <span className="truncate text-white">{m.artist}</span>
                  <span className="shrink-0 font-mono text-cyan-300">
                    {m.count} seguidas ({m.minutes}m)
                  </span>
                </div>
              ))}
              {curiosities.artistMarathons.length === 0 && (
                <p className="text-xs text-zinc-500">Sin maratones de 5+ seguidas.</p>
              )}
            </div>
          </div>

          <div className="rounded-3xl border border-white/10 bg-zinc-900/65 p-5">
            <h4 className="font-display text-base font-bold text-white">
              Obsesiones de un solo día
            </h4>
            <div className="mt-3 space-y-2 text-xs">
              {curiosities.dayObsessions.map((o, i) => (
                <div
                  key={i}
                  className="flex justify-between gap-2 rounded-xl bg-black/30 px-3 py-2"
                >
                  <span className="truncate text-white">
                    {o.title} — <span className="text-zinc-400">{o.artist}</span>
                  </span>
                  <span className="shrink-0 font-mono text-amber-300">
                    {o.count}x ({o.day})
                  </span>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-3xl border border-white/10 bg-zinc-900/65 p-5">
            <h4 className="font-display text-base font-bold text-white">
              Días con más música
            </h4>
            <div className="mt-3 space-y-2 text-xs">
              {curiosities.biggestDays.map((d) => (
                <div
                  key={d.day}
                  className="flex justify-between rounded-xl bg-black/30 px-3 py-2"
                >
                  <span className="font-mono text-white">{d.day}</span>
                  <span className="font-mono text-emerald-300">
                    {d.minutes} min ({d.plays} plays)
                  </span>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-3xl border border-white/10 bg-zinc-900/65 p-5">
            <h4 className="font-display text-base font-bold text-white">
              Regresos tras largas pausas
            </h4>
            <div className="mt-3 space-y-2 text-xs">
              {curiosities.comebacks.map((c, i) => (
                <div
                  key={i}
                  className="flex justify-between gap-2 rounded-xl bg-black/30 px-3 py-2"
                >
                  <span className="truncate text-white">
                    {c.title} — <span className="text-zinc-400">{c.artist}</span>
                  </span>
                  <span className="shrink-0 font-mono text-violet-300">
                    +{c.gapDays}d ({c.returnedDay})
                  </span>
                </div>
              ))}
              {curiosities.comebacks.length === 0 && (
                <p className="text-xs text-zinc-500">Sin pausas mayores de 90 días.</p>
              )}
            </div>
          </div>

          <div className="rounded-3xl border border-white/10 bg-zinc-900/65 p-5">
            <h4 className="font-display text-base font-bold text-white">
              Artistas más explorados
            </h4>
            <div className="mt-3 space-y-2 text-xs">
              {curiosities.mostExploredArtists.map((a) => (
                <div
                  key={a.artist}
                  className="flex justify-between rounded-xl bg-black/30 px-3 py-2"
                >
                  <span className="truncate text-white">{a.artist}</span>
                  <span className="shrink-0 font-mono text-zinc-300">
                    {a.uniqueTracks} temas
                  </span>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-3xl border border-white/10 bg-zinc-900/65 p-5">
            <h4 className="font-display text-base font-bold text-white">
              Artistas de una sola canción
            </h4>
            <p className="mt-0.5 text-[11px] text-zinc-400">
              Además tienes {curiosities.onePlayTracksCount.toLocaleString('es-ES')}{' '}
              canciones oídas 1 sola vez.
            </p>
            <div className="mt-3 space-y-2 text-xs">
              {curiosities.oneTrackArtists.map((a) => (
                <div
                  key={a.artist}
                  className="flex justify-between gap-2 rounded-xl bg-black/30 px-3 py-2"
                >
                  <span className="truncate text-white">
                    {a.artist}: <span className="text-zinc-400">{a.track}</span>
                  </span>
                  <span className="shrink-0 font-mono text-zinc-300">
                    {a.plays}x
                  </span>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-3xl border border-white/10 bg-zinc-900/65 p-5">
            <h4 className="font-display text-base font-bold text-white">
              Música de madrugada (00h–05h)
            </h4>
            <div className="mt-3 space-y-2 text-xs">
              {curiosities.nightOwlTracks.map((t, i) => (
                <div
                  key={i}
                  className="flex justify-between gap-2 rounded-xl bg-black/30 px-3 py-2"
                >
                  <span className="truncate text-white">
                    {t.title} — <span className="text-zinc-400">{t.artist}</span>
                  </span>
                  <span className="shrink-0 font-mono text-indigo-300">
                    {t.plays}x
                  </span>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-3xl border border-white/10 bg-zinc-900/65 p-5">
            <h4 className="font-display text-base font-bold text-white">
              Primeras canciones del historial
            </h4>
            <div className="mt-3 space-y-2 text-xs">
              {curiosities.earliestTracks.map((t, i) => (
                <div
                  key={i}
                  className="flex justify-between gap-2 rounded-xl bg-black/30 px-3 py-2"
                >
                  <span className="truncate text-white">
                    {t.title} — <span className="text-zinc-400">{t.artist}</span>
                  </span>
                  <span className="shrink-0 font-mono text-zinc-400">
                    {t.date}
                  </span>
                </div>
              ))}
            </div>
          </div>

          {dataset.hasExtendedMetadata && (
            <>
              <div className="rounded-3xl border border-white/10 bg-zinc-900/65 p-5">
                <h4 className="font-display text-base font-bold text-white">
                  Temas siempre saltados (3+ intentos)
                </h4>
                <div className="mt-3 space-y-2 text-xs">
                  {curiosities.alwaysSkipped.map((t, i) => (
                    <div
                      key={i}
                      className="flex justify-between gap-2 rounded-xl bg-black/30 px-3 py-2"
                    >
                      <span className="truncate text-white">
                        {t.title} — <span className="text-zinc-400">{t.artist}</span>
                      </span>
                      <span className="shrink-0 font-mono text-rose-300">
                        {t.records}/{t.records}
                      </span>
                    </div>
                  ))}
                  {curiosities.alwaysSkipped.length === 0 && (
                    <p className="text-xs text-zinc-500">Ninguno encontrado.</p>
                  )}
                </div>
              </div>

              <div className="rounded-3xl border border-white/10 bg-zinc-900/65 p-5">
                <h4 className="font-display text-base font-bold text-white">
                  Temas nunca saltados (8+ plays)
                </h4>
                <div className="mt-3 space-y-2 text-xs">
                  {curiosities.neverSkipped.map((t, i) => (
                    <div
                      key={i}
                      className="flex justify-between gap-2 rounded-xl bg-black/30 px-3 py-2"
                    >
                      <span className="truncate text-white">
                        {t.title} — <span className="text-zinc-400">{t.artist}</span>
                      </span>
                      <span className="shrink-0 font-mono text-emerald-300">
                        {t.plays}x
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
}
