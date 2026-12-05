import JSZip from 'jszip';
import type {
  DiscordArchiveFile,
  DiscordChannel,
  DiscordChannelKind,
  DiscordHistoryDataset,
  DiscordMessage,
} from '../types/discord';
import type { WrappedReport } from '../types/platform';
import type { ParseProgressCallback, PlatformParser } from './types';

type JsonRecord = Record<string, unknown>;

interface ChannelMetadata {
  id: string;
  name: string;
  kind: DiscordChannelKind;
  serverName?: string;
  participants: string[];
}

function isRecord(value: unknown): value is JsonRecord {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function firstValue(record: JsonRecord, keys: string[]): unknown {
  for (const key of keys) {
    if (record[key] !== undefined && record[key] !== null) return record[key];
  }
  return undefined;
}

function readString(value: unknown): string | undefined {
  if (typeof value === 'string' && value.trim()) return value.trim();
  if (typeof value === 'number' && Number.isFinite(value)) return String(value);
  return undefined;
}

function readTimestamp(value: unknown): number | undefined {
  if (typeof value === 'number' && Number.isFinite(value)) {
    const timestamp = value < 1e12 ? value * 1000 : value;
    return Number.isFinite(new Date(timestamp).getTime())
      ? timestamp
      : undefined;
  }
  if (typeof value !== 'string' || !value.trim()) return undefined;
  const numeric = Number(value);
  if (Number.isFinite(numeric)) return readTimestamp(numeric);
  const timestamp = new Date(value).getTime();
  return Number.isFinite(timestamp) ? timestamp : undefined;
}

function categoryForPath(path: string): string {
  const lower = path.toLowerCase();
  if (/(^|\/)messages\//.test(lower)) return 'Mensajes';
  if (/(^|\/)account\//.test(lower)) return 'Cuenta';
  if (/(^|\/)activity\//.test(lower)) return 'Actividad';
  if (/(^|\/)servers\//.test(lower)) return 'Servidores';
  if (/(^|\/)friends\//.test(lower)) return 'Amistades';
  if (/(^|\/)applications\//.test(lower)) return 'Aplicaciones';
  if (/(^|\/)payments\//.test(lower)) return 'Pagos';
  return 'Otros datos';
}

function getChannelKind(
  record: JsonRecord,
  path: string,
): DiscordChannelKind {
  const rawType = firstValue(record, ['type', 'channel_type', 'channelType']);
  const type = typeof rawType === 'number' ? rawType : Number(rawType);
  const typeName = typeof rawType === 'string' ? rawType.toLowerCase() : '';
  if (type === 1) return 'dm';
  if (type === 3) return 'group-dm';
  if (typeName.includes('group') && typeName.includes('dm')) return 'group-dm';
  if (typeName === 'dm' || typeName.includes('direct')) return 'dm';
  if (
    firstValue(record, ['guild_id', 'guildId', 'server_id', 'serverId']) ||
    (Number.isFinite(type) && type === 0) ||
    typeName.includes('guild') ||
    typeName.includes('server') ||
    path.toLowerCase().includes('/servers/')
  ) {
    return 'server';
  }
  if (Number.isFinite(type) && (type === 1 || type === 3)) {
    return type === 1 ? 'dm' : 'group-dm';
  }
  return 'unknown';
}

function participantNames(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((item) => {
    if (typeof item === 'string') return [item];
    if (!isRecord(item)) return [];
    const name = readString(
      firstValue(item, ['username', 'global_name', 'name', 'display_name']),
    );
    return name ? [name] : [];
  });
}

function getReactionDetails(
  value: unknown,
): { count: number; emojis: Array<{ name: string; count: number }> } {
  if (!Array.isArray(value)) return { count: 0, emojis: [] };
  let count = 0;
  const emojis = new Map<string, number>();
  for (const reaction of value) {
    if (!isRecord(reaction)) {
      count += 1;
      continue;
    }
    const rawCount = firstValue(reaction, ['count', 'Count']);
    count += typeof rawCount === 'number' && Number.isFinite(rawCount)
      ? rawCount
      : 1;
    const emoji = firstValue(reaction, ['emoji', 'Emoji', 'name']);
    const emojiName = isRecord(emoji)
      ? readString(firstValue(emoji, ['name', 'Name']))
      : readString(emoji);
    if (emojiName) {
      emojis.set(emojiName, (emojis.get(emojiName) ?? 0) +
        (typeof rawCount === 'number' && Number.isFinite(rawCount) ? rawCount : 1));
    }
  }
  return {
    count,
    emojis: [...emojis].map(([name, reactionCount]) => ({
      name,
      count: reactionCount,
    })),
  };
}

function channelIdFromPath(path: string): string {
  const segments = path.split('/');
  const messagesIndex = segments.findIndex(
    (segment) => segment.toLowerCase() === 'messages',
  );
  const leaf = segments[segments.length - 1]?.replace(/\.json$/i, '') ?? path;
  return messagesIndex >= 0
    ? segments[messagesIndex + 1]?.replace(/\.json$/i, '') ?? leaf
    : leaf;
}

function readChannelMetadata(value: unknown, fallbackId: string): ChannelMetadata {
  const record = isRecord(value) ? value : {};
  const guildId = readString(
    firstValue(record, ['guild_id', 'guildId', 'server_id', 'serverId']),
  );
  const participants = participantNames(
    firstValue(record, ['recipients', 'participants', 'users']),
  );
  const detectedKind = getChannelKind(record, '');
  return {
    id: readString(firstValue(record, ['id', 'channel_id', 'channelId'])) ??
      fallbackId,
    name:
      readString(value) ??
      readString(
        firstValue(record, ['name', 'channel_name', 'channelName', 'recipient']),
      ) ?? fallbackId,
    kind:
      detectedKind === 'unknown' && participants.length > 0
        ? participants.length > 1
          ? 'group-dm'
          : 'dm'
        : detectedKind,
    serverName: readString(
      firstValue(record, ['guild_name', 'guildName', 'server_name', 'serverName']),
    ) ?? (guildId ? `Servidor ${guildId}` : undefined),
    participants,
  };
}

function extractMessages(
  value: unknown,
  path: string,
  metadata: Map<string, ChannelMetadata>,
): DiscordMessage[] {
  const channelId = channelIdFromPath(path);
  const channelMetadata =
    metadata.get(channelId) ??
    readChannelMetadata(undefined, channelId);
  const messages: DiscordMessage[] = [];

  const visit = (item: unknown) => {
    if (Array.isArray(item)) {
      item.forEach(visit);
      return;
    }
    if (!isRecord(item)) return;

    const rawTimestamp = firstValue(item, [
      'Timestamp',
      'timestamp',
      'created_at',
      'createdAt',
      'sent_at',
      'date',
    ]);
    const rawContent = firstValue(item, [
      'Contents',
      'content',
      'contents',
      'text',
      'message',
    ]);
    const timestamp = readTimestamp(rawTimestamp);
    if (timestamp !== undefined && (typeof rawContent === 'string' || rawContent == null)) {
      const messageId =
        readString(firstValue(item, ['ID', 'id', 'message_id', 'messageId'])) ??
        `${channelId}:${timestamp}:${messages.length}`;
      const author = firstValue(item, ['author', 'author_name', 'authorName']);
      const authorName =
        typeof author === 'string'
          ? author
          : isRecord(author)
            ? readString(firstValue(author, ['username', 'name', 'global_name']))
            : undefined;
      const attachments = firstValue(item, ['Attachments', 'attachments']);
      const reactions = firstValue(item, ['Reactions', 'reactions']);
      const reactionDetails = getReactionDetails(reactions);
      messages.push({
        id: messageId,
        timestamp,
        channelId,
        channelName: channelMetadata.name,
        channelKind: channelMetadata.kind,
        serverName: channelMetadata.serverName,
        authorName,
        channelParticipants: channelMetadata.participants,
        content: typeof rawContent === 'string' ? rawContent : '',
        attachmentCount: Array.isArray(attachments) ? attachments.length : 0,
        reactionCount: reactionDetails.count,
        reactionEmojis: reactionDetails.emojis,
      });
      return;
    }

    Object.values(item).forEach(visit);
  };

  visit(value);
  return messages;
}

function readProfile(value: unknown): Array<{ label: string; value: string }> {
  if (!isRecord(value)) return [];
  const fields: Array<[string, string[]]> = [
    ['Nombre de usuario', ['username', 'global_name', 'name']],
    ['Nombre visible', ['global_name', 'display_name']],
    ['ID de usuario', ['id', 'user_id', 'userId']],
    ['Fecha de creación', ['created_at', 'createdAt', 'creation_date']],
  ];
  return fields.flatMap(([label, keys]) => {
    const result = readString(firstValue(value, keys));
    return result ? [{ label, value: result }] : [];
  });
}

function collectChannelMetadata(
  parsedFiles: Array<{ name: string; data: unknown }>,
): Map<string, ChannelMetadata> {
  const metadata = new Map<string, ChannelMetadata>();
  for (const file of parsedFiles) {
    if (!/(^|\/)messages\/index\.json$/i.test(file.name)) continue;
    if (Array.isArray(file.data)) {
      file.data.forEach((value, index) => {
        const channel = readChannelMetadata(value, String(index));
        metadata.set(channel.id, channel);
      });
    } else if (isRecord(file.data)) {
      for (const [id, value] of Object.entries(file.data)) {
        const channel = readChannelMetadata(value, id);
        metadata.set(channel.id, channel);
      }
    }
  }
  return metadata;
}

function buildChannels(messages: DiscordMessage[]): DiscordChannel[] {
  const channels = new Map<string, DiscordChannel>();
  for (const message of messages) {
    const existing = channels.get(message.channelId);
    if (existing) {
      existing.messageCount += 1;
      existing.firstMessageAt = Math.min(existing.firstMessageAt, message.timestamp);
      existing.lastMessageAt = Math.max(existing.lastMessageAt, message.timestamp);
      for (const participant of message.channelParticipants) {
        if (!existing.participants.includes(participant)) {
          existing.participants.push(participant);
        }
      }
      continue;
    }
    channels.set(message.channelId, {
      id: message.channelId,
      name: message.channelName,
      kind: message.channelKind,
      serverName: message.serverName,
      messageCount: 1,
      firstMessageAt: message.timestamp,
      lastMessageAt: message.timestamp,
      participants: [...message.channelParticipants],
    });
  }
  return [...channels.values()].sort((a, b) => b.messageCount - a.messageCount);
}

function buildReport(dataset: DiscordHistoryDataset): WrappedReport {
  let firstTimestamp = Number.POSITIVE_INFINITY;
  let lastTimestamp = Number.NEGATIVE_INFINITY;
  const years = [...new Set(dataset.messages.map((message) =>
    new Date(message.timestamp).getFullYear(),
  ))].sort((a, b) => a - b);
  const topChannels = dataset.channels.slice(0, 5).map((channel) => ({
    name: channel.name,
    subtitle: channel.serverName ?? channel.kind,
    value: channel.messageCount,
    formattedValue: `${channel.messageCount.toLocaleString('es-ES')} mensajes`,
    percentage: dataset.messages.length
      ? (channel.messageCount / dataset.messages.length) * 100
      : 0,
    count: channel.messageCount,
  }));
  const yearCounts = new Map<number, number>();
  const hourCounts = new Array<number>(24).fill(0);
  const monthCounts = new Map<string, number>();
  for (const message of dataset.messages) {
    firstTimestamp = Math.min(firstTimestamp, message.timestamp);
    lastTimestamp = Math.max(lastTimestamp, message.timestamp);
    const date = new Date(message.timestamp);
    yearCounts.set(date.getFullYear(), (yearCounts.get(date.getFullYear()) ?? 0) + 1);
    hourCounts[date.getHours()] += 1;
    const monthKey = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
    monthCounts.set(monthKey, (monthCounts.get(monthKey) ?? 0) + 1);
  }
  const firstDate = Number.isFinite(firstTimestamp) ? new Date(firstTimestamp) : null;
  const lastDate = Number.isFinite(lastTimestamp) ? new Date(lastTimestamp) : null;
  const peakHour = hourCounts.indexOf(Math.max(...hourCounts));
  const sortedMonths = [...monthCounts.entries()].sort(([a], [b]) => a.localeCompare(b));

  return {
    platformId: 'discord',
    platformName: 'Discord',
    isDemo: dataset.isDemo,
    generatedAt: new Date().toISOString(),
    dateRangeLabel:
      firstDate && lastDate
        ? `${firstDate.toLocaleDateString('es-ES')} – ${lastDate.toLocaleDateString('es-ES')}`
        : 'Sin mensajes con fecha',
    totalEventsAnalyzed: dataset.messages.length,
    sourceFileNames: dataset.sourceFileNames,
    headlineTitle: 'Tu vida en Discord',
    headlineSubtitle: `${dataset.messages.length.toLocaleString('es-ES')} mensajes analizados`,
    personaBadge: 'Conector de conversaciones',
    personaDescription: 'Tu actividad de Discord, resumida a partir de los datos incluidos en el paquete.',
    metrics: [
      { id: 'messages', label: 'Mensajes', value: dataset.messages.length.toLocaleString('es-ES'), accent: true },
      { id: 'channels', label: 'Canales con actividad', value: dataset.channels.length.toLocaleString('es-ES') },
      { id: 'servers', label: 'Servidores', value: new Set(dataset.channels.filter((channel) => channel.kind === 'server').map((channel) => channel.serverName ?? channel.id)).size.toLocaleString('es-ES') },
      { id: 'years', label: 'Años analizados', value: years.length.toLocaleString('es-ES') },
    ],
    topPrimary: topChannels,
    topPrimaryLabel: 'Canales más activos',
    topSecondary: years.map((year) => ({
      name: String(year),
      value: yearCounts.get(year) ?? 0,
      formattedValue: `${(yearCounts.get(year) ?? 0).toLocaleString('es-ES')} mensajes`,
      percentage: dataset.messages.length
        ? ((yearCounts.get(year) ?? 0) / dataset.messages.length) * 100
        : 0,
    })),
    topSecondaryLabel: 'Mensajes por año',
    hourlyActivity: hourCounts.map((value, hour) => ({
      hour,
      label: `${String(hour).padStart(2, '0')}:00`,
      value,
    })),
    peakHour,
    peakHourLabel: `${String(peakHour).padStart(2, '0')}:00`,
    monthlyActivity: sortedMonths.map(([monthKey, value]) => ({
      monthKey,
      label: monthKey,
      value,
    })),
    monthlyMetricLabel: 'Mensajes',
    weekdayActivity: [],
    slides: [],
  };
}

async function parseDiscordFiles(
  files: File[],
  onProgress?: ParseProgressCallback,
): Promise<DiscordHistoryDataset> {
  const parsedFiles: Array<{ name: string; data: unknown }> = [];
  const archiveFiles: DiscordArchiveFile[] = [];
  const sourceFileNames = files.map((file) => file.name);
  let unsupportedFiles = 0;

  for (const file of files) {
    if (file.name.toLowerCase().endsWith('.zip')) {
      const zip = await JSZip.loadAsync(await file.arrayBuffer());
      const entries = Object.values(zip.files).filter((entry) => !entry.dir);
      for (let index = 0; index < entries.length; index += 1) {
        const entry = entries[index];
        const lowerName = entry.name.toLowerCase();
        archiveFiles.push({ name: entry.name, category: categoryForPath(entry.name) });
        if (!lowerName.endsWith('.json')) {
          unsupportedFiles += 1;
          continue;
        }
        onProgress?.(
          Math.min(70, 10 + Math.round((index / Math.max(entries.length, 1)) * 60)),
          `Leyendo ${entry.name.split('/').pop() ?? entry.name}...`,
        );
        const content = await entry.async('string');
        try {
          parsedFiles.push({ name: entry.name, data: JSON.parse(content) as unknown });
        } catch (error) {
          if (/(^|\/)messages\//i.test(lowerName)) {
            throw new Error(`No se pudo interpretar el archivo de mensajes ${entry.name}.`);
          }
          unsupportedFiles += 1;
        }
      }
    } else if (file.name.toLowerCase().endsWith('.json')) {
      archiveFiles.push({ name: file.name, category: categoryForPath(file.name) });
      try {
        parsedFiles.push({ name: file.name, data: JSON.parse(await file.text()) as unknown });
      } catch {
        throw new Error(`El archivo ${file.name} no contiene JSON válido.`);
      }
    } else {
      unsupportedFiles += 1;
    }
  }

  onProgress?.(74, 'Relacionando mensajes con canales y servidores...');
  const metadata = collectChannelMetadata(parsedFiles);
  const messages: DiscordMessage[] = [];
  for (const file of parsedFiles) {
    const lowerName = file.name.toLowerCase();
    const isMessageFile = /(^|\/)messages\/.+\.json$/i.test(lowerName);
    const isStandaloneJson = !file.name.includes('/');
    if (
      (!isMessageFile && !isStandaloneJson) ||
      /(^|\/)(messages\/)?index\.json$/i.test(lowerName)
    ) continue;
    messages.push(...extractMessages(file.data, file.name, metadata));
  }

  const uniqueMessages = new Map<string, DiscordMessage>();
  for (const message of messages) uniqueMessages.set(message.id, message);
  const normalizedMessages = [...uniqueMessages.values()].sort(
    (a, b) => a.timestamp - b.timestamp,
  );
  const profileFile = parsedFiles.find((file) =>
    /(^|\/)(account\/)?(user|userdata|profile)\.json$/i.test(file.name),
  );

  onProgress?.(90, 'Calculando actividad y organizando el archivo...');
  const dataset: DiscordHistoryDataset = {
    isDemo: false,
    sourceFileNames,
    messages: normalizedMessages,
    channels: buildChannels(normalizedMessages),
    profile: readProfile(profileFile?.data),
    archiveFiles,
    unsupportedFiles,
  };
  if (!dataset.messages.length) {
    throw new Error(
      'No encontramos mensajes analizables. Comprueba que has seleccionado el ZIP de datos de Discord completo.',
    );
  }
  return dataset;
}

export const discordParser: PlatformParser = {
  platformId: 'discord',

  async parseFiles(files, onProgress): Promise<WrappedReport> {
    onProgress?.(5, 'Abriendo el paquete de datos de Discord en memoria...');
    const dataset = await parseDiscordFiles(files, onProgress);
    onProgress?.(92, 'Preparando el panel de actividad...');
    const report = buildReport(dataset);
    report.discordDataset = dataset;
    onProgress?.(100, '¡Tus datos de Discord están listos!');
    return report;
  },

  async generateDemoReport(onProgress): Promise<WrappedReport> {
    onProgress?.(20, 'Creando una muestra de conversaciones...');
    const now = Date.now();
    const names = ['#general', '#memes', 'Alex', 'Grupo de amigos'];
    const messages: DiscordMessage[] = Array.from({ length: 240 }, (_, index) => {
      const timestamp = now - (240 - index) * 3_600_000;
      const channelIndex = index % names.length;
      const channelKind: DiscordChannelKind = channelIndex < 2 ? 'server' : channelIndex === 2 ? 'dm' : 'group-dm';
      return {
        id: `demo-${index}`,
        timestamp,
        channelId: `demo-channel-${channelIndex}`,
        channelName: names[channelIndex],
        channelKind,
        serverName: channelKind === 'server' ? 'Servidor de ejemplo' : undefined,
        authorName: 'Tú',
        channelParticipants: channelKind === 'dm' ? ['Alex'] : channelKind === 'group-dm' ? ['Alex', 'Sam'] : [],
        content: ['¡Qué tal!', 'Nos vemos luego 👋', 'Buen plan', '😂'][index % 4],
        attachmentCount: index % 17 === 0 ? 1 : 0,
        reactionCount: index % 9 === 0 ? 1 : 0,
        reactionEmojis: index % 9 === 0 ? [{ name: '😂', count: 1 }] : [],
      };
    });
    const dataset: DiscordHistoryDataset = {
      isDemo: true,
      sourceFileNames: ['discord-demo.zip'],
      messages,
      channels: buildChannels(messages),
      profile: [{ label: 'Nombre de usuario', value: 'Demo' }],
      archiveFiles: [
        { name: 'messages/index.json', category: 'Mensajes' },
        { name: 'account/user.json', category: 'Cuenta' },
      ],
      unsupportedFiles: 0,
    };
    onProgress?.(75, 'Calculando mensajes, canales y actividad...');
    await new Promise((resolve) => setTimeout(resolve, 120));
    const report = buildReport(dataset);
    report.discordDataset = dataset;
    onProgress?.(100, '¡Demo de Discord lista!');
    return report;
  },
};
