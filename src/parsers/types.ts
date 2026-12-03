import type { PlatformId, WrappedReport } from '../types/platform';
import type { SpotifyHistoryDataset } from '../types/spotify';

export type ParseProgressCallback = (progress: number, statusText: string) => void;

export interface ParseOptions {
  existingSpotifyDataset?: SpotifyHistoryDataset | null;
}

export interface PlatformParser {
  platformId: PlatformId;
  parseFiles: (
    files: File[],
    onProgress?: ParseProgressCallback,
    options?: ParseOptions,
  ) => Promise<WrappedReport>;
  generateDemoReport: (onProgress?: ParseProgressCallback) => Promise<WrappedReport>;
}
