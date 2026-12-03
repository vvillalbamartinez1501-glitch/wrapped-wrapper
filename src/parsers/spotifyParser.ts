import type {
  HourlyPoint,
  MonthlyPoint,
  RankedItem,
  StorySlideData,
  WeekdayPoint,
  WrappedReport,
} from '../types/platform';
import type { ParseProgressCallback, PlatformParser } from './types';
import { extractFilesInMemory } from './zipUtils';

interface SpotifyStandardEntry {
  endTime: string;
  artistName: string;
  trackName: string;
  msPlayed: number;
}

interface SpotifyExtendedEntry {
  ts: string;
  ms_played: number;
  master_metadata_track_name?: string | null;
  master_metadata_album_artist_name?: string | null;
  master_metadata_album_album_name?: string | null;
  episode_name?: string | null;
  episode_show_name?: string | null;
}

interface NormalizedPlay {
  playedAt: Date;
  artist: string;
  track: string;
  msPlayed: number;
}

const MONTH_NAMES_ES = [
  'Ene',
  'Feb',
  'Mar',
  'Abr',
  'May',
  'Jun',
  'Jul',
  'Ago',
  'Sep',
  'Oct',
  'Nov',
  'Dic',
];

const WEEKDAY_NAMES_ES = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'];

function parseSpotifyDate(raw: string): Date | null {
  if (!raw) return null;
  // Formato estándar: "2024-03-15 21:43" -> lo convertimos a ISO local
  const normalized = raw.includes('T') ? raw : raw.replace(' ', 'T');
  const date = new Date(normalized);
  return Number.isNaN(date.getTime()) ? null : date;
}

function isStandardEntry(obj: unknown): obj is SpotifyStandardEntry {
  if (!obj || typeof obj !== 'object') return false;
  const record = obj as Record<string, unknown>;
  return (
    typeof record.endTime === 'string' &&
    typeof record.msPlayed === 'number' &&
    typeof record.artistName === 'string' &&
    typeof record.trackName === 'string'
  );
}

function isExtendedEntry(obj: unknown): obj is SpotifyExtendedEntry {
  if (!obj || typeof obj !== 'object') return false;
  const record = obj as Record<string, unknown>;
  return typeof record.ts === 'string' && typeof record.ms_played === 'number';
}

function formatMinutes(ms: number): string {
  const mins = Math.round(ms / 60000);
  return `${mins.toLocaleString('es-ES')} min`;
}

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
        'Cuando conectas con un artista, vas hasta el final. Tu año tiene una banda sonora muy definida y memorable.',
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

function buildSpotifyReport(
  plays: NormalizedPlay[],
  sourceFileNames: string[],
  isDemo: boolean,
): WrappedReport {
  if (plays.length === 0) {
    throw new Error(
      'No se encontraron reproducciones válidas de música en los archivos seleccionados.',
    );
  }

  let totalMs = 0;
  let minDate = plays[0].playedAt;
  let maxDate = plays[0].playedAt;

  const artistMap = new Map<string, { ms: number; count: number }>();
  const trackMap = new Map<
    string,
    { track: string; artist: string; ms: number; count: number }
  >();
  const hourBuckets = new Array<number>(24).fill(0);
  const weekdayBuckets = new Array<number>(7).fill(0);
  const monthMap = new Map<string, { ms: number; count: number }>();
  const activeDays = new Set<string>();

  for (const play of plays) {
    totalMs += play.msPlayed;

    if (play.playedAt < minDate) minDate = play.playedAt;
    if (play.playedAt > maxDate) maxDate = play.playedAt;

    const dayKey = `${play.playedAt.getFullYear()}-${String(
      play.playedAt.getMonth() + 1,
    ).padStart(2, '0')}-${String(play.playedAt.getDate()).padStart(2, '0')}`;
    activeDays.add(dayKey);

    const artistEntry = artistMap.get(play.artist) ?? { ms: 0, count: 0 };
    artistEntry.ms += play.msPlayed;
    artistEntry.count += 1;
    artistMap.set(play.artist, artistEntry);

    const trackKey = `${play.track}|||${play.artist}`;
    const trackEntry = trackMap.get(trackKey) ?? {
      track: play.track,
      artist: play.artist,
      ms: 0,
      count: 0,
    };
    trackEntry.ms += play.msPlayed;
    trackEntry.count += 1;
    trackMap.set(trackKey, trackEntry);

    const hour = play.playedAt.getHours();
    hourBuckets[hour] += play.msPlayed / 60000;

    // Convertir Sunday(0)..Saturday(6) a Lun(0)..Dom(6)
    const jsDay = play.playedAt.getDay();
    const weekdayIdx = jsDay === 0 ? 6 : jsDay - 1;
    weekdayBuckets[weekdayIdx] += play.msPlayed / 60000;

    const monthKey = `${play.playedAt.getFullYear()}-${String(
      play.playedAt.getMonth() + 1,
    ).padStart(2, '0')}`;
    const monthEntry = monthMap.get(monthKey) ?? { ms: 0, count: 0 };
    monthEntry.ms += play.msPlayed;
    monthEntry.count += 1;
    monthMap.set(monthKey, monthEntry);
  }

  const totalMinutes = Math.round(totalMs / 60000);
  const totalHours = Math.round(totalMinutes / 60);
  const equivalentDays = (totalHours / 24).toFixed(1);
  const uniqueArtists = artistMap.size;
  const uniqueTracks = trackMap.size;

  const sortedArtists = Array.from(artistMap.entries()).sort(
    (a, b) => b[1].ms - a[1].ms,
  );
  const maxArtistMs = sortedArtists[0]?.[1].ms || 1;
  const topArtistSharePct = totalMs > 0 ? (maxArtistMs / totalMs) * 100 : 0;

  const topPrimary: RankedItem[] = sortedArtists.slice(0, 5).map(([name, data]) => ({
    name,
    subtitle: `${data.count.toLocaleString('es-ES')} reproducciones`,
    value: Math.round(data.ms / 60000),
    formattedValue: formatMinutes(data.ms),
    percentage: Math.round((data.ms / maxArtistMs) * 100),
    count: data.count,
  }));

  const sortedTracks = Array.from(trackMap.values()).sort((a, b) => b.ms - a.ms);
  const maxTrackMs = sortedTracks[0]?.ms || 1;

  const topSecondary: RankedItem[] = sortedTracks.slice(0, 5).map((item) => ({
    name: item.track,
    subtitle: `${item.artist} • ${item.count.toLocaleString('es-ES')} plays`,
    value: Math.round(item.ms / 60000),
    formattedValue: formatMinutes(item.ms),
    percentage: Math.round((item.ms / maxTrackMs) * 100),
    count: item.count,
  }));

  const hourlyActivity: HourlyPoint[] = hourBuckets.map((mins, hour) => ({
    hour,
    label: `${String(hour).padStart(2, '0')}:00`,
    value: Math.round(mins),
  }));

  let peakHour = 0;
  let peakHourVal = -1;
  hourlyActivity.forEach((pt) => {
    if (pt.value > peakHourVal) {
      peakHourVal = pt.value;
      peakHour = pt.hour;
    }
  });
  const peakHourLabel = `${String(peakHour).padStart(2, '0')}:00 - ${String(
    (peakHour + 1) % 24,
  ).padStart(2, '0')}:00`;

  const sortedMonths = Array.from(monthMap.entries()).sort((a, b) =>
    a[0].localeCompare(b[0]),
  );
  // Mostrar últimos 12 meses si hay histórico multi-año para que el gráfico sea legible
  const recentMonths = sortedMonths.slice(-12);
  const monthlyActivity: MonthlyPoint[] = recentMonths.map(([key, data]) => {
    const [year, monthStr] = key.split('-');
    const monthIdx = Math.max(0, Math.min(11, Number(monthStr) - 1));
    const showYearSuffix = recentMonths.length > 1 && monthIdx === 0;
    return {
      monthKey: key,
      label: showYearSuffix
        ? `${MONTH_NAMES_ES[monthIdx]} '${year.slice(2)}`
        : MONTH_NAMES_ES[monthIdx],
      value: Math.round(data.ms / 60000),
      secondaryValue: data.count,
    };
  });

  const bestMonth = monthlyActivity.reduce(
    (best, cur) => (cur.value > best.value ? cur : best),
    monthlyActivity[0] ?? { label: '-', value: 0, monthKey: '' },
  );

  const weekdayActivity: WeekdayPoint[] = weekdayBuckets.map((mins, idx) => ({
    day: WEEKDAY_NAMES_ES[idx],
    value: Math.round(mins),
  }));

  const persona = getPersona(
    peakHour,
    uniqueArtists,
    plays.length,
    topArtistSharePct,
  );

  const dateRangeLabel = `${minDate.toLocaleDateString('es-ES', {
    month: 'short',
    year: 'numeric',
  })} — ${maxDate.toLocaleDateString('es-ES', {
    month: 'short',
    year: 'numeric',
  })}`;

  const topArtist = topPrimary[0];
  const topTrack = topSecondary[0];

  const slides: StorySlideData[] = [
    {
      id: 'intro',
      kicker: isDemo ? 'SPOTIFY WRAPPED • MODO DEMO' : 'TU SPOTIFY WRAPPED LOCAL',
      headline: 'Tu banda sonora cobra vida.',
      description: `Analizamos ${plays.length.toLocaleString(
        'es-ES',
      )} reproducciones registradas entre ${dateRangeLabel}, sin enviar ni un byte fuera de tu dispositivo.`,
      variant: 'intro',
    },
    {
      id: 'total-time',
      kicker: 'TIEMPO DE ESCUCHA',
      headline: 'La música no paró de sonar',
      highlightValue: totalMinutes.toLocaleString('es-ES'),
      highlightUnit: 'minutos',
      description: `Eso equivale a ${totalHours.toLocaleString(
        'es-ES',
      )} horas seguidas (${equivalentDays} días completos) repartidas en ${activeDays.size.toLocaleString(
        'es-ES',
      )} días activos.`,
      variant: 'hero-stat',
    },
    {
      id: 'top-artists',
      kicker: 'TUS IMPRESCINDIBLES',
      headline: `${topArtist?.name ?? 'Tu artista #1'} dominó tus auriculares`,
      description: `Escuchaste ${uniqueArtists.toLocaleString(
        'es-ES',
      )} artistas distintos, pero este Top 5 definió tu año.`,
      variant: 'top-list',
      items: topPrimary,
    },
    {
      id: 'top-tracks',
      kicker: 'MODO BUCLE ACTIVADO',
      headline: `"${topTrack?.name ?? 'Tu canción #1'}" fue tu obsesión`,
      description: `Entre ${uniqueTracks.toLocaleString(
        'es-ES',
      )} canciones únicas, estas cinco nunca faltaron en tu cola.`,
      variant: 'top-list',
      items: topSecondary,
    },
    {
      id: 'peak-hour',
      kicker: 'RELOJ SONORO',
      headline: `Tu pico de actividad fue a las ${String(peakHour).padStart(2, '0')}:00`,
      highlightValue: peakHourLabel,
      highlightUnit: 'franja favorita',
      description:
        peakHour >= 22 || peakHour <= 4
          ? 'Cuando la ciudad baja el volumen, tú subes tus playlists favoritas.'
          : 'En esa franja acumulaste tu mayor volumen de minutos escuchados.',
      variant: 'peak-hour',
      hourlyData: hourlyActivity,
      peakHour,
    },
    {
      id: 'monthly-rhythm',
      kicker: 'EVOLUCIÓN MENSUAL',
      headline: `${bestMonth.label} fue tu mes más musical`,
      highlightValue: bestMonth.value.toLocaleString('es-ES'),
      highlightUnit: 'min en tu mejor mes',
      description:
        'Así evolucionó tu ritmo de escucha mes a mes durante el periodo analizado.',
      variant: 'monthly-rhythm',
      monthlyData: monthlyActivity,
    },
    {
      id: 'persona',
      kicker: 'TU PERFIL SONORO',
      headline: persona.badge,
      description: persona.description,
      variant: 'persona',
      personaTitle: persona.badge,
      personaTags: persona.tags,
    },
  ];

  return {
    platformId: 'spotify',
    platformName: 'Spotify',
    isDemo,
    generatedAt: new Date().toISOString(),
    dateRangeLabel,
    totalEventsAnalyzed: plays.length,
    sourceFileNames,
    headlineTitle: `${totalMinutes.toLocaleString('es-ES')} minutos de música`,
    headlineSubtitle: `${topArtist?.name ?? '-'} lideró tu año con ${
      topArtist?.formattedValue ?? '0 min'
    }`,
    personaBadge: persona.badge,
    personaDescription: persona.description,
    metrics: [
      {
        id: 'minutes',
        label: 'Minutos escuchados',
        value: totalMinutes.toLocaleString('es-ES'),
        sublabel: `${totalHours.toLocaleString('es-ES')} h (${equivalentDays} días)`,
        accent: true,
      },
      {
        id: 'artists',
        label: 'Artistas únicos',
        value: uniqueArtists.toLocaleString('es-ES'),
        sublabel: `${plays.length.toLocaleString('es-ES')} reproducciones`,
      },
      {
        id: 'tracks',
        label: 'Canciones distintas',
        value: uniqueTracks.toLocaleString('es-ES'),
        sublabel: `Top: ${topTrack?.name ?? '-'}`,
      },
      {
        id: 'peak',
        label: 'Hora pico',
        value: `${String(peakHour).padStart(2, '0')}:00`,
        sublabel: `${activeDays.size} días activos`,
      },
    ],
    topPrimary,
    topPrimaryLabel: 'Top 5 Artistas',
    topSecondary,
    topSecondaryLabel: 'Top 5 Canciones',
    hourlyActivity,
    peakHour,
    peakHourLabel,
    monthlyActivity,
    monthlyMetricLabel: 'Minutos por mes',
    weekdayActivity,
    slides,
  };
}

function generateRealisticDemoPlays(): NormalizedPlay[] {
  const catalog: Array<{
    artist: string;
    tracks: string[];
    weight: number;
    preferredHours: number[];
  }> = [
    {
      artist: 'Fred again..',
      tracks: [
        'Delilah (pull me out of this)',
        'adore u',
        'ten',
        'Danielle (smile on my face)',
      ],
      weight: 22,
      preferredHours: [22, 23, 0, 1, 18],
    },
    {
      artist: 'Daft Punk',
      tracks: [
        'Instant Crush (feat. Julian Casablancas)',
        'Get Lucky',
        'Veridis Quo',
        'Touch',
      ],
      weight: 18,
      preferredHours: [21, 22, 23, 0, 19],
    },
    {
      artist: 'Rosalía',
      tracks: ['DESPECHÁ', 'SAOKO', 'LA FAMA', 'CANDY'],
      weight: 15,
      preferredHours: [13, 17, 19, 21, 22],
    },
    {
      artist: 'Tame Impala',
      tracks: [
        'The Less I Know The Better',
        'Borderline',
        'Let It Happen',
        'New Person, Same Old Mistakes',
      ],
      weight: 13,
      preferredHours: [20, 22, 23, 1, 2],
    },
    {
      artist: 'C. Tangana',
      tracks: [
        'Tú Me Dejaste De Querer',
        'Demasiadas Mujeres',
        'Ingobernable',
        'Ateo',
      ],
      weight: 11,
      preferredHours: [14, 18, 20, 23],
    },
    {
      artist: 'Arctic Monkeys',
      tracks: ['505', 'Do I Wanna Know?', 'R U Mine?'],
      weight: 8,
      preferredHours: [16, 21, 23, 0],
    },
    {
      artist: 'Billie Eilish',
      tracks: ['BIRDS OF A FEATHER', 'CHIHIRO', 'Happier Than Ever'],
      weight: 7,
      preferredHours: [22, 23, 0, 1],
    },
    {
      artist: 'Quevedo',
      tracks: ['Columbia', 'Vista Al Mar', 'Playa Del Inglés'],
      weight: 6,
      preferredHours: [17, 18, 20, 22],
    },
    {
      artist: 'Nathy Peluso',
      tracks: ['DELITO', 'MAFIOSA', 'BZRP Music Sessions #36'],
      weight: 5,
      preferredHours: [12, 18, 21],
    },
    {
      artist: 'Bicep',
      tracks: ['Glue', 'Apricots', 'Atlas'],
      weight: 5,
      preferredHours: [23, 0, 1, 2],
    },
  ];

  // Generador determinista pseudoaleatorio para que la demo sea consistente y rápida
  let seed = 42026;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  };

  const totalWeight = catalog.reduce((acc, item) => acc + item.weight, 0);
  const pickArtist = () => {
    let r = rand() * totalWeight;
    for (const entry of catalog) {
      r -= entry.weight;
      if (r <= 0) return entry;
    }
    return catalog[0];
  };

  const plays: NormalizedPlay[] = [];
  const baseYear = new Date().getFullYear() - 1;
  const monthBoosts = [0.75, 0.8, 0.95, 0.9, 1.05, 1.2, 1.35, 1.15, 1.0, 1.25, 1.1, 0.95];

  for (let month = 0; month < 12; month++) {
    const countForMonth = Math.round(310 * monthBoosts[month]);
    for (let i = 0; i < countForMonth; i++) {
      const artistEntry = pickArtist();
      // Sesgar la primera canción de cada artista para que tenga un Top #1 claro
      const trackRoll = rand();
      const trackIdx =
        trackRoll < 0.45
          ? 0
          : Math.floor(rand() * artistEntry.tracks.length);

      const day = 1 + Math.floor(rand() * 28);
      // 65% probabilidad de caer en las horas preferidas (pico nocturno 23:00)
      const usePreferred = rand() < 0.65;
      const hour = usePreferred
        ? artistEntry.preferredHours[
            Math.floor(rand() * artistEntry.preferredHours.length)
          ]
        : Math.floor(rand() * 24);
      const minute = Math.floor(rand() * 60);

      // Duración realista entre 90s y 260s
      const msPlayed = Math.round((95 + rand() * 165) * 1000);

      plays.push({
        playedAt: new Date(baseYear, month, day, hour, minute),
        artist: artistEntry.artist,
        track: artistEntry.tracks[trackIdx],
        msPlayed,
      });
    }
  }

  return plays;
}

export const spotifyParser: PlatformParser = {
  platformId: 'spotify',

  async parseFiles(
    files: File[],
    onProgress?: ParseProgressCallback,
  ): Promise<WrappedReport> {
    onProgress?.(10, 'Leyendo archivos seleccionados en local...');

    const extracted = await extractFilesInMemory(
      files,
      ['.json', '.zip'],
      (text) => onProgress?.(30, text),
    );

    if (extracted.length === 0) {
      throw new Error(
        'No se encontraron archivos .json compatibles dentro de tu selección.',
      );
    }

    onProgress?.(55, 'Analizando historial de reproducciones...');
    const plays: NormalizedPlay[] = [];
    const usedFiles: string[] = [];

    for (let i = 0; i < extracted.length; i++) {
      const file = extracted[i];
      const baseName = file.name.split('/').pop() ?? file.name;
      // Ignorar archivos de podcasts o metadata que no sean historial si hay mezcla en un ZIP
      const lowerBase = baseName.toLowerCase();
      if (
        lowerBase.includes('podcast') ||
        lowerBase.includes('playlist') ||
        lowerBase.includes('userdata') ||
        lowerBase.includes('searchqueries')
      ) {
        continue;
      }

      let parsedJson: unknown;
      try {
        parsedJson = JSON.parse(file.content);
      } catch {
        continue;
      }

      if (!Array.isArray(parsedJson)) continue;

      let matchedInFile = 0;
      for (const item of parsedJson) {
        if (isStandardEntry(item)) {
          const dt = parseSpotifyDate(item.endTime);
          if (dt && item.msPlayed > 0 && item.artistName && item.trackName) {
            plays.push({
              playedAt: dt,
              artist: item.artistName,
              track: item.trackName,
              msPlayed: item.msPlayed,
            });
            matchedInFile += 1;
          }
        } else if (isExtendedEntry(item)) {
          const dt = parseSpotifyDate(item.ts);
          const artist = item.master_metadata_album_artist_name;
          const track = item.master_metadata_track_name;
          if (dt && item.ms_played > 0 && artist && track) {
            plays.push({
              playedAt: dt,
              artist,
              track,
              msPlayed: item.ms_played,
            });
            matchedInFile += 1;
          }
        }
      }

      if (matchedInFile > 0) {
        usedFiles.push(baseName);
      }

      const pct = 55 + Math.round(((i + 1) / extracted.length) * 30);
      onProgress?.(pct, `Procesado ${baseName}...`);
    }

    if (plays.length === 0) {
      throw new Error(
        'No se detectó el formato estándar StreamingHistory_music_*.json ni endsong_*.json en los archivos subidos.',
      );
    }

    onProgress?.(92, 'Calculando estadísticas y generando tu Wrapped...');
    const report = buildSpotifyReport(plays, usedFiles, false);
    onProgress?.(100, '¡Wrapped listo!');
    return report;
  },

  async generateDemoReport(
    onProgress?: ParseProgressCallback,
  ): Promise<WrappedReport> {
    onProgress?.(20, 'Generando historial de muestra en memoria...');
    await new Promise((r) => setTimeout(r, 260));
    onProgress?.(60, 'Calculando Top artistas, canciones y horas pico...');
    const plays = generateRealisticDemoPlays();
    await new Promise((r) => setTimeout(r, 260));
    onProgress?.(95, 'Preparando presentación interactiva...');
    const report = buildSpotifyReport(
      plays,
      ['StreamingHistory_music_0.json (Demo)'],
      true,
    );
    onProgress?.(100, '¡Demo lista!');
    return report;
  },
};
