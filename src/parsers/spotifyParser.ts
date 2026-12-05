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
};
