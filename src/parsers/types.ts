import type { PlatformId, WrappedReport } from '../types/platform';

export type ParseProgressCallback = (progress: number, statusText: string) => void;

export interface PlatformParser {
  platformId: PlatformId;
  parseFiles: (
    files: File[],
    onProgress?: ParseProgressCallback,
  ) => Promise<WrappedReport>;
  generateDemoReport: (onProgress?: ParseProgressCallback) => Promise<WrappedReport>;
}
