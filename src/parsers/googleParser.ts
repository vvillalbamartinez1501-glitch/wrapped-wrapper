import JSZip from 'jszip';
import type {
  GoogleActivityRecord,
  GoogleActivityType,
  GoogleArchiveFile,
  GoogleTakeoutDataset,
} from '../types/google';
import type {
  HourlyPoint,
  MonthlyPoint,
  RankedItem,
  WrappedReport,
} from '../types/platform';
import type { ParseProgressCallback, PlatformParser } from './types';

type JsonRecord = Record<string, unknown>;

const TYPE_LABELS: Record<GoogleActivityType, string> = {
  'youtube-watch': 'Vídeos vistos',
  'youtube-search': 'Búsquedas de YouTube',
  'youtube-music': 'YouTube Music',
  'chrome-visit': 'Visitas de Chrome',
  'google-search': 'Búsquedas de Google',
};

function isRecord(value: unknown): value is JsonRecord {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function normalizePath(path: string): string {
  return path.replace(/\\/g, '/').toLowerCase();
}

function activityTypeForPath(path: string): GoogleActivityType | undefined {
  const normalized = normalizePath(path);
  const file = normalized.split('/').pop() ?? normalized;
  if (file.includes('browserhistory')) return 'chrome-visit';
  if (normalized.includes('chrome') && file === 'history.json') return 'chrome-visit';
  if (file.includes('watch-history')) return 'youtube-watch';
  if (file.includes('search-history')) return 'youtube-search';
  if (
    normalized.includes('youtube music') ||
    normalized.includes('youtube_music') ||
    normalized.includes('youtube-music')
  ) return 'youtube-music';
  if (
    normalized.includes('my activity/youtube') ||
    normalized.includes('my_activity/youtube')
  ) return 'youtube-watch';
  if (
    normalized.includes('my activity/search') ||
    normalized.includes('my_activity/search')
  ) return 'google-search';
  return undefined;
}

function readString(value: unknown): string | undefined {
  return typeof value === 'string' && value.trim() ? value.trim() : undefined;
}

function readTimestamp(value: unknown): number | undefined {
  if (typeof value === 'number' && Number.isFinite(value)) {
    const timestamp = value > 1e14 ? value / 1000 : value > 1e12 ? value : value * 1000;
    return Number.isFinite(new Date(timestamp).getTime()) ? timestamp : undefined;
  }
  if (typeof value !== 'string' || !value.trim()) return undefined;
  const numeric = Number(value);
  if (Number.isFinite(numeric)) return readTimestamp(numeric);
  const timestamp = Date.parse(value);
  return Number.isFinite(timestamp) ? timestamp : undefined;
}

function field(record: JsonRecord, keys: string[]): unknown {
  for (const key of keys) {
    const found = Object.entries(record).find(
      ([candidate, value]) => candidate.toLowerCase() === key && value !== null,
    );
    if (found) return found[1];
  }
  return undefined;
}

function domainForUrl(url: string | undefined): string | undefined {
  if (!url) return undefined;
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return undefined;
  }
}

function cleanTitle(title: string, type: GoogleActivityType): string {
  const prefixes = type === 'youtube-watch'
    ? [/^watched\s+/i, /^ha visto\s+/i]
    : type === 'youtube-music'
      ? [/^played\s+/i, /^escuchó\s+/i, /^has reproducido\s+/i]
      : type === 'youtube-search' || type === 'google-search'
        ? [/^searched for\s+/i, /^buscó\s+/i, /^has buscado\s+/i]
        : [];
  return prefixes.reduce((value, prefix) => value.replace(prefix, ''), title).trim();
}

function recordsFromJson(
  value: unknown,
  type: GoogleActivityType,
  sourceFile: string,
): GoogleActivityRecord[] {
  const records: GoogleActivityRecord[] = [];
  const visit = (item: unknown) => {
    if (Array.isArray(item)) {
      item.forEach(visit);
      return;
    }
    if (!isRecord(item)) return;

    const rawTimestamp = field(item, [
      'time',
      'timestamp',
      'time_usec',
      'last_visit_time',
      'date',
    ]);
    const rawTitle = field(item, ['title', 'name', 'query']);
    const url = readString(field(item, ['titleurl', 'url', 'link']));
    const timestamp = readTimestamp(rawTimestamp);
    const title = readString(rawTitle);
    if (timestamp !== undefined && (title || (type === 'chrome-visit' && url))) {
      const subtitles = field(item, ['subtitles']);
      const creator = Array.isArray(subtitles)
        ? subtitles.flatMap((entry) => {
            if (!isRecord(entry)) return [];
            const name = readString(field(entry, ['name']));
            return name ? [name] : [];
          }).join(', ') || undefined
        : undefined;
      records.push({
        id: `${sourceFile}:${timestamp}:${records.length}`,
        timestamp,
        type,
        title: cleanTitle(title ?? url ?? TYPE_LABELS[type], type),
        creator,
        url,
        domain: domainForUrl(url),
        sourceFile,
      });
      return;
    }
    Object.values(item).forEach(visit);
  };
  visit(value);
  return records;
}

function recordsFromHtml(
  html: string,
  type: GoogleActivityType,
  sourceFile: string,
): GoogleActivityRecord[] {
  const document = new DOMParser().parseFromString(html, 'text/html');
  const cells = [...document.querySelectorAll('div.outer-cell, div.content-cell')];
  const uniqueCells = [...new Set(cells)];
  const records: GoogleActivityRecord[] = [];
  for (const cell of uniqueCells) {
    const text = cell.textContent?.replace(/\s+/g, ' ').trim() ?? '';
    const dateMatch = text.match(
      /(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\s+\d{1,2},?\s+\d{4},?\s+\d{1,2}:\d{2}:\d{2}\s+[AP]M(?:\s+GMT[+-]\d{1,2}:?\d{0,2})?/i,
    );
    const timestamp = dateMatch ? readTimestamp(dateMatch[0]) : undefined;
    if (timestamp === undefined) continue;

    const anchor = cell.querySelector('a[href]');
    const url = anchor?.getAttribute('href') ?? undefined;
    const anchorTitle = anchor?.textContent?.trim();
    const body = dateMatch ? text.replace(dateMatch[0], '').trim() : text;
    const title = cleanTitle(anchorTitle || body || TYPE_LABELS[type], type);
    records.push({
      id: `${sourceFile}:${timestamp}:${records.length}`,
      timestamp,
      type,
      title: title || TYPE_LABELS[type],
      url,
      domain: domainForUrl(url),
      sourceFile,
    });
  }
  return records;
}

function categoryForPath(path: string): string {
  const normalized = normalizePath(path);
  if (normalized.includes('youtube')) return 'YouTube y YouTube Music';
  if (normalized.includes('chrome')) return 'Chrome';
  if (normalized.includes('search') || normalized.includes('búsqueda')) return 'Búsqueda';
  if (normalized.includes('maps')) return 'Maps';
  if (normalized.includes('gmail') || normalized.includes('mail')) return 'Gmail';
  if (normalized.includes('drive')) return 'Drive';
  if (normalized.includes('photos')) return 'Google Fotos';
  if (normalized.includes('contacts')) return 'Contactos';
  if (normalized.includes('calendar')) return 'Calendario';
  if (normalized.includes('account') || normalized.includes('profile')) return 'Cuenta';
  return 'Otros datos';
}

function isSupportedInput(path: string): boolean {
  const type = activityTypeForPath(path);
  const extension = path.split('.').pop()?.toLowerCase();
  return Boolean(type && (extension === 'json' || extension === 'html' || extension === 'htm'));
}

async function parseFiles(
  files: File[],
  onProgress?: ParseProgressCallback,
): Promise<GoogleTakeoutDataset> {
  const archiveFiles: GoogleArchiveFile[] = [];
  const records: GoogleActivityRecord[] = [];
  const sourceFileNames = files.map((file) => file.name);
  let unsupportedFiles = 0;
  let processedFiles = 0;

  const importContent = async (
    name: string,
    read: () => Promise<string>,
  ) => {
    const type = activityTypeForPath(name);
    const supported = isSupportedInput(name);
    const archiveItem: GoogleArchiveFile = {
      name,
      category: categoryForPath(name),
      supported,
      recordsImported: 0,
    };
    archiveFiles.push(archiveItem);
    if (!supported || !type) {
      unsupportedFiles += 1;
      return;
    }

    onProgress?.(
      Math.min(82, 10 + Math.round((processedFiles / Math.max(files.length, 1)) * 70)),
      `Analizando ${name.split('/').pop() ?? name}...`,
    );
    const content = await read();
    let imported: GoogleActivityRecord[];
    if (/\.(html?|HTML?)$/i.test(name)) {
      imported = recordsFromHtml(content, type, name);
    } else {
      try {
        imported = recordsFromJson(JSON.parse(content) as unknown, type, name);
      } catch {
        throw new Error(`El archivo ${name} no contiene JSON válido.`);
      }
    }
    archiveItem.recordsImported = imported.length;
    records.push(...imported);
  };

  for (const file of files) {
    if (file.name.toLowerCase().endsWith('.zip')) {
      onProgress?.(8, `Abriendo ${file.name} en memoria...`);
      const zip = await JSZip.loadAsync(await file.arrayBuffer());
      const entries = Object.values(zip.files).filter((entry) => !entry.dir);
      for (const entry of entries) {
        await importContent(entry.name, () => entry.async('string'));
      }
    } else {
      await importContent(file.name, () => file.text());
    }
    processedFiles += 1;
  }

  const uniqueRecords = new Map<string, GoogleActivityRecord>();
  for (const record of records) {
    const key = `${record.type}:${record.timestamp}:${record.url ?? record.title}`;
    if (!uniqueRecords.has(key)) uniqueRecords.set(key, record);
  }
  const normalizedRecords = [...uniqueRecords.values()].sort(
    (a, b) => a.timestamp - b.timestamp,
  );
  if (!normalizedRecords.length) {
    throw new Error(
      'No encontramos historiales compatibles. Sube los ZIP de YouTube/YouTube Music o Chrome de Google Takeout; para Mi Actividad, elige JSON o HTML.',
    );
  }
  return {
    isDemo: false,
    sourceFileNames,
    records: normalizedRecords,
    archiveFiles,
    unsupportedFiles,
  };
}

function rankRecords(
  records: GoogleActivityRecord[],
  keyFor: (record: GoogleActivityRecord) => string | undefined,
  limit = 5,
): RankedItem[] {
  const counts = new Map<string, number>();
  records.forEach((record) => {
    const key = keyFor(record);
    if (key) counts.set(key, (counts.get(key) ?? 0) + 1);
  });
  const total = [...counts.values()].reduce((sum, value) => sum + value, 0);
  return [...counts.entries()]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, limit)
    .map(([name, value]) => ({
      name,
      value,
      formattedValue: `${value.toLocaleString('es-ES')} eventos`,
      percentage: total ? (value / total) * 100 : 0,
      count: value,
    }));
}

function buildReport(dataset: GoogleTakeoutDataset): WrappedReport {
  const records = dataset.records;
  const typeCounts = new Map<GoogleActivityType, number>();
  const hours = new Array<number>(24).fill(0);
  const months = new Map<string, number>();
  const weekdays = new Array<number>(7).fill(0);
  for (const record of records) {
    typeCounts.set(record.type, (typeCounts.get(record.type) ?? 0) + 1);
    const date = new Date(record.timestamp);
    hours[date.getHours()] += 1;
    weekdays[(date.getDay() + 6) % 7] += 1;
    const monthKey = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
    months.set(monthKey, (months.get(monthKey) ?? 0) + 1);
  }
  const first = records[0] ? new Date(records[0].timestamp) : undefined;
  const last = records.length ? new Date(records[records.length - 1].timestamp) : undefined;
  const peakHour = hours.indexOf(Math.max(...hours));
  const monthlyActivity: MonthlyPoint[] = [...months.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([monthKey, value]) => ({ monthKey, label: monthKey, value }));
  const hourlyActivity: HourlyPoint[] = hours.map((value, hour) => ({
    hour,
    label: `${String(hour).padStart(2, '0')}:00`,
    value,
  }));
  const youtubeRecords = records.filter((record) =>
    record.type === 'youtube-watch' || record.type === 'youtube-music',
  );
  const chromeRecords = records.filter((record) => record.type === 'chrome-visit');
  const topVideos = rankRecords(youtubeRecords, (record) => record.title);
  const topDomains = rankRecords(chromeRecords, (record) => record.domain);
  const metrics = [
    { id: 'events', label: 'Actividades analizadas', value: records.length.toLocaleString('es-ES'), accent: true },
    { id: 'youtube', label: 'Vídeos / música', value: youtubeRecords.length.toLocaleString('es-ES') },
    { id: 'chrome', label: 'Visitas de Chrome', value: chromeRecords.length.toLocaleString('es-ES') },
    { id: 'files', label: 'Archivos encontrados', value: dataset.archiveFiles.length.toLocaleString('es-ES') },
  ];
  const topPrimary = topVideos;
  const topSecondary = topDomains;
  const slides: WrappedReport['slides'] = [
    {
      id: 'google-intro',
      kicker: 'GOOGLE TAKEOUT',
      headline: 'Tu actividad, en perspectiva',
      description: `${records.length.toLocaleString('es-ES')} eventos encontrados en los archivos que seleccionaste.`,
      variant: 'intro',
    },
    {
      id: 'google-activity',
      kicker: 'TODO LO QUE HAS VISTO Y VISITADO',
      headline: 'Un historial convertido en resumen',
      highlightValue: records.length.toLocaleString('es-ES'),
      highlightUnit: 'eventos',
      description: 'Vídeos, búsquedas y actividad del navegador disponible en tu exportación.',
      variant: 'hero-stat',
    },
    {
      id: 'google-top',
      kicker: 'REPETIRÍAS',
      headline: 'Lo que más apareció en tu historial',
      description: 'Títulos de vídeos y reproducciones de YouTube Music.',
      variant: 'top-list',
      items: topVideos,
    },
    {
      id: 'google-peak',
      kicker: 'TU HORA MÁS ACTIVA',
      headline: 'El momento de más actividad',
      highlightValue: `${String(peakHour).padStart(2, '0')}:00`,
      description: 'Hora local con más eventos registrados en el conjunto analizado.',
      variant: 'peak-hour',
      peakHour,
      hourlyData: hourlyActivity,
    },
    {
      id: 'google-months',
      kicker: 'A LO LARGO DEL TIEMPO',
      headline: 'Meses de actividad',
      description: 'Así se distribuyen tus eventos según las fechas disponibles.',
      variant: 'monthly-rhythm',
      monthlyData: monthlyActivity,
    },
    {
      id: 'google-persona',
      kicker: 'TU HUELLA DIGITAL',
      headline: 'Explorador entre plataformas',
      description: 'El resumen solo refleja los ZIP y los historiales que has decidido incluir.',
      variant: 'persona',
      personaTitle: 'Explorador entre plataformas',
      personaTags: ['YouTube', 'YouTube Music', 'Chrome', 'Google Takeout'],
    },
  ];

  return {
    platformId: 'google',
    platformName: 'Google Takeout',
    isDemo: dataset.isDemo,
    generatedAt: new Date().toISOString(),
    dateRangeLabel: first && last
      ? `${first.toLocaleDateString('es-ES')} – ${last.toLocaleDateString('es-ES')}`
      : 'Sin fechas disponibles',
    totalEventsAnalyzed: records.length,
    sourceFileNames: dataset.sourceFileNames,
    headlineTitle: 'Tu actividad de Google',
    headlineSubtitle: `${records.length.toLocaleString('es-ES')} eventos analizados`,
    personaBadge: 'Explorador entre plataformas',
    personaDescription: 'Un resumen local de los historiales de Google que elegiste exportar.',
    metrics,
    topPrimary,
    topPrimaryLabel: 'Títulos más frecuentes',
    topSecondary,
    topSecondaryLabel: 'Dominios más visitados en Chrome',
    hourlyActivity,
    peakHour,
    peakHourLabel: `${String(peakHour).padStart(2, '0')}:00`,
    monthlyActivity,
    monthlyMetricLabel: 'Actividades',
    weekdayActivity: ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'].map(
      (day, index) => ({ day, value: weekdays[index] }),
    ),
    slides,
    googleDataset: dataset,
  };
}

export const googleParser: PlatformParser = {
  platformId: 'google',

  async parseFiles(files, onProgress): Promise<WrappedReport> {
    onProgress?.(5, 'Preparando archivos de Google Takeout...');
    const dataset = await parseFiles(files, onProgress);
    onProgress?.(90, 'Calculando actividad y organizando el inventario...');
    const report = buildReport(dataset);
    onProgress?.(100, '¡Tus datos de Google están listos!');
    return report;
  },

  async generateDemoReport(onProgress): Promise<WrappedReport> {
    onProgress?.(20, 'Creando una muestra de actividad de Google...');
    const now = Date.now();
    const records: GoogleActivityRecord[] = Array.from({ length: 180 }, (_, index) => {
      const type: GoogleActivityType = index % 4 === 0
        ? 'chrome-visit'
        : index % 5 === 0
          ? 'youtube-music'
          : index % 7 === 0
            ? 'google-search'
            : 'youtube-watch';
      const timestamp = now - (180 - index) * 3_600_000;
      const domain = type === 'chrome-visit' ? ['wikipedia.org', 'github.com', 'example.com'][index % 3] : undefined;
      return {
        id: `google-demo-${index}`,
        timestamp,
        type,
        title: type === 'chrome-visit'
          ? `Página visitada ${index % 9 + 1}`
          : type === 'google-search'
            ? `Búsqueda de ejemplo ${index % 12 + 1}`
            : `Vídeo de ejemplo ${index % 14 + 1}`,
        creator: type === 'youtube-watch' ? `Canal ${index % 6 + 1}` : undefined,
        url: domain ? `https://${domain}/` : undefined,
        domain,
        sourceFile: 'takeout-demo.zip',
      };
    });
    const dataset: GoogleTakeoutDataset = {
      isDemo: true,
      sourceFileNames: ['takeout-demo-youtube.zip', 'takeout-demo-chrome.zip'],
      records,
      archiveFiles: [
        { name: 'YouTube and YouTube Music/history/watch-history.json', category: 'YouTube y YouTube Music', supported: true, recordsImported: 135 },
        { name: 'Chrome/BrowserHistory.json', category: 'Chrome', supported: true, recordsImported: 45 },
        { name: 'My Activity/Search/MyActivity.html', category: 'Búsqueda', supported: true, recordsImported: 0 },
      ],
      unsupportedFiles: 12,
    };
    await new Promise((resolve) => setTimeout(resolve, 120));
    const report = buildReport(dataset);
    onProgress?.(100, '¡Demo de Google lista!');
    return report;
  },
};
