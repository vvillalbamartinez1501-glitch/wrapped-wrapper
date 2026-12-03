import JSZip from 'jszip';
import Papa from 'papaparse';

export interface ExtractedTextFile {
  name: string;
  content: string;
}

/**
 * Lee archivos subidos (JSON, CSV, TXT o ZIP) completamente en memoria del navegador.
 * Si recibe un .zip, extrae los archivos que coincidan con las extensiones permitidas.
 */
export async function extractFilesInMemory(
  files: File[],
  allowedExtensions: string[],
  onStatus?: (text: string) => void,
): Promise<ExtractedTextFile[]> {
  const results: ExtractedTextFile[] = [];
  const normalizedExts = allowedExtensions.map((ext) => ext.toLowerCase());

  for (const file of files) {
    const lowerName = file.name.toLowerCase();

    if (lowerName.endsWith('.zip')) {
      onStatus?.(`Descomprimiendo ${file.name} en memoria...`);
      const buffer = await file.arrayBuffer();
      const zip = await JSZip.loadAsync(buffer);

      const entries = Object.values(zip.files).filter((entry) => {
        if (entry.dir) return false;
        const entryLower = entry.name.toLowerCase();
        return normalizedExts.some(
          (ext) => ext !== '.zip' && entryLower.endsWith(ext),
        );
      });

      for (const entry of entries) {
        onStatus?.(`Leyendo ${entry.name.split('/').pop() ?? entry.name}...`);
        const content = await entry.async('string');
        results.push({
          name: entry.name,
          content,
        });
      }
    } else if (normalizedExts.some((ext) => lowerName.endsWith(ext))) {
      onStatus?.(`Leyendo ${file.name}...`);
      const content = await file.text();
      results.push({
        name: file.name,
        content,
      });
    }
  }

  return results;
}

/**
 * Helper genérico para futuros parsers basados en CSV (ej. Samsung Health).
 */
export function parseCsvString<T = Record<string, string>>(
  csvText: string,
  skipFirstLines = 0,
): T[] {
  const cleanText =
    skipFirstLines > 0
      ? csvText.split(/\r?\n/).slice(skipFirstLines).join('\n')
      : csvText;

  const parsed = Papa.parse<T>(cleanText, {
    header: true,
    skipEmptyLines: true,
    dynamicTyping: true,
  });

  return parsed.data;
}
