import {
  Activity,
  Award,
  Calendar,
  Clock,
  Compass,
  Disc3,
  Flame,
  Globe,
  Headphones,
  Info,
  Mic,
  MonitorSmartphone,
  SkipForward,
  Sparkles,
  TrendingUp,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  computeSpotifySummaryStats,
  WEEKDAY_NAMES_ES,
  type TopEntityStat,
} from '../../lib/spotify/stats';
import type {
  SpotifyHistoryDataset,
  StatsPeriodPreset,
} from '../../types/spotify';

interface SpotifySummaryViewProps {
  dataset: SpotifyHistoryDataset;
  onInspectEntity?: (
    kind: 'artist' | 'track' | 'album',
    name: string,
    artistForSub?: string,
  ) => void;
}

const CHART_TOOLTIP_STYLE = {
  backgroundColor: '#0d1018',
  borderColor: 'rgba(255,255,255,0.15)',
  borderRadius: '12px',
  fontSize: '12px',
  color: '#fff',
};

function TopRankingCard({
  title,
  items,
  sortMode,
  kind,
  accentColor,
  onInspect,
}: {
  title: string;
  items: TopEntityStat[];
  sortMode: 'plays' | 'minutes';
  kind: 'artist' | 'track' | 'album';
  accentColor: string;
  onInspect?: (
    kind: 'artist' | 'track' | 'album',
    name: string,
    artistForSub?: string,
  ) => void;
}) {
  const [expanded, setExpanded] = useState(false);
  const visible = expanded ? items.slice(0, 50) : items.slice(0, 8);
  const maxVal =
    sortMode === 'plays' ? items[0]?.plays || 1 : items[0]?.minutes || 1;

  return (
    <div className="flex flex-col justify-between rounded-3xl border border-white/10 bg-zinc-900/65 p-5">
      <div>
        <div className="flex items-center justify-between gap-2">
          <h3 className="font-display text-base font-bold text-white">
            {title}
          </h3>
          <span className="text-[11px] text-zinc-400">
            Top {Math.min(items.length, 50)}
          </span>
        </div>

        <div className="mt-4 space-y-2.5">
          {visible.length === 0 ? (
            <p className="text-xs text-zinc-500">Sin datos en este periodo.</p>
          ) : (
            visible.map((item, idx) => {
              const val = sortMode === 'plays' ? item.plays : item.minutes;
              const pct = Math.max(4, Math.round((val / maxVal) * 100));
              const artistPart =
                kind === 'artist'
                  ? undefined
                  : item.subtitle.split('•')[0]?.trim();

              return (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => onInspect?.(kind, item.name, artistPart)}
                  className="group block w-full rounded-xl p-1.5 text-left transition hover:bg-white/[0.04]"
                >
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <div className="flex min-w-0 items-center gap-2.5">
                      <span
                        className="flex h-5 w-5 shrink-0 items-center justify-center rounded-md font-display text-[11px] font-bold text-black"
                        style={{
                          backgroundColor: idx === 0 ? accentColor : '#d4d4d8',
                        }}
                      >
                        {idx + 1}
                      </span>
                      <div className="min-w-0">
                        <p className="truncate font-semibold text-white group-hover:text-emerald-300">
                          {item.name}
                        </p>
                        <p className="truncate text-[11px] text-zinc-400">
                          {item.subtitle}
                        </p>
                      </div>
                    </div>
                    <span className="shrink-0 font-mono text-[11px] text-zinc-300">
                      {sortMode === 'plays'
                        ? `${item.plays.toLocaleString('es-ES')} plays`
                        : `${item.minutes.toLocaleString('es-ES')} min`}
                    </span>
                  </div>
                  <div className="mt-1.5 h-1 w-full overflow-hidden rounded-full bg-white/10">
                    <div
                      className="h-full rounded-full"
                      style={{ width: `${pct}%`, backgroundColor: accentColor }}
                    />
                  </div>
                </button>
              );
            })
          )}
        </div>
      </div>

      {items.length > 8 && (
        <button
          type="button"
          onClick={() => setExpanded((v) => !v)}
          className="mt-4 w-full rounded-xl border border-white/10 bg-white/5 py-2 text-xs font-semibold text-zinc-200 transition hover:bg-white/10"
        >
          {expanded
            ? 'Mostrar menos'
            : `Desplegar hasta ${Math.min(50, items.length)}`}
        </button>
      )}
    </div>
  );
}

export function SpotifySummaryView({
  dataset,
  onInspectEntity,
}: SpotifySummaryViewProps) {
  const [period, setPeriod] = useState<StatsPeriodPreset>('all');
  const [topSort, setTopSort] = useState<'plays' | 'minutes'>('minutes');

  const stats = useMemo(
    () => computeSpotifySummaryStats(dataset, period),
    [dataset, period],
  );

  // Build heatmap intensity helpers
  const maxHeatCell = useMemo(() => {
    let m = 1;
    for (const row of stats.schedule.heatmapMatrix) {
      for (const val of row) if (val > m) m = val;
    }
    return m;
  }, [stats.schedule.heatmapMatrix]);

  // Recent 180 active/calendar days for activity strip
  const calendarCells = useMemo(() => {
    const dayLookup = new Map(
      stats.evolution.dailyActivity.map((d) => [d.dayKey, d]),
    );
    const lastDayStr =
      stats.totals.lastDate !== '-'
        ? stats.totals.lastDate
        : new Date().toISOString().slice(0, 10);
    const [y, m, d] = lastDayStr.split('-').map(Number);
    const endDt = new Date(y, m - 1, d);
    const cells: Array<{ dayKey: string; minutes: number; plays: number }> = [];
    for (let i = 167; i >= 0; i--) {
      const dt = new Date(
        endDt.getFullYear(),
        endDt.getMonth(),
        endDt.getDate() - i,
      );
      const key = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(
        2,
        '0',
      )}-${String(dt.getDate()).padStart(2, '0')}`;
      const found = dayLookup.get(key);
      cells.push({
        dayKey: key,
        minutes: found?.minutes ?? 0,
        plays: found?.plays ?? 0,
      });
    }
    return cells;
  }, [stats.evolution.dailyActivity, stats.totals.lastDate]);

  const maxCalDayMins = useMemo(
    () => Math.max(1, ...calendarCells.map((c) => c.minutes)),
    [calendarCells],
  );

  return (
    <div className="space-y-8">
      {/* Period Selector & Computation Rules Note */}
      <div className="flex flex-col gap-4 rounded-3xl border border-white/10 bg-zinc-900/65 p-5 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap items-center gap-2">
          <span className="mr-1 inline-flex items-center gap-1.5 text-xs font-semibold text-zinc-300">
            <Calendar className="h-3.5 w-3.5 text-emerald-400" />
            Periodo:
          </span>
          {(
            [
              { id: 'all', label: 'Todo el historial' },
              { id: '12m', label: 'Últimos 12 meses' },
              { id: '6m', label: 'Últimos 6 meses' },
            ] as const
          ).map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => setPeriod(p.id)}
              className={`rounded-xl px-3 py-1.5 text-xs font-semibold transition ${
                period === p.id
                  ? 'bg-emerald-500 text-black'
                  : 'border border-white/10 bg-white/5 text-zinc-300 hover:bg-white/10'
              }`}
            >
              {p.label}
            </button>
          ))}

          {stats.availableYears.map((yr) => (
            <button
              key={yr}
              type="button"
              onClick={() => setPeriod(String(yr))}
              className={`rounded-xl px-3 py-1.5 text-xs font-semibold transition ${
                period === String(yr)
                  ? 'bg-emerald-500 text-black'
                  : 'border border-white/10 bg-white/5 text-zinc-300 hover:bg-white/10'
              }`}
            >
              {yr}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2 text-[11px] text-zinc-400">
          <Info className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
          <span>
            Válida ≥30s • Salto &lt;30s o marcado • Sesiones &gt;20 min pausa •
            Hora local
          </span>
        </div>
      </div>

      {/* Primary KPI Grid */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-white/10 bg-zinc-900/65 p-5">
          <p className="text-xs text-zinc-400">Tiempo total escuchado</p>
          <p className="mt-1.5 font-display text-3xl font-bold text-emerald-400">
            {stats.totals.totalHours.toLocaleString('es-ES')} h
          </p>
          <p className="mt-1 text-xs text-zinc-400">
            {stats.totals.totalMinutes.toLocaleString('es-ES')} min (
            {stats.totals.equivalentDays} días completos)
          </p>
        </div>

        <div className="rounded-2xl border border-white/10 bg-zinc-900/65 p-5">
          <p className="text-xs text-zinc-400">Reproducciones válidas</p>
          <p className="mt-1.5 font-display text-3xl font-bold text-white">
            {stats.totals.validPlays.toLocaleString('es-ES')}
          </p>
          <p className="mt-1 text-xs text-zinc-400">
            {stats.totals.totalRecords.toLocaleString('es-ES')} registros
            totales en el periodo
          </p>
        </div>

        <div className="rounded-2xl border border-white/10 bg-zinc-900/65 p-5">
          <p className="text-xs text-zinc-400">Catálogo único</p>
          <p className="mt-1.5 font-display text-3xl font-bold text-white">
            {stats.totals.uniqueTracks.toLocaleString('es-ES')}
          </p>
          <p className="mt-1 text-xs text-zinc-400">
            canciones • {stats.totals.uniqueArtists.toLocaleString('es-ES')}{' '}
            artistas • {stats.totals.uniqueAlbums.toLocaleString('es-ES')}{' '}
            álbumes
          </p>
        </div>

        <div className="rounded-2xl border border-white/10 bg-zinc-900/65 p-5">
          <p className="text-xs text-zinc-400">Constancia y racha</p>
          <p className="mt-1.5 font-display text-3xl font-bold text-white">
            {stats.totals.activeDays.toLocaleString('es-ES')} días
          </p>
          <p className="mt-1 text-xs text-zinc-400">
            Media {stats.totals.avgMinutesPerActiveDay} min/día • Racha máx:{' '}
            {stats.totals.longestStreakDays} días
          </p>
        </div>
      </div>

      {/* Highlights & Dates strip */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-white/10 bg-zinc-900/50 p-4">
          <div className="flex items-center gap-2 text-xs font-semibold text-emerald-300">
            <Sparkles className="h-3.5 w-3.5" />
            Primera canción del periodo
          </div>
          <p className="mt-2 truncate text-sm font-bold text-white">
            {stats.highlights.firstTrack?.title ?? '-'}
          </p>
          <p className="truncate text-xs text-zinc-400">
            {stats.highlights.firstTrack
              ? `${stats.highlights.firstTrack.artist} • ${stats.highlights.firstTrack.date}`
              : 'Sin datos'}
          </p>
        </div>

        <div className="rounded-2xl border border-white/10 bg-zinc-900/50 p-4">
          <div className="flex items-center gap-2 text-xs font-semibold text-amber-300">
            <Flame className="h-3.5 w-3.5" />
            Más repetida en un día
          </div>
          <p className="mt-2 truncate text-sm font-bold text-white">
            {stats.highlights.mostRepeatedInDay?.title ?? '-'}
          </p>
          <p className="truncate text-xs text-zinc-400">
            {stats.highlights.mostRepeatedInDay
              ? `${stats.highlights.mostRepeatedInDay.count} veces el ${stats.highlights.mostRepeatedInDay.day}`
              : 'Sin repeticiones'}
          </p>
        </div>

        <div className="rounded-2xl border border-white/10 bg-zinc-900/50 p-4">
          <div className="flex items-center gap-2 text-xs font-semibold text-cyan-300">
            <Award className="h-3.5 w-3.5" />
            Día récord de escucha
          </div>
          <p className="mt-2 text-sm font-bold text-white">
            {stats.highlights.recordDay
              ? `${stats.highlights.recordDay.minutes.toLocaleString('es-ES')} min`
              : '-'}
          </p>
          <p className="text-xs text-zinc-400">
            {stats.highlights.recordDay
              ? `${stats.highlights.recordDay.day} (${stats.highlights.recordDay.plays} plays)`
              : 'Sin datos'}
          </p>
        </div>

        <div className="rounded-2xl border border-white/10 bg-zinc-900/50 p-4">
          <div className="flex items-center gap-2 text-xs font-semibold text-violet-300">
            <Compass className="h-3.5 w-3.5" />
            Mayor descubrimiento
          </div>
          <p className="mt-2 text-sm font-bold text-white">
            {stats.highlights.topDiscoveryYear
              ? `Año ${stats.highlights.topDiscoveryYear.year}`
              : '-'}
          </p>
          <p className="text-xs text-zinc-400">
            {stats.highlights.topDiscoveryYear
              ? `${stats.highlights.topDiscoveryYear.newArtists.toLocaleString(
                  'es-ES',
                )} artistas nuevos`
              : `${stats.totals.firstDate} → ${stats.totals.lastDate}`}
          </p>
        </div>
      </div>

      {/* Tops Section */}
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-xl font-bold text-white">
              Rankings del periodo
            </h2>
            <p className="text-xs text-zinc-400">
              Pulsa en cualquier artista, canción o álbum para abrir su ficha
              detallada.
            </p>
          </div>
          <div className="inline-flex rounded-xl border border-white/10 bg-zinc-900 p-1">
            <button
              type="button"
              onClick={() => setTopSort('minutes')}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                topSort === 'minutes'
                  ? 'bg-emerald-500 text-black'
                  : 'text-zinc-300 hover:text-white'
              }`}
            >
              Por minutos
            </button>
            <button
              type="button"
              onClick={() => setTopSort('plays')}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                topSort === 'plays'
                  ? 'bg-emerald-500 text-black'
                  : 'text-zinc-300 hover:text-white'
              }`}
            >
              Por reproducciones
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
          <TopRankingCard
            title="Top Artistas"
            items={
              topSort === 'plays'
                ? stats.tops.artistsByPlays
                : stats.tops.artistsByMinutes
            }
            sortMode={topSort}
            kind="artist"
            accentColor="#1DB954"
            onInspect={onInspectEntity}
          />
          <TopRankingCard
            title="Top Canciones"
            items={
              topSort === 'plays'
                ? stats.tops.tracksByPlays
                : stats.tops.tracksByMinutes
            }
            sortMode={topSort}
            kind="track"
            accentColor="#10B981"
            onInspect={onInspectEntity}
          />
          <TopRankingCard
            title="Top Álbumes"
            items={
              topSort === 'plays'
                ? stats.tops.albumsByPlays
                : stats.tops.albumsByMinutes
            }
            sortMode={topSort}
            kind="album"
            accentColor="#06B6D4"
            onInspect={onInspectEntity}
          />
        </div>
      </div>

      {/* Evolution & Discovery Charts */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="rounded-3xl border border-white/10 bg-zinc-900/65 p-6">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h3 className="font-display text-lg font-bold text-white">
                Evolución mensual y descubrimientos
              </h3>
              <p className="text-xs text-zinc-400">
                Minutos escuchados por mes • Mes pico:{' '}
                {stats.schedule.bestMonth?.label ?? '-'}
              </p>
            </div>
            <TrendingUp className="h-4 w-4 text-emerald-400" />
          </div>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={stats.evolution.monthly}>
                <defs>
                  <linearGradient id="spotMonthGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#1DB954" stopOpacity={0.45} />
                    <stop offset="95%" stopColor="#1DB954" stopOpacity={0.02} />
                  </linearGradient>
                </defs>
                <CartesianGrid
                  strokeDasharray="3 3"
                  stroke="rgba(255,255,255,0.06)"
                  vertical={false}
                />
                <XAxis
                  dataKey="label"
                  tick={{ fill: '#a1a1aa', fontSize: 10 }}
                  tickLine={false}
                  axisLine={false}
                />
                <YAxis
                  tick={{ fill: '#71717a', fontSize: 10 }}
                  tickLine={false}
                  axisLine={false}
                  width={42}
                />
                <Tooltip
                  contentStyle={CHART_TOOLTIP_STYLE}
                  formatter={(value: number, name: string) => [
                    name === 'minutes'
                      ? `${value.toLocaleString('es-ES')} min`
                      : `${value} nuevos`,
                    name === 'minutes' ? 'Escucha' : 'Artistas nuevos',
                  ]}
                />
                <Area
                  type="monotone"
                  dataKey="minutes"
                  stroke="#1DB954"
                  strokeWidth={2}
                  fill="url(#spotMonthGrad)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
          <div className="mt-3 flex flex-wrap gap-4 text-xs text-zinc-400">
            <span>
              Estación favorita:{' '}
              <strong className="text-zinc-200">
                {stats.schedule.bestSeason?.label ?? '-'}
              </strong>
            </span>
            {stats.evolution.yearly.length > 1 && (
              <span>
                Años cubiertos:{' '}
                <strong className="text-zinc-200">
                  {stats.evolution.yearly.map((y) => `${y.year} (${y.hours}h)`).join(' • ')}
                </strong>
              </span>
            )}
          </div>
        </div>

        {/* Hourly + Dayparts */}
        <div className="rounded-3xl border border-white/10 bg-zinc-900/65 p-6">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h3 className="font-display text-lg font-bold text-white">
                Horarios y franjas del día
              </h3>
              <p className="text-xs text-zinc-400">
                Hora punta: {stats.schedule.peakHourLabel} • Día más activo:{' '}
                {stats.schedule.peakWeekday}
              </p>
            </div>
            <Clock className="h-4 w-4 text-emerald-400" />
          </div>
          <div className="h-48 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={stats.schedule.hourlyMinutes}>
                <CartesianGrid
                  strokeDasharray="3 3"
                  stroke="rgba(255,255,255,0.06)"
                  vertical={false}
                />
                <XAxis
                  dataKey="hour"
                  tick={{ fill: '#a1a1aa', fontSize: 10 }}
                  tickLine={false}
                  axisLine={false}
                  interval={2}
                  tickFormatter={(h) => `${h}h`}
                />
                <YAxis
                  tick={{ fill: '#71717a', fontSize: 10 }}
                  tickLine={false}
                  axisLine={false}
                  width={36}
                />
                <Tooltip
                  contentStyle={CHART_TOOLTIP_STYLE}
                  formatter={(v: number) => [`${v} min`, 'Escucha']}
                  labelFormatter={(h) => `${String(h).padStart(2, '0')}:00 h`}
                />
                <Bar dataKey="minutes" radius={[4, 4, 0, 0]}>
                  {stats.schedule.hourlyMinutes.map((pt) => (
                    <Cell
                      key={pt.hour}
                      fill={
                        pt.hour === stats.schedule.peakHour
                          ? '#1DB954'
                          : 'rgba(255,255,255,0.22)'
                      }
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
          <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
            {stats.schedule.dayparts.map((dp) => (
              <div
                key={dp.label}
                className="rounded-xl border border-white/10 bg-black/30 p-2.5"
              >
                <p className="text-[11px] font-semibold text-zinc-300">
                  {dp.label}
                </p>
                <p className="font-mono text-sm font-bold text-white">
                  {dp.pct}%
                </p>
                <p className="text-[10px] text-zinc-500">{dp.range}</p>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Heatmap 7x24 + Activity Calendar */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="rounded-3xl border border-white/10 bg-zinc-900/65 p-6">
          <h3 className="font-display text-base font-bold text-white">
            Mapa de calor (Día × Hora)
          </h3>
          <p className="mt-0.5 text-xs text-zinc-400">
            Distribución semanal de minutos escuchados según la hora local.
          </p>
          <div className="mt-4 space-y-1.5 overflow-x-auto">
            {stats.schedule.heatmapMatrix.map((row, wIdx) => (
              <div key={WEEKDAY_NAMES_ES[wIdx]} className="flex items-center gap-1.5">
                <span className="w-8 shrink-0 text-[11px] text-zinc-400">
                  {WEEKDAY_NAMES_ES[wIdx]}
                </span>
                <div className="grid flex-1 grid-cols-24 gap-1 min-w-[340px]">
                  {row.map((val, hIdx) => {
                    const ratio = val / maxHeatCell;
                    const bg =
                      val <= 0
                        ? 'rgba(255,255,255,0.05)'
                        : `rgba(29, 185, 84, ${0.18 + ratio * 0.82})`;
                    return (
                      <div
                        key={hIdx}
                        title={`${WEEKDAY_NAMES_ES[wIdx]} ${String(hIdx).padStart(
                          2,
                          '0',
                        )}:00 — ${Math.round(val)} min`}
                        className="h-4 rounded-[3px]"
                        style={{ backgroundColor: bg }}
                      />
                    );
                  })}
                </div>
              </div>
            ))}
            <div className="flex justify-between pl-9 text-[10px] text-zinc-500">
              <span>00h</span>
              <span>06h</span>
              <span>12h</span>
              <span>18h</span>
              <span>23h</span>
            </div>
          </div>
        </div>

        <div className="rounded-3xl border border-white/10 bg-zinc-900/65 p-6">
          <h3 className="font-display text-base font-bold text-white">
            Calendario de actividad (últimas 24 semanas del periodo)
          </h3>
          <p className="mt-0.5 text-xs text-zinc-400">
            Racha más larga: {stats.totals.longestStreakDays} días (
            {stats.totals.longestStreakRange})
          </p>
          <div className="mt-4 grid grid-cols-24 gap-1">
            {calendarCells.map((cell) => {
              const intensity =
                cell.minutes === 0
                  ? 0
                  : 0.2 + (cell.minutes / maxCalDayMins) * 0.8;
              return (
                <div
                  key={cell.dayKey}
                  title={`${cell.dayKey}: ${cell.minutes} min (${cell.plays} plays)`}
                  className="aspect-square rounded-[3px]"
                  style={{
                    backgroundColor:
                      intensity === 0
                        ? 'rgba(255,255,255,0.06)'
                        : `rgba(16, 185, 129, ${intensity})`,
                  }}
                />
              );
            })}
          </div>
          <div className="mt-3 flex items-center justify-between text-[11px] text-zinc-500">
            <span>{calendarCells[0]?.dayKey}</span>
            <span>{calendarCells[calendarCells.length - 1]?.dayKey}</span>
          </div>
        </div>
      </div>

      {/* Sessions & Variety / Loyalty */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="rounded-3xl border border-white/10 bg-zinc-900/65 p-6">
          <div className="flex items-center gap-2">
            <Activity className="h-4 w-4 text-emerald-400" />
            <h3 className="font-display text-lg font-bold text-white">
              Sesiones de escucha
            </h3>
          </div>
          <p className="mt-1 text-xs text-zinc-400">
            Agrupadas automáticamente cuando hay pausas superiores a 20 minutos.
          </p>
          <div className="mt-4 grid grid-cols-2 gap-3">
            <div className="rounded-2xl border border-white/10 bg-black/30 p-3.5">
              <p className="text-xs text-zinc-400">Total sesiones</p>
              <p className="mt-1 font-display text-2xl font-bold text-white">
                {stats.sessions.count.toLocaleString('es-ES')}
              </p>
            </div>
            <div className="rounded-2xl border border-white/10 bg-black/30 p-3.5">
              <p className="text-xs text-zinc-400">Duración media</p>
              <p className="mt-1 font-display text-2xl font-bold text-white">
                {stats.sessions.avgDurationMinutes} min
              </p>
            </div>
            <div className="rounded-2xl border border-white/10 bg-black/30 p-3.5">
              <p className="text-xs text-zinc-400">Pistas por sesión</p>
              <p className="mt-1 font-display text-2xl font-bold text-white">
                {stats.sessions.avgTracksPerSession}
              </p>
            </div>
            <div className="rounded-2xl border border-white/10 bg-black/30 p-3.5">
              <p className="text-xs text-zinc-400">Sesión más larga</p>
              <p className="mt-1 font-display text-2xl font-bold text-emerald-400">
                {stats.sessions.longestSessionMinutes} min
              </p>
              <p className="text-[11px] text-zinc-500">
                {stats.sessions.longestSessionTracks} pistas •{' '}
                {stats.sessions.longestSessionDate}
              </p>
            </div>
          </div>
        </div>

        <div className="rounded-3xl border border-white/10 bg-zinc-900/65 p-6">
          <div className="flex items-center gap-2">
            <Headphones className="h-4 w-4 text-cyan-400" />
            <h3 className="font-display text-lg font-bold text-white">
              Variedad y fidelidad musical
            </h3>
          </div>
          <div className="mt-4 grid grid-cols-2 gap-3">
            <div className="rounded-2xl border border-white/10 bg-black/30 p-3.5">
              <p className="text-xs text-zinc-400">Concentración Top 10</p>
              <p className="mt-1 font-display text-2xl font-bold text-white">
                {stats.loyalty.top10ArtistsSharePct}%
              </p>
              <p className="text-[11px] text-zinc-500">
                de tus reproducciones totales
              </p>
            </div>
            <div className="rounded-2xl border border-white/10 bg-black/30 p-3.5">
              <p className="text-xs text-zinc-400">Artistas para el 50%</p>
              <p className="mt-1 font-display text-2xl font-bold text-white">
                {stats.loyalty.artistsFor50PctPlays}
              </p>
              <p className="text-[11px] text-zinc-500">
                suman la mitad de tus plays
              </p>
            </div>
            <div className="rounded-2xl border border-white/10 bg-black/30 p-3.5">
              <p className="text-xs text-zinc-400">Promedio por canción</p>
              <p className="mt-1 font-display text-2xl font-bold text-white">
                {stats.loyalty.avgPlaysPerTrack} plays
              </p>
            </div>
            <div className="rounded-2xl border border-white/10 bg-black/30 p-3.5">
              <p className="text-xs text-zinc-400">Oídas una sola vez</p>
              <p className="mt-1 font-display text-2xl font-bold text-white">
                {stats.loyalty.oneHitTracksCount.toLocaleString('es-ES')}
              </p>
              <p className="text-[11px] text-zinc-500">
                {stats.loyalty.oneHitTracksPct}% de tus canciones
              </p>
            </div>
          </div>

          {(stats.loyalty.multiYearArtists.length > 0 ||
            stats.loyalty.longestCompanionTracks.length > 0) && (
            <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
              {stats.loyalty.multiYearArtists.length > 0 && (
                <div className="rounded-2xl border border-white/10 bg-black/25 p-3">
                  <p className="text-[11px] font-semibold text-zinc-300">
                    Artistas presentes varios años
                  </p>
                  <div className="mt-2 space-y-1 text-xs">
                    {stats.loyalty.multiYearArtists.slice(0, 4).map((a) => (
                      <div
                        key={a.artist}
                        className="flex justify-between text-zinc-400"
                      >
                        <span className="truncate text-zinc-200">
                          {a.artist}
                        </span>
                        <span className="shrink-0 font-mono text-[11px]">
                          {a.years.length} años
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
              {stats.loyalty.fadedFavorites.length > 0 && (
                <div className="rounded-2xl border border-white/10 bg-black/25 p-3">
                  <p className="text-[11px] font-semibold text-zinc-300">
                    Muy escuchados ausentes el último año
                  </p>
                  <div className="mt-2 space-y-1 text-xs">
                    {stats.loyalty.fadedFavorites.slice(0, 4).map((a) => (
                      <div
                        key={a.artist}
                        className="flex justify-between text-zinc-400"
                      >
                        <span className="truncate text-zinc-200">
                          {a.artist}
                        </span>
                        <span className="shrink-0 font-mono text-[11px]">
                          {a.previousPlays} plays ({a.lastActiveYear})
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {stats.loyalty.longestCompanionTracks.length > 0 && (
            <div className="mt-3 rounded-2xl border border-white/10 bg-black/25 p-3">
              <p className="text-[11px] font-semibold text-zinc-300">
                Canciones que te acompañan durante más tiempo
              </p>
              <div className="mt-2 grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                {stats.loyalty.longestCompanionTracks.slice(0, 4).map((t) => (
                  <div
                    key={`${t.title}-${t.artist}`}
                    className="flex justify-between gap-2 text-xs text-zinc-400"
                  >
                    <span className="truncate text-zinc-200">
                      {t.title} — {t.artist}
                    </span>
                    <span className="shrink-0 font-mono text-[11px]">
                      {t.spanDays}d
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Devices, Countries, Habits & Skips */}
      {stats.hasExtendedMetadata ? (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <div className="rounded-3xl border border-white/10 bg-zinc-900/65 p-6 space-y-4">
            <div className="flex items-center gap-2">
              <MonitorSmartphone className="h-4 w-4 text-emerald-400" />
              <h3 className="font-display text-lg font-bold text-white">
                Dispositivos, países y hábitos
              </h3>
            </div>

            <div className="grid grid-cols-3 gap-2.5 text-center">
              <div className="rounded-xl border border-white/10 bg-black/30 p-3">
                <p className="text-[11px] text-zinc-400">Completadas</p>
                <p className="mt-1 font-display text-xl font-bold text-emerald-400">
                  {stats.habits.completionRatePct}%
                </p>
              </div>
              <div className="rounded-xl border border-white/10 bg-black/30 p-3">
                <p className="text-[11px] text-zinc-400">En aleatorio</p>
                <p className="mt-1 font-display text-xl font-bold text-white">
                  {stats.habits.shuffleRatePct}%
                </p>
              </div>
              <div className="rounded-xl border border-white/10 bg-black/30 p-3">
                <p className="text-[11px] text-zinc-400">Saltadas</p>
                <p className="mt-1 font-display text-xl font-bold text-rose-400">
                  {stats.habits.skipRatePct}%
                </p>
              </div>
            </div>

            <div className="space-y-2">
              <p className="text-xs font-semibold text-zinc-300">
                Minutos por dispositivo
              </p>
              {stats.habits.devices.map((d) => (
                <div key={d.device} className="space-y-1">
                  <div className="flex justify-between text-xs">
                    <span className="text-zinc-200">{d.device}</span>
                    <span className="font-mono text-zinc-400">
                      {d.minutes.toLocaleString('es-ES')} min ({d.pct}%)
                    </span>
                  </div>
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/10">
                    <div
                      className="h-full rounded-full bg-emerald-500"
                      style={{ width: `${Math.max(3, d.pct)}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="rounded-2xl border border-white/10 bg-black/25 p-3">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-zinc-300">
                  <Globe className="h-3.5 w-3.5 text-cyan-400" />
                  Países y modo
                </div>
                <div className="mt-2 space-y-1 text-xs text-zinc-400">
                  {stats.habits.countries.slice(0, 5).map((c) => (
                    <div key={c.country} className="flex justify-between">
                      <span className="text-zinc-200">{c.country}</span>
                      <span>
                        {c.minutes.toLocaleString('es-ES')} min ({c.pct}%)
                      </span>
                    </div>
                  ))}
                  <p className="pt-1 text-[11px] text-zinc-500">
                    Sin conexión: {stats.habits.offlineCount} • Privada:{' '}
                    {stats.habits.incognitoCount}
                  </p>
                </div>
              </div>

              <div className="rounded-2xl border border-white/10 bg-black/25 p-3">
                <p className="text-xs font-semibold text-zinc-300">
                  Motivos de inicio / fin
                </p>
                <div className="mt-2 space-y-1 text-[11px] text-zinc-400">
                  <p className="text-zinc-500">Inicio:</p>
                  {stats.habits.reasonStart.slice(0, 3).map((r) => (
                    <div key={r.reason} className="flex justify-between">
                      <span>{r.reason}</span>
                      <span>{r.pct}%</span>
                    </div>
                  ))}
                  <p className="pt-1 text-zinc-500">Fin:</p>
                  {stats.habits.reasonEnd.slice(0, 3).map((r) => (
                    <div key={r.reason} className="flex justify-between">
                      <span>{r.reason}</span>
                      <span>{r.pct}%</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {stats.habits.abroadTrips.length > 0 && (
              <div className="rounded-2xl border border-white/10 bg-black/25 p-3 text-xs">
                <p className="font-semibold text-zinc-300">
                  Periodos fuera de tu país habitual
                </p>
                <div className="mt-1.5 flex flex-wrap gap-2">
                  {stats.habits.abroadTrips.map((tr, i) => (
                    <span
                      key={`${tr.country}-${i}`}
                      className="rounded-lg border border-white/10 bg-white/5 px-2.5 py-1 text-[11px] text-zinc-300"
                    >
                      {tr.country}: {tr.fromDay} → {tr.toDay} ({tr.records})
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Skips Breakdown */}
          <div className="rounded-3xl border border-white/10 bg-zinc-900/65 p-6 space-y-4">
            <div className="flex items-center gap-2">
              <SkipForward className="h-4 w-4 text-rose-400" />
              <h3 className="font-display text-lg font-bold text-white">
                Análisis de saltos
              </h3>
            </div>

            {(stats.skips.skipRateShuffleOn !== undefined ||
              stats.skips.skipRateShuffleOff !== undefined) && (
              <div className="grid grid-cols-2 gap-3">
                <div className="rounded-xl border border-white/10 bg-black/30 p-3">
                  <p className="text-xs text-zinc-400">Saltos con aleatorio</p>
                  <p className="mt-1 font-display text-xl font-bold text-white">
                    {stats.skips.skipRateShuffleOn ?? '-'}%
                  </p>
                </div>
                <div className="rounded-xl border border-white/10 bg-black/30 p-3">
                  <p className="text-xs text-zinc-400">Saltos sin aleatorio</p>
                  <p className="mt-1 font-display text-xl font-bold text-white">
                    {stats.skips.skipRateShuffleOff ?? '-'}%
                  </p>
                </div>
              </div>
            )}

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <p className="mb-2 text-xs font-semibold text-zinc-300">
                  Canciones más saltadas
                </p>
                <div className="space-y-1.5">
                  {stats.skips.topSkippedTracks.slice(0, 6).map((t) => (
                    <div
                      key={`${t.title}-${t.artist}`}
                      className="flex items-center justify-between gap-2 rounded-xl border border-white/5 bg-black/25 px-3 py-2 text-xs"
                    >
                      <div className="min-w-0">
                        <p className="truncate font-medium text-white">
                          {t.title}
                        </p>
                        <p className="truncate text-[11px] text-zinc-400">
                          {t.artist}
                        </p>
                      </div>
                      <span className="shrink-0 font-mono text-[11px] text-rose-300">
                        {t.skips} ({t.skipRate}%)
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              <div>
                <p className="mb-2 text-xs font-semibold text-zinc-300">
                  Artistas más saltados
                </p>
                <div className="space-y-1.5">
                  {stats.skips.topSkippedArtists.slice(0, 6).map((a) => (
                    <div
                      key={a.artist}
                      className="flex items-center justify-between gap-2 rounded-xl border border-white/5 bg-black/25 px-3 py-2 text-xs"
                    >
                      <span className="truncate font-medium text-white">
                        {a.artist}
                      </span>
                      <span className="shrink-0 font-mono text-[11px] text-rose-300">
                        {a.skips} ({a.skipRate}%)
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {stats.skips.skipByDevice.length > 0 && (
              <div>
                <p className="mb-2 text-xs font-semibold text-zinc-300">
                  Tasa de salto por dispositivo
                </p>
                <div className="flex flex-wrap gap-2">
                  {stats.skips.skipByDevice.map((d) => (
                    <span
                      key={d.device}
                      className="rounded-xl border border-white/10 bg-black/30 px-3 py-1.5 text-xs text-zinc-300"
                    >
                      {d.device}: <strong>{d.skipRate}%</strong> ({d.total})
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      ) : (
        <div className="rounded-2xl border border-amber-500/25 bg-amber-500/10 p-4 text-xs text-amber-200">
          Has importado únicamente el paquete básico de cuenta (
          <code>StreamingHistory_music_*.json</code>). Si quieres ver dispositivos,
          países, saltos reales, álbumes, modo aleatorio y sesión privada, sube
          también tu ZIP de <strong>Historial de reproducción ampliado</strong>.
        </div>
      )}

      {/* Podcasts & Audiobooks */}
      {(stats.spoken.podcastPlays > 0 || stats.spoken.audiobookPlays > 0) && (
        <div className="rounded-3xl border border-white/10 bg-zinc-900/65 p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <Mic className="h-4 w-4 text-violet-400" />
              <h3 className="font-display text-lg font-bold text-white">
                Pódcasts y audiolibros
              </h3>
            </div>
            <div className="flex gap-4 text-xs text-zinc-300">
              <span>
                Pódcasts:{' '}
                <strong>
                  {stats.spoken.podcastMinutes.toLocaleString('es-ES')} min
                </strong>{' '}
                ({stats.spoken.podcastPlays} plays)
              </span>
              {stats.spoken.audiobookPlays > 0 && (
                <span>
                  Audiolibros:{' '}
                  <strong>
                    {stats.spoken.audiobookMinutes.toLocaleString('es-ES')} min
                  </strong>{' '}
                  ({stats.spoken.audiobookPlays} plays)
                </span>
              )}
            </div>
          </div>

          <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2">
            <div className="space-y-2">
              <p className="text-xs font-semibold text-zinc-300">
                Programas principales
              </p>
              {stats.spoken.topShows.slice(0, 5).map((sh, i) => (
                <div
                  key={sh.show}
                  className="flex justify-between rounded-xl border border-white/5 bg-black/30 px-3 py-2 text-xs"
                >
                  <span className="truncate text-white">
                    {i + 1}. {sh.show}
                  </span>
                  <span className="shrink-0 font-mono text-zinc-400">
                    {sh.minutes} min • {sh.plays} ep
                  </span>
                </div>
              ))}
            </div>

            <div className="space-y-2">
              <p className="text-xs font-semibold text-zinc-300">
                {stats.spoken.topAudiobooks.length > 0
                  ? 'Audiolibros y episodios destacados'
                  : 'Episodios más escuchados'}
              </p>
              {stats.spoken.topAudiobooks.map((ab) => (
                <div
                  key={ab.title}
                  className="flex justify-between rounded-xl border border-violet-500/20 bg-violet-500/10 px-3 py-2 text-xs"
                >
                  <span className="flex items-center gap-1.5 truncate text-white">
                    <Disc3 className="h-3.5 w-3.5 shrink-0 text-violet-300" />
                    {ab.title}
                  </span>
                  <span className="shrink-0 font-mono text-violet-200">
                    {ab.minutes} min
                  </span>
                </div>
              ))}
              {stats.spoken.topEpisodes.slice(0, 4).map((ep) => (
                <div
                  key={`${ep.episode}-${ep.show}`}
                  className="flex justify-between gap-2 rounded-xl border border-white/5 bg-black/30 px-3 py-2 text-xs"
                >
                  <div className="min-w-0">
                    <p className="truncate text-white">{ep.episode}</p>
                    <p className="truncate text-[11px] text-zinc-400">
                      {ep.show}
                    </p>
                  </div>
                  <span className="shrink-0 font-mono text-zinc-400">
                    {ep.minutes} min
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
