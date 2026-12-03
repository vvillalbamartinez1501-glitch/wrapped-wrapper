import { generateDemoSpotifyDataset } from '../lib/spotify/demo';
import { importSpotifyFiles } from '../lib/spotify/importer';
import { saveSpotifyDataset } from '../lib/spotify/storage';
import { buildWrappedReportFromDataset } from '../lib/spotify/wrapped';
import type { WrappedReport } from '../types/platform';
import type {
  ParseOptions,
  ParseProgressCallback,
  PlatformParser,
} from './types';

export const spotifyParser: PlatformParser = {
  platformId: 'spotify',

  async parseFiles(
    files: File[],
    onProgress?: ParseProgressCallback,
    options?: ParseOptions,
  ): Promise<WrappedReport> {
    const dataset = await importSpotifyFiles(
      files,
      onProgress,
      options?.existingSpotifyDataset,
    );

    onProgress?.(90, 'Guardando historial normalizado en IndexedDB...');
    try {
      await saveSpotifyDataset(dataset);
    } catch {
      // Si IndexedDB falla (ej. modo privado estricto), continuamos en memoria
    }

    onProgress?.(96, 'Generando vistas estadísticas y resumen...');
    const report = buildWrappedReportFromDataset(dataset);
    onProgress?.(100, '¡Historial listo para explorar!');
    return report;
  },

  async generateDemoReport(
    onProgress?: ParseProgressCallback,
  ): Promise<WrappedReport> {
    onProgress?.(20, 'Generando historial completo de muestra...');
    await new Promise((r) => setTimeout(r, 180));
    onProgress?.(65, 'Construyendo índice de búsquedas, biblioteca y escuchas...');
    const dataset = generateDemoSpotifyDataset();
    await new Promise((r) => setTimeout(r, 180));
    onProgress?.(95, 'Preparando espacio de análisis interactivo...');
    const report = buildWrappedReportFromDataset(dataset);
    onProgress?.(100, '¡Demo lista!');
    return report;
  },
};
