import type {
  SpotifyHistoryDataset,
  SpotifyLibraryTrack,
  SpotifyPlayRecord,
} from '../../types/spotify';
import { buildLocalDateFields, normalizeTextKey } from './importer';

export function generateDemoSpotifyDataset(): SpotifyHistoryDataset {
  const catalog: Array<{
    artist: string;
    album: string;
    tracks: string[];
    weight: number;
    preferredHours: number[];
    yearsActive: number[];
  }> = [
    {
      artist: 'Fred again..',
      album: 'Actual Life 3',
      tracks: [
        'Delilah (pull me out of this)',
        'adore u',
        'ten',
        'Danielle (smile on my face)',
        'Kammy (like i do)',
      ],
      weight: 22,
      preferredHours: [22, 23, 0, 1, 18],
      yearsActive: [0, 1, 2],
    },
    {
      artist: 'Daft Punk',
      album: 'Random Access Memories',
      tracks: [
        'Instant Crush (feat. Julian Casablancas)',
        'Get Lucky',
        'Veridis Quo',
        'Touch',
        'Giorgio by Moroder',
      ],
      weight: 18,
      preferredHours: [21, 22, 23, 0, 19],
      yearsActive: [0, 1, 2],
    },
    {
      artist: 'Rosalía',
      album: 'MOTOMAMI',
      tracks: ['DESPECHÁ', 'SAOKO', 'LA FAMA', 'CANDY', 'HENTAI'],
      weight: 15,
      preferredHours: [13, 17, 19, 21, 22],
      yearsActive: [0, 1, 2],
    },
    {
      artist: 'Tame Impala',
      album: 'Currents',
      tracks: [
        'The Less I Know The Better',
        'Borderline',
        'Let It Happen',
        'New Person, Same Old Mistakes',
      ],
      weight: 13,
      preferredHours: [20, 22, 23, 1, 2],
      yearsActive: [0, 1, 2],
    },
    {
      artist: 'C. Tangana',
      album: 'El Madrileño',
      tracks: [
        'Tú Me Dejaste De Querer',
        'Demasiadas Mujeres',
        'Ingobernable',
        'Ateo',
      ],
      weight: 11,
      preferredHours: [14, 18, 20, 23],
      yearsActive: [0, 1], // disappeared in latest year for loyalty insights!
    },
    {
      artist: 'Arctic Monkeys',
      album: 'AM',
      tracks: ['505', 'Do I Wanna Know?', 'R U Mine?', 'Why\'d You Only Call Me When You\'re High?'],
      weight: 9,
      preferredHours: [16, 21, 23, 0],
      yearsActive: [0, 1, 2],
    },
    {
      artist: 'Billie Eilish',
      album: 'HIT ME HARD AND SOFT',
      tracks: ['BIRDS OF A FEATHER', 'CHIHIRO', 'LUNCH', 'Happier Than Ever'],
      weight: 8,
      preferredHours: [22, 23, 0, 1],
      yearsActive: [1, 2],
    },
    {
      artist: 'Quevedo',
      album: 'DONDE QUIERO ESTAR',
      tracks: ['Columbia', 'Vista Al Mar', 'Playa Del Inglés'],
      weight: 7,
      preferredHours: [17, 18, 20, 22],
      yearsActive: [0, 1],
    },
    {
      artist: 'Bicep',
      album: 'Isles',
      tracks: ['Glue', 'Apricots', 'Atlas'],
      weight: 6,
      preferredHours: [23, 0, 1, 2],
      yearsActive: [0, 1, 2],
    },
    {
      artist: 'Nathy Peluso',
      album: 'GRASA',
      tracks: ['DELITO', 'MAFIOSA', 'APRENDER A AMAR'],
      weight: 5,
      preferredHours: [12, 18, 21],
      yearsActive: [1, 2],
    },
    {
      artist: 'The Blaze',
      album: 'JUNGLE',
      tracks: ['Territory', 'Heaven', 'Virile'],
      weight: 4,
      preferredHours: [23, 0, 1],
      yearsActive: [2],
    },
  ];

  const devices = [
    { raw: 'Android OS 14 API 34', family: 'Android', weight: 46 },
    { raw: 'Windows 11 (10.0.22631)', family: 'Windows', weight: 28 },
    { raw: 'web_player chrome', family: 'Web', weight: 14 },
    { raw: 'iOS 17.4 (iPhone15,2)', family: 'iOS', weight: 8 },
    { raw: 'Partner sonos_living_room', family: 'TV / Altavoz / Consola', weight: 4 },
  ];

  let seed = 42026;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  };

  const pickWeighted = <T extends { weight: number }>(items: T[]): T => {
    const total = items.reduce((s, i) => s + i.weight, 0);
    let r = rand() * total;
    for (const item of items) {
      r -= item.weight;
      if (r <= 0) return item;
    }
    return items[0];
  };

  const currentYear = new Date().getFullYear();
  const years = [currentYear - 2, currentYear - 1, currentYear];
  const monthBoosts = [0.75, 0.85, 0.95, 0.9, 1.05, 1.2, 1.35, 1.15, 1.0, 1.25, 1.1, 0.95];

  const records: SpotifyPlayRecord[] = [];
  let seq = 0;

  const makeTrackUri = (artist: string, track: string) => {
    const hash = Math.abs(
      Array.from(`${artist}:${track}`).reduce(
        (acc, ch) => (acc * 31 + ch.charCodeAt(0)) | 0,
        7,
      ),
    )
      .toString(36)
      .padStart(10, '0');
    return `spotify:track:demo${hash}`;
  };

  years.forEach((yr, yearIdx) => {
    const maxMonth = yearIdx === 2 ? Math.min(11, new Date().getMonth()) : 11;
    for (let month = 0; month <= maxMonth; month++) {
      const baseSessions = Math.round(45 * monthBoosts[month]);
      for (let s = 0; s < baseSessions; s++) {
        const day = 1 + Math.floor(rand() * 28);
        const startHour =
          rand() < 0.55
            ? [22, 23, 0, 1, 18, 19][Math.floor(rand() * 6)]
            : Math.floor(rand() * 24);
        let curTs = new Date(yr, month, day, startHour, Math.floor(rand() * 50)).getTime();

        const sessionLen = 2 + Math.floor(rand() * 6);
        const country = month === 7 && s % 3 === 0 ? 'PT' : 'ES';
        const dev = pickWeighted(devices);

        for (let k = 0; k < sessionLen; k++) {
          const activeCatalog = catalog.filter((c) =>
            c.yearsActive.includes(yearIdx),
          );
          const artistEntry = pickWeighted(activeCatalog);
          const trackIdx =
            rand() < 0.42
              ? 0
              : Math.floor(rand() * artistEntry.tracks.length);
          const trackName = artistEntry.tracks[trackIdx];

          const isSkipped = rand() < 0.14;
          const msPlayed = isSkipped
            ? Math.round((4 + rand() * 22) * 1000)
            : Math.round((110 + rand() * 145) * 1000);

          const dt = new Date(curTs);
          const fields = buildLocalDateFields(dt);
          const uri = makeTrackUri(artistEntry.artist, trackName);
          const shuffle = rand() < 0.48;
          const offline = dev.family === 'Android' && rand() < 0.12;
          const incognito = rand() < 0.03;

          records.push({
            id: `${fields.ts}|track|${uri}|${seq++}`,
            ...fields,
            msPlayed,
            contentType: 'track',
            title: trackName,
            artist: artistEntry.artist,
            album: artistEntry.album,
            uri,
            isLocalKey: false,
            isValidPlay: msPlayed >= 30_000,
            isSkipped,
            explicitSkipped: isSkipped,
            deviceFamily: dev.family,
            rawPlatform: dev.raw,
            country,
            reasonStart: k === 0 ? 'clickrow' : 'trackdone',
            reasonEnd: isSkipped ? 'fwdbtn' : 'trackdone',
            shuffle,
            offline,
            incognito,
            sourceKind: 'extended',
            sourceFile: `Streaming_History_Audio_${yr}_0.json (Demo)`,
          });

          curTs += msPlayed + 1500;
        }
      }
    }

    // Add realistic podcast & audiobook entries
    const podcasts = [
      { show: 'The Wild Project', ep: `#245 - Charla nocturna ${yr}` },
      { show: 'Nadie Sabe Nada', ep: `Temporada ${yr - 2013} Ep. 12` },
      { show: 'El Hilo', ep: 'Especial música y algoritmo' },
    ];
    for (let p = 0; p < 16; p++) {
      const pod = podcasts[p % podcasts.length];
      const dt = new Date(yr, p % 11, 5 + p, 9, 15);
      const fields = buildLocalDateFields(dt);
      const msPlayed = Math.round((1200 + rand() * 2100) * 1000);
      const uri = `spotify:episode:demo${yr}${p}`;
      records.push({
        id: `${fields.ts}|episode|${uri}|${seq++}`,
        ...fields,
        msPlayed,
        contentType: 'episode',
        title: pod.ep,
        artist: pod.show,
        album: pod.show,
        uri,
        isLocalKey: false,
        isValidPlay: true,
        isSkipped: false,
        deviceFamily: 'Android',
        rawPlatform: 'Android OS 14 API 34',
        country: 'ES',
        reasonStart: 'clickrow',
        reasonEnd: 'trackdone',
        shuffle: false,
        offline: true,
        incognito: false,
        sourceKind: 'extended',
        sourceFile: `Streaming_History_Audio_${yr}_0.json (Demo)`,
      });
    }
  });

  // Add an audiobook sample in the latest year
  const abDate = new Date(currentYear - 1, 10, 12, 22, 30);
  const abFields = buildLocalDateFields(abDate);
  records.push({
    id: `${abFields.ts}|audiobook|spotify:audiobook:demo1`,
    ...abFields,
    msPlayed: 2_640_000,
    contentType: 'audiobook',
    title: 'Capítulo 1: El sonido del futuro',
    artist: 'Cómo funciona la música (David Byrne)',
    album: 'Cómo funciona la música (David Byrne)',
    uri: 'spotify:audiobook:demo1',
    isLocalKey: false,
    isValidPlay: true,
    isSkipped: false,
    deviceFamily: 'iOS',
    rawPlatform: 'iOS 17.4',
    country: 'ES',
    reasonStart: 'clickrow',
    reasonEnd: 'endplay',
    shuffle: false,
    offline: false,
    incognito: false,
    sourceKind: 'extended',
    sourceFile: `Streaming_History_Audio_${currentYear - 1}_0.json (Demo)`,
  });

  records.sort((a, b) => a.ts - b.ts);

  const likedTracks: SpotifyLibraryTrack[] = [
    {
      artist: 'Fred again..',
      album: 'Actual Life 3',
      track: 'Delilah (pull me out of this)',
      uri: makeTrackUri('Fred again..', 'Delilah (pull me out of this)'),
    },
    {
      artist: 'Daft Punk',
      album: 'Random Access Memories',
      track: 'Instant Crush (feat. Julian Casablancas)',
      uri: makeTrackUri('Daft Punk', 'Instant Crush (feat. Julian Casablancas)'),
    },
    {
      artist: 'Tame Impala',
      album: 'Currents',
      track: 'Let It Happen',
      uri: makeTrackUri('Tame Impala', 'Let It Happen'),
    },
    {
      artist: 'Rosalía',
      album: 'MOTOMAMI',
      track: 'CANDY',
      uri: makeTrackUri('Rosalía', 'CANDY'),
    },
    {
      artist: 'Bonobo',
      album: 'Migration',
      track: 'Kerala',
      uri: makeTrackUri('Bonobo', 'Kerala'),
    },
    {
      artist: 'Four Tet',
      album: 'Three',
      track: 'Loved',
      uri: makeTrackUri('Four Tet', 'Loved'),
    },
  ];

  // Ensure exact key matches exist for demo comparison
  void normalizeTextKey;

  return {
    platformId: 'spotify',
    isDemo: true,
    updatedAt: new Date().toISOString(),
    packageTypes: ['extended', 'basic'],
    sourceFileNames: [
      `Streaming_History_Audio_${currentYear - 2}_0.json (Demo)`,
      `Streaming_History_Audio_${currentYear - 1}_0.json (Demo)`,
      'SearchQueries.json (Demo)',
      'YourLibrary.json (Demo)',
      'Playlist1.json (Demo)',
    ],
    hasExtendedMetadata: true,
    records,
    extras: {
      searchTotal: 342,
      searchFirstDate: `${currentYear - 2}-02-14`,
      searchPlatforms: [
        { platform: 'Android', count: 214 },
        { platform: 'Windows', count: 89 },
        { platform: 'Web', count: 39 },
      ],
      topSearches: [
        { query: 'fred again delilah', count: 24, platforms: ['Android', 'Windows'] },
        { query: 'daft punk veridis quo', count: 19, platforms: ['Android'] },
        { query: 'tame impala borderline', count: 15, platforms: ['Windows'] },
        { query: 'rosalia motomami', count: 14, platforms: ['Android'] },
        { query: 'bicep glue', count: 12, platforms: ['Android', 'Web'] },
        { query: 'late night electronic', count: 11, platforms: ['Windows'] },
        { query: 'c tangana ateo', count: 9, platforms: ['Android'] },
        { query: 'arctic monkeys 505', count: 8, platforms: ['Web'] },
        { query: 'the wild project', count: 7, platforms: ['Android'] },
        { query: 'billie eilish chihiro', count: 6, platforms: ['Android'] },
        { query: 'four tet loved', count: 5, platforms: ['Windows'] },
        { query: 'study beats ambient', count: 5, platforms: ['Web'] },
      ],
      account: {
        creationTime: `${currentYear - 6}-05-19`,
        followersCount: 18,
        followingCount: 42,
        wrappedYears: [currentYear - 3, currentYear - 2, currentYear - 1],
      },
      playlists: {
        totalPlaylists: 14,
        totalTracks: 486,
        totalFollowers: 29,
        lastModified: `${currentYear}-01-15`,
        largestPlaylists: [
          { name: 'Madrugadas Electrónicas', trackCount: 142, followers: 12, lastModified: `${currentYear}-01-15` },
          { name: 'Roadtrip Clásicos', trackCount: 98, followers: 7, lastModified: `${currentYear - 1}-11-04` },
          { name: 'Focus & Synths', trackCount: 74, followers: 5, lastModified: `${currentYear - 1}-09-20` },
          { name: 'Verano 24/7', trackCount: 56, followers: 3, lastModified: `${currentYear - 1}-07-12` },
        ],
        topArtistsInPlaylists: [
          { artist: 'Fred again..', count: 28 },
          { artist: 'Daft Punk', count: 24 },
          { artist: 'Tame Impala', count: 19 },
          { artist: 'Rosalía', count: 16 },
          { artist: 'Bicep', count: 12 },
        ],
      },
      library: {
        tracksCount: 312,
        albumsCount: 47,
        artistsCount: 68,
        showsCount: 9,
        episodesCount: 23,
        bannedTracksCount: 3,
        bannedArtistsCount: 1,
        likedTracks,
        bannedArtists: ['Artista Silenciado Demo'],
        bannedTracks: [{ artist: 'Artista Demo', track: 'Canción Oculta' }],
      },
      inferences: [
        'Music_Electronic_Dance',
        'Tech_Early_Adopters',
        'Podcast_Listeners_Culture',
        'Night_Owl_Streaming',
        'Live_Concerts_Festivals',
      ],
      marqueeSegments: [
        { artist: 'Fred again..', segment: 'Super Listeners' },
        { artist: 'Daft Punk', segment: 'Moderate Listeners' },
        { artist: 'Rosalía', segment: 'Light Listeners' },
        { artist: 'Billie Eilish', segment: 'Previously Active Listeners' },
      ],
      ignoredPiiNotice: true,
    },
    importStats: {
      filesScanned: 5,
      validRecordsImported: records.length,
      discardedRecords: 0,
      deduplicatedBasicOverlap: 0,
      duplicatesMerged: 0,
    },
  };
}
