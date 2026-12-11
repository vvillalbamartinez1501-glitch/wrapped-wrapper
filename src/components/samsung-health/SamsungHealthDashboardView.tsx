import {
  Activity,
  BarChart3,
  CalendarDays,
  Download,
  HeartPulse,
  Search,
  ShieldCheck,
  Footprints,
  Moon,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Scatter,
  ScatterChart,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type {
  SamsungHealthDataset,
  SamsungHealthMetricType,
  SamsungHealthRecord,
} from '../../types/samsungHealth';
import type { PlatformConfig } from '../../types/platform';
import { PlatformIcon } from '../PlatformIcon';

type DashboardTab = 'overview' | 'records';
type RecordSort = 'newest' | 'oldest' | 'highest' | 'lowest' | 'type';

const METRICS: Record<
  SamsungHealthMetricType,
  { label: string; unit: string; icon: typeof Activity; color: string }
> = {
  steps: { label: 'Pasos', unit: 'pasos', icon: Footprints, color: '#06B6D4' },
  sleep_hours: { label: 'Sueño', unit: 'h', icon: Moon, color: '#818CF8' },
  activity_minutes: {
    label: 'Actividad',
    unit: 'min',
    icon: Activity,
    color: '#34D399',
  },
  distance_km: {
    label: 'Distancia',
    unit: 'km',
    icon: Activity,
    color: '#FBBF24',
  },
  calories: {
    label: 'Calorías',
    unit: 'kcal',
    icon: Activity,
    color: '#FB7185',
  },
  heart_rate: {
    label: 'Frecuencia cardiaca',
    unit: 'lpm',
    icon: HeartPulse,
    color: '#F87171',
  },
};

const numberFormat = new Intl.NumberFormat('es-ES', { maximumFractionDigits: 1 });
type SleepGranularity = 'day' | 'week';
const MAX_DAILY_SLEEP_HOURS = 16;

function formatValue(value: number, type: SamsungHealthMetricType): string {
  return `${numberFormat.format(value)} ${METRICS[type].unit}`;
}

function dateKeyToUtcDay(dateKey: string): number {
  const [year, month, day] = dateKey.split('-').map(Number);
  return Date.UTC(year, month - 1, day);
}

function weekStart(dateKey: string): string {
  const date = new Date(dateKeyToUtcDay(dateKey));
  const daysSinceMonday = (date.getUTCDay() + 6) % 7;
  date.setUTCDate(date.getUTCDate() - daysSinceMonday);
  return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, '0')}-${String(date.getUTCDate()).padStart(2, '0')}`;
}

function detectSleepGranularity(records: SamsungHealthRecord[]): SleepGranularity {
  const sleepRecords = records.filter((record) => record.type === 'sleep_hours');
  const dates = [...new Set(sleepRecords.map((record) => record.dateKey))]
    .map(dateKeyToUtcDay)
    .sort((a, b) => a - b);
  if (dates.length < 2) {
    return sleepRecords.some((record) => record.value > MAX_DAILY_SLEEP_HOURS)
      ? 'week'
      : 'day';
  }

  const gaps = dates.slice(1).map((date, index) => (date - dates[index]) / 86_400_000);
  const medianGap = [...gaps].sort((a, b) => a - b)[Math.floor(gaps.length / 2)];
  return medianGap >= 6 ? 'week' : 'day';
}

function formatWeekRange(dateKey: string): string {
  const start = new Date(`${dateKey}T12:00:00`);
  const end = new Date(start);
  end.setDate(end.getDate() + 6);
  return `Semana del ${start.toLocaleDateString('es-ES')} al ${end.toLocaleDateString('es-ES')}`;
}

function monthLabel(monthKey: string): string {
  const [year, month] = monthKey.split('-').map(Number);
  return new Date(year, month - 1, 1).toLocaleDateString('es-ES', {
    month: 'long',
    year: 'numeric',
  });
}

function makeCsv(records: SamsungHealthRecord[]): string {
  const rows = [
    ['fecha', 'métrica', 'valor', 'unidad', 'detalle', 'archivo'],
    ...records.map((record) => [
      new Date(record.timestamp).toISOString(),
      METRICS[record.type].label,
      String(record.value),
      record.unit,
      record.detail ?? '',
      record.sourceFile,
    ]),
  ];
  return rows
    .map((row) =>
      row.map((field) => `"${field.replace(/"/g, '""')}"`).join(','),
    )
    .join('\r\n');
}

function dailyValues(
  records: SamsungHealthRecord[],
  type: SamsungHealthMetricType,
  sleepGranularity: SleepGranularity = 'day',
): Map<string, number> {
  const daily = new Map<string, number[]>();
  for (const record of records) {
    if (record.type !== type) continue;
    const dateKey =
      type === 'sleep_hours' && sleepGranularity === 'week'
        ? weekStart(record.dateKey)
        : record.dateKey;
    const values = daily.get(dateKey) ?? [];
    values.push(record.value);
    daily.set(dateKey, values);
  }
  return new Map(
    [...daily].map(([date, values]) => [
      date,
      type === 'heart_rate'
        ? values.reduce((sum, value) => sum + value, 0) / values.length
        : values.reduce((sum, value) => sum + value, 0) /
          (type === 'sleep_hours' && sleepGranularity === 'week' ? 7 : 1),
    ]),
  );
}

function groupWeeklySleepRecords(records: SamsungHealthRecord[]): SamsungHealthRecord[] {
  const grouped = new Map<string, SamsungHealthRecord[]>();
  const otherRecords: SamsungHealthRecord[] = [];
  for (const record of records) {
    if (record.type !== 'sleep_hours') {
      otherRecords.push(record);
      continue;
    }
    const key = weekStart(record.dateKey);
    const week = grouped.get(key) ?? [];
    week.push(record);
    grouped.set(key, week);
  }

  const weeklyRecords = [...grouped].map(([dateKey, weekRecords]) => ({
    ...weekRecords[0],
    id: `sleep-week:${dateKey}`,
    timestamp: dateKeyToUtcDay(dateKey),
    dateKey,
    monthKey: dateKey.slice(0, 7),
    value: weekRecords.reduce((sum, record) => sum + record.value, 0),
    unit: 'h/semana',
    detail: 'Total semanal',
  }));
  return [...otherRecords, ...weeklyRecords];
}

function correlationCoefficient(points: Array<{ x: number; y: number }>): number | null {
  if (points.length < 2) return null;
  const meanX = points.reduce((sum, point) => sum + point.x, 0) / points.length;
  const meanY = points.reduce((sum, point) => sum + point.y, 0) / points.length;
  const numerator = points.reduce(
    (sum, point) => sum + (point.x - meanX) * (point.y - meanY),
    0,
  );
  const denominatorX = points.reduce(
    (sum, point) => sum + (point.x - meanX) ** 2,
    0,
  );
  const denominatorY = points.reduce(
    (sum, point) => sum + (point.y - meanY) ** 2,
    0,
  );
  const denominator = Math.sqrt(denominatorX * denominatorY);
  return denominator ? numerator / denominator : null;
}

interface SamsungHealthDashboardViewProps {
  dataset: SamsungHealthDataset;
  platform: PlatformConfig;
  onGoHome: () => void;
  onUploadAnother: () => void;
}

export function SamsungHealthDashboardView({
  dataset,
  platform,
  onGoHome,
  onUploadAnother,
}: SamsungHealthDashboardViewProps) {
  const [activeTab, setActiveTab] = useState<DashboardTab>('overview');
  const [monthFilter, setMonthFilter] = useState('all');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [metricFilter, setMetricFilter] = useState<SamsungHealthMetricType | 'all'>('all');
  const [search, setSearch] = useState('');
  const [sort, setSort] = useState<RecordSort>('newest');
  const [visibleCount, setVisibleCount] = useState(100);

  const months = useMemo(
    () => [...new Set(dataset.records.map((record) => record.monthKey))].sort().reverse(),
    [dataset.records],
  );
  const datasetMetrics = useMemo(
    () => [...new Set(dataset.records.map((record) => record.type))],
    [dataset.records],
  );
  const sleepGranularity = useMemo(
    () => detectSleepGranularity(dataset.records),
    [dataset.records],
  );

  const dateFilteredRecords = useMemo(() => {
    const from = fromDate ? new Date(`${fromDate}T00:00:00`).getTime() : undefined;
    const to = toDate ? new Date(`${toDate}T23:59:59.999`).getTime() : undefined;
    return dataset.records.filter((record) => {
      if (monthFilter !== 'all' && record.monthKey !== monthFilter) return false;
      if (from !== undefined && record.timestamp < from) return false;
      if (to !== undefined && record.timestamp > to) return false;
      return true;
    });
  }, [dataset.records, monthFilter, fromDate, toDate]);

  const periodRecords = useMemo(
    () =>
      sleepGranularity === 'week'
        ? groupWeeklySleepRecords(dateFilteredRecords)
        : dateFilteredRecords,
    [dateFilteredRecords, sleepGranularity],
  );
  const query = search.trim().toLocaleLowerCase();
  const selectedRecords = useMemo(
    () =>
      periodRecords.filter((record) => {
        if (metricFilter !== 'all' && record.type !== metricFilter) return false;
        if (!query) return true;
        return [
          METRICS[record.type].label,
          record.dateKey,
          record.monthKey,
          record.sourceFile,
          record.detail ?? '',
          String(record.value),
        ].some((value) => value.toLocaleLowerCase().includes(query));
      }),
    [periodRecords, metricFilter, query],
  );

  const sortedRecords = useMemo(() => {
    const records = [...selectedRecords];
    if (sort === 'oldest') return records.sort((a, b) => a.timestamp - b.timestamp);
    if (sort === 'highest') return records.sort((a, b) => b.value - a.value);
    if (sort === 'lowest') return records.sort((a, b) => a.value - b.value);
    if (sort === 'type') {
      return records.sort(
        (a, b) =>
          METRICS[a.type].label.localeCompare(METRICS[b.type].label) ||
          b.timestamp - a.timestamp,
      );
    }
    return records.sort((a, b) => b.timestamp - a.timestamp);
  }, [selectedRecords, sort]);

  const availableMetrics = useMemo(
    () => [...new Set(dateFilteredRecords.map((record) => record.type))],
    [dateFilteredRecords],
  );
  const metricTotals = useMemo(() => {
    const sleepValues = dailyValues(dateFilteredRecords, 'sleep_hours', sleepGranularity);
    const values = new Map<SamsungHealthMetricType, number[]>();
    for (const record of dateFilteredRecords) {
      const current = values.get(record.type) ?? [];
      current.push(record.value);
      values.set(record.type, current);
    }
    return new Map(
      [...values].map(([type, samples]) => [
        type,
        type === 'heart_rate'
          ? samples.reduce((sum, value) => sum + value, 0) / samples.length
          : type === 'sleep_hours'
            ? sleepValues.size
              ? [...sleepValues.values()].reduce((sum, value) => sum + value, 0) / sleepValues.size
              : 0
            : samples.reduce((sum, value) => sum + value, 0),
      ]),
    );
  }, [dateFilteredRecords, sleepGranularity]);

  const metricCharts = useMemo(
    () =>
      datasetMetrics.map((type) => {
        const periodValues = dailyValues(dateFilteredRecords, type, sleepGranularity);
        const byMonth = new Map<string, { total: number; days: number }>();
        for (const [date, value] of periodValues) {
          const month = date.slice(0, 7);
          const current = byMonth.get(month) ?? { total: 0, days: 0 };
          current.total += value;
          current.days += 1;
          byMonth.set(month, current);
        }
        const data = [...byMonth.entries()]
          .sort(([a], [b]) => a.localeCompare(b))
          .map(([month, stats]) => ({
            month: monthLabel(month),
            average: stats.total / stats.days,
          }));
        const first = data[0]?.average;
        const last = data[data.length - 1]?.average;

        return {
          type,
          data,
          averagePerPeriod: periodValues.size
            ? [...periodValues.values()].reduce((sum, value) => sum + value, 0) / periodValues.size
            : 0,
          trend:
            data.length > 1 && first
              ? ((last - first) / first) * 100
              : null,
        };
      }),
    [dateFilteredRecords, datasetMetrics, sleepGranularity],
  );

  const correlation = useMemo(() => {
    const steps = dailyValues(dateFilteredRecords, 'steps');
    const sleep = dailyValues(dateFilteredRecords, 'sleep_hours', sleepGranularity);
    const points = [...steps.entries()].flatMap(([date, stepCount]) => {
      const sleepHours = sleep.get(date);
      return sleepHours === undefined
        ? []
        : [{ x: sleepHours, y: stepCount, date }];
    });
    return {
      points: sleepGranularity === 'day' ? points : [],
      value: sleepGranularity === 'day' ? correlationCoefficient(points) : null,
    };
  }, [dateFilteredRecords, sleepGranularity]);

  const downloadCsv = () => {
    const blob = new Blob([makeCsv(sortedRecords)], {
      type: 'text/csv;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'samsung-health-registros-filtrados.csv';
    link.click();
    URL.revokeObjectURL(url);
  };

  const activeTabClass = (tab: DashboardTab) =>
    `rounded-xl px-4 py-2.5 text-xs font-semibold transition ${
      activeTab === tab
        ? 'text-white'
        : 'text-zinc-300 hover:bg-white/10 hover:text-white'
    }`;

  return (
    <div className="mx-auto max-w-7xl space-y-6 px-4 pb-20 pt-8 sm:px-6">
      <header className="flex flex-col gap-4 rounded-3xl border border-white/10 bg-zinc-900/65 p-5 backdrop-blur-md lg:flex-row lg:items-center lg:justify-between">
        <div className="flex items-center gap-4">
          <div
            className="flex h-12 w-12 items-center justify-center rounded-2xl border border-white/15 bg-black/40"
            style={{ color: platform.theme.primary }}
          >
            <PlatformIcon name={platform.iconName} className="h-6 w-6" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="font-display text-2xl font-bold text-white">
                Tu salud, en perspectiva
              </h1>
            </div>
            <p className="mt-1 text-xs text-zinc-400">
              {dataset.records.length.toLocaleString('es-ES')} registros ·{' '}
              {dataset.sourceFileNames.length.toLocaleString('es-ES')} archivos · analizado localmente
            </p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={onGoHome}
            className="rounded-xl border border-white/10 bg-white/5 px-3.5 py-2.5 text-xs font-medium text-zinc-300 transition hover:bg-white/10 hover:text-white"
          >
            Plataformas
          </button>
          <button
            type="button"
            onClick={onUploadAnother}
            className="rounded-xl px-4 py-2.5 text-xs font-bold text-black transition hover:brightness-110"
            style={{ backgroundColor: platform.theme.primary }}
          >
            Subir otro ZIP
          </button>
        </div>
      </header>

      <nav
        aria-label="Secciones de Samsung Health"
        className="flex flex-wrap gap-1 rounded-2xl border border-white/10 bg-zinc-900/60 p-2"
      >
        {([
          ['overview', 'Resumen y comparativas'],
          ['records', 'Registros'],
        ] as const).map(([tab, label]) => (
          <button
            key={tab}
            type="button"
            onClick={() => setActiveTab(tab)}
            className={activeTabClass(tab)}
            style={activeTab === tab ? { backgroundColor: platform.theme.primary } : undefined}
          >
            {label}
          </button>
        ))}
      </nav>

      <section className="flex flex-wrap items-end gap-3 rounded-2xl border border-white/10 bg-zinc-900/50 p-4">
        <label className="flex flex-col gap-1.5 text-[11px] font-medium text-zinc-400">
          Mes
          <select
            value={monthFilter}
            onChange={(event) => setMonthFilter(event.target.value)}
            className="min-w-40 rounded-lg border border-white/10 bg-[#11131c] px-3 py-2 text-xs text-white"
          >
            <option value="all">Todos los meses</option>
            {months.map((month) => (
              <option key={month} value={month}>{monthLabel(month)}</option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1.5 text-[11px] font-medium text-zinc-400">
          Desde
          <input
            type="date"
            value={fromDate}
            onChange={(event) => setFromDate(event.target.value)}
            className="rounded-lg border border-white/10 bg-[#11131c] px-3 py-2 text-xs text-white"
          />
        </label>
        <label className="flex flex-col gap-1.5 text-[11px] font-medium text-zinc-400">
          Hasta
          <input
            type="date"
            value={toDate}
            onChange={(event) => setToDate(event.target.value)}
            className="rounded-lg border border-white/10 bg-[#11131c] px-3 py-2 text-xs text-white"
          />
        </label>
        <label className="flex flex-col gap-1.5 text-[11px] font-medium text-zinc-400">
          Métrica de los registros
          <select
            value={metricFilter}
            onChange={(event) => setMetricFilter(event.target.value as SamsungHealthMetricType | 'all')}
            className="min-w-40 rounded-lg border border-white/10 bg-[#11131c] px-3 py-2 text-xs text-white"
          >
            <option value="all">Todas las métricas</option>
            {Object.entries(METRICS).map(([type, metric]) => (
              <option key={type} value={type}>{metric.label}</option>
            ))}
          </select>
        </label>
        <label className="flex min-w-48 flex-1 flex-col gap-1.5 text-[11px] font-medium text-zinc-400">
          Buscar en los datos
          <span className="flex items-center gap-2 rounded-lg border border-white/10 bg-[#11131c] px-3 py-2">
            <Search className="h-3.5 w-3.5 text-zinc-500" />
            <input
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Fecha, métrica, detalle o archivo"
              className="w-full bg-transparent text-xs text-white outline-none placeholder:text-zinc-600"
            />
          </span>
        </label>
        <span className="ml-auto inline-flex items-center gap-1.5 pb-2 text-xs text-zinc-400">
          <CalendarDays className="h-3.5 w-3.5" />
          {selectedRecords.length.toLocaleString('es-ES')} registros coinciden
        </span>
      </section>

      {activeTab === 'overview' ? (
        <div className="space-y-6">
          <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {availableMetrics.map((type) => {
              const metric = METRICS[type];
              const Icon = metric.icon;
              return (
                <article key={type} className="rounded-2xl border border-white/10 bg-zinc-900/65 p-5">
                  <Icon className="h-4 w-4" style={{ color: metric.color }} />
                  <p className="mt-3 text-xs text-zinc-400">
                    {metric.label} ·{' '}
                    {type === 'sleep_hours'
                      ? 'media diaria'
                      : type === 'heart_rate'
                        ? 'media'
                        : 'total'}
                  </p>
                  <p className="mt-1 font-display text-2xl font-bold text-white">
                    {formatValue(metricTotals.get(type) ?? 0, type)}
                  </p>
                </article>
              );
            })}
          </section>

          <div className="grid gap-6 md:grid-cols-2 xl:grid-cols-3">
            {metricCharts.map(({ type, data, averagePerPeriod, trend }) => {
              const metric = METRICS[type];
              const periodLabel = 'diaria';
              return (
                <section key={type} className="rounded-3xl border border-white/10 bg-zinc-900/65 p-5 sm:p-6">
                  <div className="flex items-start gap-3">
                    <BarChart3 className="mt-1 h-4 w-4 shrink-0" style={{ color: metric.color }} />
                    <div>
                      <h2 className="font-display text-lg font-bold text-white">{metric.label}</h2>
                      <p className="mt-1 text-xs text-zinc-400">Media {periodLabel} por mes</p>
                    </div>
                  </div>
                  <p className="mt-3 text-xs text-zinc-300">
                    Media {periodLabel}:{' '}
                    <span className="font-semibold text-white">
                      {formatValue(averagePerPeriod, type)}
                    </span>
                    <span className="mx-2 text-zinc-600">·</span>
                    Tendencia:{' '}
                    <span className={trend === null ? 'text-zinc-400' : trend >= 0 ? 'text-emerald-300' : 'text-rose-300'}>
                      {trend === null ? 'datos insuficientes' : `${trend >= 0 ? '+' : ''}${numberFormat.format(trend)}%`}
                    </span>
                  </p>
                  <div className="mt-4 h-64">
                    {data.length ? (
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={data} margin={{ top: 8, right: 8, left: -16, bottom: 8 }}>
                          <CartesianGrid stroke="#27272a" strokeDasharray="3 3" vertical={false} />
                          <XAxis dataKey="month" tick={{ fill: '#a1a1aa', fontSize: 10 }} axisLine={false} tickLine={false} />
                          <YAxis tick={{ fill: '#a1a1aa', fontSize: 10 }} axisLine={false} tickLine={false} />
                          <Tooltip
                            cursor={{ fill: 'rgba(255,255,255,0.04)' }}
                            contentStyle={{ background: '#11131c', border: '1px solid #3f3f46', borderRadius: 12 }}
                            formatter={(value) => [
                              formatValue(Number(value), type),
                              `Media ${periodLabel}`,
                            ]}
                          />
                          <Bar dataKey="average" fill={metric.color} radius={[5, 5, 0, 0]} />
                        </BarChart>
                      </ResponsiveContainer>
                    ) : (
                      <div className="flex h-full items-center justify-center text-sm text-zinc-500">
                        No hay registros para esta métrica en el periodo.
                      </div>
                    )}
                  </div>
                </section>
              );
            })}

            <section className="rounded-3xl border border-white/10 bg-zinc-900/65 p-5 sm:p-6">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h2 className="font-display text-lg font-bold text-white">Sueño y actividad diaria</h2>
                  <p className="mt-1 text-xs text-zinc-400">
                    Cada punto representa un día con datos para ambas métricas.
                  </p>
                </div>
                {correlation.value !== null && (
                  <span className="rounded-full border border-white/10 bg-black/30 px-3 py-1.5 text-xs text-zinc-300">
                    Correlación r = {numberFormat.format(correlation.value)}
                  </span>
                )}
              </div>
              <p className="mt-3 text-xs text-zinc-400">
                Correlación descriptiva, no implica causalidad.
              </p>
              <div className="mt-4 h-72">
                {correlation.points.length ? (
                  <ResponsiveContainer width="100%" height="100%">
                    <ScatterChart margin={{ top: 12, right: 20, bottom: 12, left: 0 }}>
                      <CartesianGrid stroke="#27272a" strokeDasharray="3 3" />
                      <XAxis
                        type="number"
                        dataKey="x"
                        name="Sueño"
                        unit=" h"
                        tick={{ fill: '#a1a1aa', fontSize: 10 }}
                        label={{ value: 'Horas de sueño', position: 'insideBottom', offset: -8, fill: '#a1a1aa', fontSize: 10 }}
                      />
                      <YAxis
                        type="number"
                        dataKey="y"
                        name="Pasos"
                        tick={{ fill: '#a1a1aa', fontSize: 10 }}
                        label={{ value: 'Pasos', angle: -90, position: 'insideLeft', fill: '#a1a1aa', fontSize: 10 }}
                      />
                      <Tooltip
                        cursor={{ strokeDasharray: '3 3' }}
                        content={(props) => {
                          const point = props.payload?.[0]?.payload;
                          if (
                            !props.active ||
                            !point ||
                            typeof point !== 'object' ||
                            !('date' in point) ||
                            !('x' in point) ||
                            !('y' in point)
                          ) return null;
                          return (
                            <div className="rounded-xl border border-white/10 bg-[#11131c] px-3 py-2 text-xs shadow-xl">
                              <p className="mb-1 font-semibold text-white">{String(point.date)}</p>
                              <p className="text-indigo-300">Sueño: {numberFormat.format(Number(point.x))} h</p>
                              <p className="text-cyan-300">Pasos: {numberFormat.format(Number(point.y))}</p>
                            </div>
                          );
                        }}
                      />
                      <Scatter name="Día" data={correlation.points} fill="#06B6D4" />
                    </ScatterChart>
                  </ResponsiveContainer>
                ) : (
                  <div className="flex h-full items-center justify-center text-center text-sm text-zinc-500">
                    {sleepGranularity === 'week'
                      ? 'La comparativa requiere registros diarios de sueño; esta exportación contiene registros semanales.'
                      : 'Se necesitan registros de sueño y pasos que coincidan en al menos un día para comparar.'}
                  </div>
                )}
              </div>
            </section>
          </div>

          <section className="rounded-2xl border border-white/10 bg-zinc-900/55 p-4 text-xs text-zinc-400">
            <p className="flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-emerald-400" />
              Procesado localmente. Los datos se mantienen en esta sesión y no se envían a ningún servidor.
            </p>
            {dataset.unsupportedFiles > 0 && (
              <p className="mt-2">
                {dataset.unsupportedFiles} archivo(s) CSV no contenían métricas compatibles.
              </p>
            )}
            {dataset.skippedRows > 0 && (
              <p className="mt-1">
                {dataset.skippedRows.toLocaleString('es-ES')} filas no incluían valores reconocidos o una fecha válida.
              </p>
            )}
          </section>
        </div>
      ) : (
        <section className="overflow-hidden rounded-3xl border border-white/10 bg-zinc-900/65">
          <div className="flex flex-col gap-3 border-b border-white/10 p-5 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="font-display text-lg font-bold text-white">Registros de Samsung Health</h2>
              <p className="mt-1 text-xs text-zinc-400">
                Filtra por mes y métrica, busca en los campos y ordena los resultados.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <select
                aria-label="Ordenar registros"
                value={sort}
                onChange={(event) => setSort(event.target.value as RecordSort)}
                className="rounded-lg border border-white/10 bg-[#11131c] px-3 py-2 text-xs text-white"
              >
                <option value="newest">Más recientes</option>
                <option value="oldest">Más antiguos</option>
                <option value="highest">Valor mayor</option>
                <option value="lowest">Valor menor</option>
                <option value="type">Tipo de métrica</option>
              </select>
              <button
                type="button"
                onClick={downloadCsv}
                disabled={!sortedRecords.length}
                className="inline-flex items-center gap-2 rounded-lg border border-white/10 bg-white/5 px-3 py-2 text-xs font-semibold text-zinc-200 transition hover:bg-white/10 disabled:opacity-40"
              >
                <Download className="h-3.5 w-3.5" />
                Exportar CSV
              </button>
            </div>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[700px] text-left text-xs">
              <thead className="bg-black/20 text-zinc-400">
                <tr>
                  <th className="px-5 py-3 font-medium">Fecha</th>
                  <th className="px-5 py-3 font-medium">Métrica</th>
                  <th className="px-5 py-3 font-medium">Valor</th>
                  <th className="px-5 py-3 font-medium">Detalle</th>
                  <th className="px-5 py-3 font-medium">Archivo</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {sortedRecords.slice(0, visibleCount).map((record) => (
                  <tr key={record.id} className="text-zinc-300 hover:bg-white/[0.025]">
                    <td className="whitespace-nowrap px-5 py-3">
                      {record.type === 'sleep_hours' && sleepGranularity === 'week'
                        ? formatWeekRange(record.dateKey)
                        : new Date(record.timestamp).toLocaleString('es-ES')}
                    </td>
                    <td className="px-5 py-3">{METRICS[record.type].label}</td>
                    <td className="whitespace-nowrap px-5 py-3 font-semibold text-white">
                      {numberFormat.format(record.value)} {record.unit}
                    </td>
                    <td className="max-w-48 truncate px-5 py-3">{record.detail ?? '—'}</td>
                    <td className="max-w-56 truncate px-5 py-3 text-zinc-500">{record.sourceFile}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            {!sortedRecords.length && (
              <p className="p-8 text-center text-sm text-zinc-500">
                No hay registros que coincidan con los filtros de búsqueda.
              </p>
            )}
          </div>
          {sortedRecords.length > visibleCount && (
            <div className="border-t border-white/10 p-4 text-center">
              <button
                type="button"
                onClick={() => setVisibleCount((count) => count + 100)}
                className="rounded-lg border border-white/10 bg-white/5 px-4 py-2 text-xs font-semibold text-zinc-200 transition hover:bg-white/10"
              >
                Mostrar más ({(sortedRecords.length - visibleCount).toLocaleString('es-ES')} restantes)
              </button>
            </div>
          )}
        </section>
      )}
    </div>
  );
}
