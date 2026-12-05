import html2canvas from 'html2canvas';
import { motion } from 'framer-motion';
import {
  ArrowLeft,
  Calendar,
  Clock,
  Download,
  Loader2,
  Play,
  ShieldCheck,
  Sparkles,
  Upload,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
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
import type { PlatformConfig, WrappedReport } from '../../types/platform';
import { PlatformIcon } from '../PlatformIcon';
import { SpotifyAccountView } from '../spotify/SpotifyAccountView';
import { SpotifyExplorerView } from '../spotify/SpotifyExplorerView';
import { SpotifySummaryView } from '../spotify/SpotifySummaryView';
import { DiscordDashboardView } from '../discord/DiscordDashboardView';
import { SamsungHealthDashboardView } from '../samsung-health/SamsungHealthDashboardView';
import { GoogleDashboardView } from '../google/GoogleDashboardView';

interface DashboardViewProps {
  report: WrappedReport;
  platform: PlatformConfig;
  onReplayStories: () => void;
  onUploadAnother: () => void;
  onGoHome: () => void;
}

export function DashboardView({
  report,
  platform,
  onReplayStories,
  onUploadAnother,
  onGoHome,
}: DashboardViewProps) {
  const exportCardRef = useRef<HTMLDivElement | null>(null);
  const [isExporting, setIsExporting] = useState(false);
  const [spotifyTab, setSpotifyTab] = useState<
    'wrapped' | 'summary' | 'explorer' | 'account'
  >(report.spotifyDataset ? 'summary' : 'wrapped');

  useEffect(() => {
    setSpotifyTab(report.spotifyDataset ? 'summary' : 'wrapped');
  }, [report]);

  const handleDownloadImage = async () => {
    if (!exportCardRef.current || isExporting) return;
    setIsExporting(true);
    try {
      const canvas = await html2canvas(exportCardRef.current, {
        backgroundColor: '#090b12',
        scale: 2,
        useCORS: true,
        logging: false,
      });
      const dataUrl = canvas.toDataURL('image/png');
      const link = document.createElement('a');
      link.download = `wrapped-wrapper-${platform.id}.png`;
      link.href = dataUrl;
      link.click();
    } finally {
      setIsExporting(false);
    }
  };

  if (report.discordDataset) {
    return (
      <DiscordDashboardView
        dataset={report.discordDataset}
        platform={platform}
        onGoHome={onGoHome}
        onUploadAnother={onUploadAnother}
      />
    );
  }

  if (report.samsungHealthDataset) {
    return (
      <SamsungHealthDashboardView
        dataset={report.samsungHealthDataset}
        platform={platform}
        onGoHome={onGoHome}
        onUploadAnother={onUploadAnother}
      />
    );
  }

  if (report.googleDataset) {
    return (
      <GoogleDashboardView
        dataset={report.googleDataset}
        platform={platform}
        onGoHome={onGoHome}
        onUploadAnother={onUploadAnother}
      />
    );
  }

  return (
    <div className="mx-auto max-w-6xl space-y-8 px-4 pb-20 pt-8 sm:px-6">
      {/* Top Action Bar */}
      <div className="flex flex-col gap-4 rounded-3xl border border-white/10 bg-zinc-900/65 p-5 backdrop-blur-md lg:flex-row lg:items-center lg:justify-between">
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
                {platform.name} Wrapped
              </h1>
              {report.isDemo && (
                <span className="rounded-full border border-amber-400/30 bg-amber-500/15 px-2.5 py-0.5 text-xs font-semibold text-amber-300">
                  Datos Demo
                </span>
              )}
            </div>
            <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-zinc-400">
              <span className="inline-flex items-center gap-1">
                <Calendar className="h-3.5 w-3.5" />
                {report.dateRangeLabel}
              </span>
              <span>•</span>
              <span>
                {report.totalEventsAnalyzed.toLocaleString('es-ES')} eventos
                analizados en local
              </span>
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={onGoHome}
            className="inline-flex items-center gap-1.5 rounded-xl border border-white/10 bg-white/5 px-3.5 py-2.5 text-xs font-medium text-zinc-300 transition hover:bg-white/10 hover:text-white"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Plataformas
          </button>

          <button
            type="button"
            onClick={onUploadAnother}
            className="inline-flex items-center gap-1.5 rounded-xl border border-white/10 bg-white/5 px-3.5 py-2.5 text-xs font-medium text-zinc-200 transition hover:bg-white/10"
          >
            <Upload className="h-3.5 w-3.5" />
            Subir archivo
          </button>

          <button
            type="button"
            onClick={onReplayStories}
            className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/10 px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-white/20"
          >
            <Play className="h-3.5 w-3.5 fill-current" />
            Ver Stories
          </button>

          <button
            type="button"
            onClick={handleDownloadImage}
            disabled={isExporting}
            className="inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-bold text-black shadow-lg transition hover:brightness-110 disabled:opacity-60"
            style={{ backgroundColor: platform.theme.primary }}
          >
            {isExporting ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Download className="h-3.5 w-3.5" />
            )}
            {isExporting ? 'Generando PNG...' : 'Descargar Resumen (PNG)'}
          </button>
        </div>
      </div>

      {report.spotifyDataset && (
        <nav
          aria-label="Vistas de datos de Spotify"
          className="flex flex-wrap gap-2 rounded-2xl border border-white/10 bg-zinc-900/60 p-2"
        >
          {([
            ['wrapped', 'Wrapped'],
            ['summary', 'Resumen completo'],
            ['explorer', 'Buscar y explorar'],
            ['account', 'Cuenta y extras'],
          ] as const).map(([tab, label]) => (
            <button
              key={tab}
              type="button"
              onClick={() => setSpotifyTab(tab)}
              className={`rounded-xl px-4 py-2 text-xs font-semibold transition ${
                spotifyTab === tab
                  ? 'text-black'
                  : 'text-zinc-300 hover:bg-white/10 hover:text-white'
              }`}
              style={
                spotifyTab === tab
                  ? { backgroundColor: platform.theme.primary }
                  : undefined
              }
            >
              {label}
            </button>
          ))}
        </nav>
      )}

      {report.spotifyDataset && spotifyTab === 'summary' ? (
        <SpotifySummaryView dataset={report.spotifyDataset} />
      ) : report.spotifyDataset && spotifyTab === 'explorer' ? (
        <SpotifyExplorerView dataset={report.spotifyDataset} />
      ) : report.spotifyDataset && spotifyTab === 'account' ? (
        <SpotifyAccountView dataset={report.spotifyDataset} />
      ) : (
        <>
      {/* KPI Metrics Grid */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {report.metrics.map((metric, idx) => (
          <motion.div
            key={metric.id}
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: idx * 0.05 }}
            className="relative overflow-hidden rounded-2xl border border-white/10 bg-zinc-900/65 p-5"
          >
            {metric.accent && (
              <div
                className="pointer-events-none absolute -right-10 -top-10 h-28 w-28 rounded-full blur-2xl"
                style={{ backgroundColor: platform.theme.glowRgba }}
              />
            )}
            <p className="text-xs font-medium text-zinc-400">{metric.label}</p>
            <p
              className="mt-2 font-display text-3xl font-bold tracking-tight"
              style={{
                color: metric.accent ? platform.theme.primary : '#ffffff',
              }}
            >
              {metric.value}
            </p>
            {metric.sublabel && (
              <p className="mt-1 truncate text-xs text-zinc-400">
                {metric.sublabel}
              </p>
            )}
          </motion.div>
        ))}
      </div>

      {/* Main Charts Grid */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Hourly Activity */}
        <div className="rounded-3xl border border-white/10 bg-zinc-900/65 p-6">
          <div className="mb-5 flex items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-lg font-bold text-white">
                Actividad por hora del día
              </h2>
              <p className="text-xs text-zinc-400">
                Tu pico fue en la franja {report.peakHourLabel}
              </p>
            </div>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-black/40 px-3 py-1 text-xs font-medium text-zinc-300">
              <Clock
                className="h-3.5 w-3.5"
                style={{ color: platform.theme.primary }}
              />
              {String(report.peakHour).padStart(2, '0')}:00 h
            </span>
          </div>

          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={report.hourlyActivity}>
                <CartesianGrid
                  strokeDasharray="3 3"
                  stroke="rgba(255,255,255,0.06)"
                  vertical={false}
                />
                <XAxis
                  dataKey="hour"
                  tick={{ fill: '#a1a1aa', fontSize: 11 }}
                  tickLine={false}
                  axisLine={false}
                  interval={2}
                  tickFormatter={(h) => `${h}h`}
                />
                <YAxis
                  tick={{ fill: '#71717a', fontSize: 11 }}
                  tickLine={false}
                  axisLine={false}
                  width={40}
                />
                <Tooltip
                  cursor={{ fill: 'rgba(255,255,255,0.05)' }}
                  contentStyle={{
                    backgroundColor: '#0d1018',
                    borderColor: 'rgba(255,255,255,0.15)',
                    borderRadius: '12px',
                    fontSize: '12px',
                    color: '#fff',
                  }}
                  formatter={(value: number) => [`${value} min`, 'Escucha']}
                  labelFormatter={(hour) => `${String(hour).padStart(2, '0')}:00 h`}
                />
                <Bar dataKey="value" radius={[4, 4, 0, 0]}>
                  {report.hourlyActivity.map((entry) => (
                    <Cell
                      key={`dash-hour-${entry.hour}`}
                      fill={
                        entry.hour === report.peakHour
                          ? platform.theme.primary
                          : 'rgba(255,255,255,0.22)'
                      }
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Monthly Activity */}
        <div className="rounded-3xl border border-white/10 bg-zinc-900/65 p-6">
          <div className="mb-5 flex items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-lg font-bold text-white">
                Evolución mensual
              </h2>
              <p className="text-xs text-zinc-400">
                {report.monthlyMetricLabel} en el periodo analizado
              </p>
            </div>
          </div>

          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={report.monthlyActivity}>
                <defs>
                  <linearGradient id="monthlyGradient" x1="0" y1="0" x2="0" y2="1">
                    <stop
                      offset="5%"
                      stopColor={platform.theme.primary}
                      stopOpacity={0.5}
                    />
                    <stop
                      offset="95%"
                      stopColor={platform.theme.primary}
                      stopOpacity={0.02}
                    />
                  </linearGradient>
                </defs>
                <CartesianGrid
                  strokeDasharray="3 3"
                  stroke="rgba(255,255,255,0.06)"
                  vertical={false}
                />
                <XAxis
                  dataKey="label"
                  tick={{ fill: '#a1a1aa', fontSize: 11 }}
                  tickLine={false}
                  axisLine={false}
                />
                <YAxis
                  tick={{ fill: '#71717a', fontSize: 11 }}
                  tickLine={false}
                  axisLine={false}
                  width={44}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#0d1018',
                    borderColor: 'rgba(255,255,255,0.15)',
                    borderRadius: '12px',
                    fontSize: '12px',
                    color: '#fff',
                  }}
                  formatter={(value: number) => [`${value} min`, 'Total']}
                />
                <Area
                  type="monotone"
                  dataKey="value"
                  stroke={platform.theme.primary}
                  strokeWidth={2.5}
                  fill="url(#monthlyGradient)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Top Artists & Top Tracks + Persona */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Top Primary */}
        <div className="rounded-3xl border border-white/10 bg-zinc-900/65 p-6">
          <h2 className="font-display text-lg font-bold text-white">
            {report.topPrimaryLabel}
          </h2>
          <div className="mt-4 space-y-3.5">
            {report.topPrimary.map((item, idx) => (
              <div key={item.name} className="space-y-1.5">
                <div className="flex items-center justify-between gap-2 text-sm">
                  <div className="flex min-w-0 items-center gap-2.5">
                    <span
                      className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md font-display text-xs font-bold text-black"
                      style={{
                        backgroundColor:
                          idx === 0 ? platform.theme.primary : '#d4d4d8',
                      }}
                    >
                      {idx + 1}
                    </span>
                    <div className="min-w-0">
                      <p className="truncate font-semibold text-white">
                        {item.name}
                      </p>
                      {item.subtitle && (
                        <p className="truncate text-[11px] text-zinc-400">
                          {item.subtitle}
                        </p>
                      )}
                    </div>
                  </div>
                  <span className="shrink-0 font-mono text-xs text-zinc-300">
                    {item.formattedValue}
                  </span>
                </div>
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/10">
                  <div
                    className="h-full rounded-full"
                    style={{
                      width: `${item.percentage}%`,
                      backgroundColor: platform.theme.primary,
                    }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Top Secondary */}
        <div className="rounded-3xl border border-white/10 bg-zinc-900/65 p-6">
          <h2 className="font-display text-lg font-bold text-white">
            {report.topSecondaryLabel}
          </h2>
          <div className="mt-4 space-y-3.5">
            {report.topSecondary.map((item, idx) => (
              <div key={`${item.name}-${idx}`} className="space-y-1.5">
                <div className="flex items-center justify-between gap-2 text-sm">
                  <div className="flex min-w-0 items-center gap-2.5">
                    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-white/15 font-display text-xs font-bold text-white">
                      {idx + 1}
                    </span>
                    <div className="min-w-0">
                      <p className="truncate font-semibold text-white">
                        {item.name}
                      </p>
                      {item.subtitle && (
                        <p className="truncate text-[11px] text-zinc-400">
                          {item.subtitle}
                        </p>
                      )}
                    </div>
                  </div>
                  <span className="shrink-0 font-mono text-xs text-zinc-300">
                    {item.formattedValue}
                  </span>
                </div>
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/10">
                  <div
                    className="h-full rounded-full"
                    style={{
                      width: `${item.percentage}%`,
                      backgroundColor: platform.theme.secondary,
                    }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Weekday + Persona Card */}
        <div className="flex flex-col justify-between gap-5 rounded-3xl border border-white/10 bg-zinc-900/65 p-6">
          <div>
            <span
              className="inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[11px] font-bold uppercase tracking-wider"
              style={{
                borderColor: `${platform.theme.primary}55`,
                backgroundColor: `${platform.theme.primary}18`,
                color: platform.theme.secondary,
              }}
            >
              <Sparkles className="h-3 w-3" />
              Perfil Sonoro
            </span>
            <h3 className="mt-3 font-display text-2xl font-bold text-white">
              {report.personaBadge}
            </h3>
            <p className="mt-2 text-xs leading-relaxed text-zinc-400">
              {report.personaDescription}
            </p>
          </div>

          <div>
            <p className="mb-2 text-xs font-semibold text-zinc-300">
              Minutos por día de la semana
            </p>
            <div className="h-32 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={report.weekdayActivity}>
                  <XAxis
                    dataKey="day"
                    tick={{ fill: '#a1a1aa', fontSize: 11 }}
                    tickLine={false}
                    axisLine={false}
                  />
                  <Tooltip
                    cursor={{ fill: 'rgba(255,255,255,0.05)' }}
                    contentStyle={{
                      backgroundColor: '#0d1018',
                      borderColor: 'rgba(255,255,255,0.15)',
                      borderRadius: '10px',
                      fontSize: '12px',
                      color: '#fff',
                    }}
                    formatter={(val: number) => [`${val} min`, 'Escucha']}
                  />
                  <Bar
                    dataKey="value"
                    fill={platform.theme.primary}
                    radius={[5, 5, 0, 0]}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      </div>

      {/* Shareable Export Poster Section (uses explicit hex/rgba colors for reliable html2canvas PNG rendering) */}
      <div className="space-y-4 pt-2">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-lg font-bold text-white">
              Tarjeta resumen para compartir
            </h2>
            <p className="text-xs text-zinc-400">
              Vista previa exacta de la imagen PNG que se descargará en tu
              dispositivo.
            </p>
          </div>
          <button
            type="button"
            onClick={handleDownloadImage}
            disabled={isExporting}
            className="inline-flex items-center gap-2 rounded-xl border border-white/15 bg-white/10 px-4 py-2 text-xs font-semibold text-white transition hover:bg-white/20 disabled:opacity-50"
          >
            <Download className="h-3.5 w-3.5" />
            Guardar PNG
          </button>
        </div>

        {/* Pure hex/rgba styled poster for html2canvas compatibility */}
        <div className="flex justify-center">
          <div
            ref={exportCardRef}
            style={{
              width: '100%',
              maxWidth: '720px',
              backgroundColor: '#090b12',
              backgroundImage:
                'radial-gradient(circle at 15% 15%, rgba(29, 185, 84, 0.25), transparent 50%), radial-gradient(circle at 85% 85%, rgba(16, 185, 129, 0.18), transparent 50%)',
              borderRadius: '24px',
              border: '1px solid rgba(255,255,255,0.14)',
              padding: '28px',
              color: '#f4f4f5',
              fontFamily: 'Inter, sans-serif',
            }}
          >
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                borderBottom: '1px solid rgba(255,255,255,0.1)',
                paddingBottom: '16px',
                marginBottom: '20px',
              }}
            >
              <div>
                <div
                  style={{
                    fontSize: '11px',
                    fontWeight: 700,
                    letterSpacing: '0.08em',
                    textTransform: 'uppercase',
                    color: platform.theme.primary,
                  }}
                >
                  wrapped-wrapper • {platform.name}
                </div>
                <div
                  style={{
                    fontSize: '24px',
                    fontWeight: 800,
                    color: '#ffffff',
                    marginTop: '4px',
                  }}
                >
                  {report.headlineTitle}
                </div>
                <div style={{ fontSize: '12px', color: '#a1a1aa', marginTop: '2px' }}>
                  {report.dateRangeLabel} • Perfil: {report.personaBadge}
                </div>
              </div>
              <div
                style={{
                  backgroundColor: 'rgba(29, 185, 84, 0.15)',
                  border: '1px solid rgba(29, 185, 84, 0.35)',
                  borderRadius: '999px',
                  padding: '6px 12px',
                  fontSize: '11px',
                  fontWeight: 600,
                  color: '#6ee7b7',
                }}
              >
                Hora pico: {String(report.peakHour).padStart(2, '0')}:00
              </div>
            </div>

            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
                gap: '20px',
              }}
            >
              <div
                style={{
                  backgroundColor: 'rgba(255,255,255,0.03)',
                  border: '1px solid rgba(255,255,255,0.08)',
                  borderRadius: '16px',
                  padding: '16px',
                }}
              >
                <div
                  style={{
                    fontSize: '12px',
                    fontWeight: 700,
                    color: platform.theme.primary,
                    marginBottom: '10px',
                    textTransform: 'uppercase',
                  }}
                >
                  {report.topPrimaryLabel}
                </div>
                {report.topPrimary.map((item, idx) => (
                  <div
                    key={`exp-a-${item.name}`}
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      padding: '5px 0',
                      fontSize: '13px',
                    }}
                  >
                    <span style={{ color: '#ffffff', fontWeight: idx === 0 ? 700 : 500 }}>
                      {idx + 1}. {item.name}
                    </span>
                    <span style={{ color: '#a1a1aa', fontSize: '12px' }}>
                      {item.formattedValue}
                    </span>
                  </div>
                ))}
              </div>

              <div
                style={{
                  backgroundColor: 'rgba(255,255,255,0.03)',
                  border: '1px solid rgba(255,255,255,0.08)',
                  borderRadius: '16px',
                  padding: '16px',
                }}
              >
                <div
                  style={{
                    fontSize: '12px',
                    fontWeight: 700,
                    color: '#34d399',
                    marginBottom: '10px',
                    textTransform: 'uppercase',
                  }}
                >
                  {report.topSecondaryLabel}
                </div>
                {report.topSecondary.map((item, idx) => (
                  <div
                    key={`exp-t-${item.name}-${idx}`}
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      padding: '5px 0',
                      fontSize: '13px',
                      gap: '8px',
                    }}
                  >
                    <span
                      style={{
                        color: '#ffffff',
                        fontWeight: idx === 0 ? 700 : 500,
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                        whiteSpace: 'nowrap',
                      }}
                    >
                      {idx + 1}. {item.name}
                    </span>
                    <span style={{ color: '#a1a1aa', fontSize: '12px', flexShrink: 0 }}>
                      {item.formattedValue}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            <div
              style={{
                marginTop: '18px',
                paddingTop: '12px',
                borderTop: '1px solid rgba(255,255,255,0.08)',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                fontSize: '11px',
                color: '#71717a',
              }}
            >
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                <ShieldCheck style={{ width: '14px', height: '14px', color: '#10b981' }} />
                Generado 100% en local con wrapped-wrapper
              </span>
              <span>
                {report.totalEventsAnalyzed.toLocaleString('es-ES')} reproducciones
              </span>
            </div>
          </div>
        </div>
      </div>
        </>
      )}
    </div>
  );
}
