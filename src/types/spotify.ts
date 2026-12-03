export type SpotifyContentType = 'track' | 'episode' | 'audiobook';

export type SpotifyPackageType = 'basic' | 'extended';

export interface SpotifyPlayRecord {
  /** Deterministic deduplication key */
  id: string;
  /** Epoch milliseconds of playback timestamp */
  ts: number;
  /** ISO date string */
  isoDate: string;
  /** Local YYYY-MM-DD key */
  dayKey: string;
  /** Local YYYY-MM key */
  monthKey: string;
  /** Local year */
  year: number;
  /** Local hour 0..23 */
  hour: number;
  /** Local weekday 0 (Mon) .. 6 (Sun) */
  weekday: number;
  /** Duration played in ms */
  msPlayed: number;
  /** Content type */
  contentType: SpotifyContentType;
  /** Track / episode / chapter title */
  title: string;
  /** Artist / show / author name */
  artist: string;
  /** Album / show / audiobook title */
  album: string;
  /** Spotify URI if available (extended package) */
  uri?: string;
  /** Whether URI is synthetic local key (basic package) */
  isLocalKey: boolean;
  /** Valid play rule: >= 30,000 ms */
  isValidPlay: boolean;
  /** Skipped rule: < 30,000 ms or explicitly marked skipped */
  isSkipped: boolean;
  /** Explicit Spotify skipped flag when available */
  explicitSkipped?: boolean;
  /** Normalized device family (extended) */
  deviceFamily?: string;
  /** Raw platform string (extended) */
  rawPlatform?: string;
  /** ISO country code (extended) */
  country?: string;
  /** Start reason (extended) */
  reasonStart?: string;
  /** End reason (extended) */
  reasonEnd?: string;
  /** Shuffle flag (extended) */
  shuffle?: boolean;
  /** Offline flag (extended) */
  offline?: boolean;
  /** Incognito / private session flag (extended) */
  incognito?: boolean;
  /** Source package kind */
  sourceKind: SpotifyPackageType;
  /** Source JSON file name */
  sourceFile: string;
}

export interface SpotifySearchQuerySummary {
  query: string;
  count: number;
  lastTimestamp?: string;
  platforms: string[];
}

export interface SpotifyAccountInfo {
  creationTime?: string;
  followersCount?: number;
  followingCount?: number;
  wrappedYears: number[];
}

export interface SpotifyPlaylistSummary {
  name: string;
  trackCount: number;
  followers?: number;
  lastModified?: string;
}

export interface SpotifyPlaylistsInfo {
  totalPlaylists: number;
  totalTracks: number;
  totalFollowers: number;
  lastModified?: string;
  largestPlaylists: SpotifyPlaylistSummary[];
  topArtistsInPlaylists: Array<{ artist: string; count: number }>;
}

export interface SpotifyLibraryTrack {
  artist: string;
  album: string;
  track: string;
  uri?: string;
}

export interface SpotifyLibraryInfo {
  tracksCount: number;
  albumsCount: number;
  artistsCount: number;
  showsCount: number;
  episodesCount: number;
  bannedTracksCount: number;
  bannedArtistsCount: number;
  likedTracks: SpotifyLibraryTrack[];
  bannedArtists: string[];
  bannedTracks: Array<{ artist: string; track: string }>;
}

export interface SpotifyAccountExtras {
  searchTotal: number;
  searchFirstDate?: string;
  searchPlatforms: Array<{ platform: string; count: number }>;
  topSearches: SpotifySearchQuerySummary[];
  account?: SpotifyAccountInfo;
  playlists?: SpotifyPlaylistsInfo;
  library?: SpotifyLibraryInfo;
  inferences: string[];
  marqueeSegments: Array<{ artist: string; segment: string }>;
  ignoredPiiNotice: boolean;
}

export interface SpotifyImportStats {
  filesScanned: number;
  validRecordsImported: number;
  discardedRecords: number;
  deduplicatedBasicOverlap: number;
  duplicatesMerged: number;
}

export interface SpotifyHistoryDataset {
  platformId: 'spotify';
  isDemo: boolean;
  updatedAt: string;
  packageTypes: SpotifyPackageType[];
  sourceFileNames: string[];
  hasExtendedMetadata: boolean;
  records: SpotifyPlayRecord[];
  extras: SpotifyAccountExtras;
  importStats: SpotifyImportStats;
}

export type StatsPeriodPreset = 'all' | '12m' | '6m' | string; // 'YYYY' for concrete year
