import JSZip from 'jszip';
import Papa from 'papaparse';
import type {
  SamsungHealthDataset,
  SamsungHealthMetricType,
  SamsungHealthRecord,
} from '../types/samsungHealth';
import type { WrappedReport } from '../types/platform';
import type { ParseProgressCallback, PlatformParser } from './types';

type CsvRow = Record<string, string>;

const METRIC_INFO: Record<
  SamsungHealthMetricType,
  { label: string; unit: string }
> = {
  steps: { label: 'Pasos', unit: 'pasos' },
  sleep_hours: { label: 'Sueño', unit: 'horas' },
  activity_minutes: { label: 'Actividad', unit: 'min' },
  distance_km: { label: 'Distancia', unit: 'km' },
  calories: { label: 'Calorías', unit: 'kcal' },
  heart_rate: { label: 'Frecuencia cardiaca', unit: 'lpm' },
};

const normalizeKey = (key: string) =>
  key.toLowerCase().replace(/[^a-z0-9]/g, '');

function findValue(row: CsvRow, aliases: string[]): { key: string; value: string } | undefined {
  const entries = Object.entries(row);
  for (const alias of aliases) {
    const match = entries.find(([key, value]) =>
      normalizeKey(key) === alias && value.trim() !== '',
    );
    if (match) return { key: match[0], value: match[1] };
  }
  return undefined;
}

function numericValue(value: string | undefined): number | undefined {
  if (!value) return undefined;
  const parsed = Number(value.replace(',', '.'));
  return Number.isFinite(parsed) ? parsed : undefined;
}

function parseTimestamp(value: string | undefined): number | undefined {
  if (!value?.trim()) return undefined;
  const numeric = Number(value);
  if (Number.isFinite(numeric)) {
    const timestamp = numeric > 1e12 ? numeric : numeric > 1e9 ? numeric * 1000 : NaN;
    return Number.isFinite(new Date(timestamp).getTime()) ? timestamp : undefined;
  }
  const timestamp = new Date(value).getTime();
  return Number.isFinite(timestamp) ? timestamp : undefined;
}

function dateForRow(row: CsvRow): number | undefined {
  const date = findValue(row, [
    'starttime',
    'startdatetime',
    'sleepstarttime',
    'daytime',
    'createtime',
    'timestamp',
    'datetime',
    'date',
    'time',
  ]);
  if (date) return parseTimestamp(date.value);
  const end = findValue(row, ['endtime', 'enddatetime', 'sleependtime']);
  return end ? parseTimestamp(end.value) : undefined;
}

function makeRecord(
  type: SamsungHealthMetricType,
  value: number,
  timestamp: number,
  sourceFile: string,
  rowIndex: number,
  detail?: string,
): SamsungHealthRecord {
  const date = new Date(timestamp);
  const dateKey = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
  return {
    id: `${sourceFile}:${rowIndex}:${type}`,
    timestamp,
    dateKey,
    monthKey: dateKey.slice(0, 7),
    type,
    value,
    unit: METRIC_INFO[type].unit,
    sourceFile,
    detail,
  };
}

function durationInMinutes(row: CsvRow): number | undefined {
  const startValue = findValue(row, ['starttime', 'startdatetime', 'sleepstarttime']);
  const endValue = findValue(row, ['endtime', 'enddatetime', 'sleependtime']);
  const startTime = startValue ? parseTimestamp(startValue.value) : undefined;
  const endTime = endValue ? parseTimestamp(endValue.value) : undefined;
  if (startTime !== undefined && endTime !== undefined && endTime > startTime) {
    return (endTime - startTime) / 60_000;
  }

  const duration = findValue(row, ['duration', 'activityduration', 'sleepduration', 'totalsleeptime']);
  const value = numericValue(duration?.value);
  if (value === undefined || value <= 0) return undefined;
  const key = normalizeKey(duration?.key ?? '');
  if (key.includes('hour')) return value * 60;
  if (key.includes('min')) return value;
  if (value > 86_400) return value / 60_000;
  if (value > 1_440) return value / 60;
  if (key.includes('sleep')) return value;
  return value;
}

function recordsFromRow(
  row: CsvRow,
  fileName: string,
  rowIndex: number,
): SamsungHealthRecord[] {
  const lowerFile = fileName.toLowerCase();
  const header = Object.keys(row).map(normalizeKey).join(' ');
  const timestamp = dateForRow(row);
  if (timestamp === undefined) return [];

  const records: SamsungHealthRecord[] = [];
  const addNumber = (
    type: SamsungHealthMetricType,
    aliases: string[],
    convert: (value: number, key: string) => number = (value) => value,
  ) => {
    const field = findValue(row, aliases);
    const value = numericValue(field?.value);
    if (field && value !== undefined && value >= 0) {
      records.push(makeRecord(type, convert(value, normalizeKey(field.key)), timestamp, fileName, rowIndex));
    }
  };

  const sleepRow = lowerFile.includes('sleep') || header.includes('sleep');
  const exerciseRow =
    lowerFile.includes('exercise') ||
    lowerFile.includes('workout') ||
    header.includes('exercisetype');

  if (sleepRow) {
    const minutes = durationInMinutes(row);
    if (minutes !== undefined && minutes > 0) {
      records.push(makeRecord('sleep_hours', minutes / 60, timestamp, fileName, rowIndex));
    }
  }

  if (lowerFile.includes('step') || header.includes('stepcount') || header.includes('steps')) {
    addNumber('steps', ['stepcount', 'steps', 'totalsteps', 'count']);
  }

  if (exerciseRow) {
    const minutes = durationInMinutes(row);
    if (minutes !== undefined && minutes > 0) {
      records.push(
        makeRecord(
          'activity_minutes',
          minutes,
          timestamp,
          fileName,
          rowIndex,
          findValue(row, ['exercisetype', 'activitytype', 'title'])?.value,
        ),
      );
    }
  }

  if (lowerFile.includes('distance') || header.includes('distance')) {
    addNumber('distance_km', ['distance', 'totaldistance', 'distancekm', 'distancem'], (value, key) => {
      if (key.includes('km')) return value;
      if (key.includes('mile')) return value * 1.60934;
      return value / 1000;
    });
  }

  if (
    lowerFile.includes('calorie') ||
    lowerFile.includes('exercise') ||
    header.includes('calorie')
  ) {
    addNumber('calories', ['calorie', 'calories', 'caloriecount', 'burnedcalorie', 'activecalories']);
  }

  if (lowerFile.includes('heart') || header.includes('heartrate')) {
    addNumber('heart_rate', ['heartrate', 'heartratebpm', 'bpm', 'heart_rate']);
  }

  return records;
}

function buildReport(dataset: SamsungHealthDataset): WrappedReport {
  const timestamps = dataset.records.map((record) => record.timestamp);
  const first = timestamps.length ? Math.min(...timestamps) : undefined;
  const last = timestamps.length ? Math.max(...timestamps) : undefined;
  const typeCounts = new Map<SamsungHealthMetricType, number>();
  for (const record of dataset.records) {
    typeCounts.set(record.type, (typeCounts.get(record.type) ?? 0) + 1);
  }
  const firstDate = first === undefined ? undefined : new Date(first);
  const lastDate = last === undefined ? undefined : new Date(last);
  const dateRangeLabel =
    firstDate && lastDate
      ? `${firstDate.toLocaleDateString('es-ES')} – ${lastDate.toLocaleDateString('es-ES')}`
      : 'Sin fechas disponibles';

  return {
    platformId: 'samsung-health',
    platformName: 'Samsung Health',
    isDemo: dataset.isDemo,
    generatedAt: new Date().toISOString(),
    dateRangeLabel,
    totalEventsAnalyzed: dataset.records.length,
    sourceFileNames: dataset.sourceFileNames,
    headlineTitle: 'Tu salud, en perspectiva',
    headlineSubtitle: `${dataset.records.length.toLocaleString('es-ES')} registros analizados`,
    personaBadge: 'Explorador de bienestar',
    personaDescription: 'Tus métricas de Samsung Health, listas para filtrar y comparar.',
    metrics: [...typeCounts.entries()].map(([type, count]) => ({
      id: type,
      label: METRIC_INFO[type].label,
      value: count.toLocaleString('es-ES'),
    })),
    topPrimary: [],
    topPrimaryLabel: 'Métricas',
    topSecondary: [],
    topSecondaryLabel: 'Registros por métrica',
    hourlyActivity: [],
    peakHour: 0,
    peakHourLabel: '—',
    monthlyActivity: [],
    monthlyMetricLabel: 'Registros',
    weekdayActivity: [],
    slides: [],
    samsungHealthDataset: dataset,
  };
}

async function loadCsvFiles(
  files: File[],
  onProgress?: ParseProgressCallback,
): Promise<Array<{ name: string; content: string }>> {
  const csvFiles: Array<{ name: string; content: string }> = [];
  for (const file of files) {
    if (file.name.toLowerCase().endsWith('.zip')) {
      const zip = await JSZip.loadAsync(await file.arrayBuffer());
      const entries = Object.values(zip.files).filter(
        (entry) => !entry.dir && entry.name.toLowerCase().endsWith('.csv'),
      );
      for (let index = 0; index < entries.length; index += 1) {
        const entry = entries[index];
        onProgress?.(
          Math.min(65, 10 + Math.round((index / Math.max(entries.length, 1)) * 55)),
          `Leyendo ${entry.name.split('/').pop() ?? entry.name}...`,
        );
        csvFiles.push({ name: entry.name, content: await entry.async('string') });
      }
    } else if (file.name.toLowerCase().endsWith('.csv')) {
      csvFiles.push({ name: file.name, content: await file.text() });
    }
  }
  return csvFiles;
}

async function parseSamsungHealthFiles(
  files: File[],
  onProgress?: ParseProgressCallback,
): Promise<SamsungHealthDataset> {
  const csvFiles = await loadCsvFiles(files, onProgress);
  if (!csvFiles.length) {
    throw new Error('No encontramos archivos CSV en la selección. Sube el ZIP de Samsung Health o sus CSV.');
  }

  const records: SamsungHealthRecord[] = [];
  let unsupportedFiles = 0;
  let skippedRows = 0;
  for (let fileIndex = 0; fileIndex < csvFiles.length; fileIndex += 1) {
    const file = csvFiles[fileIndex];
    const parsed = Papa.parse<CsvRow>(file.content, {
      header: true,
      skipEmptyLines: true,
      dynamicTyping: false,
    });
    if (parsed.errors.some((error) => error.type === 'Delimiter')) {
      throw new Error(`No se pudo interpretar el CSV ${file.name}. Comprueba que sea un archivo CSV válido.`);
    }
    let fileRecordCount = 0;
    parsed.data.forEach((row, rowIndex) => {
      const rowRecords = recordsFromRow(row, file.name, rowIndex);
      if (!rowRecords.length) skippedRows += 1;
      fileRecordCount += rowRecords.length;
      records.push(...rowRecords);
    });
    if (!fileRecordCount) unsupportedFiles += 1;
    onProgress?.(
      70 + Math.round(((fileIndex + 1) / csvFiles.length) * 20),
      `Normalizando métricas de ${file.name.split('/').pop() ?? file.name}...`,
    );
  }

  if (!records.length) {
    throw new Error('No encontramos métricas compatibles. Comprueba que el ZIP incluya datos CSV de pasos, sueño, actividad, distancia, calorías o ritmo cardiaco.');
  }

  records.sort((a, b) => a.timestamp - b.timestamp);
  return {
    isDemo: false,
    sourceFileNames: files.map((file) => file.name),
    records,
    unsupportedFiles,
    skippedRows,
  };
}

export const samsungHealthParser: PlatformParser = {
  platformId: 'samsung-health',
  async parseFiles(files, onProgress): Promise<WrappedReport> {
    onProgress?.(5, 'Abriendo la exportación de Samsung Health en memoria...');
    const dataset = await parseSamsungHealthFiles(files, onProgress);
    onProgress?.(95, 'Preparando gráficos, filtros y comparativas...');
    const report = buildReport(dataset);
    onProgress?.(100, '¡Tus datos de Samsung Health están listos!');
    return report;
  },
  async generateDemoReport(onProgress): Promise<WrappedReport> {
    onProgress?.(20, 'Creando una muestra de actividad y descanso...');
    const records: SamsungHealthRecord[] = [];
    const today = new Date();
    for (let day = 119; day >= 0; day -= 1) {
      const date = new Date(today.getFullYear(), today.getMonth(), today.getDate() - day, 8);
      const timestamp = date.getTime();
      const steps = 4500 + Math.round(4200 * (0.5 + 0.5 * Math.sin(day / 8)));
      const sleepHours = 5.5 + 2.2 * (0.5 + 0.5 * Math.cos(day / 11));
      records.push(
        makeRecord('steps', steps, timestamp, 'samsung-health-demo.zip', day),
        makeRecord('sleep_hours', Number(sleepHours.toFixed(1)), timestamp, 'samsung-health-demo.zip', day),
        makeRecord('heart_rate', 58 + (day % 15), timestamp, 'samsung-health-demo.zip', day),
      );
      if (day % 2 === 0) {
        records.push(
          makeRecord(
            'activity_minutes',
            20 + (day % 47),
            timestamp,
            'samsung-health-demo.zip',
            day,
            day % 4 === 0 ? 'Correr' : 'Caminar',
          ),
        );
      }
    }
    await new Promise((resolve) => setTimeout(resolve, 150));
    const dataset: SamsungHealthDataset = {
      isDemo: true,
      sourceFileNames: ['samsung-health-demo.zip'],
      records: records.sort((a, b) => a.timestamp - b.timestamp),
      unsupportedFiles: 0,
      skippedRows: 0,
    };
    onProgress?.(90, 'Calculando tendencias y correlaciones...');
    const report = buildReport(dataset);
    onProgress?.(100, '¡Demo de Samsung Health lista!');
    return report;
  },
};
