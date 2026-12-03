import type {
  HourlyPoint,
  MonthlyPoint,
  RankedItem,
  StorySlideData,
  WeekdayPoint,
  WrappedReport,
} from '../../types/platform';
import type {
  SpotifyHistoryDataset,
  StatsPeriodPreset,
} from '../../types/spotify';
import { computeSpotifySummaryStats, MONTH_NAMES_ES } from './stats';

export interface WrappedCustomization {
  period: StatsPeriodPreset;
  themeId: 'emerald' | 'cyan' | 'violet' | 'rose' | 'amber';
  fontId: 'grotesk' | 'inter' | 'mono';
  backgroundStyle: 'aurora' | 'mesh' | 'minimal';
  includeTops: boolean;
  includePeakHour: boolean;
  includeMonthly: boolean;
  includeHighlights: boolean;
  includeDevicesAndCountries: boolean;
  includePodcasts: boolean;
}

export const WRAPPED_THEMES: Record<
  WrappedCustomization['themeId'],
  { name: string; primary: string; secondary: string; glow: string }
> = {
  emerald: {
    name: 'Spotify Neon',
    primary: '#1DB954',
    secondary: '#34D399',
    glow: 'rgba(29, 185, 84, 0.28)',
  },
  cyan: {
    name: 'Cyber Cian',
    primary: '#06B6D4',
    secondary: '#38BDF8',
    glow: 'rgba(6, 182, 212, 0.28)',
  },
  violet: {
    name: 'Ultravioleta',
    primary: '#A855F7',
    secondary: '#E879F9',
    glow: 'rgba(168, 85, 247, 0.28)',
  },
  rose: {
    name: 'Sunset Coral',
    primary: '#F43F5E',
    secondary: '#FB7185',
    glow: 'rgba(244, 63, 94, 0.28)',
  },
  amber: {
    name: 'Ámbar Dorado',
    primary: '#F59E0B',
    secondary: '#FBBF24',
    glow: 'rgba(245, 158, 11, 0.28)',
  },
};

function getPersona(
  peakHour: number,
  uniqueArtists: number,
  totalPlays: number,
  topArtistSharePct: number,
): { badge: string; description: string; tags: string[] } {
  const isNocturnal = peakHour >= 22 || peakHour <= 4;
  const isMorning = peakHour >= 6 && peakHour <= 11;
  const discoveryRatio = totalPlays > 0 ? uniqueArtists / totalPlays : 0;

  if (isNocturnal && discoveryRatio > 0.12) {
    return {
      badge: 'Explorador Nocturno',
      description:
        'Tu radar musical brilla cuando el resto duerme. Combinas sesiones de madrugada con una curiosidad incansable por artistas nuevos.',
      tags: ['Madrugadas activas', 'Alta curiosidad sonora', 'Cero monotonía'],
    };
  }
  if (isNocturnal) {
    return {
      badge: 'Arquitecto de Madrugadas',
      description:
        'La noche es tu estudio privado. Tus artistas favoritos te acompañan cuando cae el silencio y necesitas ritmo o concentración.',
      tags: ['Pico nocturno', 'Lealtad musical', 'Modo inmersivo'],
    };
  }
  if (isMorning) {
    return {
      badge: 'Ritmo Solar',
      description:
        'Arrancas el día con banda sonora propia. Tu energía musical alcanza su punto álgido antes del mediodía.',
      tags: ['Energía matinal', 'Constancia diaria', 'Vibra ascendente'],
    };
  }
  if (topArtistSharePct >= 14) {
    return {
      badge: 'Fiel a tu Himno',
      description:
        'Cuando conectas con un artista, vas hasta el final. Tu periodo tiene una banda sonora muy definida y memorable.',
      tags: ['Top artista dominante', 'Modo bucle', 'Identidad clara'],
    };
  }
  return {
    badge: 'Curador Ecléctico',
    description:
      'Saltas entre géneros, estados de ánimo y horarios con naturalidad. Tu historial es un mapa diverso de descubrimientos.',
    tags: ['Variedad constante', 'Equilibrio diurno', 'Buen oído'],
  };
}

export function buildWrappedReportFromDataset(
  dataset: SpotifyHistoryDataset,
  custom?: Partial<WrappedCustomization>,
): WrappedReport {
  const cfg: WrappedCustomization = {
    period: custom?.period ?? 'all',
    themeId: custom?.themeId ?? 'emerald',
    fontId: custom?.fontId ?? 'grotesk',
    backgroundStyle: custom?.backgroundStyle ?? 'aurora',
    includeTops: custom?.includeTops ?? true,
    includePeakHour: custom?.includePeakHour ?? true,
    includeMonthly: custom?.includeMonthly ?? true,
    includeHighlights: custom?.includeHighlights ?? true,
    includeDevicesAndCountries: custom?.includeDevicesAndCountries ?? true,
    includePodcasts: custom?.includePodcasts ?? true,
  };

  const stats = computeSpotifySummaryStats(dataset, cfg.period);
  const topArtists = stats.tops.artistsByMinutes.slice(0, 5);
  const topTracks = stats.tops.tracksByPlays.slice(0, 5);

  const maxArtistMins = topArtists[0]?.minutes || 1;
  const topPrimary: RankedItem[] = topArtists.map((a) => ({
    name: a.name,
    subtitle: `${a.plays.toLocaleString('es-ES')} reproducciones`,
    value: a.minutes,
    formattedValue: `${a.minutes.toLocaleString('es-ES')} min`,
    percentage: Math.round((a.minutes / maxArtistMins) * 100),
    count: a.plays,
  }));

  const maxTrackPlays = topTracks[0]?.plays || 1;
  const topSecondary: RankedItem[] = topTracks.map((t) => ({
    name: t.name,
    subtitle: `${t.subtitle.split('•')[0].trim()} • ${t.minutes.toLocaleString('es-ES')} min`,
    value: t.plays,
    formattedValue: `${t.plays.toLocaleString('es-ES')} plays`,
    percentage: Math.round((t.plays / maxTrackPlays) * 100),
    count: t.plays,
  }));

  const hourlyActivity: HourlyPoint[] = stats.schedule.hourlyMinutes.map((h) => ({
    hour: h.hour,
    label: h.label,
    value: h.minutes,
  }));

  const monthlyActivity: MonthlyPoint[] = stats.evolution.monthly
    .slice(-12)
    .map((m) => {
      const [y, mo] = m.monthKey.split('-');
      const idx = Math.max(0, Math.min(11, Number(mo) - 1));
      return {
        monthKey: m.monthKey,
        label: idx === 0 ? `${MONTH_NAMES_ES[idx]} '${y.slice(2)}` : MONTH_NAMES_ES[idx],
        value: m.minutes,
        secondaryValue: m.plays,
      };
    });

  const weekdayActivity: WeekdayPoint[] = stats.schedule.weekdayMinutes.map(
    (w) => ({
      day: w.day,
      value: w.minutes,
    }),
  );

  const topArtistShare =
    stats.totals.totalMinutes > 0 && topArtists[0]
      ? (topArtists[0].minutes / stats.totals.totalMinutes) * 100
      : 0;

  const persona = getPersona(
    stats.schedule.peakHour,
    stats.totals.uniqueArtists,
    stats.totals.validPlays,
    topArtistShare,
  );

  const dateRangeLabel = `${stats.totals.firstDate} — ${stats.totals.lastDate}`;

  const slides: StorySlideData[] = [
    {
      id: 'intro',
      kicker: dataset.isDemo
        ? 'SPOTIFY WRAPPED • MODO DEMO'
        : `TU WRAPPED LOCAL • ${stats.periodLabel.toUpperCase()}`,
      headline: 'Tu banda sonora cobra vida.',
      description: `Analizamos ${stats.totals.validPlays.toLocaleString(
        'es-ES',
      )} reproducciones válidas (${stats.totals.totalRecords.toLocaleString(
        'es-ES',
      )} registros) entre ${dateRangeLabel}, 100% en tu dispositivo.`,
      variant: 'intro',
    },
    {
      id: 'total-time',
      kicker: 'TIEMPO DE ESCUCHA',
      headline: 'La música no paró de sonar',
      highlightValue: stats.totals.totalMinutes.toLocaleString('es-ES'),
      highlightUnit: 'minutos',
      description: `Equivale a ${stats.totals.totalHours.toLocaleString(
        'es-ES',
      )} horas (${stats.totals.equivalentDays} días completos) en ${stats.totals.activeDays.toLocaleString(
        'es-ES',
      )} días activos. Racha récord: ${stats.totals.longestStreakDays} días seguidos.`,
      variant: 'hero-stat',
    },
  ];

  if (cfg.includeTops && topPrimary.length > 0) {
    slides.push({
      id: 'top-artists',
      kicker: 'TUS IMPRESCINDIBLES',
      headline: `${topPrimary[0].name} dominó tus auriculares`,
      description: `Escuchaste ${stats.totals.uniqueArtists.toLocaleString(
        'es-ES',
      )} artistas distintos, y este Top 5 lideró tu tiempo.`,
      variant: 'top-list',
      items: topPrimary,
    });
  }

  if (cfg.includeTops && topSecondary.length > 0) {
    slides.push({
      id: 'top-tracks',
      kicker: 'MODO BUCLE ACTIVADO',
      headline: `"${topSecondary[0].name}" fue tu obsesión`,
      description: `Entre ${stats.totals.uniqueTracks.toLocaleString(
        'es-ES',
      )} canciones distintas, estas cinco encabezaron tu rotación.`,
      variant: 'top-list',
      items: topSecondary,
    });
  }

  if (cfg.includeHighlights && stats.highlights.recordDay) {
    slides.push({
      id: 'highlights',
      kicker: 'MOMENTOS RÉCORD',
      headline: `Tu día récord: ${stats.highlights.recordDay.day}`,
      highlightValue: stats.highlights.recordDay.minutes.toLocaleString('es-ES'),
      highlightUnit: 'minutos en un solo día',
      description: stats.highlights.mostRepeatedInDay
        ? `Además, repetiste "${stats.highlights.mostRepeatedInDay.title}" ${stats.highlights.mostRepeatedInDay.count} veces el ${stats.highlights.mostRepeatedInDay.day}.`
        : 'Un día imparable frente a tus auriculares.',
      variant: 'hero-stat',
    });
  }

  if (cfg.includePeakHour) {
    slides.push({
      id: 'peak-hour',
      kicker: 'RELOJ SONORO',
      headline: `Tu hora punta fue las ${String(stats.schedule.peakHour).padStart(
        2,
        '0',
      )}:00`,
      highlightValue: stats.schedule.peakHourLabel,
      highlightUnit: `Día favorito: ${stats.schedule.peakWeekday}`,
      description:
        stats.schedule.peakHour >= 22 || stats.schedule.peakHour <= 4
          ? 'Cuando la ciudad baja el volumen, tú subes tus playlists.'
          : 'En esa franja acumulaste tu mayor volumen de escucha.',
      variant: 'peak-hour',
      hourlyData: hourlyActivity,
      peakHour: stats.schedule.peakHour,
    });
  }

  if (cfg.includeMonthly && monthlyActivity.length > 0) {
    slides.push({
      id: 'monthly-rhythm',
      kicker: 'EVOLUCIÓN MENSUAL',
      headline: `${stats.schedule.bestMonth?.label ?? '-'} fue tu mes pico`,
      highlightValue: (stats.schedule.bestMonth?.minutes ?? 0).toLocaleString(
        'es-ES',
      ),
      highlightUnit: 'min en tu mejor mes',
      description:
        'Así evolucionó tu ritmo de escucha durante el periodo seleccionado.',
      variant: 'monthly-rhythm',
      monthlyData: monthlyActivity,
    });
  }

  if (
    cfg.includeDevicesAndCountries &&
    stats.hasExtendedMetadata &&
    stats.habits.devices.length > 0
  ) {
    const topDev = stats.habits.devices[0];
    const topCountry = stats.habits.countries[0];
    slides.push({
      id: 'devices-countries',
      kicker: 'HÁBITOS Y DISPOSITIVOS',
      headline: `Tu equipo principal: ${topDev.device}`,
      highlightValue: `${topDev.pct}%`,
      highlightUnit: topCountry
        ? `País principal: ${topCountry.country} (${stats.habits.countries.length} países)`
        : 'del tiempo total',
      description: `Tasa de salto global: ${stats.habits.skipRatePct}% • Aleatorio: ${stats.habits.shuffleRatePct}%.`,
      variant: 'hero-stat',
    });
  }

  if (cfg.includePodcasts && stats.spoken.podcastMinutes > 0) {
    slides.push({
      id: 'podcasts',
      kicker: 'PÓDCASTS Y VOZ',
      headline: stats.spoken.topShows[0]?.show ?? 'Tus programas favoritos',
      highlightValue: stats.spoken.podcastMinutes.toLocaleString('es-ES'),
      highlightUnit: 'minutos de pódcast',
      description: `${stats.spoken.podcastPlays} reproducciones de episodios en ${stats.spoken.topShows.length} programas.`,
      variant: 'hero-stat',
    });
  }

  slides.push({
    id: 'persona',
    kicker: 'TU PERFIL SONORO',
    headline: persona.badge,
    description: persona.description,
    variant: 'persona',
    personaTitle: persona.badge,
    personaTags: persona.tags,
  });

  return {
    platformId: 'spotify',
    platformName: 'Spotify',
    isDemo: dataset.isDemo,
    generatedAt: new Date().toISOString(),
    dateRangeLabel,
    totalEventsAnalyzed: stats.totals.validPlays,
    sourceFileNames: dataset.sourceFileNames,
    headlineTitle: `${stats.totals.totalMinutes.toLocaleString('es-ES')} minutos de música`,
    headlineSubtitle: `${topPrimary[0]?.name ?? '-'} lideró tu selección con ${
      topPrimary[0]?.formattedValue ?? '0 min'
    }`,
    personaBadge: persona.badge,
    personaDescription: persona.description,
    metrics: [
      {
        id: 'minutes',
        label: 'Minutos escuchados',
        value: stats.totals.totalMinutes.toLocaleString('es-ES'),
        sublabel: `${stats.totals.totalHours.toLocaleString('es-ES')} h (${stats.totals.equivalentDays} días)`,
        accent: true,
      },
      {
        id: 'artists',
        label: 'Artistas únicos',
        value: stats.totals.uniqueArtists.toLocaleString('es-ES'),
        sublabel: `${stats.totals.validPlays.toLocaleString('es-ES')} reproducciones válidas`,
      },
      {
        id: 'tracks',
        label: 'Canciones distintas',
        value: stats.totals.uniqueTracks.toLocaleString('es-ES'),
        sublabel: `Top: ${topSecondary[0]?.name ?? '-'}`,
      },
      {
        id: 'peak',
        label: 'Hora pico',
        value: `${String(stats.schedule.peakHour).padStart(2, '0')}:00`,
        sublabel: `${stats.totals.activeDays} días activos • Racha ${stats.totals.longestStreakDays}d`,
      },
    ],
    topPrimary,
    topPrimaryLabel: 'Top 5 Artistas',
    topSecondary,
    topSecondaryLabel: 'Top 5 Canciones',
    hourlyActivity,
    peakHour: stats.schedule.peakHour,
    peakHourLabel: stats.schedule.peakHourLabel,
    monthlyActivity,
    monthlyMetricLabel: 'Minutos por mes',
    weekdayActivity,
    slides,
    spotifyDataset: dataset,
  };
}

export function generateStandaloneWrappedHtml(
  report: WrappedReport,
  custom: WrappedCustomization,
): string {
  const theme = WRAPPED_THEMES[custom.themeId];
  const fontFamily =
    custom.fontId === 'mono'
      ? "'JetBrains Mono', ui-monospace, monospace"
      : custom.fontId === 'inter'
        ? "'Inter', system-ui, sans-serif"
        : "'Space Grotesk', 'Inter', system-ui, sans-serif";

  const escapeHtml = (s: string) =>
    s
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');

  const slidesJson = JSON.stringify(report.slides).replace(/</g, '\\u003c');

  return `<!doctype html>
<html lang="es">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1" />
  <title>Spotify Wrapped Local • ${escapeHtml(report.dateRangeLabel)}</title>
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body {
      min-height: 100vh;
      display: flex;
      align-items: center;
      justify-content: center;
      background: #07080d;
      color: #f4f4f5;
      font-family: ${fontFamily};
      padding: 16px;
      background-image: radial-gradient(circle at 20% 20%, ${theme.glow}, transparent 55%), radial-gradient(circle at 80% 80%, rgba(255,255,255,0.06), transparent 55%);
    }
    .card {
      width: 100%;
      max-width: 460px;
      min-height: 640px;
      background: #0d1018;
      border: 1px solid rgba(255,255,255,0.14);
      border-radius: 28px;
      padding: 24px;
      display: flex;
      flex-direction: column;
      justify-content: space-between;
      box-shadow: 0 25px 60px rgba(0,0,0,0.6);
    }
    .bars { display: flex; gap: 6px; margin-bottom: 18px; }
    .bar { flex: 1; height: 4px; background: rgba(255,255,255,0.18); border-radius: 99px; overflow: hidden; cursor: pointer; }
    .bar > span { display: block; height: 100%; background: ${theme.primary}; transition: width .2s; }
    .kicker { display: inline-block; font-size: 11px; font-weight: 700; letter-spacing: .08em; text-transform: uppercase; color: ${theme.secondary}; background: ${theme.glow}; padding: 5px 12px; border-radius: 999px; margin-bottom: 14px; }
    h1 { font-size: 28px; line-height: 1.15; margin-bottom: 12px; }
    .big { font-size: 52px; font-weight: 800; color: ${theme.primary}; margin: 8px 0 4px; }
    .unit { font-size: 15px; font-weight: 700; text-transform: uppercase; color: ${theme.secondary}; margin-bottom: 12px; }
    .desc { font-size: 14px; line-height: 1.55; color: #d4d4d8; margin-top: 10px; }
    .list { display: flex; flex-direction: column; gap: 8px; margin-top: 14px; }
    .item { display: flex; justify-content: space-between; align-items: center; background: rgba(255,255,255,0.04); border: 1px solid rgba(255,255,255,0.08); border-radius: 14px; padding: 10px 12px; font-size: 13px; }
    .nav { display: flex; justify-content: space-between; align-items: center; margin-top: 24px; padding-top: 14px; border-top: 1px solid rgba(255,255,255,0.1); }
    button { background: rgba(255,255,255,0.1); color: #fff; border: 1px solid rgba(255,255,255,0.15); border-radius: 12px; padding: 8px 14px; font-weight: 600; cursor: pointer; }
    button.primary { background: ${theme.primary}; color: #05060a; border-color: transparent; }
  </style>
</head>
<body>
  <div class="card">
    <div>
      <div class="bars" id="bars"></div>
      <div id="content"></div>
    </div>
    <div class="nav">
      <button id="prevBtn">Anterior</button>
      <span id="counter" style="font-size:12px;color:#a1a1aa"></span>
      <button id="nextBtn" class="primary">Siguiente</button>
    </div>
  </div>
  <script>
    const slides = ${slidesJson};
    let idx = 0;
    const esc = (t) => String(t ?? '').replace(/[&<>"]/g, (c) => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
    function render() {
      const s = slides[idx];
      document.getElementById('bars').innerHTML = slides.map((_, i) => '<div class="bar" onclick="go(' + i + ')"><span style="width:' + (i <= idx ? '100%' : '0%') + '"></span></div>').join('');
      let html = '<span class="kicker">' + esc(s.kicker) + '</span><h1>' + esc(s.headline) + '</h1>';
      if (s.highlightValue) html += '<div class="big">' + esc(s.highlightValue) + '</div>';
      if (s.highlightUnit) html += '<div class="unit">' + esc(s.highlightUnit) + '</div>';
      if (s.items && s.items.length) {
        html += '<div class="list">' + s.items.map((it, n) => '<div class="item"><span><b>' + (n + 1) + '.</b> ' + esc(it.name) + '</span><span style="color:#a1a1aa">' + esc(it.formattedValue) + '</span></div>').join('') + '</div>';
      }
      html += '<p class="desc">' + esc(s.description) + '</p>';
      document.getElementById('content').innerHTML = html;
      document.getElementById('counter').textContent = (idx + 1) + ' / ' + slides.length;
      document.getElementById('prevBtn').disabled = idx === 0;
      document.getElementById('nextBtn').textContent = idx === slides.length - 1 ? 'Reiniciar' : 'Siguiente';
    }
    window.go = (i) => { idx = i; render(); };
    document.getElementById('prevBtn').onclick = () => { if (idx > 0) { idx--; render(); } };
    document.getElementById('nextBtn').onclick = () => { idx = idx < slides.length - 1 ? idx + 1 : 0; render(); };
    render();
  </script>
</body>
</html>`;
}
