import type {
  SpotifyHistoryDataset,
  SpotifyPlayRecord,
  StatsPeriodPreset,
} from '../../types/spotify';
import { normalizeTextKey } from './importer';

export const MONTH_NAMES_ES = [
  'Ene',
  'Feb',
  'Mar',
  'Abr',
  'May',
  'Jun',
  'Jul',
  'Ago',
  'Sep',
  'Oct',
  'Nov',
  'Dic',
];

export const WEEKDAY_NAMES_ES = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'];

const SESSION_GAP_MS = 20 * 60 * 1000;

export interface TopEntityStat {
  key: string;
  name: string;
  subtitle: string;
  plays: number;
  totalRecords: number;
  ms: number;
  minutes: number;
  firstDay: string;
  lastDay: string;
  skipRate: number;
  uri?: string;
}

export interface SpotifySummaryStats {
  period: StatsPeriodPreset;
  periodLabel: string;
  availableYears: number[];
  hasExtendedMetadata: boolean;
  totals: {
    totalMs: number;
    totalMinutes: number;
    totalHours: number;
    equivalentDays: number;
    validPlays: number;
    totalRecords: number;
    uniqueTracks: number;
    uniqueArtists: number;
    uniqueAlbums: number;
    firstDate: string;
    lastDate: string;
    activeDays: number;
    avgMinutesPerActiveDay: number;
    longestStreakDays: number;
    longestStreakRange: string;
  };
  tops: {
    artistsByPlays: TopEntityStat[];
    artistsByMinutes: TopEntityStat[];
    tracksByPlays: TopEntityStat[];
    tracksByMinutes: TopEntityStat[];
    albumsByPlays: TopEntityStat[];
    albumsByMinutes: TopEntityStat[];
  };
  highlights: {
    firstTrack?: { title: string; artist: string; date: string };
    mostRepeatedInDay?: { title: string; artist: string; day: string; count: number };
    recordDay?: { day: string; minutes: number; plays: number };
    topDiscoveryYear?: { year: number; newArtists: number };
  };
  evolution: {
    monthly: Array<{
      monthKey: string;
      label: string;
      minutes: number;
      plays: number;
      newArtists: number;
      newTracks: number;
    }>;
    yearly: Array<{
      year: number;
      minutes: number;
      hours: number;
      plays: number;
      uniqueArtists: number;
    }>;
    dailyActivity: Array<{ dayKey: string; minutes: number; plays: number }>;
  };
  schedule: {
    hourlyMinutes: Array<{ hour: number; label: string; minutes: number; plays: number }>;
    weekdayMinutes: Array<{ weekday: number; day: string; minutes: number; plays: number }>;
    heatmapMatrix: number[][]; // [7][24] minutes
    peakHour: number;
    peakHourLabel: string;
    peakWeekday: string;
    dayparts: Array<{ label: string; range: string; minutes: number; pct: number }>;
    bestMonth?: { label: string; minutes: number };
    bestSeason?: { label: string; minutes: number };
  };
  sessions: {
    count: number;
    avgDurationMinutes: number;
    avgTracksPerSession: number;
    longestSessionMinutes: number;
    longestSessionTracks: number;
    longestSessionDate: string;
  };
  loyalty: {
    top10ArtistsSharePct: number;
    artistsFor50PctPlays: number;
    avgPlaysPerTrack: number;
    oneHitTracksCount: number;
    oneHitTracksPct: number;
    multiYearArtists: Array<{ artist: string; years: number[]; totalPlays: number }>;
    fadedFavorites: Array<{ artist: string; previousPlays: number; lastActiveYear: number }>;
    longestCompanionTracks: Array<{
      title: string;
      artist: string;
      spanDays: number;
      firstDay: string;
      lastDay: string;
      plays: number;
    }>;
  };
  habits: {
    devices: Array<{ device: string; minutes: number; records: number; pct: number }>;
    countries: Array<{ country: string; minutes: number; records: number; pct: number }>;
    abroadTrips: Array<{ country: string; fromDay: string; toDay: string; records: number }>;
    offlineCount: number;
    incognitoCount: number;
    shuffleRatePct: number;
    skipRatePct: number;
    completionRatePct: number;
    reasonStart: Array<{ reason: string; count: number; pct: number }>;
    reasonEnd: Array<{ reason: string; count: number; pct: number }>;
  };
  skips: {
    topSkippedTracks: Array<{ title: string; artist: string; skips: number; total: number; skipRate: number }>;
    topSkippedArtists: Array<{ artist: string; skips: number; total: number; skipRate: number }>;
    skipRateShuffleOn?: number;
    skipRateShuffleOff?: number;
    skipByDevice: Array<{ device: string; skipRate: number; total: number }>;
  };
  spoken: {
    podcastMinutes: number;
    podcastPlays: number;
    topShows: Array<{ show: string; minutes: number; plays: number }>;
    topEpisodes: Array<{ episode: string; show: string; minutes: number; plays: number }>;
    audiobookMinutes: number;
    audiobookPlays: number;
    topAudiobooks: Array<{ title: string; minutes: number; plays: number }>;
  };
  libraryComparison?: {
    totalLiked: number;
    playedLikedCount: number;
    mostPlayedLiked: Array<{ track: string; artist: string; plays: number; minutes: number }>;
    unplayedLikedSample: Array<{ track: string; artist: string; album: string }>;
  };
}

export function getAvailableYears(records: SpotifyPlayRecord[]): number[] {
  const years = new Set<number>();
  for (const r of records) years.add(r.year);
  return Array.from(years).sort((a, b) => b - a);
}

export function filterRecordsByPeriod(
  records: SpotifyPlayRecord[],
  period: StatsPeriodPreset,
): { filtered: SpotifyPlayRecord[]; label: string } {
  if (records.length === 0) {
    return { filtered: [], label: 'Sin datos' };
  }

  if (period === 'all') {
    return { filtered: records, label: 'Todo el historial' };
  }

  const maxTs = records[records.length - 1].ts;
  if (period === '12m') {
    const dt = new Date(maxTs);
    dt.setFullYear(dt.getFullYear() - 1);
    const cutoff = dt.getTime();
    return {
      filtered: records.filter((r) => r.ts >= cutoff),
      label: 'Últimos 12 meses del historial',
    };
  }

  if (period === '6m') {
    const dt = new Date(maxTs);
    dt.setMonth(dt.getMonth() - 6);
    const cutoff = dt.getTime();
    return {
      filtered: records.filter((r) => r.ts >= cutoff),
      label: 'Últimos 6 meses del historial',
    };
  }

  const yr = Number(period);
  if (Number.isFinite(yr)) {
    return {
      filtered: records.filter((r) => r.year === yr),
      label: `Año ${yr}`,
    };
  }

  return { filtered: records, label: 'Todo el historial' };
}

function computeLongestStreak(sortedDays: string[]): { days: number; range: string } {
  if (sortedDays.length === 0) return { days: 0, range: '-' };
  let bestLen = 1;
  let bestStart = sortedDays[0];
  let bestEnd = sortedDays[0];

  let curLen = 1;
  let curStart = sortedDays[0];

  const toDayEpoch = (dayKey: string) => {
    const [y, m, d] = dayKey.split('-').map(Number);
    return Math.floor(Date.UTC(y, m - 1, d) / 86_400_000);
  };

  let prevEpoch = toDayEpoch(sortedDays[0]);

  for (let i = 1; i < sortedDays.length; i++) {
    const ep = toDayEpoch(sortedDays[i]);
    if (ep === prevEpoch + 1) {
      curLen += 1;
      if (curLen > bestLen) {
        bestLen = curLen;
        bestStart = curStart;
        bestEnd = sortedDays[i];
      }
    } else {
      curLen = 1;
      curStart = sortedDays[i];
    }
    prevEpoch = ep;
  }

  return {
    days: bestLen,
    range: bestLen > 1 ? `${bestStart} → ${bestEnd}` : bestStart,
  };
}

function getSeasonLabel(monthIdx: number): string {
  // Hemisferio norte estándar por mes (0..11)
  if (monthIdx === 11 || monthIdx <= 1) return 'Invierno';
  if (monthIdx >= 2 && monthIdx <= 4) return 'Primavera';
  if (monthIdx >= 5 && monthIdx <= 7) return 'Verano';
  return 'Otoño';
}

export function computeSpotifySummaryStats(
  dataset: SpotifyHistoryDataset,
  period: StatsPeriodPreset = 'all',
): SpotifySummaryStats {
  const availableYears = getAvailableYears(dataset.records);
  const { filtered, label: periodLabel } = filterRecordsByPeriod(
    dataset.records,
    period,
  );

  // Use music tracks for artist/track/album tops & fidelity, and all records for sessions/skips/time
  const musicRecords = filtered.filter((r) => r.contentType === 'track');
  const podcastRecords = filtered.filter((r) => r.contentType === 'episode');
  const audiobookRecords = filtered.filter((r) => r.contentType === 'audiobook');

  let totalMs = 0;
  let validPlays = 0;
  const dayMap = new Map<string, { ms: number; plays: number }>();
  const monthMap = new Map<
    string,
    { ms: number; plays: number; newArtists: number; newTracks: number }
  >();
  const yearMap = new Map<
    number,
    { ms: number; plays: number; artists: Set<string> }
  >();
  const hourBuckets = new Array<{ ms: number; plays: number }>(24)
    .fill(null as never)
    .map(() => ({ ms: 0, plays: 0 }));
  const weekdayBuckets = new Array<{ ms: number; plays: number }>(7)
    .fill(null as never)
    .map(() => ({ ms: 0, plays: 0 }));
  const heatmapMatrix: number[][] = Array.from({ length: 7 }, () =>
    new Array<number>(24).fill(0),
  );
  const seasonBuckets = new Map<string, number>();

  // Entity accumulators (music)
  const artistAcc = new Map<
    string,
    {
      name: string;
      plays: number;
      totalRecords: number;
      skips: number;
      ms: number;
      firstDay: string;
      lastDay: string;
      years: Set<number>;
      yearPlays: Map<number, number>;
      tracks: Set<string>;
    }
  >();

  const trackAcc = new Map<
    string,
    {
      title: string;
      artist: string;
      plays: number;
      totalRecords: number;
      skips: number;
      ms: number;
      firstDay: string;
      lastDay: string;
      firstTs: number;
      lastTs: number;
      uri?: string;
    }
  >();

  const albumAcc = new Map<
    string,
    {
      album: string;
      artist: string;
      plays: number;
      totalRecords: number;
      skips: number;
      ms: number;
      firstDay: string;
      lastDay: string;
    }
  >();

  const trackDayCounts = new Map<
    string,
    { title: string; artist: string; day: string; count: number }
  >();

  const seenArtistsGlobal = new Set<string>();
  const seenTracksGlobal = new Set<string>();
  const discoveryByYear = new Map<number, number>();

  // Habits & skips accumulators (all records)
  const deviceAcc = new Map<
    string,
    { ms: number; records: number; skips: number }
  >();
  const countryAcc = new Map<string, { ms: number; records: number }>();
  const reasonStartAcc = new Map<string, number>();
  const reasonEndAcc = new Map<string, number>();

  let offlineCount = 0;
  let incognitoCount = 0;
  let shuffleKnownCount = 0;
  let shuffleTrueCount = 0;
  let skipCount = 0;
  let skipShuffleOnTotal = 0;
  let skipShuffleOnSkips = 0;
  let skipShuffleOffTotal = 0;
  let skipShuffleOffSkips = 0;
  let completedTracksCount = 0;

  for (const r of filtered) {
    totalMs += r.msPlayed;
    if (r.isValidPlay) validPlays += 1;
    if (r.isSkipped) skipCount += 1;

    // Day / month / year
    const dEntry = dayMap.get(r.dayKey) ?? { ms: 0, plays: 0 };
    dEntry.ms += r.msPlayed;
    if (r.isValidPlay) dEntry.plays += 1;
    dayMap.set(r.dayKey, dEntry);

    const mEntry = monthMap.get(r.monthKey) ?? {
      ms: 0,
      plays: 0,
      newArtists: 0,
      newTracks: 0,
    };
    mEntry.ms += r.msPlayed;
    if (r.isValidPlay) mEntry.plays += 1;
    monthMap.set(r.monthKey, mEntry);

    const yEntry = yearMap.get(r.year) ?? {
      ms: 0,
      plays: 0,
      artists: new Set<string>(),
    };
    yEntry.ms += r.msPlayed;
    if (r.isValidPlay) yEntry.plays += 1;
    if (r.contentType === 'track') yEntry.artists.add(r.artist);
    yearMap.set(r.year, yEntry);

    // Hour / weekday / heatmap / season
    hourBuckets[r.hour].ms += r.msPlayed;
    if (r.isValidPlay) hourBuckets[r.hour].plays += 1;

    weekdayBuckets[r.weekday].ms += r.msPlayed;
    if (r.isValidPlay) weekdayBuckets[r.weekday].plays += 1;

    heatmapMatrix[r.weekday][r.hour] += r.msPlayed / 60_000;

    const monthIdx = Number(r.monthKey.split('-')[1]) - 1;
    const season = getSeasonLabel(monthIdx);
    seasonBuckets.set(season, (seasonBuckets.get(season) ?? 0) + r.msPlayed);

    // Extended habits
    if (r.deviceFamily) {
      const dev = deviceAcc.get(r.deviceFamily) ?? {
        ms: 0,
        records: 0,
        skips: 0,
      };
      dev.ms += r.msPlayed;
      dev.records += 1;
      if (r.isSkipped) dev.skips += 1;
      deviceAcc.set(r.deviceFamily, dev);
    }

    if (r.country) {
      const c = countryAcc.get(r.country) ?? { ms: 0, records: 0 };
      c.ms += r.msPlayed;
      c.records += 1;
      countryAcc.set(r.country, c);
    }

    if (r.offline) offlineCount += 1;
    if (r.incognito) incognitoCount += 1;

    if (typeof r.shuffle === 'boolean') {
      shuffleKnownCount += 1;
      if (r.shuffle) {
        shuffleTrueCount += 1;
        skipShuffleOnTotal += 1;
        if (r.isSkipped) skipShuffleOnSkips += 1;
      } else {
        skipShuffleOffTotal += 1;
        if (r.isSkipped) skipShuffleOffSkips += 1;
      }
    }

    if (r.reasonStart) {
      reasonStartAcc.set(
        r.reasonStart,
        (reasonStartAcc.get(r.reasonStart) ?? 0) + 1,
      );
    }
    if (r.reasonEnd) {
      reasonEndAcc.set(r.reasonEnd, (reasonEndAcc.get(r.reasonEnd) ?? 0) + 1);
      if (r.reasonEnd === 'trackdone') completedTracksCount += 1;
    }

    if (r.contentType === 'track') {
      const artistKey = normalizeTextKey(r.artist);
      if (!seenArtistsGlobal.has(artistKey)) {
        seenArtistsGlobal.add(artistKey);
        mEntry.newArtists += 1;
        discoveryByYear.set(r.year, (discoveryByYear.get(r.year) ?? 0) + 1);
      }

      const trackKey = `${normalizeTextKey(r.title)}|||${artistKey}`;
      if (!seenTracksGlobal.has(trackKey)) {
        seenTracksGlobal.add(trackKey);
        mEntry.newTracks += 1;
      }

      const a = artistAcc.get(artistKey) ?? {
        name: r.artist,
        plays: 0,
        totalRecords: 0,
        skips: 0,
        ms: 0,
        firstDay: r.dayKey,
        lastDay: r.dayKey,
        years: new Set<number>(),
        yearPlays: new Map<number, number>(),
        tracks: new Set<string>(),
      };
      a.totalRecords += 1;
      a.ms += r.msPlayed;
      if (r.isValidPlay) {
        a.plays += 1;
        a.yearPlays.set(r.year, (a.yearPlays.get(r.year) ?? 0) + 1);
      }
      if (r.isSkipped) a.skips += 1;
      a.years.add(r.year);
      a.tracks.add(r.title);
      if (r.dayKey < a.firstDay) a.firstDay = r.dayKey;
      if (r.dayKey > a.lastDay) a.lastDay = r.dayKey;
      artistAcc.set(artistKey, a);

      const t = trackAcc.get(trackKey) ?? {
        title: r.title,
        artist: r.artist,
        plays: 0,
        totalRecords: 0,
        skips: 0,
        ms: 0,
        firstDay: r.dayKey,
        lastDay: r.dayKey,
        firstTs: r.ts,
        lastTs: r.ts,
        uri: r.uri && !r.isLocalKey ? r.uri : undefined,
      };
      t.totalRecords += 1;
      t.ms += r.msPlayed;
      if (r.isValidPlay) t.plays += 1;
      if (r.isSkipped) t.skips += 1;
      if (r.ts < t.firstTs) {
        t.firstTs = r.ts;
        t.firstDay = r.dayKey;
      }
      if (r.ts > t.lastTs) {
        t.lastTs = r.ts;
        t.lastDay = r.dayKey;
      }
      if (!t.uri && r.uri && !r.isLocalKey) t.uri = r.uri;
      trackAcc.set(trackKey, t);

      if (r.isValidPlay) {
        const tdKey = `${trackKey}|||${r.dayKey}`;
        const td = trackDayCounts.get(tdKey) ?? {
          title: r.title,
          artist: r.artist,
          day: r.dayKey,
          count: 0,
        };
        td.count += 1;
        trackDayCounts.set(tdKey, td);
      }

      if (r.album && !r.album.includes('(básico)')) {
        const albumKey = `${normalizeTextKey(r.album)}|||${artistKey}`;
        const al = albumAcc.get(albumKey) ?? {
          album: r.album,
          artist: r.artist,
          plays: 0,
          totalRecords: 0,
          skips: 0,
          ms: 0,
          firstDay: r.dayKey,
          lastDay: r.dayKey,
        };
        al.totalRecords += 1;
        al.ms += r.msPlayed;
        if (r.isValidPlay) al.plays += 1;
        if (r.isSkipped) al.skips += 1;
        if (r.dayKey < al.firstDay) al.firstDay = r.dayKey;
        if (r.dayKey > al.lastDay) al.lastDay = r.dayKey;
        albumAcc.set(albumKey, al);
      }
    }
  }

  // Sessions (>20 min pause between consecutive records)
  let sessionCount = filtered.length > 0 ? 1 : 0;
  let longestSessionMs = 0;
  let longestSessionTracks = 0;
  let longestSessionDate = filtered[0]?.dayKey ?? '-';
  let totalSessionMs = 0;

  if (filtered.length > 0) {
    let curStart = filtered[0].ts;
    let curLastEnd = filtered[0].ts + filtered[0].msPlayed;
    let curTracks = 1;
    let curAccumAudioMs = filtered[0].msPlayed;
    let curStartDay = filtered[0].dayKey;

    const finalizeSession = () => {
      const span = Math.max(curAccumAudioMs, curLastEnd - curStart);
      totalSessionMs += span;
      if (span > longestSessionMs) {
        longestSessionMs = span;
        longestSessionTracks = curTracks;
        longestSessionDate = curStartDay;
      }
    };

    for (let i = 1; i < filtered.length; i++) {
      const prev = filtered[i - 1];
      const cur = filtered[i];
      const gap = cur.ts - (prev.ts + prev.msPlayed);
      if (gap > SESSION_GAP_MS) {
        finalizeSession();
        sessionCount += 1;
        curStart = cur.ts;
        curLastEnd = cur.ts + cur.msPlayed;
        curTracks = 1;
        curAccumAudioMs = cur.msPlayed;
        curStartDay = cur.dayKey;
      } else {
        curLastEnd = Math.max(curLastEnd, cur.ts + cur.msPlayed);
        curTracks += 1;
        curAccumAudioMs += cur.msPlayed;
      }
    }
    finalizeSession();
  }

  const totalMinutes = Math.round(totalMs / 60_000);
  const totalHours = Math.round(totalMinutes / 60);
  const equivalentDays = Number((totalHours / 24).toFixed(1));
  const sortedActiveDays = Array.from(dayMap.keys()).sort();
  const streak = computeLongestStreak(sortedActiveDays);

  const toArtistTop = (list: typeof artistValues): TopEntityStat[] =>
    list.slice(0, 50).map((a) => ({
      key: normalizeTextKey(a.name),
      name: a.name,
      subtitle: `${a.tracks.size} canciones • 1ª vez: ${a.firstDay}`,
      plays: a.plays,
      totalRecords: a.totalRecords,
      ms: a.ms,
      minutes: Math.round(a.ms / 60_000),
      firstDay: a.firstDay,
      lastDay: a.lastDay,
      skipRate:
        a.totalRecords > 0 ? Math.round((a.skips / a.totalRecords) * 100) : 0,
    }));

  const artistValues = Array.from(artistAcc.values());
  const artistsByPlays = toArtistTop(
    [...artistValues].sort((a, b) => b.plays - a.plays || b.ms - a.ms),
  );
  const artistsByMinutes = toArtistTop(
    [...artistValues].sort((a, b) => b.ms - a.ms || b.plays - a.plays),
  );

  const trackValues = Array.from(trackAcc.values());
  const toTrackTop = (list: typeof trackValues): TopEntityStat[] =>
    list.slice(0, 50).map((t) => ({
      key: `${normalizeTextKey(t.title)}|||${normalizeTextKey(t.artist)}`,
      name: t.title,
      subtitle: `${t.artist} • 1ª vez: ${t.firstDay}`,
      plays: t.plays,
      totalRecords: t.totalRecords,
      ms: t.ms,
      minutes: Math.round(t.ms / 60_000),
      firstDay: t.firstDay,
      lastDay: t.lastDay,
      skipRate:
        t.totalRecords > 0 ? Math.round((t.skips / t.totalRecords) * 100) : 0,
      uri: t.uri,
    }));

  const tracksByPlays = toTrackTop(
    [...trackValues].sort((a, b) => b.plays - a.plays || b.ms - a.ms),
  );
  const tracksByMinutes = toTrackTop(
    [...trackValues].sort((a, b) => b.ms - a.ms || b.plays - a.plays),
  );

  const albumValues = Array.from(albumAcc.values());
  const toAlbumTop = (list: typeof albumValues): TopEntityStat[] =>
    list.slice(0, 50).map((al) => ({
      key: `${normalizeTextKey(al.album)}|||${normalizeTextKey(al.artist)}`,
      name: al.album,
      subtitle: `${al.artist} • 1ª vez: ${al.firstDay}`,
      plays: al.plays,
      totalRecords: al.totalRecords,
      ms: al.ms,
      minutes: Math.round(al.ms / 60_000),
      firstDay: al.firstDay,
      lastDay: al.lastDay,
      skipRate:
        al.totalRecords > 0 ? Math.round((al.skips / al.totalRecords) * 100) : 0,
    }));

  const albumsByPlays = toAlbumTop(
    [...albumValues].sort((a, b) => b.plays - a.plays || b.ms - a.ms),
  );
  const albumsByMinutes = toAlbumTop(
    [...albumValues].sort((a, b) => b.ms - a.ms || b.plays - a.plays),
  );

  // Highlights
  const firstMusic = musicRecords.find((r) => r.isValidPlay) ?? musicRecords[0];
  let mostRepeatedInDay: SpotifySummaryStats['highlights']['mostRepeatedInDay'];
  for (const td of trackDayCounts.values()) {
    if (!mostRepeatedInDay || td.count > mostRepeatedInDay.count) {
      mostRepeatedInDay = td;
    }
  }

  let recordDay: SpotifySummaryStats['highlights']['recordDay'];
  for (const [day, dData] of dayMap.entries()) {
    const mins = Math.round(dData.ms / 60_000);
    if (!recordDay || mins > recordDay.minutes) {
      recordDay = { day, minutes: mins, plays: dData.plays };
    }
  }

  let topDiscoveryYear: SpotifySummaryStats['highlights']['topDiscoveryYear'];
  for (const [year, newArtists] of discoveryByYear.entries()) {
    if (!topDiscoveryYear || newArtists > topDiscoveryYear.newArtists) {
      topDiscoveryYear = { year, newArtists };
    }
  }

  // Monthly & yearly evolution
  const monthly = Array.from(monthMap.entries())
    .sort((a, b) => a[0].localeCompare(b[0]))
    .map(([monthKey, data]) => {
      const [y, m] = monthKey.split('-');
      const idx = Math.max(0, Math.min(11, Number(m) - 1));
      return {
        monthKey,
        label: `${MONTH_NAMES_ES[idx]} '${y.slice(2)}`,
        minutes: Math.round(data.ms / 60_000),
        plays: data.plays,
        newArtists: data.newArtists,
        newTracks: data.newTracks,
      };
    });

  const yearly = Array.from(yearMap.entries())
    .sort((a, b) => a[0] - b[0])
    .map(([year, data]) => ({
      year,
      minutes: Math.round(data.ms / 60_000),
      hours: Math.round(data.ms / 3_600_000),
      plays: data.plays,
      uniqueArtists: data.artists.size,
    }));

  const dailyActivity = sortedActiveDays.map((dayKey) => {
    const d = dayMap.get(dayKey)!;
    return {
      dayKey,
      minutes: Math.round(d.ms / 60_000),
      plays: d.plays,
    };
  });

  // Schedule
  const hourlyMinutes = hourBuckets.map((b, hour) => ({
    hour,
    label: `${String(hour).padStart(2, '0')}:00`,
    minutes: Math.round(b.ms / 60_000),
    plays: b.plays,
  }));

  const peakHourObj = hourlyMinutes.reduce(
    (best, cur) => (cur.minutes > best.minutes ? cur : best),
    hourlyMinutes[0],
  );
  const peakHour = peakHourObj.hour;
  const peakHourLabel = `${String(peakHour).padStart(2, '0')}:00 - ${String(
    (peakHour + 1) % 24,
  ).padStart(2, '0')}:00`;

  const weekdayMinutes = weekdayBuckets.map((b, weekday) => ({
    weekday,
    day: WEEKDAY_NAMES_ES[weekday],
    minutes: Math.round(b.ms / 60_000),
    plays: b.plays,
  }));

  const peakWeekday = weekdayMinutes.reduce(
    (best, cur) => (cur.minutes > best.minutes ? cur : best),
    weekdayMinutes[0],
  ).day;

  const daypartRanges = [
    { label: 'Madrugada', range: '00:00 - 05:59', hours: [0, 1, 2, 3, 4, 5] },
    { label: 'Mañana', range: '06:00 - 11:59', hours: [6, 7, 8, 9, 10, 11] },
    { label: 'Tarde', range: '12:00 - 18:59', hours: [12, 13, 14, 15, 16, 17, 18] },
    { label: 'Noche', range: '19:00 - 23:59', hours: [19, 20, 21, 22, 23] },
  ];
  const dayparts = daypartRanges.map((dp) => {
    const mins = dp.hours.reduce((s, h) => s + hourlyMinutes[h].minutes, 0);
    return {
      label: dp.label,
      range: dp.range,
      minutes: mins,
      pct: totalMinutes > 0 ? Math.round((mins / totalMinutes) * 100) : 0,
    };
  });

  const bestMonthObj = monthly.reduce<{ label: string; minutes: number } | undefined>(
    (best, cur) => (!best || cur.minutes > best.minutes ? { label: cur.label, minutes: cur.minutes } : best),
    undefined,
  );

  let bestSeason: { label: string; minutes: number } | undefined;
  for (const [sLabel, sMs] of seasonBuckets.entries()) {
    const mins = Math.round(sMs / 60_000);
    if (!bestSeason || mins > bestSeason.minutes) {
      bestSeason = { label: sLabel, minutes: mins };
    }
  }

  // Variety & fidelity
  const totalMusicPlays = artistValues.reduce((s, a) => s + a.plays, 0);
  const sortedArtistsByPlaysAll = [...artistValues].sort(
    (a, b) => b.plays - a.plays,
  );
  const top10Plays = sortedArtistsByPlaysAll
    .slice(0, 10)
    .reduce((s, a) => s + a.plays, 0);
  const top10ArtistsSharePct =
    totalMusicPlays > 0 ? Math.round((top10Plays / totalMusicPlays) * 100) : 0;

  let accumHalf = 0;
  let artistsFor50PctPlays = 0;
  for (const a of sortedArtistsByPlaysAll) {
    if (accumHalf >= totalMusicPlays * 0.5) break;
    accumHalf += a.plays;
    artistsFor50PctPlays += 1;
  }

  const validTracksOnly = trackValues.filter((t) => t.plays > 0);
  const avgPlaysPerTrack =
    validTracksOnly.length > 0
      ? Number((totalMusicPlays / validTracksOnly.length).toFixed(1))
      : 0;
  const oneHitTracksCount = validTracksOnly.filter((t) => t.plays === 1).length;
  const oneHitTracksPct =
    validTracksOnly.length > 0
      ? Math.round((oneHitTracksCount / validTracksOnly.length) * 100)
      : 0;

  const multiYearArtists = artistValues
    .filter((a) => a.years.size >= 2 && a.plays >= 10)
    .sort((a, b) => b.years.size - a.years.size || b.plays - a.plays)
    .slice(0, 10)
    .map((a) => ({
      artist: a.name,
      years: Array.from(a.years).sort((x, y) => x - y),
      totalPlays: a.plays,
    }));

  const periodYearsSorted = Array.from(yearMap.keys()).sort((a, b) => a - b);
  const latestYearInPeriod = periodYearsSorted[periodYearsSorted.length - 1];
  const fadedFavorites =
    periodYearsSorted.length >= 2
      ? artistValues
          .filter(
            (a) =>
              a.plays >= 20 &&
              !a.years.has(latestYearInPeriod),
          )
          .sort((a, b) => b.plays - a.plays)
          .slice(0, 8)
          .map((a) => ({
            artist: a.name,
            previousPlays: a.plays,
            lastActiveYear: Math.max(...Array.from(a.years)),
          }))
      : [];

  const longestCompanionTracks = validTracksOnly
    .filter((t) => t.plays >= 3)
    .map((t) => ({
      title: t.title,
      artist: t.artist,
      spanDays: Math.round((t.lastTs - t.firstTs) / 86_400_000),
      firstDay: t.firstDay,
      lastDay: t.lastDay,
      plays: t.plays,
    }))
    .filter((t) => t.spanDays >= 30)
    .sort((a, b) => b.spanDays - a.spanDays || b.plays - a.plays)
    .slice(0, 8);

  // Habits: devices, countries, abroad trips
  const devices = Array.from(deviceAcc.entries())
    .map(([device, d]) => ({
      device,
      minutes: Math.round(d.ms / 60_000),
      records: d.records,
      pct: totalMs > 0 ? Math.round((d.ms / totalMs) * 100) : 0,
    }))
    .sort((a, b) => b.minutes - a.minutes);

  const countries = Array.from(countryAcc.entries())
    .map(([country, c]) => ({
      country,
      minutes: Math.round(c.ms / 60_000),
      records: c.records,
      pct: totalMs > 0 ? Math.round((c.ms / totalMs) * 100) : 0,
    }))
    .sort((a, b) => b.records - a.records);

  const homeCountry = countries[0]?.country;
  const abroadTrips: SpotifySummaryStats['habits']['abroadTrips'] = [];
  if (homeCountry && countries.length > 1) {
    let activeTrip: {
      country: string;
      fromDay: string;
      toDay: string;
      records: number;
    } | null = null;
    for (const r of filtered) {
      if (!r.country) continue;
      if (r.country !== homeCountry) {
        if (activeTrip && activeTrip.country === r.country) {
          activeTrip.toDay = r.dayKey;
          activeTrip.records += 1;
        } else {
          if (activeTrip && activeTrip.records >= 3) abroadTrips.push(activeTrip);
          activeTrip = {
            country: r.country,
            fromDay: r.dayKey,
            toDay: r.dayKey,
            records: 1,
          };
        }
      } else if (activeTrip) {
        if (activeTrip.records >= 3) abroadTrips.push(activeTrip);
        activeTrip = null;
      }
    }
    if (activeTrip && activeTrip.records >= 3) abroadTrips.push(activeTrip);
  }

  const totalReasonStart = Array.from(reasonStartAcc.values()).reduce(
    (s, n) => s + n,
    0,
  );
  const totalReasonEnd = Array.from(reasonEndAcc.values()).reduce(
    (s, n) => s + n,
    0,
  );

  // Skips
  const topSkippedTracks = trackValues
    .filter((t) => t.totalRecords >= 3 && t.skips > 0)
    .sort((a, b) => b.skips - a.skips)
    .slice(0, 12)
    .map((t) => ({
      title: t.title,
      artist: t.artist,
      skips: t.skips,
      total: t.totalRecords,
      skipRate: Math.round((t.skips / t.totalRecords) * 100),
    }));

  const topSkippedArtists = artistValues
    .filter((a) => a.totalRecords >= 5 && a.skips > 0)
    .sort((a, b) => b.skips - a.skips)
    .slice(0, 12)
    .map((a) => ({
      artist: a.name,
      skips: a.skips,
      total: a.totalRecords,
      skipRate: Math.round((a.skips / a.totalRecords) * 100),
    }));

  const skipByDevice = Array.from(deviceAcc.entries())
    .filter(([, d]) => d.records >= 10)
    .map(([device, d]) => ({
      device,
      skipRate: Math.round((d.skips / d.records) * 100),
      total: d.records,
    }))
    .sort((a, b) => b.total - a.total);

  // Podcasts & Audiobooks
  const showAcc = new Map<string, { ms: number; plays: number }>();
  const epAcc = new Map<string, { episode: string; show: string; ms: number; plays: number }>();
  let podcastMs = 0;
  let podcastPlays = 0;
  for (const r of podcastRecords) {
    podcastMs += r.msPlayed;
    if (r.isValidPlay) podcastPlays += 1;
    const sh = showAcc.get(r.artist) ?? { ms: 0, plays: 0 };
    sh.ms += r.msPlayed;
    if (r.isValidPlay) sh.plays += 1;
    showAcc.set(r.artist, sh);

    const epKey = `${r.title}|||${r.artist}`;
    const ep = epAcc.get(epKey) ?? {
      episode: r.title,
      show: r.artist,
      ms: 0,
      plays: 0,
    };
    ep.ms += r.msPlayed;
    if (r.isValidPlay) ep.plays += 1;
    epAcc.set(epKey, ep);
  }

  const abAcc = new Map<string, { ms: number; plays: number }>();
  let audiobookMs = 0;
  let audiobookPlays = 0;
  for (const r of audiobookRecords) {
    audiobookMs += r.msPlayed;
    if (r.isValidPlay) audiobookPlays += 1;
    const ab = abAcc.get(r.artist) ?? { ms: 0, plays: 0 };
    ab.ms += r.msPlayed;
    if (r.isValidPlay) ab.plays += 1;
    abAcc.set(r.artist, ab);
  }

  // Library comparison
  let libraryComparison: SpotifySummaryStats['libraryComparison'];
  if (dataset.extras.library && dataset.extras.library.likedTracks.length > 0) {
    const liked = dataset.extras.library.likedTracks;
    const playedLiked: Array<{
      track: string;
      artist: string;
      plays: number;
      minutes: number;
    }> = [];
    const unplayedLiked: Array<{ track: string; artist: string; album: string }> =
      [];

    for (const lt of liked) {
      const key = `${normalizeTextKey(lt.track)}|||${normalizeTextKey(lt.artist)}`;
      const match = trackAcc.get(key);
      if (match && match.plays > 0) {
        playedLiked.push({
          track: lt.track,
          artist: lt.artist,
          plays: match.plays,
          minutes: Math.round(match.ms / 60_000),
        });
      } else {
        unplayedLiked.push({
          track: lt.track,
          artist: lt.artist,
          album: lt.album,
        });
      }
    }

    playedLiked.sort((a, b) => b.plays - a.plays);
    libraryComparison = {
      totalLiked: liked.length,
      playedLikedCount: playedLiked.length,
      mostPlayedLiked: playedLiked.slice(0, 12),
      unplayedLikedSample: unplayedLiked.slice(0, 12),
    };
  }

  const activeDaysCount = sortedActiveDays.length;

  return {
    period,
    periodLabel,
    availableYears,
    hasExtendedMetadata: filtered.some((r) => r.sourceKind === 'extended'),
    totals: {
      totalMs,
      totalMinutes,
      totalHours,
      equivalentDays,
      validPlays,
      totalRecords: filtered.length,
      uniqueTracks: trackAcc.size,
      uniqueArtists: artistAcc.size,
      uniqueAlbums: albumAcc.size,
      firstDate: sortedActiveDays[0] ?? '-',
      lastDate: sortedActiveDays[sortedActiveDays.length - 1] ?? '-',
      activeDays: activeDaysCount,
      avgMinutesPerActiveDay:
        activeDaysCount > 0 ? Math.round(totalMinutes / activeDaysCount) : 0,
      longestStreakDays: streak.days,
      longestStreakRange: streak.range,
    },
    tops: {
      artistsByPlays,
      artistsByMinutes,
      tracksByPlays,
      tracksByMinutes,
      albumsByPlays,
      albumsByMinutes,
    },
    highlights: {
      firstTrack: firstMusic
        ? {
            title: firstMusic.title,
            artist: firstMusic.artist,
            date: firstMusic.dayKey,
          }
        : undefined,
      mostRepeatedInDay,
      recordDay,
      topDiscoveryYear,
    },
    evolution: {
      monthly,
      yearly,
      dailyActivity,
    },
    schedule: {
      hourlyMinutes,
      weekdayMinutes,
      heatmapMatrix,
      peakHour,
      peakHourLabel,
      peakWeekday,
      dayparts,
      bestMonth: bestMonthObj,
      bestSeason,
    },
    sessions: {
      count: sessionCount,
      avgDurationMinutes:
        sessionCount > 0 ? Math.round(totalSessionMs / sessionCount / 60_000) : 0,
      avgTracksPerSession:
        sessionCount > 0
          ? Number((filtered.length / sessionCount).toFixed(1))
          : 0,
      longestSessionMinutes: Math.round(longestSessionMs / 60_000),
      longestSessionTracks,
      longestSessionDate,
    },
    loyalty: {
      top10ArtistsSharePct,
      artistsFor50PctPlays,
      avgPlaysPerTrack,
      oneHitTracksCount,
      oneHitTracksPct,
      multiYearArtists,
      fadedFavorites,
      longestCompanionTracks,
    },
    habits: {
      devices,
      countries,
      abroadTrips: abroadTrips.slice(0, 10),
      offlineCount,
      incognitoCount,
      shuffleRatePct:
        shuffleKnownCount > 0
          ? Math.round((shuffleTrueCount / shuffleKnownCount) * 100)
          : 0,
      skipRatePct:
        filtered.length > 0
          ? Math.round((skipCount / filtered.length) * 100)
          : 0,
      completionRatePct:
        totalReasonEnd > 0
          ? Math.round((completedTracksCount / totalReasonEnd) * 100)
          : 0,
      reasonStart: Array.from(reasonStartAcc.entries())
        .map(([reason, count]) => ({
          reason,
          count,
          pct:
            totalReasonStart > 0
              ? Math.round((count / totalReasonStart) * 100)
              : 0,
        }))
        .sort((a, b) => b.count - a.count)
        .slice(0, 8),
      reasonEnd: Array.from(reasonEndAcc.entries())
        .map(([reason, count]) => ({
          reason,
          count,
          pct:
            totalReasonEnd > 0
              ? Math.round((count / totalReasonEnd) * 100)
              : 0,
        }))
        .sort((a, b) => b.count - a.count)
        .slice(0, 8),
    },
    skips: {
      topSkippedTracks,
      topSkippedArtists,
      skipRateShuffleOn:
        skipShuffleOnTotal >= 5
          ? Math.round((skipShuffleOnSkips / skipShuffleOnTotal) * 100)
          : undefined,
      skipRateShuffleOff:
        skipShuffleOffTotal >= 5
          ? Math.round((skipShuffleOffSkips / skipShuffleOffTotal) * 100)
          : undefined,
      skipByDevice,
    },
    spoken: {
      podcastMinutes: Math.round(podcastMs / 60_000),
      podcastPlays,
      topShows: Array.from(showAcc.entries())
        .map(([show, s]) => ({
          show,
          minutes: Math.round(s.ms / 60_000),
          plays: s.plays,
        }))
        .sort((a, b) => b.minutes - a.minutes)
        .slice(0, 10),
      topEpisodes: Array.from(epAcc.values())
        .map((e) => ({
          episode: e.episode,
          show: e.show,
          minutes: Math.round(e.ms / 60_000),
          plays: e.plays,
        }))
        .sort((a, b) => b.minutes - a.minutes)
        .slice(0, 10),
      audiobookMinutes: Math.round(audiobookMs / 60_000),
      audiobookPlays,
      topAudiobooks: Array.from(abAcc.entries())
        .map(([title, a]) => ({
          title,
          minutes: Math.round(a.ms / 60_000),
          plays: a.plays,
        }))
        .sort((a, b) => b.minutes - a.minutes)
        .slice(0, 10),
    },
    libraryComparison,
  };
}
