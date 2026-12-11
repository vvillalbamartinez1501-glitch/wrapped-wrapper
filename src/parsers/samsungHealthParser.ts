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

const MIN_RECORD_YEAR = 2000;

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
  key
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');

function findValue(row: CsvRow, aliases: string[]): { key: string; value: string } | undefined {
  const entries = Object.entries(row);
  for (const alias of aliases) {
    const match = entries.find(([key, value]) => {
      const normalizedKey = normalizeKey(key);
      return (normalizedKey === alias || normalizedKey.endsWith(alias)) && value.trim() !== '';
    });
    if (match) return { key: match[0], value: match[1] };
  }
  return undefined;
}

function stripSamsungExportMetadata(content: string): string {
  const metadataLine = content.match(/^\uFEFF?com\.samsung\.[^,\r\n]+,\d+,\d+(?:\r\n|\n|\r)/i)?.[0];
  return metadataLine ? content.slice(metadataLine.length) : content;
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
    'sleepstartdatetime',
    'starttimestamp',
    'sleepstarttimestamp',
    'daytime',
    'createtime',
    'timestamp',
    'datetime',
    'date',
    'time',
    'fechainicio',
    'fechahorainicio',
    'fecha',
    'fechahora',
    'hora',
    'inicio',
  ]);
  if (date) return parseTimestamp(date.value);
  const end = findValue(row, [
    'endtime',
    'enddatetime',
    'sleependtime',
    'sleependdatetime',
    'endtimestamp',
    'sleependtimestamp',
    'fechafin',
    'fechahorafin',
    'fin',
  ]);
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

function durationInMinutes(row: CsvRow, allowLongDuration = false): number | undefined {
  const startValue = findValue(row, [
    'starttime',
    'startdatetime',
    'sleepstarttime',
    'sleepstartdatetime',
    'starttimestamp',
    'sleepstarttimestamp',
    'fechainicio',
    'fechahorainicio',
    'inicio',
  ]);
  const endValue = findValue(row, [
    'endtime',
    'enddatetime',
    'sleependtime',
    'sleependdatetime',
    'endtimestamp',
    'sleependtimestamp',
    'fechafin',
    'fechahorafin',
    'fin',
  ]);
  const startTime = startValue ? parseTimestamp(startValue.value) : undefined;
  const endTime = endValue ? parseTimestamp(endValue.value) : undefined;
  if (startTime !== undefined && endTime !== undefined && endTime > startTime) {
    const minutes = (endTime - startTime) / 60_000;
    return allowLongDuration || minutes <= 1_440 ? minutes : undefined;
  }

  const duration = findValue(row, [
    'duration',
    'activityduration',
    'sleepduration',
    'sleepdurationseconds',
    'sleepdurationminutes',
    'sleepdurationhours',
    'totalsleeptime',
    'durationinminutes',
    'durationseconds',
    'durationhours',
    'duracion',
    'duracionactividad',
    'duracionsueno',
    'horasdesueno',
  ]);
  const value = numericValue(duration?.value);
  if (value === undefined || value <= 0) return undefined;
  const key = normalizeKey(duration?.key ?? '');
  if (key.includes('hour') || key.includes('hora')) return value * 60;
  if (key.includes('second')) return value / 60;
  if (key.includes('nano')) return value / 60_000_000_000;
  if (key.includes('milli')) return value / 60_000;
  if (key.includes('min')) return value;
  if (value > 86_400) return value / 60_000;
  if (value > 1_440) return value / 60;
  if (key.includes('sleep')) return value;
  return value;
}

function isSleepStage(row: CsvRow): boolean {
  const stage = findValue(row, [
    'sleepstage',
    'stage',
    'sleepstagecode',
    'stagecode',
    'sleeptype',
  ]);
  if (!stage) return true;

  const normalized = normalizeKey(stage.value);
  const numericStage = numericValue(stage.value);
  if (
    normalized.includes('awake') ||
    normalized.includes('wake') ||
    normalized.includes('despierto') ||
    normalized.includes('fueradecama') ||
    numericStage === 40001
  ) {
    return false;
  }
  return true;
}

function recordsFromRow(
  row: CsvRow,
  fileName: string,
  rowIndex: number,
): SamsungHealthRecord[] {
  const lowerFile = normalizeKey(fileName);
  const header = Object.keys(row).map(normalizeKey).join(' ');
  const timestamp = dateForRow(row);
  if (timestamp === undefined || new Date(timestamp).getFullYear() < MIN_RECORD_YEAR) return [];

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

  const sleepRow =
    lowerFile.includes('sleep') ||
    lowerFile.includes('sueno') ||
    header.includes('sleep') ||
    header.includes('sueno');
  const exerciseRow =
    lowerFile.includes('exercise') ||
    lowerFile.includes('workout') ||
    header.includes('exercisetype') ||
    header.includes('actividad');

  if (sleepRow) {
    if (isSleepStage(row)) {
      const minutes = durationInMinutes(row, true);
      if (minutes !== undefined && minutes > 0) {
        records.push(makeRecord('sleep_hours', minutes / 60, timestamp, fileName, rowIndex));
      }
    }
  }

  if (
    lowerFile.includes('step') ||
    lowerFile.includes('paso') ||
    header.includes('stepcount') ||
    header.includes('steps') ||
    header.includes('pasos')
  ) {
    addNumber('steps', ['stepcount', 'steps', 'totalsteps', 'count', 'pasos', 'totalpasos']);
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
          findValue(row, ['exercisetype', 'activitytype', 'title', 'tipoactividad'])?.value,
        ),
      );
    }
  }

  if (
    lowerFile.includes('distance') ||
    lowerFile.includes('distancia') ||
    header.includes('distance') ||
    header.includes('distancia')
  ) {
    addNumber(
      'distance_km',
      ['distance', 'totaldistance', 'distancekm', 'distancem', 'distancia', 'distanciatotal'],
      (value, key) => {
        if (key.includes('km')) return value;
        if (key.includes('mile')) return value * 1.60934;
        return value / 1000;
      },
    );
  }

  if (
    lowerFile.includes('calorie') ||
    lowerFile.includes('caloria') ||
    lowerFile.includes('exercise') ||
    header.includes('calorie') ||
    header.includes('caloria')
  ) {
    addNumber('calories', [
      'calorie',
      'calories',
      'caloriecount',
      'burnedcalorie',
      'activecalories',
      'calorias',
      'caloriasactivas',
    ]);
  }

  if (
    lowerFile.includes('heart') ||
    lowerFile.includes('cardiaco') ||
    header.includes('heartrate') ||
    header.includes('frecuenciacardiaca') ||
    header.includes('ritmocardiaco')
  ) {
    addNumber('heart_rate', [
      'heartrate',
      'heartratebpm',
      'bpm',
      'heart_rate',
      'frecuenciacardiaca',
      'ritmocardiaco',
    ]);
  }

  return records;
}

function buildReport(dataset: SamsungHealthDataset): WrappedReport {
  let first: number | undefined;
  let last: number | undefined;
  const typeCounts = new Map<SamsungHealthMetricType, number>();
  for (const record of dataset.records) {
    if (first === undefined || record.timestamp < first) first = record.timestamp;
    if (last === undefined || record.timestamp > last) last = record.timestamp;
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
    const parsed = Papa.parse<CsvRow>(stripSamsungExportMetadata(file.content), {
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
    throw new Error(
      'No encontramos métricas compatibles. Comprueba que el ZIP incluya al menos un CSV con datos de pasos, sueño, actividad, distancia, calorías o ritmo cardiaco; no es necesario incluir todas las categorías.',
    );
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
};
