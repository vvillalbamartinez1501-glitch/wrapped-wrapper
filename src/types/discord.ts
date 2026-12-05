export type DiscordChannelKind = 'server' | 'dm' | 'group-dm' | 'unknown';

export interface DiscordMessage {
  id: string;
  timestamp: number;
  channelId: string;
  channelName: string;
  channelKind: DiscordChannelKind;
  serverName?: string;
  authorName?: string;
  channelParticipants: string[];
  content: string;
  attachmentCount: number;
  reactionCount: number;
  reactionEmojis: Array<{ name: string; count: number }>;
}

export interface DiscordChannel {
  id: string;
  name: string;
  kind: DiscordChannelKind;
  serverName?: string;
  messageCount: number;
  firstMessageAt: number;
  lastMessageAt: number;
  participants: string[];
}

export interface DiscordArchiveFile {
  name: string;
  category: string;
}

export interface DiscordHistoryDataset {
  isDemo: boolean;
  sourceFileNames: string[];
  messages: DiscordMessage[];
  channels: DiscordChannel[];
  profile: Array<{ label: string; value: string }>;
  archiveFiles: DiscordArchiveFile[];
  unsupportedFiles: number;
}
