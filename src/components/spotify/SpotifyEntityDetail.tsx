import { ArrowLeft, Download, Sparkles } from 'lucide-react';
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
import {
  getEntityDetail,
  recordsToCsv,
  type IndexedEntity,
} from '../../lib/spotify/explorer';
import type { SpotifyPlayRecord } from '../../types/spotify';

interface SpotifyEntityDetailProps {
  entity: IndexedEntity;
  records: SpotifyPlayRecord[];
  hasExtendedMetadata: boolean;
  onBack: () => void;
  onSelectRelated?: (
    kind: 'artist' | 'track' | 'album',
    name: string,
    artistSub?: string,
  ) => void;
}

const KIND_LABELS: Record<IndexedEntity['kind'], string> = {
  artist: 'Artista',
  track: 'Canción',
  album: 'Álbum',
  show: 'Pódcast',
  episode: 'Episodio',
};

export function SpotifyEntityDetail({
  entity,
  records,
  hasExtendedMetadata,
  onBack,
  onSelectRelated,
}: SpotifyEntityDetailProps) {
  const [logOrder, setLogOrder] = useState<'recent' | 'oldest' | 'longest'>(
    'recent',
  );
  const [logFilter, setLogFilter] = useState('');

  const detail = useMemo(
    () => getEntityDetail(records, entity),
    [records, entity],
  );

  const visibleLog = useMemo(() => {
    const q = logFilter.trim().toLowerCase();
    const list = q
      ? detail.records.filter(
          (r) =>
            r.title.toLowerCase().includes(q) ||
            r.dayKey.includes(q) ||
            (r.deviceFamily ?? '').toLowerCase().includes(q) ||
            (r.country ?? '').toLowerCase().includes(q),
        )
      : [...detail.records];

    if (logOrder === 'recent') list.sort((a, b) => b.ts - a.ts);
    else if (logOrder === 'oldest') list.sort((a, b) => a.ts - b.ts);
    else list.sort((a, b) => b.msPlayed - a.msPlayed);

    return list;
  }, [detail.records, logFilter, logOrder]);

  const handleExportCsv = () => {
    const csv = recordsToCsv(visibleLog);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `spotify-${entity.kind}-${entity.name
      .replace(/[^a-z0-9-_]+/gi, '_')
      .toLowerCase()}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 rounded-3xl border border-white/10 bg-zinc-900/65 p-6 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <button
            type="button"
            onClick={onBack}
            className="mb-3 inline-flex items-center gap-1.5 rounded-xl border border-white/10 bg-white/5 px-3 py-1.5 text-xs font-medium text-zinc-300 transition hover:bg-white/10 hover:text-white"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Volver al buscador
          </button>
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-full border border-emerald-500/30 bg-emerald-500/15 px-2.5 py-0.5 text-[11px] font-bold uppercase text-emerald-300">
              {KIND_LABELS[entity.kind]}
            </span>
            <h2 className="font-display text-2xl font-bold text-white">
              {entity.name}
            </h2>
          </div>
          <p className="mt-1 text-xs text-zinc-400">
            {entity.subtitle} • {detail.firstDate} → {detail.lastDate}
          </p>
        </div>

        <button
          type="button"
          onClick={handleExportCsv}
          className="inline-flex items-center gap-2 self-start rounded-xl border border-white/15 bg-white/10 px-4 py-2 text-xs font-semibold text-white transition hover:bg-white/20"
        >
          <Download className="h-3.5 w-3.5" />
          Exportar CSV ({visibleLog.length})
        </button>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        <div className="rounded-2xl border border-white/10 bg-zinc-900/65 p-4">
          <p className="text-[11px] text-zinc-400">Reproducciones</p>
          <p className="mt-1 font-display text-2xl font-bold text-emerald-400">
            {detail.validPlays.toLocaleString('es-ES')}
          </p>
          <p className="text-[11px] text-zinc-500">
            {detail.totalRecords} registros
          </p>
        </div>
        <div className="rounded-2xl border border-white/10 bg-zinc-900/65 p-4">
          <p className="text-[11px] text-zinc-400">Tiempo total</p>
          <p className="mt-1 font-display text-2xl font-bold text-white">
            {detail.totalMinutes.toLocaleString('es-ES')}m
          </p>
          <p className="text-[11px] text-zinc-500">{detail.totalHours} h</p>
        </div>
        <div className="rounded-2xl border border-white/10 bg-zinc-900/65 p-4">
          <p className="text-[11px] text-zinc-400">Días distintos</p>
          <p className="mt-1 font-display text-2xl font-bold text-white">
            {detail.distinctDays}
          </p>
          <p className="text-[11px] text-zinc-500">
            Racha máx: {detail.longestStreakDays}d
          </p>
        </div>
        <div className="rounded-2xl border border-white/10 bg-zinc-900/65 p-4">
          <p className="text-[11px] text-zinc-400">Mejor día</p>
          <p className="mt-1 font-display text-xl font-bold text-white">
            {detail.bestDay ? `${detail.bestDay.plays} plays` : '-'}
          </p>
          <p className="text-[11px] text-zinc-500">
            {detail.bestDay?.day ?? '-'}
          </p>
        </div>
        <div className="rounded-2xl border border-white/10 bg-zinc-900/65 p-4">
          <p className="text-[11px] text-zinc-400">Intervalo medio</p>
          <p className="mt-1 font-display text-2xl font-bold text-white">
            {detail.avgGapDays}d
          </p>
          <p className="text-[11px] text-zinc-500">
            Pausa máx: {detail.maxGapDays}d
          </p>
        </div>
        <div className="rounded-2xl border border-white/10 bg-zinc-900/65 p-4">
          <p className="text-[11px] text-zinc-400">Tasa de salto</p>
          <p className="mt-1 font-display text-2xl font-bold text-rose-300">
            {detail.skipRatePct}%
          </p>
          <p className="text-[11px] text-zinc-500">
            {hasExtendedMetadata ? 'Con metadatos' : 'Por <30s'}
          </p>
        </div>
      </div>

      {/* Charts: By Month & By Hour / Weekday */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="rounded-3xl border border-white/10 bg-zinc-900/65 p-5">
          <h3 className="font-display text-base font-bold text-white">
            Evolución por mes {detail.byYear.length > 1 ? 'y año' : ''}
          </h3>
          {detail.byYear.length > 1 && (
            <div className="mt-2 flex flex-wrap gap-2">
              {detail.byYear.map((y) => (
                <span
                  key={y.year}
                  className="rounded-lg border border-white/10 bg-black/30 px-2.5 py-1 text-[11px] text-zinc-300"
                >
                  {y.year}: <strong>{y.minutes} min</strong> ({y.plays})
                </span>
              ))}
            </div>
          )}
          <div className="mt-4 h-48 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={detail.byMonth.slice(-24)}>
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
                <Bar dataKey="minutes" fill="#1DB954" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-3xl border border-white/10 bg-zinc-900/65 p-5">
          <h3 className="font-display text-base font-bold text-white">
            Distribución por hora y día de semana
          </h3>
          <div className="mt-3 grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="h-44 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={detail.byHour}>
                  <XAxis
                    dataKey="hour"
                    tick={{ fill: '#a1a1aa', fontSize: 9 }}
                    interval={5}
                    tickLine={false}
                    axisLine={false}
                    tickFormatter={(h) => `${h}h`}
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#0d1018',
                      borderColor: 'rgba(255,255,255,0.15)',
                      borderRadius: '10px',
                      fontSize: '11px',
                    }}
                    formatter={(v: number) => [`${v} min`, 'Hora']}
                  />
                  <Bar dataKey="minutes" fill="#10B981" radius={[3, 3, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
            <div className="h-44 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={detail.byWeekday}>
                  <XAxis
                    dataKey="day"
                    tick={{ fill: '#a1a1aa', fontSize: 10 }}
                    tickLine={false}
                    axisLine={false}
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#0d1018',
                      borderColor: 'rgba(255,255,255,0.15)',
                      borderRadius: '10px',
                      fontSize: '11px',
                    }}
                    formatter={(v: number) => [`${v} min`, 'Día']}
                  />
                  <Bar dataKey="minutes" fill="#06B6D4" radius={[3, 3, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      </div>

      {/* Related Tracks & Albums */}
      {(detail.relatedTracks.length > 0 || detail.relatedAlbums.length > 0) && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          {detail.relatedTracks.length > 0 && (
            <div className="rounded-3xl border border-white/10 bg-zinc-900/65 p-5">
              <h3 className="font-display text-base font-bold text-white">
                Canciones relacionadas
              </h3>
              <div className="mt-3 max-h-64 space-y-1.5 overflow-y-auto pr-1">
                {detail.relatedTracks.map((t, i) => (
                  <button
                    key={`${t.title}-${i}`}
                    type="button"
                    onClick={() =>
                      onSelectRelated?.('track', t.title, entity.name)
                    }
                    className="flex w-full items-center justify-between gap-2 rounded-xl bg-black/30 px-3 py-2 text-left text-xs transition hover:bg-white/[0.06]"
                  >
                    <span className="truncate font-medium text-white">
                      {i + 1}. {t.title}
                    </span>
                    <span className="shrink-0 font-mono text-zinc-400">
                      {t.plays} plays • {t.minutes}m
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {detail.relatedAlbums.length > 0 && (
            <div className="rounded-3xl border border-white/10 bg-zinc-900/65 p-5">
              <h3 className="font-display text-base font-bold text-white">
                Álbumes relacionados
              </h3>
              <div className="mt-3 max-h-64 space-y-1.5 overflow-y-auto pr-1">
                {detail.relatedAlbums.map((al, i) => (
                  <button
                    key={`${al.album}-${i}`}
                    type="button"
                    onClick={() =>
                      onSelectRelated?.('album', al.album, entity.name)
                    }
                    className="flex w-full items-center justify-between gap-2 rounded-xl bg-black/30 px-3 py-2 text-left text-xs transition hover:bg-white/[0.06]"
                  >
                    <span className="truncate font-medium text-white">
                      {i + 1}. {al.album}
                    </span>
                    <span className="shrink-0 font-mono text-zinc-400">
                      {al.plays} plays • {al.minutes}m
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Extended Metadata Breakdown */}
      {hasExtendedMetadata &&
        (detail.devices.length > 0 ||
          detail.countries.length > 0 ||
          detail.endReasons.length > 0) && (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            <div className="rounded-2xl border border-white/10 bg-zinc-900/65 p-4">
              <p className="text-xs font-semibold text-zinc-300">Dispositivos</p>
              <div className="mt-2 space-y-1 text-xs">
                {detail.devices.map((d) => (
                  <div key={d.device} className="flex justify-between text-zinc-400">
                    <span className="text-zinc-200">{d.device}</span>
                    <span>{d.count}</span>
                  </div>
                ))}
              </div>
            </div>
            <div className="rounded-2xl border border-white/10 bg-zinc-900/65 p-4">
              <p className="text-xs font-semibold text-zinc-300">Países</p>
              <div className="mt-2 space-y-1 text-xs">
                {detail.countries.map((c) => (
                  <div key={c.country} className="flex justify-between text-zinc-400">
                    <span className="text-zinc-200">{c.country}</span>
                    <span>{c.count}</span>
                  </div>
                ))}
              </div>
            </div>
            <div className="rounded-2xl border border-white/10 bg-zinc-900/65 p-4">
              <p className="text-xs font-semibold text-zinc-300">Motivos de fin</p>
              <div className="mt-2 space-y-1 text-xs">
                {detail.endReasons.map((r) => (
                  <div key={r.reason} className="flex justify-between text-zinc-400">
                    <span className="text-zinc-200">{r.reason}</span>
                    <span>{r.count}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

      {/* Chronological Play Log */}
      <div className="rounded-3xl border border-white/10 bg-zinc-900/65 p-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-emerald-400" />
            <h3 className="font-display text-base font-bold text-white">
              Registro de escuchas ({visibleLog.length})
            </h3>
          </div>
          <div className="flex flex-wrap gap-2">
            <input
              type="text"
              value={logFilter}
              onChange={(e) => setLogFilter(e.target.value)}
              placeholder="Filtrar fecha, tema o dispositivo..."
              className="rounded-xl border border-white/10 bg-black/40 px-3 py-1.5 text-xs text-white placeholder:text-zinc-500 focus:border-emerald-500 focus:outline-none"
            />
            <select
              value={logOrder}
              onChange={(e) =>
                setLogOrder(e.target.value as 'recent' | 'oldest' | 'longest')
              }
              className="rounded-xl border border-white/10 bg-black/40 px-3 py-1.5 text-xs text-white focus:outline-none"
            >
              <option value="recent">Más recientes primero</option>
              <option value="oldest">Más antiguas primero</option>
              <option value="longest">Mayor duración</option>
            </select>
          </div>
        </div>

        <div className="mt-4 max-h-80 overflow-y-auto rounded-2xl border border-white/10">
          <table className="w-full text-left text-xs">
            <thead className="sticky top-0 bg-zinc-900 text-zinc-400">
              <tr>
                <th className="px-3 py-2">Fecha</th>
                <th className="px-3 py-2">Título</th>
                <th className="px-3 py-2">Duración</th>
                {hasExtendedMetadata && <th className="px-3 py-2">Dispositivo</th>}
                {hasExtendedMetadata && <th className="px-3 py-2">Estado</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {visibleLog.slice(0, 200).map((r) => (
                <tr key={r.id} className="hover:bg-white/[0.03]">
                  <td className="whitespace-nowrap px-3 py-2 font-mono text-[11px] text-zinc-400">
                    {r.dayKey} {String(r.hour).padStart(2, '0')}:
                    {String(new Date(r.ts).getMinutes()).padStart(2, '0')}
                  </td>
                  <td className="max-w-[240px] truncate px-3 py-2 text-white">
                    {r.title}
                  </td>
                  <td className="whitespace-nowrap px-3 py-2 font-mono text-zinc-300">
                    {Math.round(r.msPlayed / 1000)}s
                  </td>
                  {hasExtendedMetadata && (
                    <td className="px-3 py-2 text-zinc-400">
                      {r.deviceFamily ?? '-'} {r.country ? `(${r.country})` : ''}
                    </td>
                  )}
                  {hasExtendedMetadata && (
                    <td className="px-3 py-2 text-[11px]">
                      {r.isSkipped ? (
                        <span className="text-rose-300">Saltada</span>
                      ) : (
                        <span className="text-emerald-300">Completa</span>
                      )}
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {visibleLog.length > 200 && (
          <p className="mt-2 text-[11px] text-zinc-500">
            Mostrando 200 de {visibleLog.length} registros. Usa Exportar CSV
            para descargar todos.
          </p>
        )}
      </div>
    </div>
  );
}
