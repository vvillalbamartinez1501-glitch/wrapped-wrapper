import {
  BarChart3,
  Download,
  FileArchive,
  Search,
  ShieldCheck,
  Video,
  Globe2,
  type LucideIcon,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type {
  GoogleActivityRecord,
  GoogleActivityType,
  GoogleTakeoutDataset,
} from '../../types/google';
import type { PlatformConfig } from '../../types/platform';
import { PlatformIcon } from '../PlatformIcon';

type DashboardTab = 'overview' | 'activity' | 'files';

const ACTIVITY_LABELS: Record<GoogleActivityType, string> = {
  'youtube-watch': 'Vídeo visto',
  'youtube-search': 'Búsqueda de YouTube',
  'youtube-music': 'YouTube Music',
  'chrome-visit': 'Visita de Chrome',
  'google-search': 'Búsqueda de Google',
};

const numberFormat = new Intl.NumberFormat('es-ES');

function formatDate(timestamp: number): string {
  return new Date(timestamp).toLocaleString('es-ES', {
    dateStyle: 'medium',
    timeStyle: 'short',
  });
}

function downloadCsv(records: GoogleActivityRecord[]): void {
  const rows = [
    ['fecha', 'tipo', 'titulo', 'creador', 'dominio', 'url', 'archivo'],
    ...records.map((record) => [
      new Date(record.timestamp).toISOString(),
      ACTIVITY_LABELS[record.type],
      record.title,
      record.creator ?? '',
      record.domain ?? '',
      record.url ?? '',
      record.sourceFile,
    ]),
  ];
  const csv = rows
    .map((row) =>
      row.map((field) => `"${field.replace(/"/g, '""')}"`).join(','),
    )
    .join('\r\n');
  const url = URL.createObjectURL(new Blob([`\uFEFF${csv}`], { type: 'text/csv;charset=utf-8' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = 'google-takeout-actividad.csv';
  link.click();
  URL.revokeObjectURL(url);
}

interface GoogleDashboardViewProps {
  dataset: GoogleTakeoutDataset;
  platform: PlatformConfig;
  onGoHome: () => void;
  onUploadAnother: () => void;
}

export function GoogleDashboardView({
  dataset,
  platform,
  onGoHome,
  onUploadAnother,
}: GoogleDashboardViewProps) {
  const [activeTab, setActiveTab] = useState<DashboardTab>('overview');
  const [activityFilter, setActivityFilter] = useState<GoogleActivityType | 'all'>('all');
  const [query, setQuery] = useState('');
  const [visibleCount, setVisibleCount] = useState(100);

  const typeCounts = useMemo(() => {
    const counts = new Map<GoogleActivityType, number>();
    for (const record of dataset.records) {
      counts.set(record.type, (counts.get(record.type) ?? 0) + 1);
    }
    return [...counts.entries()].sort((a, b) => b[1] - a[1]);
  }, [dataset.records]);

  const monthlyActivity = useMemo(() => {
    const counts = new Map<string, number>();
    for (const record of dataset.records) {
      const date = new Date(record.timestamp);
      const key = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
      counts.set(key, (counts.get(key) ?? 0) + 1);
    }
    return [...counts.entries()]
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([month, events]) => ({ month, events }));
  }, [dataset.records]);

  const topCreators = useMemo(() => {
    const counts = new Map<string, number>();
    for (const record of dataset.records) {
      if (record.type !== 'youtube-watch' && record.type !== 'youtube-music') continue;
      if (record.creator) counts.set(record.creator, (counts.get(record.creator) ?? 0) + 1);
    }
    return [...counts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 5);
  }, [dataset.records]);

  const topDomains = useMemo(() => {
    const counts = new Map<string, number>();
    for (const record of dataset.records) {
      if (record.type === 'chrome-visit' && record.domain) {
        counts.set(record.domain, (counts.get(record.domain) ?? 0) + 1);
      }
    }
    return [...counts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 5);
  }, [dataset.records]);

  const filteredRecords = useMemo(() => {
    const normalizedQuery = query.trim().toLocaleLowerCase();
    return dataset.records
      .filter((record) => activityFilter === 'all' || record.type === activityFilter)
      .filter((record) => {
        if (!normalizedQuery) return true;
        return [
          record.title,
          record.creator ?? '',
          record.domain ?? '',
          record.sourceFile,
        ].some((value) => value.toLocaleLowerCase().includes(normalizedQuery));
      })
      .sort((a, b) => b.timestamp - a.timestamp);
  }, [dataset.records, activityFilter, query]);

  const fileCategories = useMemo(() => {
    const counts = new Map<string, { files: number; events: number; supported: number }>();
    for (const file of dataset.archiveFiles) {
      const current = counts.get(file.category) ?? { files: 0, events: 0, supported: 0 };
      current.files += 1;
      current.events += file.recordsImported;
      if (file.supported) current.supported += 1;
      counts.set(file.category, current);
    }
    return [...counts.entries()].sort((a, b) => b[1].files - a[1].files);
  }, [dataset.archiveFiles]);

  const tabs: Array<[DashboardTab, string]> = [
    ['overview', 'Resumen'],
    ['activity', 'Explorar actividad'],
    ['files', 'Archivos de Takeout'],
  ];

  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 pb-20 pt-8 sm:px-6">
      <header className="flex flex-col gap-4 rounded-3xl border border-white/10 bg-zinc-900/65 p-5 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-4">
          <div
            className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border border-white/15 bg-black/40"
            style={{ color: platform.theme.primary }}
          >
            <PlatformIcon name={platform.iconName} className="h-6 w-6" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="font-display text-2xl font-bold text-white">
                Google Takeout
              </h1>
              {dataset.isDemo && (
                <span className="rounded-full border border-amber-400/30 bg-amber-500/15 px-2.5 py-0.5 text-xs font-semibold text-amber-300">
                  Datos Demo
                </span>
              )}
            </div>
            <p className="mt-1 text-xs text-zinc-400">
              {numberFormat.format(dataset.records.length)} eventos leídos localmente de{' '}
              {numberFormat.format(dataset.sourceFileNames.length)} archivo(s) seleccionado(s)
            </p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={onGoHome} className="rounded-xl border border-white/10 bg-white/5 px-3.5 py-2.5 text-xs text-zinc-300 hover:bg-white/10">
            Plataformas
          </button>
          <button type="button" onClick={onUploadAnother} className="rounded-xl border border-white/10 bg-white/5 px-3.5 py-2.5 text-xs text-zinc-200 hover:bg-white/10">
            Añadir ZIP
          </button>
        </div>
      </header>

      <nav aria-label="Vistas de Google Takeout" className="flex flex-wrap gap-2 rounded-2xl border border-white/10 bg-zinc-900/60 p-2">
        {tabs.map(([tab, label]) => (
          <button
            key={tab}
            type="button"
            onClick={() => setActiveTab(tab)}
            className={`rounded-xl px-4 py-2 text-xs font-semibold transition ${
              activeTab === tab ? 'text-black' : 'text-zinc-300 hover:bg-white/10 hover:text-white'
            }`}
            style={activeTab === tab ? { backgroundColor: platform.theme.primary } : undefined}
          >
            {label}
          </button>
        ))}
      </nav>

      {activeTab === 'overview' && (
        <section className="space-y-5">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {([
              { label: 'Eventos analizados', value: dataset.records.length, Icon: BarChart3 },
              { label: 'Vídeos y música', value: dataset.records.filter((record) => record.type === 'youtube-watch' || record.type === 'youtube-music').length, Icon: Video },
              { label: 'Visitas Chrome', value: dataset.records.filter((record) => record.type === 'chrome-visit').length, Icon: Globe2 },
              { label: 'Archivos en los ZIP', value: dataset.archiveFiles.length, Icon: FileArchive },
            ] satisfies Array<{ label: string; value: number; Icon: LucideIcon }>).map(({ label, value, Icon }) => (
              <div key={label} className="rounded-2xl border border-white/10 bg-zinc-900/65 p-5">
                <div className="mb-3 flex items-center justify-between">
                  <p className="text-xs text-zinc-400">{label}</p>
                  <Icon className="h-4 w-4 text-zinc-500" />
                </div>
                <p className="font-display text-2xl font-bold text-white">{numberFormat.format(value)}</p>
              </div>
            ))}
          </div>

          <div className="grid gap-5 lg:grid-cols-[1.5fr_1fr]">
            <section className="rounded-2xl border border-white/10 bg-zinc-900/65 p-5">
              <h2 className="mb-4 font-semibold text-white">Actividad por mes</h2>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={monthlyActivity}>
                    <CartesianGrid stroke="#27272a" strokeDasharray="3 3" />
                    <XAxis dataKey="month" stroke="#a1a1aa" tick={{ fontSize: 10 }} />
                    <YAxis stroke="#a1a1aa" tick={{ fontSize: 10 }} />
                    <Tooltip contentStyle={{ background: '#111827', border: '1px solid #3f3f46', borderRadius: 12 }} />
                    <Bar dataKey="events" name="Actividades" fill={platform.theme.chartFill} radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </section>
            <section className="rounded-2xl border border-white/10 bg-zinc-900/65 p-5">
              <h2 className="mb-4 font-semibold text-white">Qué contienen tus ZIP</h2>
              <div className="space-y-3">
                {typeCounts.map(([type, count]) => (
                  <div key={type} className="flex items-center justify-between gap-3 text-sm">
                    <span className="text-zinc-300">{ACTIVITY_LABELS[type]}</span>
                    <span className="font-mono text-zinc-400">{numberFormat.format(count)}</span>
                  </div>
                ))}
                {!typeCounts.length && <p className="text-sm text-zinc-500">Sin actividad compatible.</p>}
              </div>
              <p className="mt-5 border-t border-white/10 pt-4 text-xs leading-relaxed text-zinc-500">
                La actividad disponible depende de tu configuración y de los productos incluidos al crear Takeout.
              </p>
            </section>
          </div>
          <div className="grid gap-5 lg:grid-cols-2">
            {[
              { title: 'Canales más vistos', items: topCreators },
              { title: 'Dominios más visitados en Chrome', items: topDomains },
            ].map(({ title, items }) => (
              <section key={title} className="rounded-2xl border border-white/10 bg-zinc-900/65 p-5">
                <h2 className="mb-4 font-semibold text-white">{title}</h2>
                {items.length ? (
                  <ol className="space-y-3">
                    {items.map(([name, count], index) => (
                      <li key={name} className="flex items-center justify-between gap-3 text-sm">
                        <span className="truncate text-zinc-300"><span className="mr-3 font-mono text-zinc-600">{index + 1}.</span>{name}</span>
                        <span className="shrink-0 font-mono text-zinc-400">{numberFormat.format(count)}</span>
                      </li>
                    ))}
                  </ol>
                ) : (
                  <p className="text-sm text-zinc-500">Sin datos disponibles en los historiales seleccionados.</p>
                )}
              </section>
            ))}
          </div>
        </section>
      )}

      {activeTab === 'activity' && (
        <section className="space-y-4 rounded-2xl border border-white/10 bg-zinc-900/65 p-5">
          <div className="flex flex-col gap-3 sm:flex-row">
            <label className="relative flex-1">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500" />
              <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Buscar título, canal, dominio o archivo" className="w-full rounded-xl border border-white/10 bg-black/30 py-2.5 pl-9 pr-3 text-sm text-white outline-none focus:border-blue-400/50" />
            </label>
            <select value={activityFilter} onChange={(event) => { setActivityFilter(event.target.value as GoogleActivityType | 'all'); setVisibleCount(100); }} className="rounded-xl border border-white/10 bg-zinc-950 px-3 py-2.5 text-sm text-zinc-200">
              <option value="all">Todos los tipos</option>
              {Object.entries(ACTIVITY_LABELS).map(([type, label]) => <option key={type} value={type}>{label}</option>)}
            </select>
            <button type="button" onClick={() => downloadCsv(filteredRecords)} className="inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-xs font-bold text-black" style={{ backgroundColor: platform.theme.primary }}>
              <Download className="h-4 w-4" /> Exportar CSV
            </button>
          </div>
          <p className="text-xs text-zinc-500">{numberFormat.format(filteredRecords.length)} resultados · URLs e historiales pueden contener información sensible; el CSV se genera en tu dispositivo.</p>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[700px] text-left text-xs">
              <thead className="text-zinc-500">
                <tr className="border-b border-white/10">
                  <th className="px-3 py-3 font-medium">Fecha</th>
                  <th className="px-3 py-3 font-medium">Tipo</th>
                  <th className="px-3 py-3 font-medium">Actividad</th>
                  <th className="px-3 py-3 font-medium">Canal / dominio</th>
                  <th className="px-3 py-3 font-medium">Archivo</th>
                </tr>
              </thead>
              <tbody>
                {filteredRecords.slice(0, visibleCount).map((record) => (
                  <tr key={record.id} className="border-b border-white/5 text-zinc-300">
                    <td className="whitespace-nowrap px-3 py-3 text-zinc-400">{formatDate(record.timestamp)}</td>
                    <td className="px-3 py-3">{ACTIVITY_LABELS[record.type]}</td>
                    <td className="max-w-[320px] truncate px-3 py-3" title={record.title}>{record.title}</td>
                    <td className="px-3 py-3 text-zinc-400">{record.creator ?? record.domain ?? '—'}</td>
                    <td className="max-w-[180px] truncate px-3 py-3 text-zinc-500" title={record.sourceFile}>{record.sourceFile}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {visibleCount < filteredRecords.length && (
            <button type="button" onClick={() => setVisibleCount((count) => count + 100)} className="rounded-lg border border-white/10 px-4 py-2 text-xs text-zinc-300 hover:bg-white/5">
              Cargar 100 más
            </button>
          )}
        </section>
      )}

      {activeTab === 'files' && (
        <section className="space-y-4 rounded-2xl border border-white/10 bg-zinc-900/65 p-5">
          <div className="flex items-start gap-3 rounded-xl border border-emerald-500/20 bg-emerald-500/5 p-4">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
            <p className="text-xs leading-relaxed text-zinc-300">
              El contenido de los archivos se procesa en tu navegador. Solo se interpretan los historiales compatibles; el resto se enumera por ruta y categoría sin leer su contenido.
            </p>
          </div>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {fileCategories.map(([category, counts]) => (
              <div key={category} className="rounded-xl border border-white/10 bg-black/20 p-4">
                <h3 className="font-semibold text-white">{category}</h3>
                <p className="mt-2 text-xs text-zinc-400">
                  {counts.files} archivo(s) · {counts.supported} tipo(s) compatible(s) · {numberFormat.format(counts.events)} eventos
                </p>
              </div>
            ))}
          </div>
          <div className="overflow-hidden rounded-xl border border-white/10">
            <div className="grid grid-cols-[1fr_auto_auto] gap-3 bg-black/30 px-4 py-3 text-[11px] font-semibold uppercase tracking-wide text-zinc-500">
              <span>Ruta en Takeout</span><span>Estado</span><span>Eventos</span>
            </div>
            <div className="max-h-[420px] overflow-y-auto">
              {dataset.archiveFiles.map((file, index) => (
                <div key={`${file.name}:${index}`} className="grid grid-cols-[1fr_auto_auto] items-center gap-3 border-t border-white/5 px-4 py-3 text-xs">
                  <span className="truncate text-zinc-300" title={file.name}>{file.name}</span>
                  <span className={file.supported ? 'text-emerald-300' : 'text-zinc-500'}>{file.supported ? 'Compatible' : 'Solo inventario'}</span>
                  <span className="text-right font-mono text-zinc-400">{numberFormat.format(file.recordsImported)}</span>
                </div>
              ))}
            </div>
          </div>
          <p className="text-xs text-zinc-500">
            {numberFormat.format(dataset.unsupportedFiles)} archivos no compatibles enumerados; Gmail, Drive, Fotos, contactos, calendario y otros datos no se abren ni se analizan en esta versión.
          </p>
        </section>
      )}
    </div>
  );
}
