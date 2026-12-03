import type { SpotifyPlayRecord } from '../../types/spotify';
import { normalizeTextKey } from './importer';

export type PlaylistPresetMode =
  | 'all'
  | 'top4w'
  | 'top6m'
  | 'top12m'
  | 'allTimeFavorites'
  | 'year'
  | 'forgotten'
  | 'customRange';

export type PlaylistSortOrder = 'plays' | 'minutes' | 'recent' | 'oldest';

export interface PlaylistTrackItem {
  key: string;
  title: string;
  artist: string;
  album: string;
  plays: number;
  minutes: number;
  firstDay: string;
  lastDay: string;
  uri?: string;
  isLocalKey: boolean;
  spotifyUrl?: string;
}

export interface PlaylistGeneratorOptions {
  mode: PlaylistPresetMode;
  year?: number;
  fromDay?: string;
  toDay?: string;
  limit: number;
  sortBy: PlaylistSortOrder;
  minPlays: number;
}

function uriToSpotifyUrl(uri?: string): string | undefined {
  if (!uri || uri.startsWith('local:')) return undefined;
  const parts = uri.split(':');
  if (parts.length === 3 && parts[0] === 'spotify') {
    return `https://open.spotify.com/${parts[1]}/${parts[2]}`;
  }
  return undefined;
}

export function generatePlaylistTracks(
  records: SpotifyPlayRecord[],
  opts: PlaylistGeneratorOptions,
): { tracks: PlaylistTrackItem[]; rangeLabel: string } {
  const music = records.filter((r) => r.contentType === 'track' && r.isValidPlay);
  if (music.length === 0) {
    return { tracks: [], rangeLabel: 'Sin pistas válidas' };
  }

  const maxTs = music[music.length - 1].ts;
  let filtered = music;
  let rangeLabel = 'Todo el historial';

  if (opts.mode === 'top4w') {
    const cutoff = maxTs - 28 * 86_400_000;
    filtered = music.filter((r) => r.ts >= cutoff);
    rangeLabel = 'Últimas 4 semanas del historial';
  } else if (opts.mode === 'top6m') {
    const dt = new Date(maxTs);
    dt.setMonth(dt.getMonth() - 6);
    filtered = music.filter((r) => r.ts >= dt.getTime());
    rangeLabel = 'Últimos 6 meses del historial';
  } else if (opts.mode === 'top12m') {
    const dt = new Date(maxTs);
    dt.setFullYear(dt.getFullYear() - 1);
    filtered = music.filter((r) => r.ts >= dt.getTime());
    rangeLabel = 'Últimos 12 meses del historial';
  } else if (opts.mode === 'year' && opts.year) {
    filtered = music.filter((r) => r.year === opts.year);
    rangeLabel = `Año ${opts.year}`;
  } else if (opts.mode === 'customRange') {
    const from = opts.fromDay || music[0].dayKey;
    const to = opts.toDay || music[music.length - 1].dayKey;
    filtered = music.filter((r) => r.dayKey >= from && r.dayKey <= to);
    rangeLabel = `${from} → ${to}`;
  } else if (opts.mode === 'allTimeFavorites') {
    rangeLabel = 'Favoritas de siempre';
  } else if (opts.mode === 'forgotten') {
    rangeLabel = 'Canciones olvidadas (sin sonar en los últimos 6 meses)';
  }

  const dt6m = new Date(maxTs);
  dt6m.setMonth(dt6m.getMonth() - 6);
  const cutoff6m = dt6m.getTime();

  const acc = new Map<
    string,
    {
      title: string;
      artist: string;
      album: string;
      plays: number;
      ms: number;
      firstTs: number;
      lastTs: number;
      firstDay: string;
      lastDay: string;
      uri?: string;
      isLocalKey: boolean;
    }
  >();

  for (const r of filtered) {
    const key = `${normalizeTextKey(r.title)}|||${normalizeTextKey(r.artist)}`;
    const prev = acc.get(key) ?? {
      title: r.title,
      artist: r.artist,
      album: r.album,
      plays: 0,
      ms: 0,
      firstTs: r.ts,
      lastTs: r.ts,
      firstDay: r.dayKey,
      lastDay: r.dayKey,
      uri: r.uri,
      isLocalKey: r.isLocalKey,
    };
    prev.plays += 1;
    prev.ms += r.msPlayed;
    if (r.ts < prev.firstTs) {
      prev.firstTs = r.ts;
      prev.firstDay = r.dayKey;
    }
    if (r.ts > prev.lastTs) {
      prev.lastTs = r.ts;
      prev.lastDay = r.dayKey;
    }
    if (prev.isLocalKey && !r.isLocalKey && r.uri) {
      prev.uri = r.uri;
      prev.isLocalKey = false;
    }
    acc.set(key, prev);
  }

  let items = Array.from(acc.entries()).map(([key, t]) => ({
    key,
    title: t.title,
    artist: t.artist,
    album: t.album,
    plays: t.plays,
    minutes: Math.round(t.ms / 60_000),
    firstDay: t.firstDay,
    lastDay: t.lastDay,
    firstTs: t.firstTs,
    lastTs: t.lastTs,
    uri: t.uri,
    isLocalKey: t.isLocalKey,
    spotifyUrl: t.isLocalKey ? undefined : uriToSpotifyUrl(t.uri),
  }));

  if (opts.mode === 'forgotten') {
    items = items.filter((t) => t.lastTs < cutoff6m);
  }

  items = items.filter((t) => t.plays >= Math.max(1, opts.minPlays));

  items.sort((a, b) => {
    switch (opts.sortBy) {
      case 'plays':
        return b.plays - a.plays || b.minutes - a.minutes;
      case 'minutes':
        return b.minutes - a.minutes || b.plays - a.plays;
      case 'recent':
        return b.lastTs - a.lastTs;
      case 'oldest':
        return a.firstTs - b.firstTs;
    }
  });

  return {
    tracks: items.slice(0, Math.max(1, opts.limit)),
    rangeLabel,
  };
}

export function generateOnePerYearHighlights(
  records: SpotifyPlayRecord[],
): Array<{ year: number; track: PlaylistTrackItem }> {
  const years = Array.from(new Set(records.map((r) => r.year))).sort(
    (a, b) => b - a,
  );
  const result: Array<{ year: number; track: PlaylistTrackItem }> = [];
  for (const year of years) {
    const { tracks } = generatePlaylistTracks(records, {
      mode: 'year',
      year,
      limit: 1,
      sortBy: 'plays',
      minPlays: 1,
    });
    if (tracks[0]) {
      result.push({ year, track: tracks[0] });
    }
  }
  return result;
}

export function pickRandomTrack(
  tracks: PlaylistTrackItem[],
  weighted: boolean,
): PlaylistTrackItem | null {
  if (tracks.length === 0) return null;
  if (!weighted) {
    return tracks[Math.floor(Math.random() * tracks.length)];
  }
  const totalWeight = tracks.reduce((s, t) => s + Math.max(1, t.plays), 0);
  let r = Math.random() * totalWeight;
  for (const t of tracks) {
    r -= Math.max(1, t.plays);
    if (r <= 0) return t;
  }
  return tracks[0];
}
