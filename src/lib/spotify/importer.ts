import { extractFilesInMemory } from '../../parsers/zipUtils';
import type {
  SpotifyAccountExtras,
  SpotifyContentType,
  SpotifyHistoryDataset,
  SpotifyLibraryTrack,
  SpotifyPackageType,
  SpotifyPlayRecord,
  SpotifyPlaylistSummary,
} from '../../types/spotify';

const VALID_PLAY_MS = 30_000;

interface RawExtendedEntry {
  ts?: unknown;
  ms_played?: unknown;
  platform?: unknown;
  conn_country?: unknown;
  master_metadata_track_name?: unknown;
  master_metadata_album_artist_name?: unknown;
  master_metadata_album_album_name?: unknown;
  spotify_track_uri?: unknown;
  episode_name?: unknown;
  episode_show_name?: unknown;
  spotify_episode_uri?: unknown;
  audiobook_title?: unknown;
  audiobook_uri?: unknown;
  audiobook_chapter_title?: unknown;
  audiobook_chapter_uri?: unknown;
  reason_start?: unknown;
  reason_end?: unknown;
  shuffle?: unknown;
  skipped?: unknown;
  offline?: unknown;
  incognito_mode?: unknown;
}

interface RawBasicMusicEntry {
  endTime?: unknown;
  artistName?: unknown;
  trackName?: unknown;
  msPlayed?: unknown;
}

interface RawBasicPodcastEntry {
  endTime?: unknown;
  podcastName?: unknown;
  episodeName?: unknown;
  msPlayed?: unknown;
}

function yieldToBrowser(): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, 0));
}

export function normalizeTextKey(input: string): string {
  return input
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

export function normalizeDeviceFamily(rawPlatform?: string): string {
  if (!rawPlatform) return 'Desconocido';
  const p = rawPlatform.toLowerCase();
  if (p.includes('android')) return 'Android';
  if (p.includes('ios') || p.includes('iphone') || p.includes('ipad'))
    return 'iOS';
  if (p.includes('windows')) return 'Windows';
  if (p.includes('os x') || p.includes('macos') || p.includes('mac'))
    return 'macOS';
  if (p.includes('web_player') || p.includes('web')) return 'Web';
  if (p.includes('linux')) return 'Linux';
  if (
    p.includes('playstation') ||
    p.includes('xbox') ||
    p.includes('tv') ||
    p.includes('cast') ||
    p.includes('sonos') ||
    p.includes('alexa') ||
    p.includes('google') ||
    p.includes('partner')
  ) {
    return 'TV / Altavoz / Consola';
  }
  return 'Otros';
}

function parseSpotifyDate(raw: string): Date | null {
  if (!raw) return null;
  const normalized = raw.includes('T') ? raw : raw.replace(' ', 'T');
  const dt = new Date(normalized);
  return Number.isNaN(dt.getTime()) ? null : dt;
}

export function buildLocalDateFields(dt: Date): {
  ts: number;
  isoDate: string;
  dayKey: string;
  monthKey: string;
  year: number;
  hour: number;
  weekday: number;
} {
  const year = dt.getFullYear();
  const month = String(dt.getMonth() + 1).padStart(2, '0');
  const day = String(dt.getDate()).padStart(2, '0');
  const jsDay = dt.getDay();
  const weekday = jsDay === 0 ? 6 : jsDay - 1; // Mon=0..Sun=6
  return {
    ts: dt.getTime(),
    isoDate: dt.toISOString(),
    dayKey: `${year}-${month}-${day}`,
    monthKey: `${year}-${month}`,
    year,
    hour: dt.getHours(),
    weekday,
  };
}

function buildRecordId(
  ts: number,
  contentType: SpotifyContentType,
  artist: string,
  title: string,
  uri?: string,
): string {
  const entityId =
    uri && !uri.startsWith('spotify:local:')
      ? uri
      : `${normalizeTextKey(artist)}::${normalizeTextKey(title)}`;
  // Redondear a minuto para reconocer escuchas equivalentes entre básico (resolución minuto) y ampliado
  const minuteBucket = Math.floor(ts / 60000);
  return `${minuteBucket}|${contentType}|${entityId}`;
}

function buildExactExtendedId(
  ts: number,
  contentType: SpotifyContentType,
  artist: string,
  title: string,
  uri?: string,
): string {
  const entityId =
    uri && !uri.startsWith('spotify:local:')
      ? uri
      : `${normalizeTextKey(artist)}::${normalizeTextKey(title)}`;
  return `${ts}|${contentType}|${entityId}`;
}

function parseExtendedRecord(
  raw: RawExtendedEntry,
  fileName: string,
): SpotifyPlayRecord | null {
  if (typeof raw.ts !== 'string' || typeof raw.ms_played !== 'number') {
    return null;
  }
  if (!Number.isFinite(raw.ms_played) || raw.ms_played < 0) return null;

  const dt = parseSpotifyDate(raw.ts);
  if (!dt) return null;

  const trackUri =
    typeof raw.spotify_track_uri === 'string' && raw.spotify_track_uri
      ? raw.spotify_track_uri
      : undefined;
  const episodeUri =
    typeof raw.spotify_episode_uri === 'string' && raw.spotify_episode_uri
      ? raw.spotify_episode_uri
      : undefined;
  const audiobookUri =
    typeof raw.audiobook_chapter_uri === 'string' && raw.audiobook_chapter_uri
      ? raw.audiobook_chapter_uri
      : typeof raw.audiobook_uri === 'string' && raw.audiobook_uri
        ? raw.audiobook_uri
        : undefined;

  let contentType: SpotifyContentType | null = null;
  let title = '';
  let artist = '';
  let album = '';
  let uri: string | undefined;

  if (
    trackUri &&
    !trackUri.startsWith('spotify:local:') &&
    typeof raw.master_metadata_track_name === 'string' &&
    raw.master_metadata_track_name.trim()
  ) {
    contentType = 'track';
    title = raw.master_metadata_track_name.trim();
    artist =
      typeof raw.master_metadata_album_artist_name === 'string' &&
      raw.master_metadata_album_artist_name.trim()
        ? raw.master_metadata_album_artist_name.trim()
        : 'Artista desconocido';
    album =
      typeof raw.master_metadata_album_album_name === 'string' &&
      raw.master_metadata_album_album_name.trim()
        ? raw.master_metadata_album_album_name.trim()
        : 'Álbum desconocido';
    uri = trackUri;
  } else if (
    episodeUri &&
    typeof raw.episode_name === 'string' &&
    raw.episode_name.trim()
  ) {
    contentType = 'episode';
    title = raw.episode_name.trim();
    artist =
      typeof raw.episode_show_name === 'string' && raw.episode_show_name.trim()
        ? raw.episode_show_name.trim()
        : 'Pódcast';
    album = artist;
    uri = episodeUri;
  } else if (
    audiobookUri &&
    (typeof raw.audiobook_chapter_title === 'string' ||
      typeof raw.audiobook_title === 'string')
  ) {
    contentType = 'audiobook';
    title =
      (typeof raw.audiobook_chapter_title === 'string' &&
        raw.audiobook_chapter_title.trim()) ||
      (typeof raw.audiobook_title === 'string' && raw.audiobook_title.trim()) ||
      'Capítulo';
    artist =
      typeof raw.audiobook_title === 'string' && raw.audiobook_title.trim()
        ? raw.audiobook_title.trim()
        : 'Audiolibro';
    album = artist;
    uri = audiobookUri;
  }

  // Descartar registros mal formados o pistas locales sin identificador válido
  if (!contentType || !title || !uri) {
    return null;
  }

  const dateFields = buildLocalDateFields(dt);
  const rawPlatform =
    typeof raw.platform === 'string' && raw.platform.trim()
      ? raw.platform.trim()
      : undefined;
  const explicitSkipped =
    typeof raw.skipped === 'boolean' ? raw.skipped : undefined;

  return {
    id: buildExactExtendedId(dateFields.ts, contentType, artist, title, uri),
    ...dateFields,
    msPlayed: raw.ms_played,
    contentType,
    title,
    artist,
    album,
    uri,
    isLocalKey: false,
    isValidPlay: raw.ms_played >= VALID_PLAY_MS,
    isSkipped: raw.ms_played < VALID_PLAY_MS || explicitSkipped === true,
    explicitSkipped,
    deviceFamily: normalizeDeviceFamily(rawPlatform),
    rawPlatform,
    country:
      typeof raw.conn_country === 'string' && raw.conn_country.trim()
        ? raw.conn_country.trim().toUpperCase()
        : undefined,
    reasonStart:
      typeof raw.reason_start === 'string' && raw.reason_start.trim()
        ? raw.reason_start.trim()
        : undefined,
    reasonEnd:
      typeof raw.reason_end === 'string' && raw.reason_end.trim()
        ? raw.reason_end.trim()
        : undefined,
    shuffle: typeof raw.shuffle === 'boolean' ? raw.shuffle : undefined,
    offline: typeof raw.offline === 'boolean' ? raw.offline : undefined,
    incognito:
      typeof raw.incognito_mode === 'boolean' ? raw.incognito_mode : undefined,
    sourceKind: 'extended',
    sourceFile: fileName,
  };
}

function parseBasicRecord(
  raw: RawBasicMusicEntry & RawBasicPodcastEntry,
  fileName: string,
): SpotifyPlayRecord | null {
  if (typeof raw.endTime !== 'string' || typeof raw.msPlayed !== 'number') {
    return null;
  }
  if (!Number.isFinite(raw.msPlayed) || raw.msPlayed < 0) return null;

  const dt = parseSpotifyDate(raw.endTime);
  if (!dt) return null;

  let contentType: SpotifyContentType | null = null;
  let title = '';
  let artist = '';

  if (typeof raw.trackName === 'string' && raw.trackName.trim()) {
    contentType = 'track';
    title = raw.trackName.trim();
    artist =
      typeof raw.artistName === 'string' && raw.artistName.trim()
        ? raw.artistName.trim()
        : 'Artista desconocido';
  } else if (typeof raw.episodeName === 'string' && raw.episodeName.trim()) {
    contentType = 'episode';
    title = raw.episodeName.trim();
    artist =
      typeof raw.podcastName === 'string' && raw.podcastName.trim()
        ? raw.podcastName.trim()
        : 'Pódcast';
  }

  if (!contentType || !title) return null;

  const dateFields = buildLocalDateFields(dt);
  const localKey = `local:${contentType}:${normalizeTextKey(artist)}:${normalizeTextKey(title)}`;

  return {
    id: buildRecordId(dateFields.ts, contentType, artist, title, localKey),
    ...dateFields,
    msPlayed: raw.msPlayed,
    contentType,
    title,
    artist,
    album: contentType === 'episode' ? artist : 'Álbum no incluido (básico)',
    uri: localKey,
    isLocalKey: true,
    isValidPlay: raw.msPlayed >= VALID_PLAY_MS,
    isSkipped: raw.msPlayed < VALID_PLAY_MS,
    sourceKind: 'basic',
    sourceFile: fileName,
  };
}

function emptyExtras(): SpotifyAccountExtras {
  return {
    searchTotal: 0,
    searchPlatforms: [],
    topSearches: [],
    inferences: [],
    marqueeSegments: [],
    ignoredPiiNotice: true,
  };
}

function mergeExtras(
  base: SpotifyAccountExtras,
  incoming: SpotifyAccountExtras,
): SpotifyAccountExtras {
  const queryMap = new Map<
    string,
    { display: string; count: number; lastTimestamp?: string; platforms: Set<string> }
  >();
  for (const q of [...base.topSearches, ...incoming.topSearches]) {
    const key = normalizeTextKey(q.query);
    if (!key) continue;
    const prev = queryMap.get(key) ?? {
      display: q.query,
      count: 0,
      lastTimestamp: q.lastTimestamp,
      platforms: new Set<string>(),
    };
    prev.count += q.count;
    if (
      q.lastTimestamp &&
      (!prev.lastTimestamp || q.lastTimestamp > prev.lastTimestamp)
    ) {
      prev.lastTimestamp = q.lastTimestamp;
    }
    q.platforms.forEach((p) => prev.platforms.add(p));
    queryMap.set(key, prev);
  }

  const platformCounts = new Map<string, number>();
  for (const sp of [...base.searchPlatforms, ...incoming.searchPlatforms]) {
    platformCounts.set(
      sp.platform,
      (platformCounts.get(sp.platform) ?? 0) + sp.count,
    );
  }

  const topSearches = Array.from(queryMap.values())
    .sort((a, b) => b.count - a.count)
    .slice(0, 100)
    .map((item) => ({
      query: item.display,
      count: item.count,
      lastTimestamp: item.lastTimestamp,
      platforms: Array.from(item.platforms),
    }));

  const searchFirstDate =
    base.searchFirstDate && incoming.searchFirstDate
      ? base.searchFirstDate < incoming.searchFirstDate
        ? base.searchFirstDate
        : incoming.searchFirstDate
      : incoming.searchFirstDate ?? base.searchFirstDate;

  const wrappedYears = Array.from(
    new Set([
      ...(base.account?.wrappedYears ?? []),
      ...(incoming.account?.wrappedYears ?? []),
    ]),
  ).sort((a, b) => a - b);

  const account =
    base.account || incoming.account
      ? {
          creationTime:
            incoming.account?.creationTime ?? base.account?.creationTime,
          followersCount:
            incoming.account?.followersCount ?? base.account?.followersCount,
          followingCount:
            incoming.account?.followingCount ?? base.account?.followingCount,
          wrappedYears,
        }
      : undefined;

  const inferences = Array.from(
    new Set([...base.inferences, ...incoming.inferences]),
  );

  const marqueeMap = new Map<string, { artist: string; segment: string }>();
  for (const m of [...base.marqueeSegments, ...incoming.marqueeSegments]) {
    marqueeMap.set(`${m.artist}|||${m.segment}`, m);
  }

  return {
    searchTotal: Math.max(base.searchTotal, incoming.searchTotal) ||
      base.searchTotal + incoming.searchTotal,
    searchFirstDate,
    searchPlatforms: Array.from(platformCounts.entries())
      .map(([platform, count]) => ({ platform, count }))
      .sort((a, b) => b.count - a.count),
    topSearches,
    account,
    playlists: incoming.playlists ?? base.playlists,
    library: incoming.library ?? base.library,
    inferences,
    marqueeSegments: Array.from(marqueeMap.values()),
    ignoredPiiNotice: true,
  };
}

export async function importSpotifyFiles(
  files: File[],
  onProgress?: (pct: number, text: string) => void,
  existingDataset?: SpotifyHistoryDataset | null,
): Promise<SpotifyHistoryDataset> {
  onProgress?.(8, 'Leyendo archivos seleccionados en local...');

  const extracted = await extractFilesInMemory(files, ['.json', '.zip'], (text) =>
    onProgress?.(25, text),
  );

  if (extracted.length === 0) {
    throw new Error(
      'No se encontraron archivos .json compatibles dentro de tu selección.',
    );
  }

  const newExtended: SpotifyPlayRecord[] = [];
  const newBasic: SpotifyPlayRecord[] = [];
  const usedFiles = new Set<string>(existingDataset?.sourceFileNames ?? []);
  const packageTypes = new Set<SpotifyPackageType>(
    existingDataset?.packageTypes ?? [],
  );

  let discardedRecords = 0;

  // Extras accumulators for this batch
  const searchQueryMap = new Map<
    string,
    { display: string; count: number; lastTimestamp?: string; platforms: Set<string> }
  >();
  const searchPlatformCounts = new Map<string, number>();
  let searchTotal = 0;
  let searchFirstDate: string | undefined;

  let accountCreationTime: string | undefined;
  let followersCount: number | undefined;
  let followingCount: number | undefined;
  const wrappedYearsSet = new Set<number>();

  const playlistSummaries: SpotifyPlaylistSummary[] = [];
  const playlistArtistCounts = new Map<string, number>();
  let totalPlaylistTracks = 0;
  let totalPlaylistFollowers = 0;
  let latestPlaylistModified: string | undefined;

  let libraryInfo: SpotifyAccountExtras['library'] | undefined;
  const inferencesSet = new Set<string>();
  const marqueeList: Array<{ artist: string; segment: string }> = [];

  for (let idx = 0; idx < extracted.length; idx++) {
    const file = extracted[idx];
    const baseName = file.name.split('/').pop() ?? file.name;
    const lower = baseName.toLowerCase();

    let parsed: unknown;
    try {
      parsed = JSON.parse(file.content);
    } catch {
      continue;
    }

    // 1) SearchQueries.json
    if (lower.includes('searchqueries') && Array.isArray(parsed)) {
      usedFiles.add(baseName);
      for (const item of parsed) {
        if (!item || typeof item !== 'object') continue;
        const rec = item as Record<string, unknown>;
        const query =
          typeof rec.searchQuery === 'string' ? rec.searchQuery.trim() : '';
        if (!query) continue;
        searchTotal += 1;
        const tsStr =
          typeof rec.searchTime === 'string' ? rec.searchTime : undefined;
        if (tsStr && (!searchFirstDate || tsStr < searchFirstDate)) {
          searchFirstDate = tsStr;
        }
        const plat =
          typeof rec.platform === 'string' && rec.platform.trim()
            ? normalizeDeviceFamily(rec.platform)
            : 'Desconocida';
        searchPlatformCounts.set(plat, (searchPlatformCounts.get(plat) ?? 0) + 1);

        const norm = normalizeTextKey(query);
        const existing = searchQueryMap.get(norm) ?? {
          display: query,
          count: 0,
          lastTimestamp: tsStr,
          platforms: new Set<string>(),
        };
        existing.count += 1;
        if (tsStr && (!existing.lastTimestamp || tsStr > existing.lastTimestamp)) {
          existing.lastTimestamp = tsStr;
        }
        existing.platforms.add(plat);
        searchQueryMap.set(norm, existing);
      }
      continue;
    }

    // 2) Userdata.json / Identity.json (explicitly ignore email, birthdate, address, payment)
    if (
      (lower === 'userdata.json' || lower === 'identity.json') &&
      parsed &&
      typeof parsed === 'object' &&
      !Array.isArray(parsed)
    ) {
      const rec = parsed as Record<string, unknown>;
      if (typeof rec.creationTime === 'string') {
        accountCreationTime = rec.creationTime;
        usedFiles.add(baseName);
      }
      continue;
    }

    // 3) Follow.json
    if (
      lower === 'follow.json' &&
      parsed &&
      typeof parsed === 'object' &&
      !Array.isArray(parsed)
    ) {
      const rec = parsed as Record<string, unknown>;
      if (typeof rec.followerCount === 'number') followersCount = rec.followerCount;
      if (typeof rec.followingUsersCount === 'number')
        followingCount = rec.followingUsersCount;
      if (Array.isArray(rec.userIsFollowedBy))
        followersCount = rec.userIsFollowedBy.length;
      if (Array.isArray(rec.userIsFollowing))
        followingCount = rec.userIsFollowing.length;
      usedFiles.add(baseName);
      continue;
    }

    // 4) Wrapped*.json (official wrapped files in basic export)
    if (lower.startsWith('wrapped') && lower.endsWith('.json')) {
      const yearMatch = baseName.match(/(20\d{2})/);
      if (yearMatch) {
        wrappedYearsSet.add(Number(yearMatch[1]));
      }
      usedFiles.add(baseName);
      continue;
    }

    // 5) Playlist*.json
    if (
      lower.startsWith('playlist') &&
      parsed &&
      typeof parsed === 'object' &&
      !Array.isArray(parsed)
    ) {
      const rec = parsed as Record<string, unknown>;
      if (Array.isArray(rec.playlists)) {
        usedFiles.add(baseName);
        for (const pl of rec.playlists) {
          if (!pl || typeof pl !== 'object') continue;
          const p = pl as Record<string, unknown>;
          const name = typeof p.name === 'string' ? p.name : 'Playlist sin título';
          const items = Array.isArray(p.items) ? p.items : [];
          const followers =
            typeof p.numberOfFollowers === 'number' ? p.numberOfFollowers : 0;
          const lastMod =
            typeof p.lastModifiedDate === 'string' ? p.lastModifiedDate : undefined;

          totalPlaylistTracks += items.length;
          totalPlaylistFollowers += followers;
          if (
            lastMod &&
            (!latestPlaylistModified || lastMod > latestPlaylistModified)
          ) {
            latestPlaylistModified = lastMod;
          }
          playlistSummaries.push({
            name,
            trackCount: items.length,
            followers,
            lastModified: lastMod,
          });

          for (const item of items) {
            if (!item || typeof item !== 'object') continue;
            const tr = (item as Record<string, unknown>).track;
            if (tr && typeof tr === 'object') {
              const artistName = (tr as Record<string, unknown>).artistName;
              if (typeof artistName === 'string' && artistName.trim()) {
                playlistArtistCounts.set(
                  artistName.trim(),
                  (playlistArtistCounts.get(artistName.trim()) ?? 0) + 1,
                );
              }
            }
          }
        }
      }
      continue;
    }

    // 6) YourLibrary.json
    if (
      lower === 'yourlibrary.json' &&
      parsed &&
      typeof parsed === 'object' &&
      !Array.isArray(parsed)
    ) {
      const rec = parsed as Record<string, unknown>;
      const tracks = Array.isArray(rec.tracks) ? rec.tracks : [];
      const albums = Array.isArray(rec.albums) ? rec.albums : [];
      const artists = Array.isArray(rec.artists) ? rec.artists : [];
      const shows = Array.isArray(rec.shows) ? rec.shows : [];
      const episodes = Array.isArray(rec.episodes) ? rec.episodes : [];
      const bannedTracksRaw = Array.isArray(rec.bannedTracks)
        ? rec.bannedTracks
        : [];
      const bannedArtistsRaw = Array.isArray(rec.bannedArtists)
        ? rec.bannedArtists
        : [];

      const likedTracks: SpotifyLibraryTrack[] = [];
      for (const t of tracks) {
        if (!t || typeof t !== 'object') continue;
        const tr = t as Record<string, unknown>;
        if (typeof tr.track === 'string' && typeof tr.artist === 'string') {
          likedTracks.push({
            track: tr.track,
            artist: tr.artist,
            album: typeof tr.album === 'string' ? tr.album : '',
            uri: typeof tr.uri === 'string' ? tr.uri : undefined,
          });
        }
      }

      const bannedArtists: string[] = [];
      for (const ba of bannedArtistsRaw) {
        if (typeof ba === 'string') bannedArtists.push(ba);
        else if (ba && typeof ba === 'object') {
          const name = (ba as Record<string, unknown>).name;
          if (typeof name === 'string') bannedArtists.push(name);
        }
      }

      const bannedTracks: Array<{ artist: string; track: string }> = [];
      for (const bt of bannedTracksRaw) {
        if (bt && typeof bt === 'object') {
          const obj = bt as Record<string, unknown>;
          if (typeof obj.track === 'string' && typeof obj.artist === 'string') {
            bannedTracks.push({ artist: obj.artist, track: obj.track });
          }
        }
      }

      libraryInfo = {
        tracksCount: tracks.length,
        albumsCount: albums.length,
        artistsCount: artists.length,
        showsCount: shows.length,
        episodesCount: episodes.length,
        bannedTracksCount: bannedTracksRaw.length,
        bannedArtistsCount: bannedArtistsRaw.length,
        likedTracks,
        bannedArtists,
        bannedTracks,
      };
      usedFiles.add(baseName);
      continue;
    }

    // 7) Inferences.json
    if (
      lower === 'inferences.json' &&
      parsed &&
      typeof parsed === 'object' &&
      !Array.isArray(parsed)
    ) {
      const rec = parsed as Record<string, unknown>;
      if (Array.isArray(rec.inferences)) {
        for (const inf of rec.inferences) {
          if (typeof inf === 'string' && inf.trim()) {
            inferencesSet.add(inf.trim());
          }
        }
        usedFiles.add(baseName);
      }
      continue;
    }

    // 8) Marquee.json
    if (lower === 'marquee.json' && Array.isArray(parsed)) {
      usedFiles.add(baseName);
      for (const item of parsed) {
        if (!item || typeof item !== 'object') continue;
        const rec = item as Record<string, unknown>;
        if (
          typeof rec.artistName === 'string' &&
          typeof rec.segment === 'string'
        ) {
          marqueeList.push({
            artist: rec.artistName,
            segment: rec.segment,
          });
        }
      }
      continue;
    }

    // 9) Streaming history arrays
    if (!Array.isArray(parsed)) continue;

    let matchedInFile = 0;
    const isLikelyExtendedFile =
      lower.includes('streaming_history_') || lower.includes('endsong');
    const isLikelyBasicFile = lower.includes('streaminghistory');

    for (let j = 0; j < parsed.length; j++) {
      const entry = parsed[j];
      if (!entry || typeof entry !== 'object') {
        discardedRecords += 1;
        continue;
      }

      const obj = entry as Record<string, unknown>;
      if (typeof obj.ts === 'string' || isLikelyExtendedFile) {
        const rec = parseExtendedRecord(obj as RawExtendedEntry, baseName);
        if (rec) {
          newExtended.push(rec);
          matchedInFile += 1;
          packageTypes.add('extended');
        } else {
          discardedRecords += 1;
        }
      } else if (typeof obj.endTime === 'string' || isLikelyBasicFile) {
        const rec = parseBasicRecord(
          obj as RawBasicMusicEntry & RawBasicPodcastEntry,
          baseName,
        );
        if (rec) {
          newBasic.push(rec);
          matchedInFile += 1;
          packageTypes.add('basic');
        } else {
          discardedRecords += 1;
        }
      }

      if (j > 0 && j % 8000 === 0) {
        await yieldToBrowser();
      }
    }

    if (matchedInFile > 0) {
      usedFiles.add(baseName);
    }

    const pct = 30 + Math.round(((idx + 1) / extracted.length) * 45);
    onProgress?.(pct, `Procesado ${baseName}...`);
    await yieldToBrowser();
  }

  onProgress?.(80, 'Deduplicando escuchas y fusionando paquetes...');

  // Combine existing records + new records cleanly
  const recordMap = new Map<string, SpotifyPlayRecord>();
  let duplicatesMerged = 0;

  if (existingDataset) {
    for (const r of existingDataset.records) {
      recordMap.set(r.id, r);
    }
  }

  // Insert extended records first (authoritative)
  for (const r of newExtended) {
    if (recordMap.has(r.id)) {
      duplicatesMerged += 1;
    }
    recordMap.set(r.id, r);
  }

  // Compute extended coverage window and fuzzy lookup to avoid basic duplicating extended
  const allExtended = Array.from(recordMap.values()).filter(
    (r) => r.sourceKind === 'extended',
  );
  let minExtTs = Infinity;
  let maxExtTs = -Infinity;
  const extendedMinuteLookup = new Set<string>();

  for (const r of allExtended) {
    if (r.ts < minExtTs) minExtTs = r.ts;
    if (r.ts > maxExtTs) maxExtTs = r.ts;
    const minBucket = Math.floor(r.ts / 60000);
    const sig = `${r.contentType}|${normalizeTextKey(r.artist)}|${normalizeTextKey(r.title)}`;
    extendedMinuteLookup.add(`${minBucket}|${sig}`);
    extendedMinuteLookup.add(`${minBucket - 1}|${sig}`);
    extendedMinuteLookup.add(`${minBucket + 1}|${sig}`);
  }

  let deduplicatedBasicOverlap = 0;
  for (const r of newBasic) {
    const minBucket = Math.floor(r.ts / 60000);
    const sig = `${r.contentType}|${normalizeTextKey(r.artist)}|${normalizeTextKey(r.title)}`;
    const inExtendedWindow =
      allExtended.length > 0 && r.ts >= minExtTs && r.ts <= maxExtTs;

    if (inExtendedWindow || extendedMinuteLookup.has(`${minBucket}|${sig}`)) {
      deduplicatedBasicOverlap += 1;
      continue;
    }

    if (recordMap.has(r.id)) {
      duplicatesMerged += 1;
    }
    recordMap.set(r.id, r);
  }

  // Also remove any previously saved basic records if an extended upload now covers them
  if (allExtended.length > 0 && existingDataset) {
    for (const [key, val] of recordMap.entries()) {
      if (
        val.sourceKind === 'basic' &&
        val.ts >= minExtTs &&
        val.ts <= maxExtTs
      ) {
        recordMap.delete(key);
        deduplicatedBasicOverlap += 1;
      }
    }
  }

  const finalRecords = Array.from(recordMap.values()).sort((a, b) => a.ts - b.ts);

  if (finalRecords.length === 0) {
    throw new Error(
      'No se encontraron reproducciones válidas de Spotify (Streaming_History_Audio_*.json o StreamingHistory_music_*.json) en los archivos subidos.',
    );
  }

  const incomingExtras: SpotifyAccountExtras = {
    searchTotal,
    searchFirstDate,
    searchPlatforms: Array.from(searchPlatformCounts.entries())
      .map(([platform, count]) => ({ platform, count }))
      .sort((a, b) => b.count - a.count),
    topSearches: Array.from(searchQueryMap.values())
      .sort((a, b) => b.count - a.count)
      .slice(0, 100)
      .map((q) => ({
        query: q.display,
        count: q.count,
        lastTimestamp: q.lastTimestamp,
        platforms: Array.from(q.platforms),
      })),
    account:
      accountCreationTime ||
      followersCount !== undefined ||
      followingCount !== undefined ||
      wrappedYearsSet.size > 0
        ? {
            creationTime: accountCreationTime,
            followersCount,
            followingCount,
            wrappedYears: Array.from(wrappedYearsSet).sort((a, b) => a - b),
          }
        : undefined,
    playlists:
      playlistSummaries.length > 0
        ? {
            totalPlaylists: playlistSummaries.length,
            totalTracks: totalPlaylistTracks,
            totalFollowers: totalPlaylistFollowers,
            lastModified: latestPlaylistModified,
            largestPlaylists: [...playlistSummaries]
              .sort((a, b) => b.trackCount - a.trackCount)
              .slice(0, 12),
            topArtistsInPlaylists: Array.from(playlistArtistCounts.entries())
              .map(([artist, count]) => ({ artist, count }))
              .sort((a, b) => b.count - a.count)
              .slice(0, 20),
          }
        : undefined,
    library: libraryInfo,
    inferences: Array.from(inferencesSet),
    marqueeSegments: marqueeList,
    ignoredPiiNotice: true,
  };

  const mergedExtras = existingDataset
    ? mergeExtras(existingDataset.extras, incomingExtras)
    : incomingExtras;

  const hasExtendedMetadata = finalRecords.some((r) => r.sourceKind === 'extended');

  return {
    platformId: 'spotify',
    isDemo: false,
    updatedAt: new Date().toISOString(),
    packageTypes: Array.from(packageTypes),
    sourceFileNames: Array.from(usedFiles),
    hasExtendedMetadata,
    records: finalRecords,
    extras: mergedExtras,
    importStats: {
      filesScanned: extracted.length,
      validRecordsImported: newExtended.length + newBasic.length,
      discardedRecords,
      deduplicatedBasicOverlap,
      duplicatesMerged,
    },
  };
}

export { emptyExtras };
