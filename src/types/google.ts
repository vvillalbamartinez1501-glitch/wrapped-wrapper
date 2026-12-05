export type GoogleActivityType =
  | 'youtube-watch'
  | 'youtube-search'
  | 'youtube-music'
  | 'chrome-visit'
  | 'google-search';

export interface GoogleActivityRecord {
  id: string;
  timestamp: number;
  type: GoogleActivityType;
  title: string;
  creator?: string;
  url?: string;
  domain?: string;
  sourceFile: string;
}

export interface GoogleArchiveFile {
  name: string;
  category: string;
  supported: boolean;
  recordsImported: number;
}

export interface GoogleTakeoutDataset {
  isDemo: boolean;
  sourceFileNames: string[];
  records: GoogleActivityRecord[];
  archiveFiles: GoogleArchiveFile[];
  unsupportedFiles: number;
}
