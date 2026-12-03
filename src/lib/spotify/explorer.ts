import type { SpotifyContentType, SpotifyPlayRecord } from '../../types/spotify';
import { normalizeTextKey } from './importer';
import { MONTH_NAMES_ES, WEEKDAY_NAMES_ES } from './stats';

export type ExplorerEntityKind = 'artist' | 'track' | 'album' | 'show' | 'episode';

export interface IndexedEntity {
  id: string; // kind::normalizedKey
  kind: ExplorerEntityKind;
  name: string;
  subtitle: string;
  normName: string;
  normSub: string;
  plays: number;
  totalRecords: number;
  minutes: number;
  firstDay: string;
  lastDay: string;
  uri?: string;
}

export interface SpotifyExplorerIndex {
  entities: IndexedEntity[];
  byId: Map<string, IndexedEntity>;
  availableDevices: string[];
  availableCountries: string[];
  availableEndReasons: string[];
  activeDayMinutes: Map<string, { minutes: number; plays: number }>;
  minDay: string;
  maxDay: string;
}

export function buildExplorerIndex(
  records: SpotifyPlayRecord[],
): SpotifyExplorerIndex {
  const artistMap = new Map<
    string,
    { name: string; plays: number; total: number; ms: number; firstDay: string; lastDay: string; tracks: Set<string> }
  >();
  const trackMap = new Map<
    string,
    { name: string; artist: string; plays: number; total: number; ms: number; firstDay: string; lastDay: string; uri?: string }
  >();
  const albumMap = new Map<
    string,
    { name: string; artist: string; plays: number; total: number; ms: number; firstDay: string; lastDay: string }
  >();
  const showMap = new Map<
    string,
    { name: string; plays: number; total: number; ms: number; firstDay: string; lastDay: string }
  >();
  const epMap = new Map<
    string,
    { name: string; show: string; plays: number; total: number; ms: number; firstDay: string; lastDay: string; uri?: string }
  >();

  const devices = new Set<string>();
  const countries = new Set<string>();
  const endReasons = new Set<string>();
  const activeDayMinutes = new Map<string, { minutes: number; plays: number }>();

  for (const r of records) {
    if (r.deviceFamily) devices.add(r.deviceFamily);
    if (r.country) countries.add(r.country);
    if (r.reasonEnd) endReasons.add(r.reasonEnd);

    const d = activeDayMinutes.get(r.dayKey) ?? { minutes: 0, plays: 0 };
    d.minutes += Math.round(r.msPlayed / 60_000);
    if (r.isValidPlay) d.plays += 1;
    activeDayMinutes.set(r.dayKey, d);

    if (r.contentType === 'track') {
      const aKey = normalizeTextKey(r.artist);
      const a = artistMap.get(aKey) ?? {
        name: r.artist,
        plays: 0,
        total: 0,
        ms: 0,
        firstDay: r.dayKey,
        lastDay: r.dayKey,
        tracks: new Set<string>(),
      };
      a.total += 1;
      a.ms += r.msPlayed;
      if (r.isValidPlay) a.plays += 1;
      a.tracks.add(r.title);
      if (r.dayKey < a.firstDay) a.firstDay = r.dayKey;
      if (r.dayKey > a.lastDay) a.lastDay = r.dayKey;
      artistMap.set(aKey, a);

      const tKey = `${normalizeTextKey(r.title)}|||${aKey}`;
      const t = trackMap.get(tKey) ?? {
        name: r.title,
        artist: r.artist,
        plays: 0,
        total: 0,
        ms: 0,
        firstDay: r.dayKey,
        lastDay: r.dayKey,
        uri: r.uri && !r.isLocalKey ? r.uri : undefined,
      };
      t.total += 1;
      t.ms += r.msPlayed;
      if (r.isValidPlay) t.plays += 1;
      if (r.dayKey < t.firstDay) t.firstDay = r.dayKey;
      if (r.dayKey > t.lastDay) t.lastDay = r.dayKey;
      trackMap.set(tKey, t);

      if (r.album && !r.album.includes('(básico)')) {
        const alKey = `${normalizeTextKey(r.album)}|||${aKey}`;
        const al = albumMap.get(alKey) ?? {
          name: r.album,
          artist: r.artist,
          plays: 0,
          total: 0,
          ms: 0,
          firstDay: r.dayKey,
          lastDay: r.dayKey,
        };
        al.total += 1;
        al.ms += r.msPlayed;
        if (r.isValidPlay) al.plays += 1;
        if (r.dayKey < al.firstDay) al.firstDay = r.dayKey;
        if (r.dayKey > al.lastDay) al.lastDay = r.dayKey;
        albumMap.set(alKey, al);
      }
    } else if (r.contentType === 'episode') {
      const sKey = normalizeTextKey(r.artist);
      const s = showMap.get(sKey) ?? {
        name: r.artist,
        plays: 0,
        total: 0,
        ms: 0,
        firstDay: r.dayKey,
        lastDay: r.dayKey,
      };
      s.total += 1;
      s.ms += r.msPlayed;
      if (r.isValidPlay) s.plays += 1;
      if (r.dayKey < s.firstDay) s.firstDay = r.dayKey;
      if (r.dayKey > s.lastDay) s.lastDay = r.dayKey;
      showMap.set(sKey, s);

      const eKey = `${normalizeTextKey(r.title)}|||${sKey}`;
      const e = epMap.get(eKey) ?? {
        name: r.title,
        show: r.artist,
        plays: 0,
        total: 0,
        ms: 0,
        firstDay: r.dayKey,
        lastDay: r.dayKey,
        uri: r.uri && !r.isLocalKey ? r.uri : undefined,
      };
      e.total += 1;
      e.ms += r.msPlayed;
      if (r.isValidPlay) e.plays += 1;
      if (r.dayKey < e.firstDay) e.firstDay = r.dayKey;
      if (r.dayKey > e.lastDay) e.lastDay = r.dayKey;
      epMap.set(eKey, e);
    }
  }

  const entities: IndexedEntity[] = [];
  const byId = new Map<string, IndexedEntity>();

  const pushEntity = (ent: IndexedEntity) => {
    entities.push(ent);
    byId.set(ent.id, ent);
  };

  for (const [key, a] of artistMap.entries()) {
    pushEntity({
      id: `artist::${key}`,
      kind: 'artist',
      name: a.name,
      subtitle: `${a.tracks.size} canciones`,
      normName: key,
      normSub: key,
      plays: a.plays,
      totalRecords: a.total,
      minutes: Math.round(a.ms / 60_000),
      firstDay: a.firstDay,
      lastDay: a.lastDay,
    });
  }

  for (const [key, t] of trackMap.entries()) {
    pushEntity({
      id: `track::${key}`,
      kind: 'track',
      name: t.name,
      subtitle: t.artist,
      normName: normalizeTextKey(t.name),
      normSub: normalizeTextKey(t.artist),
      plays: t.plays,
      totalRecords: t.total,
      minutes: Math.round(t.ms / 60_000),
      firstDay: t.firstDay,
      lastDay: t.lastDay,
      uri: t.uri,
    });
  }

  for (const [key, al] of albumMap.entries()) {
    pushEntity({
      id: `album::${key}`,
      kind: 'album',
      name: al.name,
      subtitle: al.artist,
      normName: normalizeTextKey(al.name),
      normSub: normalizeTextKey(al.artist),
      plays: al.plays,
      totalRecords: al.total,
      minutes: Math.round(al.ms / 60_000),
      firstDay: al.firstDay,
      lastDay: al.lastDay,
    });
  }

  for (const [key, s] of showMap.entries()) {
    pushEntity({
      id: `show::${key}`,
      kind: 'show',
      name: s.name,
      subtitle: 'Pódcast',
      normName: key,
      normSub: 'podcast',
      plays: s.plays,
      totalRecords: s.total,
      minutes: Math.round(s.ms / 60_000),
      firstDay: s.firstDay,
      lastDay: s.lastDay,
    });
  }

  for (const [key, e] of epMap.entries()) {
    pushEntity({
      id: `episode::${key}`,
      kind: 'episode',
      name: e.name,
      subtitle: e.show,
      normName: normalizeTextKey(e.name),
      normSub: normalizeTextKey(e.show),
      plays: e.plays,
      totalRecords: e.total,
      minutes: Math.round(e.ms / 60_000),
      firstDay: e.firstDay,
      lastDay: e.lastDay,
      uri: e.uri,
    });
  }

  entities.sort((a, b) => b.plays - a.plays || b.minutes - a.minutes);

  return {
    entities,
    byId,
    availableDevices: Array.from(devices).sort(),
    availableCountries: Array.from(countries).sort(),
    availableEndReasons: Array.from(endReasons).sort(),
    activeDayMinutes,
    minDay: records[0]?.dayKey ?? '',
    maxDay: records[records.length - 1]?.dayKey ?? '',
  };
}

export function searchEntities(
  index: SpotifyExplorerIndex,
  query: string,
  kindFilter: ExplorerEntityKind | 'all' = 'all',
  limit = 40,
): IndexedEntity[] {
  const normQ = normalizeTextKey(query);
  const pool =
    kindFilter === 'all'
      ? index.entities
      : index.entities.filter((e) => e.kind === kindFilter);

  if (!normQ) return pool.slice(0, limit);

  const tokens = normQ.split(/\s+/).filter(Boolean);
  const scored: Array<{ entity: IndexedEntity; score: number }> = [];

  for (const ent of pool) {
    const combined = `${ent.normName} ${ent.normSub}`;
    if (!tokens.every((tok) => combined.includes(tok))) continue;

    let score = 0;
    if (ent.normName === normQ) score = 1000;
    else if (ent.normName.startsWith(normQ)) score = 600;
    else if (ent.normName.includes(normQ)) score = 300;
    else if (ent.normSub.startsWith(normQ)) score = 200;
    else score = 100;

    score += Math.min(99, Math.log10(ent.plays + 1) * 20);
    scored.push({ entity: ent, score });
  }

  scored.sort((a, b) => b.score - a.score || b.entity.plays - a.entity.plays);
  return scored.slice(0, limit).map((s) => s.entity);
}

export function filterRecordsForEntity(
  records: SpotifyPlayRecord[],
  entity: IndexedEntity,
): SpotifyPlayRecord[] {
  const [, rawKey] = entity.id.split('::');
  if (entity.kind === 'artist') {
    return records.filter(
      (r) => r.contentType === 'track' && normalizeTextKey(r.artist) === rawKey,
    );
  }
  if (entity.kind === 'track') {
    const [tKey, aKey] = rawKey.split('|||');
    return records.filter(
      (r) =>
        r.contentType === 'track' &&
        normalizeTextKey(r.title) === tKey &&
        normalizeTextKey(r.artist) === aKey,
    );
  }
  if (entity.kind === 'album') {
    const [alKey, aKey] = rawKey.split('|||');
    return records.filter(
      (r) =>
        r.contentType === 'track' &&
        normalizeTextKey(r.album) === alKey &&
        normalizeTextKey(r.artist) === aKey,
    );
  }
  if (entity.kind === 'show') {
    return records.filter(
      (r) => r.contentType === 'episode' && normalizeTextKey(r.artist) === rawKey,
    );
  }
  const [epKey, sKey] = rawKey.split('|||');
  return records.filter(
    (r) =>
      r.contentType === 'episode' &&
      normalizeTextKey(r.title) === epKey &&
      normalizeTextKey(r.artist) === sKey,
  );
}

export interface EntityDetailReport {
  entity: IndexedEntity;
  validPlays: number;
  totalRecords: number;
  totalMinutes: number;
  totalHours: number;
  firstDate: string;
  lastDate: string;
  distinctDays: number;
  longestStreakDays: number;
  bestDay?: { day: string; plays: number; minutes: number };
  avgGapDays: number;
  maxGapDays: number;
  skipRatePct: number;
  byYear: Array<{ year: number; plays: number; minutes: number }>;
  byMonth: Array<{ monthKey: string; label: string; plays: number; minutes: number }>;
  byHour: Array<{ hour: number; label: string; minutes: number }>;
  byWeekday: Array<{ day: string; minutes: number }>;
  relatedTracks: Array<{ title: string; album: string; plays: number; minutes: number }>;
  relatedAlbums: Array<{ album: string; plays: number; minutes: number }>;
  devices: Array<{ device: string; count: number }>;
  countries: Array<{ country: string; count: number }>;
  endReasons: Array<{ reason: string; count: number }>;
  records: SpotifyPlayRecord[];
}

export function getEntityDetail(
  records: SpotifyPlayRecord[],
  entity: IndexedEntity,
): EntityDetailReport {
  const matched = filterRecordsForEntity(records, entity);
  let totalMs = 0;
  let validPlays = 0;
  let skips = 0;

  const dayMap = new Map<string, { plays: number; ms: number }>();
  const yearMap = new Map<number, { plays: number; ms: number }>();
  const monthMap = new Map<string, { plays: number; ms: number }>();
  const hourBuckets = new Array<number>(24).fill(0);
  const weekdayBuckets = new Array<number>(7).fill(0);
  const relTracks = new Map<string, { title: string; album: string; plays: number; ms: number }>();
  const relAlbums = new Map<string, { album: string; plays: number; ms: number }>();
  const devMap = new Map<string, number>();
  const countryMap = new Map<string, number>();
  const endMap = new Map<string, number>();

  for (const r of matched) {
    totalMs += r.msPlayed;
    if (r.isValidPlay) validPlays += 1;
    if (r.isSkipped) skips += 1;

    const d = dayMap.get(r.dayKey) ?? { plays: 0, ms: 0 };
    d.ms += r.msPlayed;
    if (r.isValidPlay) d.plays += 1;
    dayMap.set(r.dayKey, d);

    const y = yearMap.get(r.year) ?? { plays: 0, ms: 0 };
    y.ms += r.msPlayed;
    if (r.isValidPlay) y.plays += 1;
    yearMap.set(r.year, y);

    const m = monthMap.get(r.monthKey) ?? { plays: 0, ms: 0 };
    m.ms += r.msPlayed;
    if (r.isValidPlay) m.plays += 1;
    monthMap.set(r.monthKey, m);

    hourBuckets[r.hour] += r.msPlayed / 60_000;
    weekdayBuckets[r.weekday] += r.msPlayed / 60_000;

    if (entity.kind === 'artist' || entity.kind === 'album') {
      const tk = normalizeTextKey(r.title);
      const t = relTracks.get(tk) ?? {
        title: r.title,
        album: r.album,
        plays: 0,
        ms: 0,
      };
      t.ms += r.msPlayed;
      if (r.isValidPlay) t.plays += 1;
      relTracks.set(tk, t);
    }
    if (entity.kind === 'artist' && r.album && !r.album.includes('(básico)')) {
      const ak = normalizeTextKey(r.album);
      const a = relAlbums.get(ak) ?? { album: r.album, plays: 0, ms: 0 };
      a.ms += r.msPlayed;
      if (r.isValidPlay) a.plays += 1;
      relAlbums.set(ak, a);
    }

    if (r.deviceFamily) {
      devMap.set(r.deviceFamily, (devMap.get(r.deviceFamily) ?? 0) + 1);
    }
    if (r.country) {
      countryMap.set(r.country, (countryMap.get(r.country) ?? 0) + 1);
    }
    if (r.reasonEnd) {
      endMap.set(r.reasonEnd, (endMap.get(r.reasonEnd) ?? 0) + 1);
    }
  }

  const sortedDays = Array.from(dayMap.keys()).sort();
  let longestStreak = sortedDays.length > 0 ? 1 : 0;
  let curStreak = 1;
  let maxGapDays = 0;
  let totalGapDays = 0;

  const dayEpoch = (k: string) => {
    const [yr, mo, dy] = k.split('-').map(Number);
    return Math.floor(Date.UTC(yr, mo - 1, dy) / 86_400_000);
  };

  for (let i = 1; i < sortedDays.length; i++) {
    const diff = dayEpoch(sortedDays[i]) - dayEpoch(sortedDays[i - 1]);
    totalGapDays += diff;
    if (diff > maxGapDays) maxGapDays = diff;
    if (diff === 1) {
      curStreak += 1;
      if (curStreak > longestStreak) longestStreak = curStreak;
    } else {
      curStreak = 1;
    }
  }

  let bestDay: EntityDetailReport['bestDay'];
  for (const [day, d] of dayMap.entries()) {
    const minutes = Math.round(d.ms / 60_000);
    if (!bestDay || d.plays > bestDay.plays || (d.plays === bestDay.plays && minutes > bestDay.minutes)) {
      bestDay = { day, plays: d.plays, minutes };
    }
  }

  return {
    entity,
    validPlays,
    totalRecords: matched.length,
    totalMinutes: Math.round(totalMs / 60_000),
    totalHours: Number((totalMs / 3_600_000).toFixed(1)),
    firstDate: matched[0]?.dayKey ?? '-',
    lastDate: matched[matched.length - 1]?.dayKey ?? '-',
    distinctDays: sortedDays.length,
    longestStreakDays: longestStreak,
    bestDay,
    avgGapDays:
      sortedDays.length > 1
        ? Number((totalGapDays / (sortedDays.length - 1)).toFixed(1))
        : 0,
    maxGapDays,
    skipRatePct:
      matched.length > 0 ? Math.round((skips / matched.length) * 100) : 0,
    byYear: Array.from(yearMap.entries())
      .sort((a, b) => a[0] - b[0])
      .map(([year, d]) => ({
        year,
        plays: d.plays,
        minutes: Math.round(d.ms / 60_000),
      })),
    byMonth: Array.from(monthMap.entries())
      .sort((a, b) => a[0].localeCompare(b[0]))
      .map(([monthKey, d]) => {
        const [yr, mo] = monthKey.split('-');
        const mIdx = Math.max(0, Math.min(11, Number(mo) - 1));
        return {
          monthKey,
          label: `${MONTH_NAMES_ES[mIdx]} '${yr.slice(2)}`,
          plays: d.plays,
          minutes: Math.round(d.ms / 60_000),
        };
      }),
    byHour: hourBuckets.map((m, hour) => ({
      hour,
      label: `${String(hour).padStart(2, '0')}h`,
      minutes: Math.round(m),
    })),
    byWeekday: weekdayBuckets.map((m, idx) => ({
      day: WEEKDAY_NAMES_ES[idx],
      minutes: Math.round(m),
    })),
    relatedTracks: Array.from(relTracks.values())
      .sort((a, b) => b.plays - a.plays || b.ms - a.ms)
      .slice(0, 40)
      .map((t) => ({
        title: t.title,
        album: t.album,
        plays: t.plays,
        minutes: Math.round(t.ms / 60_000),
      })),
    relatedAlbums: Array.from(relAlbums.values())
      .sort((a, b) => b.plays - a.plays || b.ms - a.ms)
      .slice(0, 20)
      .map((a) => ({
        album: a.album,
        plays: a.plays,
        minutes: Math.round(a.ms / 60_000),
      })),
    devices: Array.from(devMap.entries())
      .map(([device, count]) => ({ device, count }))
      .sort((a, b) => b.count - a.count),
    countries: Array.from(countryMap.entries())
      .map(([country, count]) => ({ country, count }))
      .sort((a, b) => b.count - a.count),
    endReasons: Array.from(endMap.entries())
      .map(([reason, count]) => ({ reason, count }))
      .sort((a, b) => b.count - a.count),
    records: matched,
  };
}

export type PeriodMode = 'day' | 'week' | 'month' | 'year' | 'relative' | 'custom';
export type RelativeDirection = 'last' | 'next';
export type RelativeUnit = 'days' | 'weeks' | 'months' | 'years';

export interface PeriodBreakdown {
  fromDay: string;
  toDay: string;
  label: string;
  totalMinutes: number;
  validPlays: number;
  totalRecords: number;
  uniqueArtists: number;
  uniqueTracks: number;
  byHour: Array<{ hour: number; label: string; minutes: number }>;
  byWeekday: Array<{ day: string; minutes: number }>;
  evolution: Array<{ key: string; minutes: number; plays: number }>;
  topArtists: Array<{ name: string; plays: number; minutes: number }>;
  topTracks: Array<{ title: string; artist: string; plays: number; minutes: number }>;
  records: SpotifyPlayRecord[];
  onThisDayYears: Array<{
    year: number;
    plays: number;
    minutes: number;
    topTrack?: string;
    topArtist?: string;
  }>;
}

function addDaysToDayKey(dayKey: string, deltaDays: number): string {
  const [y, m, d] = dayKey.split('-').map(Number);
  const dt = new Date(y, m - 1, d + deltaDays);
  return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(
    dt.getDate(),
  ).padStart(2, '0')}`;
}

export function getPeriodBreakdown(
  records: SpotifyPlayRecord[],
  params: {
    mode: PeriodMode;
    anchorDay: string;
    customFrom?: string;
    customTo?: string;
    relativeDir?: RelativeDirection;
    relativeCount?: number;
    relativeUnit?: RelativeUnit;
  },
): PeriodBreakdown {
  const anchor = params.anchorDay || records[records.length - 1]?.dayKey || '2025-01-01';
  let fromDay = anchor;
  let toDay = anchor;
  let label = anchor;

  if (params.mode === 'day') {
    fromDay = anchor;
    toDay = anchor;
    label = `Día ${anchor}`;
  } else if (params.mode === 'week') {
    const [y, m, d] = anchor.split('-').map(Number);
    const dt = new Date(y, m - 1, d);
    const jsDay = dt.getDay();
    const offsetMon = jsDay === 0 ? -6 : 1 - jsDay;
    fromDay = addDaysToDayKey(anchor, offsetMon);
    toDay = addDaysToDayKey(fromDay, 6);
    label = `Semana ${fromDay} → ${toDay}`;
  } else if (params.mode === 'month') {
    const [y, m] = anchor.split('-');
    const lastDay = new Date(Number(y), Number(m), 0).getDate();
    fromDay = `${y}-${m}-01`;
    toDay = `${y}-${m}-${String(lastDay).padStart(2, '0')}`;
    label = `Mes ${MONTH_NAMES_ES[Number(m) - 1]} ${y}`;
  } else if (params.mode === 'year') {
    const [y] = anchor.split('-');
    fromDay = `${y}-01-01`;
    toDay = `${y}-12-31`;
    label = `Año ${y}`;
  } else if (params.mode === 'relative') {
    const n = Math.max(1, params.relativeCount ?? 7);
    const unit = params.relativeUnit ?? 'days';
    const dir = params.relativeDir ?? 'last';
    const mult = unit === 'days' ? 1 : unit === 'weeks' ? 7 : unit === 'months' ? 30 : 365;
    const span = n * mult;
    if (dir === 'last') {
      toDay = anchor;
      fromDay = addDaysToDayKey(anchor, -(span - 1));
      label = `Últimos ${n} ${unit === 'days' ? 'días' : unit === 'weeks' ? 'semanas' : unit === 'months' ? 'meses' : 'años'} hasta ${anchor}`;
    } else {
      fromDay = anchor;
      toDay = addDaysToDayKey(anchor, span - 1);
      label = `Siguientes ${n} ${unit === 'days' ? 'días' : unit === 'weeks' ? 'semanas' : unit === 'months' ? 'meses' : 'años'} desde ${anchor}`;
    }
  } else {
    fromDay = params.customFrom || anchor;
    toDay = params.customTo || anchor;
    if (fromDay > toDay) [fromDay, toDay] = [toDay, fromDay];
    label = `${fromDay} → ${toDay}`;
  }

  const matched = records.filter(
    (r) => r.dayKey >= fromDay && r.dayKey <= toDay,
  );

  let totalMs = 0;
  let validPlays = 0;
  const artists = new Map<string, { plays: number; ms: number }>();
  const tracks = new Map<string, { title: string; artist: string; plays: number; ms: number }>();
  const hourBuckets = new Array<number>(24).fill(0);
  const weekdayBuckets = new Array<number>(7).fill(0);
  const evoMap = new Map<string, { ms: number; plays: number }>();

  const useHourEvo = fromDay === toDay;

  for (const r of matched) {
    totalMs += r.msPlayed;
    if (r.isValidPlay) validPlays += 1;
    hourBuckets[r.hour] += r.msPlayed / 60_000;
    weekdayBuckets[r.weekday] += r.msPlayed / 60_000;

    const evoKey = useHourEvo ? `${String(r.hour).padStart(2, '0')}:00` : r.dayKey;
    const ev = evoMap.get(evoKey) ?? { ms: 0, plays: 0 };
    ev.ms += r.msPlayed;
    if (r.isValidPlay) ev.plays += 1;
    evoMap.set(evoKey, ev);

    if (r.contentType === 'track') {
      const a = artists.get(r.artist) ?? { plays: 0, ms: 0 };
      a.ms += r.msPlayed;
      if (r.isValidPlay) a.plays += 1;
      artists.set(r.artist, a);

      const tk = `${r.title}|||${r.artist}`;
      const t = tracks.get(tk) ?? {
        title: r.title,
        artist: r.artist,
        plays: 0,
        ms: 0,
      };
      t.ms += r.msPlayed;
      if (r.isValidPlay) t.plays += 1;
      tracks.set(tk, t);
    }
  }

  // "Un día como este" para modo día
  const onThisDayYears: PeriodBreakdown['onThisDayYears'] = [];
  if (params.mode === 'day') {
    const [, mm, dd] = anchor.split('-');
    const suffix = `-${mm}-${dd}`;
    const byYear = new Map<
      number,
      { plays: number; ms: number; trackCounts: Map<string, { title: string; artist: string; count: number }> }
    >();
    for (const r of records) {
      if (!r.dayKey.endsWith(suffix)) continue;
      const yEntry = byYear.get(r.year) ?? {
        plays: 0,
        ms: 0,
        trackCounts: new Map(),
      };
      yEntry.ms += r.msPlayed;
      if (r.isValidPlay) {
        yEntry.plays += 1;
        const tk = `${r.title}|||${r.artist}`;
        const tc = yEntry.trackCounts.get(tk) ?? {
          title: r.title,
          artist: r.artist,
          count: 0,
        };
        tc.count += 1;
        yEntry.trackCounts.set(tk, tc);
      }
      byYear.set(r.year, yEntry);
    }
    for (const [yr, info] of Array.from(byYear.entries()).sort((a, b) => b[0] - a[0])) {
      const top = Array.from(info.trackCounts.values()).sort(
        (a, b) => b.count - a.count,
      )[0];
      onThisDayYears.push({
        year: yr,
        plays: info.plays,
        minutes: Math.round(info.ms / 60_000),
        topTrack: top?.title,
        topArtist: top?.artist,
      });
    }
  }

  return {
    fromDay,
    toDay,
    label,
    totalMinutes: Math.round(totalMs / 60_000),
    validPlays,
    totalRecords: matched.length,
    uniqueArtists: artists.size,
    uniqueTracks: tracks.size,
    byHour: hourBuckets.map((m, hour) => ({
      hour,
      label: `${String(hour).padStart(2, '0')}h`,
      minutes: Math.round(m),
    })),
    byWeekday: weekdayBuckets.map((m, idx) => ({
      day: WEEKDAY_NAMES_ES[idx],
      minutes: Math.round(m),
    })),
    evolution: Array.from(evoMap.entries())
      .sort((a, b) => a[0].localeCompare(b[0]))
      .map(([key, d]) => ({
        key,
        minutes: Math.round(d.ms / 60_000),
        plays: d.plays,
      })),
    topArtists: Array.from(artists.entries())
      .map(([name, d]) => ({
        name,
        plays: d.plays,
        minutes: Math.round(d.ms / 60_000),
      }))
      .sort((a, b) => b.plays - a.plays || b.minutes - a.minutes)
      .slice(0, 15),
    topTracks: Array.from(tracks.values())
      .map((t) => ({
        title: t.title,
        artist: t.artist,
        plays: t.plays,
        minutes: Math.round(t.ms / 60_000),
      }))
      .sort((a, b) => b.plays - a.plays || b.minutes - a.minutes)
      .slice(0, 15),
    records: matched,
    onThisDayYears,
  };
}

export type QueryGroupBy =
  | 'play'
  | 'track'
  | 'artist'
  | 'album'
  | 'year'
  | 'month'
  | 'day'
  | 'hour'
  | 'weekday'
  | 'device'
  | 'country'
  | 'reasonEnd';

export type QuerySortBy =
  | 'plays'
  | 'minutes'
  | 'skipRate'
  | 'firstPlay'
  | 'lastPlay'
  | 'natural';

export type TriStateBool = 'any' | 'yes' | 'no';

export interface StructuredQuery {
  text: string;
  artistFilter: string;
  trackFilter: string;
  albumFilter: string;
  fromDay: string;
  toDay: string;
  contentType: SpotifyContentType | 'all';
  minSeconds: string;
  maxSeconds: string;
  hourFrom: string;
  hourTo: string;
  weekday: string; // '' | '0'..'6' | 'weekend'
  month: string; // '' | '01'..'12'
  device: string;
  country: string;
  reasonEnd: string;
  skipped: TriStateBool;
  shuffle: TriStateBool;
  offline: TriStateBool;
  incognito: TriStateBool;
  groupBy: QueryGroupBy;
  sortBy: QuerySortBy;
}

export const DEFAULT_QUERY: StructuredQuery = {
  text: '',
  artistFilter: '',
  trackFilter: '',
  albumFilter: '',
  fromDay: '',
  toDay: '',
  contentType: 'all',
  minSeconds: '',
  maxSeconds: '',
  hourFrom: '',
  hourTo: '',
  weekday: '',
  month: '',
  device: '',
  country: '',
  reasonEnd: '',
  skipped: 'any',
  shuffle: 'any',
  offline: 'any',
  incognito: 'any',
  groupBy: 'track',
  sortBy: 'plays',
};

export interface QueryGroupedRow {
  key: string;
  label: string;
  sublabel?: string;
  plays: number;
  totalRecords: number;
  minutes: number;
  skipRatePct: number;
  firstTs: number;
  lastTs: number;
  firstDay: string;
  lastDay: string;
  sampleRecord?: SpotifyPlayRecord;
}

export interface QueryExecutionResult {
  matchedRecords: SpotifyPlayRecord[];
  rows: QueryGroupedRow[];
  totalMinutes: number;
  validPlays: number;
  skipRatePct: number;
}

export function runStructuredQuery(
  records: SpotifyPlayRecord[],
  q: StructuredQuery,
): QueryExecutionResult {
  const normText = normalizeTextKey(q.text);
  const normArtist = normalizeTextKey(q.artistFilter);
  const normTrack = normalizeTextKey(q.trackFilter);
  const normAlbum = normalizeTextKey(q.albumFilter);
  const minMs = q.minSeconds ? Number(q.minSeconds) * 1000 : null;
  const maxMs = q.maxSeconds ? Number(q.maxSeconds) * 1000 : null;
  const hFrom = q.hourFrom !== '' ? Number(q.hourFrom) : null;
  const hTo = q.hourTo !== '' ? Number(q.hourTo) : null;

  const matched: SpotifyPlayRecord[] = [];
  let totalMs = 0;
  let validPlays = 0;
  let skips = 0;

  for (const r of records) {
    if (q.contentType !== 'all' && r.contentType !== q.contentType) continue;
    if (q.fromDay && r.dayKey < q.fromDay) continue;
    if (q.toDay && r.dayKey > q.toDay) continue;
    if (minMs !== null && Number.isFinite(minMs) && r.msPlayed < minMs) continue;
    if (maxMs !== null && Number.isFinite(maxMs) && r.msPlayed > maxMs) continue;

    if (hFrom !== null && hTo !== null) {
      if (hFrom <= hTo) {
        if (r.hour < hFrom || r.hour > hTo) continue;
      } else {
        // Wrap-around e.g. 22 -> 05
        if (r.hour < hFrom && r.hour > hTo) continue;
      }
    } else if (hFrom !== null && r.hour !== hFrom) {
      continue;
    }

    if (q.weekday === 'weekend') {
      if (r.weekday !== 5 && r.weekday !== 6) continue;
    } else if (q.weekday !== '' && r.weekday !== Number(q.weekday)) {
      continue;
    }

    if (q.month !== '') {
      const mPart = r.monthKey.split('-')[1];
      if (mPart !== q.month) continue;
    }

    if (q.device && r.deviceFamily !== q.device) continue;
    if (q.country && r.country !== q.country) continue;
    if (q.reasonEnd && r.reasonEnd !== q.reasonEnd) continue;

    if (q.skipped === 'yes' && !r.isSkipped) continue;
    if (q.skipped === 'no' && r.isSkipped) continue;
    if (q.shuffle === 'yes' && r.shuffle !== true) continue;
    if (q.shuffle === 'no' && r.shuffle !== false) continue;
    if (q.offline === 'yes' && r.offline !== true) continue;
    if (q.offline === 'no' && r.offline !== false) continue;
    if (q.incognito === 'yes' && r.incognito !== true) continue;
    if (q.incognito === 'no' && r.incognito !== false) continue;

    if (normArtist && !normalizeTextKey(r.artist).includes(normArtist)) continue;
    if (normTrack && !normalizeTextKey(r.title).includes(normTrack)) continue;
    if (normAlbum && !normalizeTextKey(r.album).includes(normAlbum)) continue;
    if (
      normText &&
      !normalizeTextKey(`${r.title} ${r.artist} ${r.album}`).includes(normText)
    ) {
      continue;
    }

    matched.push(r);
    totalMs += r.msPlayed;
    if (r.isValidPlay) validPlays += 1;
    if (r.isSkipped) skips += 1;
  }

  let rows: QueryGroupedRow[] = [];

  if (q.groupBy === 'play') {
    rows = matched.map((r) => ({
      key: r.id,
      label: r.title,
      sublabel: `${r.artist} • ${r.dayKey} ${String(r.hour).padStart(2, '0')}:${String(
        new Date(r.ts).getMinutes(),
      ).padStart(2, '0')}`,
      plays: r.isValidPlay ? 1 : 0,
      totalRecords: 1,
      minutes: Number((r.msPlayed / 60_000).toFixed(1)),
      skipRatePct: r.isSkipped ? 100 : 0,
      firstTs: r.ts,
      lastTs: r.ts,
      firstDay: r.dayKey,
      lastDay: r.dayKey,
      sampleRecord: r,
    }));
  } else {
    const groups = new Map<
      string,
      {
        label: string;
        sublabel?: string;
        plays: number;
        total: number;
        skips: number;
        ms: number;
        firstTs: number;
        lastTs: number;
        firstDay: string;
        lastDay: string;
      }
    >();

    for (const r of matched) {
      let gKey = '';
      let label = '';
      let sublabel: string | undefined;

      switch (q.groupBy) {
        case 'track':
          gKey = `${normalizeTextKey(r.title)}|||${normalizeTextKey(r.artist)}`;
          label = r.title;
          sublabel = r.artist;
          break;
        case 'artist':
          gKey = normalizeTextKey(r.artist);
          label = r.artist;
          break;
        case 'album':
          gKey = `${normalizeTextKey(r.album)}|||${normalizeTextKey(r.artist)}`;
          label = r.album;
          sublabel = r.artist;
          break;
        case 'year':
          gKey = String(r.year);
          label = String(r.year);
          break;
        case 'month':
          gKey = r.monthKey;
          label = r.monthKey;
          break;
        case 'day':
          gKey = r.dayKey;
          label = r.dayKey;
          break;
        case 'hour':
          gKey = String(r.hour).padStart(2, '0');
          label = `${gKey}:00`;
          break;
        case 'weekday':
          gKey = String(r.weekday);
          label = WEEKDAY_NAMES_ES[r.weekday];
          break;
        case 'device':
          gKey = r.deviceFamily || 'Sin dato';
          label = gKey;
          break;
        case 'country':
          gKey = r.country || 'Sin dato';
          label = gKey;
          break;
        case 'reasonEnd':
          gKey = r.reasonEnd || 'Sin dato';
          label = gKey;
          break;
      }

      const g = groups.get(gKey) ?? {
        label,
        sublabel,
        plays: 0,
        total: 0,
        skips: 0,
        ms: 0,
        firstTs: r.ts,
        lastTs: r.ts,
        firstDay: r.dayKey,
        lastDay: r.dayKey,
      };
      g.total += 1;
      g.ms += r.msPlayed;
      if (r.isValidPlay) g.plays += 1;
      if (r.isSkipped) g.skips += 1;
      if (r.ts < g.firstTs) {
        g.firstTs = r.ts;
        g.firstDay = r.dayKey;
      }
      if (r.ts > g.lastTs) {
        g.lastTs = r.ts;
        g.lastDay = r.dayKey;
      }
      groups.set(gKey, g);
    }

    rows = Array.from(groups.entries()).map(([key, g]) => ({
      key,
      label: g.label,
      sublabel: g.sublabel,
      plays: g.plays,
      totalRecords: g.total,
      minutes: Math.round(g.ms / 60_000),
      skipRatePct: g.total > 0 ? Math.round((g.skips / g.total) * 100) : 0,
      firstTs: g.firstTs,
      lastTs: g.lastTs,
      firstDay: g.firstDay,
      lastDay: g.lastDay,
    }));
  }

  rows.sort((a, b) => {
    switch (q.sortBy) {
      case 'plays':
        return b.plays - a.plays || b.minutes - a.minutes;
      case 'minutes':
        return b.minutes - a.minutes || b.plays - a.plays;
      case 'skipRate':
        return b.skipRatePct - a.skipRatePct || b.totalRecords - a.totalRecords;
      case 'firstPlay':
        return a.firstTs - b.firstTs;
      case 'lastPlay':
        return b.lastTs - a.lastTs;
      case 'natural':
        return a.firstTs - b.firstTs;
    }
  });

  return {
    matchedRecords: matched,
    rows,
    totalMinutes: Math.round(totalMs / 60_000),
    validPlays,
    skipRatePct:
      matched.length > 0 ? Math.round((skips / matched.length) * 100) : 0,
  };
}

export interface CompareEntitySummary {
  entity: IndexedEntity;
  plays: number;
  minutes: number;
  activeDays: number;
  longestStreakDays: number;
  bestDay?: { day: string; plays: number };
  firstDate: string;
  lastDate: string;
  skipRatePct: number;
  byYear: Map<number, number>;
}

export function compareEntities(
  records: SpotifyPlayRecord[],
  entities: IndexedEntity[],
): {
  items: CompareEntitySummary[];
  yearlySeries: Array<Record<string, number | string>>;
} {
  const items: CompareEntitySummary[] = [];
  const allYears = new Set<number>();

  for (const ent of entities.slice(0, 4)) {
    const detail = getEntityDetail(records, ent);
    const byYear = new Map<number, number>();
    for (const y of detail.byYear) {
      allYears.add(y.year);
      byYear.set(y.year, y.minutes);
    }
    items.push({
      entity: ent,
      plays: detail.validPlays,
      minutes: detail.totalMinutes,
      activeDays: detail.distinctDays,
      longestStreakDays: detail.longestStreakDays,
      bestDay: detail.bestDay
        ? { day: detail.bestDay.day, plays: detail.bestDay.plays }
        : undefined,
      firstDate: detail.firstDate,
      lastDate: detail.lastDate,
      skipRatePct: detail.skipRatePct,
      byYear,
    });
  }

  const sortedYears = Array.from(allYears).sort((a, b) => a - b);
  const yearlySeries = sortedYears.map((yr) => {
    const row: Record<string, number | string> = { year: String(yr) };
    items.forEach((it, idx) => {
      row[`e${idx}`] = it.byYear.get(yr) ?? 0;
    });
    return row;
  });

  return { items, yearlySeries };
}

export interface CuriositiesReport {
  consecutiveRepeats: Array<{ title: string; artist: string; count: number; day: string }>;
  artistMarathons: Array<{ artist: string; count: number; minutes: number; day: string }>;
  dayObsessions: Array<{ title: string; artist: string; day: string; count: number }>;
  biggestDays: Array<{ day: string; minutes: number; plays: number }>;
  comebacks: Array<{ title: string; artist: string; gapDays: number; returnedDay: string }>;
  mostExploredArtists: Array<{ artist: string; uniqueTracks: number; plays: number }>;
  oneTrackArtists: Array<{ artist: string; track: string; plays: number }>;
  onePlayTracksCount: number;
  alwaysSkipped: Array<{ title: string; artist: string; records: number }>;
  neverSkipped: Array<{ title: string; artist: string; plays: number }>;
  nightOwlTracks: Array<{ title: string; artist: string; plays: number; minutes: number }>;
  earliestTracks: Array<{ title: string; artist: string; date: string }>;
}

export function computeCuriosities(
  records: SpotifyPlayRecord[],
  hasExtendedMetadata: boolean,
): CuriositiesReport {
  const music = records.filter((r) => r.contentType === 'track');

  // 1. Consecutive repeats & artist marathons
  const consecutiveRepeats: CuriositiesReport['consecutiveRepeats'] = [];
  const artistMarathons: CuriositiesReport['artistMarathons'] = [];

  if (music.length > 0) {
    let runTrack = music[0];
    let runTrackCount = 1;

    let runArtist = music[0];
    let runArtistCount = 1;
    let runArtistMs = music[0].msPlayed;

    for (let i = 1; i < music.length; i++) {
      const cur = music[i];
      if (
        normalizeTextKey(cur.title) === normalizeTextKey(runTrack.title) &&
        normalizeTextKey(cur.artist) === normalizeTextKey(runTrack.artist) &&
        cur.ts - music[i - 1].ts < 30 * 60_000
      ) {
        runTrackCount += 1;
      } else {
        if (runTrackCount >= 3) {
          consecutiveRepeats.push({
            title: runTrack.title,
            artist: runTrack.artist,
            count: runTrackCount,
            day: runTrack.dayKey,
          });
        }
        runTrack = cur;
        runTrackCount = 1;
      }

      if (
        normalizeTextKey(cur.artist) === normalizeTextKey(runArtist.artist) &&
        cur.ts - music[i - 1].ts < 20 * 60_000
      ) {
        runArtistCount += 1;
        runArtistMs += cur.msPlayed;
      } else {
        if (runArtistCount >= 5) {
          artistMarathons.push({
            artist: runArtist.artist,
            count: runArtistCount,
            minutes: Math.round(runArtistMs / 60_000),
            day: runArtist.dayKey,
          });
        }
        runArtist = cur;
        runArtistCount = 1;
        runArtistMs = cur.msPlayed;
      }
    }
  }

  consecutiveRepeats.sort((a, b) => b.count - a.count);
  artistMarathons.sort((a, b) => b.count - a.count || b.minutes - a.minutes);

  // Day obsessions, biggest days, comebacks, explored artists, skips, night owl
  const trackDay = new Map<string, { title: string; artist: string; day: string; count: number }>();
  const dayTotals = new Map<string, { ms: number; plays: number }>();
  const artistTracks = new Map<string, { artist: string; tracks: Set<string>; plays: number }>();
  const trackStats = new Map<
    string,
    {
      title: string;
      artist: string;
      plays: number;
      total: number;
      skips: number;
      lastDay?: string;
      maxGap: number;
      returnedDay: string;
    }
  >();
  const nightTracks = new Map<string, { title: string; artist: string; plays: number; ms: number }>();

  const toDayEpoch = (dayKey: string) => {
    const [y, m, d] = dayKey.split('-').map(Number);
    return Math.floor(Date.UTC(y, m - 1, d) / 86_400_000);
  };

  for (const r of music) {
    const dt = dayTotals.get(r.dayKey) ?? { ms: 0, plays: 0 };
    dt.ms += r.msPlayed;
    if (r.isValidPlay) dt.plays += 1;
    dayTotals.set(r.dayKey, dt);

    const aKey = normalizeTextKey(r.artist);
    const aInfo = artistTracks.get(aKey) ?? {
      artist: r.artist,
      tracks: new Set<string>(),
      plays: 0,
    };
    if (r.isValidPlay) {
      aInfo.plays += 1;
      aInfo.tracks.add(r.title);
    }
    artistTracks.set(aKey, aInfo);

    const tKey = `${normalizeTextKey(r.title)}|||${aKey}`;
    const ts = trackStats.get(tKey) ?? {
      title: r.title,
      artist: r.artist,
      plays: 0,
      total: 0,
      skips: 0,
      maxGap: 0,
      returnedDay: r.dayKey,
    };
    ts.total += 1;
    if (r.isValidPlay) ts.plays += 1;
    if (r.isSkipped) ts.skips += 1;
    if (ts.lastDay) {
      const gap = toDayEpoch(r.dayKey) - toDayEpoch(ts.lastDay);
      if (gap > ts.maxGap) {
        ts.maxGap = gap;
        ts.returnedDay = r.dayKey;
      }
    }
    ts.lastDay = r.dayKey;
    trackStats.set(tKey, ts);

    if (r.isValidPlay) {
      const tdKey = `${tKey}|||${r.dayKey}`;
      const td = trackDay.get(tdKey) ?? {
        title: r.title,
        artist: r.artist,
        day: r.dayKey,
        count: 0,
      };
      td.count += 1;
      trackDay.set(tdKey, td);

      if (r.hour >= 0 && r.hour <= 5) {
        const nt = nightTracks.get(tKey) ?? {
          title: r.title,
          artist: r.artist,
          plays: 0,
          ms: 0,
        };
        nt.plays += 1;
        nt.ms += r.msPlayed;
        nightTracks.set(tKey, nt);
      }
    }
  }

  const dayObsessions = Array.from(trackDay.values())
    .filter((d) => d.count >= 3)
    .sort((a, b) => b.count - a.count)
    .slice(0, 8);

  const biggestDays = Array.from(dayTotals.entries())
    .map(([day, d]) => ({ day, minutes: Math.round(d.ms / 60_000), plays: d.plays }))
    .sort((a, b) => b.minutes - a.minutes)
    .slice(0, 8);

  const allTrackValues = Array.from(trackStats.values());
  const comebacks = allTrackValues
    .filter((t) => t.maxGap >= 90 && t.plays >= 4)
    .sort((a, b) => b.maxGap - a.maxGap)
    .slice(0, 8)
    .map((t) => ({
      title: t.title,
      artist: t.artist,
      gapDays: t.maxGap,
      returnedDay: t.returnedDay,
    }));

  const artistArr = Array.from(artistTracks.values());
  const mostExploredArtists = artistArr
    .sort((a, b) => b.tracks.size - a.tracks.size || b.plays - a.plays)
    .slice(0, 8)
    .map((a) => ({
      artist: a.artist,
      uniqueTracks: a.tracks.size,
      plays: a.plays,
    }));

  const oneTrackArtists = artistArr
    .filter((a) => a.tracks.size === 1 && a.plays >= 5)
    .sort((a, b) => b.plays - a.plays)
    .slice(0, 8)
    .map((a) => ({
      artist: a.artist,
      track: Array.from(a.tracks)[0],
      plays: a.plays,
    }));

  const onePlayTracksCount = allTrackValues.filter((t) => t.plays === 1).length;

  const alwaysSkipped = hasExtendedMetadata
    ? allTrackValues
        .filter((t) => t.total >= 3 && t.skips === t.total)
        .sort((a, b) => b.total - a.total)
        .slice(0, 8)
        .map((t) => ({ title: t.title, artist: t.artist, records: t.total }))
    : [];

  const neverSkipped = hasExtendedMetadata
    ? allTrackValues
        .filter((t) => t.plays >= 8 && t.skips === 0)
        .sort((a, b) => b.plays - a.plays)
        .slice(0, 8)
        .map((t) => ({ title: t.title, artist: t.artist, plays: t.plays }))
    : [];

  const nightOwlTracks = Array.from(nightTracks.values())
    .sort((a, b) => b.plays - a.plays || b.ms - a.ms)
    .slice(0, 8)
    .map((t) => ({
      title: t.title,
      artist: t.artist,
      plays: t.plays,
      minutes: Math.round(t.ms / 60_000),
    }));

  const earliestTracks = music.slice(0, 8).map((r) => ({
    title: r.title,
    artist: r.artist,
    date: r.dayKey,
  }));

  return {
    consecutiveRepeats: consecutiveRepeats.slice(0, 8),
    artistMarathons: artistMarathons.slice(0, 8),
    dayObsessions,
    biggestDays,
    comebacks,
    mostExploredArtists,
    oneTrackArtists,
    onePlayTracksCount,
    alwaysSkipped,
    neverSkipped,
    nightOwlTracks,
    earliestTracks,
  };
}

export function recordsToCsv(records: SpotifyPlayRecord[]): string {
  const esc = (v: unknown) => {
    const s = String(v ?? '');
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const header = [
    'fecha',
    'cancion',
    'artista',
    'album',
    'segundos',
    'plataforma',
    'pais',
    'motivo_fin',
    'saltada',
    'aleatorio',
    'uri',
  ].join(',');

  const lines = records.map((r) =>
    [
      r.isoDate,
      r.title,
      r.artist,
      r.album,
      Math.round(r.msPlayed / 1000),
      r.rawPlatform ?? r.deviceFamily ?? '',
      r.country ?? '',
      r.reasonEnd ?? '',
      r.isSkipped ? 'si' : 'no',
      r.shuffle === undefined ? '' : r.shuffle ? 'si' : 'no',
      r.uri ?? '',
    ]
      .map(esc)
      .join(','),
  );

  return [header, ...lines].join('\n');
}
