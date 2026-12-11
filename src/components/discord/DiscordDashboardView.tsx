import {
  BarChart3,
  CalendarDays,
  Download,
  FileArchive,
  Gamepad2,
  Heart,
  MessageCircle,
  Mic,
  Search,
  Server,
  ShieldCheck,
  Sparkles,
  Star,
  Trophy,
  Users,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { PlatformConfig } from '../../types/platform';
import type {
  DiscordChannel,
  DiscordChannelKind,
  DiscordHistoryDataset,
  DiscordMessage,
} from '../../types/discord';
import { PlatformIcon } from '../PlatformIcon';

type DashboardTab = 'overview' | 'channels' | 'messages' | 'archive';
type ChannelFilter = 'all' | DiscordChannelKind;
type ChannelSort = 'messages' | 'recent' | 'name';
type MessageSort = 'newest' | 'oldest' | 'channel';

interface DiscordDashboardViewProps {
  dataset: DiscordHistoryDataset;
  platform: PlatformConfig;
  onGoHome: () => void;
  onUploadAnother: () => void;
  onReplayStories: () => void;
}

const CHANNEL_LABELS: Record<DiscordChannelKind, string> = {
  server: 'Servidor',
  dm: 'Chat personal',
  'group-dm': 'Grupo privado',
  unknown: 'Sin clasificar',
};

function formatDate(timestamp: number): string {
  return new Date(timestamp).toLocaleString('es-ES', {
    dateStyle: 'medium',
    timeStyle: 'short',
  });
}

function channelLabel(channel: DiscordChannel): string {
  if (channel.kind === 'server' && channel.serverName) {
    const channelName = channel.name.startsWith('#')
      ? channel.name
      : `#${channel.name}`;
    return `${channel.serverName} / ${channelName}`;
  }
  return channel.name;
}

function messageChannelLabel(message: DiscordMessage): string {
  if (message.channelKind !== 'server' || !message.serverName) {
    return message.channelName;
  }
  const channelName = message.channelName.startsWith('#')
    ? message.channelName
    : `#${message.channelName}`;
  return `${message.serverName} / ${channelName}`;
}

function makeCsv(messages: DiscordMessage[]): string {
  const rows = [
    ['fecha', 'tipo', 'servidor', 'canal', 'autor', 'mensaje', 'adjuntos', 'reacciones'],
    ...messages.map((message) => [
      new Date(message.timestamp).toISOString(),
      CHANNEL_LABELS[message.channelKind],
      message.serverName ?? '',
      message.channelName,
      message.authorName ?? '',
      message.content,
      String(message.attachmentCount),
      String(message.reactionCount),
    ]),
  ];
  return rows
    .map((row) =>
      row.map((field) => `"${field.replace(/"/g, '""')}"`).join(','),
    )
    .join('\r\n');
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

export function DiscordDashboardView({
  dataset,
  platform,
  onGoHome,
  onUploadAnother,
  onReplayStories,
}: DiscordDashboardViewProps) {
  const [activeTab, setActiveTab] = useState<DashboardTab>('overview');
  const [yearFilter, setYearFilter] = useState('all');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [channelFilter, setChannelFilter] = useState<ChannelFilter>('all');
  const [channelSort, setChannelSort] = useState<ChannelSort>('messages');
  const [messageSort, setMessageSort] = useState<MessageSort>('newest');
  const [messageSearch, setMessageSearch] = useState('');
  const [visibleMessageCount, setVisibleMessageCount] = useState(100);
  const [favoriteEmojis, setFavoriteEmojis] = useState<string[]>([]);

  const years = useMemo(
    () =>
      [...new Set(dataset.messages.map((message) =>
        new Date(message.timestamp).getFullYear(),
      ))].sort((a, b) => b - a),
    [dataset.messages],
  );
  const selectedMessages = useMemo(() => {
    const from = fromDate ? new Date(`${fromDate}T00:00:00`).getTime() : undefined;
    const to = toDate ? new Date(`${toDate}T23:59:59.999`).getTime() : undefined;
    return dataset.messages.filter((message) => {
      const date = new Date(message.timestamp);
      if (yearFilter !== 'all' && date.getFullYear() !== Number(yearFilter)) return false;
      if (from !== undefined && message.timestamp < from) return false;
      if (to !== undefined && message.timestamp > to) return false;
      if (channelFilter !== 'all' && message.channelKind !== channelFilter) return false;
      return true;
    });
  }, [dataset.messages, yearFilter, fromDate, toDate, channelFilter]);

  const channelById = useMemo(
    () => new Map(dataset.channels.map((channel) => [channel.id, channel])),
    [dataset.channels],
  );
  const channelStats = useMemo(() => {
    const byId = new Map<string, { channel: DiscordChannel; count: number; latest: number }>();
    for (const message of selectedMessages) {
      const current = byId.get(message.channelId);
      if (current) {
        current.count += 1;
        current.latest = Math.max(current.latest, message.timestamp);
      } else {
        const channel = channelById.get(message.channelId);
        if (channel) {
          byId.set(message.channelId, {
            channel,
            count: 1,
            latest: message.timestamp,
          });
        }
      }
    }
    return [...byId.values()].sort((a, b) => {
      if (channelSort === 'name') return channelLabel(a.channel).localeCompare(channelLabel(b.channel));
      if (channelSort === 'recent') return b.latest - a.latest;
      return b.count - a.count;
    });
  }, [channelById, selectedMessages, channelSort]);

  const matchingMessages = useMemo(() => {
    const query = messageSearch.trim().toLocaleLowerCase();
    const matches = selectedMessages.filter((message) => {
      if (!query) return true;
      return [
        message.content,
        message.channelName,
        message.serverName ?? '',
        message.authorName ?? '',
      ].some((field) => field.toLocaleLowerCase().includes(query));
    });
    if (messageSort === 'oldest') return matches;
    if (messageSort === 'channel') {
      return [...matches].sort((a, b) =>
        messageChannelLabel(a).localeCompare(messageChannelLabel(b)),
      );
    }
    return [...matches].reverse();
  }, [selectedMessages, messageSearch, messageSort]);

  const monthlyActivity = useMemo(() => {
    const counts = new Map<string, number>();
    for (const message of selectedMessages) {
      const date = new Date(message.timestamp);
      const key = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
      counts.set(key, (counts.get(key) ?? 0) + 1);
    }
    return [...counts.entries()]
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([month, count]) => ({ month, count }));
  }, [selectedMessages]);

  const hourlyActivity = useMemo(() => {
    const counts = new Array<number>(24).fill(0);
    for (const message of selectedMessages) {
      counts[new Date(message.timestamp).getHours()] += 1;
    }
    return counts.map((count, hour) => ({
      hour: `${String(hour).padStart(2, '0')}h`,
      count,
    }));
  }, [selectedMessages]);

  const topEmojis = useMemo(() => {
    const counts = new Map<string, number>();
    for (const message of selectedMessages) {
      for (const emoji of message.reactionEmojis) {
        counts.set(emoji.name, (counts.get(emoji.name) ?? 0) + emoji.count);
      }
    }
    return [...counts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 8);
  }, [selectedMessages]);

  const serverStats = useMemo(() => {
    const counts = new Map<string, number>();
    for (const { channel, count } of channelStats) {
      if (channel.kind !== 'server') continue;
      const name = channel.serverName ?? 'Servidor sin nombre';
      counts.set(name, (counts.get(name) ?? 0) + count);
    }
    return [...counts.entries()].sort((a, b) => b[1] - a[1]);
  }, [channelStats]);
  const privateChannels = channelStats.filter(
    ({ channel }) => channel.kind === 'dm' || channel.kind === 'group-dm',
  );
  const mostActivePrivateChat = privateChannels[0];
  const peakHour = hourlyActivity.reduce(
    (best, item, index, list) => item.count > list[best].count ? index : best,
    0,
  );
  const activeDays = useMemo(() => {
    const days = new Set(
      selectedMessages.map((message) =>
        new Date(message.timestamp).toISOString().slice(0, 10),
      ),
    );
    return days.size;
  }, [selectedMessages]);
  const primaryServer = serverStats[0];
  const squad = privateChannels.slice(0, 6);
  const superFriend = mostActivePrivateChat;
  const periodLabel =
    yearFilter === 'all' ? 'Todo el historial' : `Actividad de ${yearFilter}`;
  const activeTabClass = (tab: DashboardTab) =>
    `rounded-xl px-4 py-2.5 text-xs font-semibold transition ${
      activeTab === tab
        ? 'text-white'
        : 'text-zinc-300 hover:bg-white/10 hover:text-white'
    }`;

  const downloadCsv = () => {
    const blob = new Blob([makeCsv(matchingMessages)], {
      type: 'text/csv;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'discord-mensajes-filtrados.csv';
    link.click();
    URL.revokeObjectURL(url);
  };

  const toggleFavoriteEmoji = (emoji: string) => {
    setFavoriteEmojis((current) =>
      current.includes(emoji)
        ? current.filter((item) => item !== emoji)
        : [...current, emoji].slice(-6),
    );
  };

  const downloadHtmlSummary = () => {
    const favoriteMarkup = favoriteEmojis.length
      ? favoriteEmojis.map((emoji) => `<span class="emoji">${escapeHtml(emoji)}</span>`).join('')
      : '<span class="muted">Aún no has marcado favoritos</span>';
    const serverMarkup = serverStats.slice(0, 5).map(([name, count], index) => `
      <div class="rank-row"><span class="rank">${index + 1}</span><strong>${escapeHtml(name)}</strong><span>${count.toLocaleString('es-ES')} mensajes</span></div>
    `).join('');
    const emojiMarkup = topEmojis.map(([emoji, count]) => `
      <div class="emoji-row"><span class="emoji">${escapeHtml(emoji)}</span><span>${count.toLocaleString('es-ES')} usos</span></div>
    `).join('');
    const squadMarkup = squad.map(({ channel, count }) => `
      <div class="squad-member"><span class="avatar">${escapeHtml(channel.name.slice(0, 1).toUpperCase())}</span><div><strong>${escapeHtml(channel.name)}</strong><span>${count.toLocaleString('es-ES')} mensajes compartidos</span></div></div>
    `).join('');
    const superFriendName = superFriend?.channel.name ?? 'Sin datos suficientes';
    const superFriendMessages = superFriend?.count ?? 0;
    const superFriendParticipants = superFriend?.channel.participants.join(', ') ?? '';

    const html = `<!doctype html>
<html lang="es">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Wrapped de Discord · ${escapeHtml(periodLabel)}</title>
  <style>
    :root { color-scheme: dark; }
    * { box-sizing: border-box; }
    body { margin: 0; background: #090b12; color: #f4f4f5; font-family: Inter, system-ui, -apple-system, sans-serif; }
    .page { max-width: 980px; margin: 0 auto; padding: 32px 20px 48px; }
    .hero { border: 1px solid rgba(255,255,255,.12); border-radius: 24px; padding: 28px; background: #11131c; }
    .eyebrow { color: #a7a7af; font-size: 12px; text-transform: uppercase; letter-spacing: .16em; }
    h1 { margin: 8px 0 6px; font-size: 38px; line-height: 1; }
    .subtitle { color: #a1a1aa; margin: 0; }
    .grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 12px; margin-top: 16px; }
    .card { border: 1px solid rgba(255,255,255,.10); background: #11131c; border-radius: 18px; padding: 18px; }
    .metric { font-size: 28px; font-weight: 800; margin: 6px 0 2px; }
    .label, .muted { color: #a1a1aa; font-size: 12px; }
    .section { margin-top: 16px; }
    h2 { font-size: 18px; margin: 0 0 14px; }
    .rank-row { display: grid; grid-template-columns: 28px 1fr auto; align-items: center; gap: 10px; padding: 10px 0; border-top: 1px solid rgba(255,255,255,.06); }
    .rank { color: #71717a; }
    .emoji-list { display: flex; flex-wrap: wrap; gap: 8px; }
    .emoji-row { display: inline-flex; align-items: center; gap: 8px; border: 1px solid rgba(255,255,255,.08); border-radius: 12px; padding: 8px 10px; }
    .emoji { font-size: 22px; }
    .squad { display: grid; grid-template-columns: repeat(3, 1fr); gap: 10px; }
    .squad-member { display: flex; align-items: center; gap: 10px; border-top: 1px solid rgba(255,255,255,.06); padding-top: 10px; }
    .squad-member div { display: flex; flex-direction: column; gap: 3px; }
    .squad-member span:last-child { color: #a1a1aa; font-size: 11px; }
    .avatar { width: 38px; height: 38px; border-radius: 50%; background: #5865f2; display: grid; place-items: center; font-weight: 800; }
    .two-col { grid-template-columns: 1fr 1fr; }
    .unavailable { color: #fbbf24; }
    .button { display: inline-block; margin-top: 12px; border-radius: 10px; background: #5865f2; color: white; text-decoration: none; padding: 10px 14px; font-size: 12px; font-weight: 700; }
    @media (max-width: 720px) { .grid, .two-col, .squad { grid-template-columns: 1fr; } h1 { font-size: 30px; } .rank-row { grid-template-columns: 28px 1fr; } .rank-row span:last-child { grid-column: 2; } }
  </style>
</head>
<body><main class="page">
  <header class="hero"><div class="eyebrow">Discord Wrapped</div><h1>Tu actividad</h1><p class="subtitle">${escapeHtml(periodLabel)} · ${selectedMessages.length.toLocaleString('es-ES')} mensajes</p></header>
  <section class="grid">
    <div class="card"><div class="label">Mensajes enviados</div><div class="metric">${selectedMessages.length.toLocaleString('es-ES')}</div><div class="muted">Posición porcentual: no disponible en el paquete</div></div>
    <div class="card"><div class="label">Días activo</div><div class="metric">${activeDays.toLocaleString('es-ES')}</div><div class="muted">Percentil de visitas: no disponible</div></div>
    <div class="card"><div class="label">Minutos en voz</div><div class="metric">—</div><div class="muted unavailable">No incluido en la exportación de Discord</div></div>
  </section>
  <section class="grid section">
    <div class="card"><div class="label">Emojis usados / reacciones</div><div class="metric">${topEmojis.reduce((sum, [, count]) => sum + count, 0).toLocaleString('es-ES')}</div><div class="emoji-list">${favoriteMarkup}</div></div>
    <div class="card"><div class="label">Juegos únicos probados</div><div class="metric">—</div><div class="muted unavailable">No disponible en los archivos de datos</div></div>
    <div class="card"><div class="label">Días de juego</div><div class="metric">—</div><div class="muted unavailable">No disponible en los archivos de datos</div></div>
  </section>
  <section class="card section"><h2>Emojis favoritos y más usados</h2><div class="emoji-list">${emojiMarkup || '<span class="muted">Sin reacciones registradas en el periodo</span>'}</div></section>
  <section class="grid two-col section">
    <div class="card"><h2>Servidores principales</h2>${serverMarkup || '<span class="muted">No se identificaron servidores.</span>'}</div>
    <div class="card"><h2>Escuadrón de Discord</h2><div class="squad">${squadMarkup || '<span class="muted">No se identificaron amistades.</span>'}</div></div>
  </section>
  <section class="card section"><h2>Supercolega</h2><div class="metric">${escapeHtml(superFriendName)}</div><div class="muted">${superFriendMessages.toLocaleString('es-ES')} mensajes compartidos</div>${superFriendParticipants ? `<div class="muted">${escapeHtml(superFriendParticipants)}</div>` : ''}${superFriend ? `<a class="button" href="https://discord.com/channels/@me/${encodeURIComponent(superFriend.channel.id)}">Enviar un mensaje</a>` : ''}<div class="label" style="margin-top:12px">Tiempo en voz: no disponible en el paquete</div></section>
</main></body></html>`;

    const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `discord-wrapped-${yearFilter === 'all' ? 'historial' : yearFilter}.html`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const tabs: Array<[DashboardTab, string]> = [
    ['overview', 'Resumen'],
    ['channels', 'Servidores y chats'],
    ['messages', 'Mensajes'],
    ['archive', 'Cuenta y archivos'],
  ];

  return (
    <div className="mx-auto max-w-7xl space-y-6 px-4 pb-20 pt-8 sm:px-6">
      <header className="flex flex-col gap-4 rounded-3xl border border-white/10 bg-zinc-900/65 p-5 backdrop-blur-md lg:flex-row lg:items-center lg:justify-between">
        <div className="flex items-center gap-4">
          <div
            className="flex h-12 w-12 items-center justify-center rounded-2xl border border-white/15 bg-black/40"
            style={{ color: platform.theme.primary }}
          >
            <PlatformIcon name={platform.iconName} className="h-6 w-6" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="font-display text-2xl font-bold text-white">
                Tu vida en Discord
              </h1>
            </div>
            <p className="mt-1 text-xs text-zinc-400">
              {dataset.messages.length.toLocaleString('es-ES')} mensajes ·{' '}
              {dataset.channels.length.toLocaleString('es-ES')} canales · analizado en tu navegador
            </p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={onReplayStories}
            className="inline-flex items-center gap-2 rounded-xl border border-white/10 bg-white/5 px-3.5 py-2.5 text-xs font-bold text-white transition hover:bg-white/10"
          >
            <Sparkles className="h-3.5 w-3.5" />
            Ver historias
          </button>
          <button
            type="button"
            onClick={downloadHtmlSummary}
            className="inline-flex items-center gap-2 rounded-xl border border-white/10 bg-white/5 px-3.5 py-2.5 text-xs font-bold text-white transition hover:bg-white/10"
          >
            <Download className="h-3.5 w-3.5" />
            Descargar resumen HTML
          </button>
          <button
            type="button"
            onClick={onGoHome}
            className="rounded-xl border border-white/10 bg-white/5 px-3.5 py-2.5 text-xs font-medium text-zinc-300 transition hover:bg-white/10 hover:text-white"
          >
            Plataformas
          </button>
          <button
            type="button"
            onClick={onUploadAnother}
            className="rounded-xl px-4 py-2.5 text-xs font-bold text-white transition hover:brightness-110"
            style={{ backgroundColor: platform.theme.primary }}
          >
            Subir otro ZIP
          </button>
        </div>
      </header>

      <nav
        aria-label="Secciones de Discord"
        className="flex flex-wrap gap-1 rounded-2xl border border-white/10 bg-zinc-900/60 p-2"
      >
        {tabs.map(([tab, label]) => (
          <button
            key={tab}
            type="button"
            onClick={() => setActiveTab(tab)}
            className={activeTabClass(tab)}
            style={activeTab === tab ? { backgroundColor: platform.theme.primary } : undefined}
          >
            {label}
          </button>
        ))}
      </nav>

      <div className="flex flex-wrap items-end gap-3 rounded-2xl border border-white/10 bg-zinc-900/50 p-4">
        <label className="flex flex-col gap-1.5 text-[11px] font-medium text-zinc-400">
          Año
          <select
            value={yearFilter}
            onChange={(event) => setYearFilter(event.target.value)}
            className="min-w-32 rounded-lg border border-white/10 bg-[#11131c] px-3 py-2 text-xs text-white"
          >
            <option value="all">Todos los años</option>
            {years.map((year) => <option key={year} value={year}>{year}</option>)}
          </select>
        </label>
        <label className="flex flex-col gap-1.5 text-[11px] font-medium text-zinc-400">
          Desde
          <input
            type="date"
            value={fromDate}
            onChange={(event) => setFromDate(event.target.value)}
            className="rounded-lg border border-white/10 bg-[#11131c] px-3 py-2 text-xs text-white"
          />
        </label>
        <label className="flex flex-col gap-1.5 text-[11px] font-medium text-zinc-400">
          Hasta
          <input
            type="date"
            value={toDate}
            onChange={(event) => setToDate(event.target.value)}
            className="rounded-lg border border-white/10 bg-[#11131c] px-3 py-2 text-xs text-white"
          />
        </label>
        {activeTab === 'channels' && (
          <label className="flex flex-col gap-1.5 text-[11px] font-medium text-zinc-400">
            Tipo de chat
            <select
              value={channelFilter}
              onChange={(event) => setChannelFilter(event.target.value as ChannelFilter)}
              className="rounded-lg border border-white/10 bg-[#11131c] px-3 py-2 text-xs text-white"
            >
              <option value="all">Todos</option>
              <option value="server">Servidores</option>
              <option value="dm">Chats personales</option>
              <option value="group-dm">Grupos privados</option>
              <option value="unknown">Sin clasificar</option>
            </select>
          </label>
        )}
        <span className="ml-auto inline-flex items-center gap-1.5 pb-2 text-xs text-zinc-400">
          <CalendarDays className="h-3.5 w-3.5" />
          {selectedMessages.length.toLocaleString('es-ES')} mensajes en el periodo
        </span>
      </div>

      {activeTab === 'overview' && (
        <div className="space-y-6">
          <section className="overflow-hidden rounded-3xl border border-white/10 bg-zinc-900/65">
            <div className="flex flex-col gap-2 border-b border-white/10 px-5 py-4 sm:flex-row sm:items-end sm:justify-between sm:px-6">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-zinc-500">Discord Wrapped</p>
                <h2 className="mt-1 font-display text-xl font-bold text-white">{periodLabel}</h2>
              </div>
              <button
                type="button"
                onClick={downloadHtmlSummary}
                className="inline-flex w-fit items-center gap-2 rounded-xl bg-[#5865f2] px-4 py-2.5 text-xs font-bold text-white transition hover:brightness-110"
              >
                <Download className="h-4 w-4" />
                Descargar HTML
              </button>
            </div>

            <div className="grid gap-px bg-white/10 sm:grid-cols-2 lg:grid-cols-4">
              <div className="bg-zinc-900/95 p-5">
                <Mic className="h-4 w-4 text-[#5865f2]" />
                <p className="mt-3 text-xs text-zinc-400">Minutos en voz</p>
                <p className="mt-1 font-display text-2xl font-bold text-white">—</p>
                <p className="mt-2 text-[11px] text-amber-300/80">No incluido en el ZIP</p>
              </div>
              <div className="bg-zinc-900/95 p-5">
                <MessageCircle className="h-4 w-4 text-[#5865f2]" />
                <p className="mt-3 text-xs text-zinc-400">Mensajes enviados</p>
                <p className="mt-1 font-display text-2xl font-bold text-white">{selectedMessages.length.toLocaleString('es-ES')}</p>
                <p className="mt-2 text-[11px] text-zinc-500">Percentil global no disponible</p>
              </div>
              <div className="bg-zinc-900/95 p-5">
                <CalendarDays className="h-4 w-4 text-[#5865f2]" />
                <p className="mt-3 text-xs text-zinc-400">Días activo</p>
                <p className="mt-1 font-display text-2xl font-bold text-white">{activeDays.toLocaleString('es-ES')}</p>
                <p className="mt-2 text-[11px] text-zinc-500">Percentil de visitas no disponible</p>
              </div>
              <div className="bg-zinc-900/95 p-5">
                <Server className="h-4 w-4 text-[#5865f2]" />
                <p className="mt-3 text-xs text-zinc-400">Servidor principal</p>
                <p className="mt-2 truncate text-sm font-bold text-white">{primaryServer?.[0] ?? 'Sin datos'}</p>
                <p className="mt-1 text-[11px] text-zinc-500">{primaryServer ? `${primaryServer[1].toLocaleString('es-ES')} mensajes` : 'Sin actividad detectada'}</p>
              </div>
            </div>

            <div className="grid gap-px border-t border-white/10 bg-white/10 sm:grid-cols-3">
              <div className="bg-zinc-900/95 p-5">
                <div className="flex items-center gap-2 text-xs text-zinc-400"><Heart className="h-4 w-4 text-[#5865f2]" /> Emojis usados</div>
                <p className="mt-2 font-display text-2xl font-bold text-white">{topEmojis.reduce((sum, [, count]) => sum + count, 0).toLocaleString('es-ES')}</p>
              </div>
              <div className="bg-zinc-900/95 p-5">
                <div className="flex items-center gap-2 text-xs text-zinc-400"><Gamepad2 className="h-4 w-4 text-[#5865f2]" /> Juegos / días de juego</div>
                <p className="mt-2 font-display text-2xl font-bold text-white">— / —</p>
                <p className="mt-1 text-[11px] text-amber-300/80">No incluidos en el ZIP</p>
              </div>
              <div className="bg-zinc-900/95 p-5">
                <div className="flex items-center gap-2 text-xs text-zinc-400"><Trophy className="h-4 w-4 text-[#5865f2]" /> Ranking de juegos</div>
                <p className="mt-2 text-sm text-zinc-500">Sin datos de sesiones</p>
              </div>
            </div>
          </section>

          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {[
              { label: 'Mensajes en el periodo', value: selectedMessages.length, icon: MessageCircle },
              { label: 'Servidores activos', value: serverStats.length, icon: Server },
              { label: 'Chats privados', value: privateChannels.length, icon: Users },
              { label: 'Hora más activa', value: hourlyActivity[peakHour]?.hour ?? '—', icon: BarChart3 },
            ].map(({ label, value, icon: Icon }) => (
              <div key={label} className="rounded-2xl border border-white/10 bg-zinc-900/65 p-5">
                <Icon className="h-4 w-4" style={{ color: platform.theme.primary }} />
                <p className="mt-3 text-xs text-zinc-400">{label}</p>
                <p className="mt-1 font-display text-2xl font-bold text-white">
                  {typeof value === 'number' ? value.toLocaleString('es-ES') : value}
                </p>
              </div>
            ))}
          </div>

          <div className="grid gap-6 lg:grid-cols-2">
            <section className="rounded-3xl border border-white/10 bg-zinc-900/65 p-5 sm:p-6">
              <h2 className="font-display text-lg font-bold text-white">Mensajes por mes</h2>
              <p className="mt-1 text-xs text-zinc-400">Volumen de mensajes enviados en el periodo seleccionado.</p>
              <div className="mt-4 h-72">
                {monthlyActivity.length ? (
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={monthlyActivity}>
                      <CartesianGrid stroke="rgba(255,255,255,0.06)" vertical={false} />
                      <XAxis dataKey="month" tick={{ fill: '#a1a1aa', fontSize: 10 }} tickLine={false} axisLine={false} />
                      <YAxis tick={{ fill: '#71717a', fontSize: 10 }} tickLine={false} axisLine={false} width={40} />
                      <Tooltip
                        contentStyle={{ backgroundColor: '#0d1018', borderColor: 'rgba(255,255,255,0.15)', borderRadius: 12, fontSize: 12 }}
                        formatter={(value: number) => [value.toLocaleString('es-ES'), 'Mensajes']}
                      />
                      <Bar dataKey="count" fill={platform.theme.primary} radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                ) : <p className="grid h-full place-items-center text-sm text-zinc-500">Sin actividad para este periodo.</p>}
              </div>
            </section>

            <section className="rounded-3xl border border-white/10 bg-zinc-900/65 p-5 sm:p-6">
              <h2 className="font-display text-lg font-bold text-white">Ritmo durante el día</h2>
              <p className="mt-1 text-xs text-zinc-400">Hora local del navegador según las marcas de tiempo del paquete.</p>
              <div className="mt-4 h-72">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={hourlyActivity}>
                    <CartesianGrid stroke="rgba(255,255,255,0.06)" vertical={false} />
                    <XAxis dataKey="hour" tick={{ fill: '#a1a1aa', fontSize: 10 }} tickLine={false} axisLine={false} interval={2} />
                    <YAxis tick={{ fill: '#71717a', fontSize: 10 }} tickLine={false} axisLine={false} width={40} />
                    <Tooltip
                      contentStyle={{ backgroundColor: '#0d1018', borderColor: 'rgba(255,255,255,0.15)', borderRadius: 12, fontSize: 12 }}
                      formatter={(value: number) => [value.toLocaleString('es-ES'), 'Mensajes']}
                    />
                    <Bar dataKey="count" radius={[4, 4, 0, 0]}>
                      {hourlyActivity.map((item, index) => (
                        <Cell key={item.hour} fill={index === peakHour ? platform.theme.primary : `${platform.theme.primary}66`} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </section>
          </div>

          {topEmojis.length > 0 && (
            <section className="rounded-3xl border border-white/10 bg-zinc-900/65 p-6">
              <div className="flex flex-col gap-1 sm:flex-row sm:items-end sm:justify-between">
                <div>
                  <h2 className="font-display text-lg font-bold text-white">Emojis favoritos y más usados</h2>
                  <p className="mt-1 text-xs text-zinc-400">Selecciona hasta seis emojis para incluirlos en el resumen.</p>
                </div>
                <span className="text-xs text-zinc-500">{favoriteEmojis.length}/6 favoritos</span>
              </div>
              <div className="mt-4 flex flex-wrap gap-2">
                {topEmojis.map(([emoji, count]) => (
                  <button
                    type="button"
                    key={emoji}
                    onClick={() => toggleFavoriteEmoji(emoji)}
                    aria-pressed={favoriteEmojis.includes(emoji)}
                    className={`inline-flex items-center gap-2 rounded-xl border px-3 py-2 text-sm transition ${
                      favoriteEmojis.includes(emoji)
                        ? 'border-[#5865f2] bg-[#5865f2]/20 text-white'
                        : 'border-white/10 bg-black/30 text-white hover:bg-white/5'
                    }`}
                  >
                    <Star className={`h-3.5 w-3.5 ${favoriteEmojis.includes(emoji) ? 'fill-[#5865f2] text-[#5865f2]' : 'text-zinc-500'}`} />
                    {emoji}
                    <span className="font-mono text-xs text-zinc-400">{count}</span>
                  </button>
                ))}
              </div>
            </section>
          )}

          <div className="grid gap-6 lg:grid-cols-2">
            <section className="rounded-3xl border border-white/10 bg-zinc-900/65 p-6">
              <h2 className="font-display text-lg font-bold text-white">Servidores más activos</h2>
              <p className="mt-1 text-xs text-zinc-400">Mensajes agrupados por los canales identificados en el paquete.</p>
              <div className="mt-4 space-y-3">
                {serverStats.slice(0, 8).map(([name, count], index) => (
                  <div key={name} className="flex items-center gap-3">
                    <span className="w-5 text-xs text-zinc-500">{index + 1}</span>
                    <span className="min-w-0 flex-1 truncate text-sm text-white">{name}</span>
                    <span className="font-mono text-xs text-zinc-300">{count.toLocaleString('es-ES')}</span>
                  </div>
                ))}
                {!serverStats.length && <p className="text-sm text-zinc-500">No se identificaron canales de servidor.</p>}
              </div>
            </section>
            <section className="rounded-3xl border border-white/10 bg-zinc-900/65 p-6">
              <h2 className="font-display text-lg font-bold text-white">Chats privados más activos</h2>
              <p className="mt-1 text-xs text-zinc-400">La actividad indica frecuencia de mensajes, no duración de las conversaciones.</p>
              <div className="mt-4 space-y-3">
                {privateChannels.slice(0, 8).map(({ channel, count }, index) => (
                  <div key={channel.id} className="flex items-center gap-3">
                    <span className="w-5 text-xs text-zinc-500">{index + 1}</span>
                    <span className="min-w-0 flex-1 truncate text-sm text-white">{channel.name}</span>
                    <span className="font-mono text-xs text-zinc-300">{count.toLocaleString('es-ES')} msgs</span>
                  </div>
                ))}
                {!privateChannels.length && <p className="text-sm text-zinc-500">No se identificaron chats personales en el periodo.</p>}
              </div>
            </section>
          </div>
          {(squad.length > 0 || superFriend) && (
            <div className="grid gap-6 lg:grid-cols-[1.25fr_0.75fr]">
              <section className="rounded-3xl border border-white/10 bg-zinc-900/65 p-6">
                <h2 className="font-display text-lg font-bold text-white">Escuadrón de Discord</h2>
                <p className="mt-1 text-xs text-zinc-400">Amistades y grupos con más actividad compartida.</p>
                <div className="mt-4 grid gap-3 sm:grid-cols-2">
                  {squad.map(({ channel, count }, index) => (
                    <div key={channel.id} className="flex items-center gap-3 rounded-2xl border border-white/5 bg-black/20 p-3">
                      <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-[#5865f2] text-sm font-bold text-white">
                        {channel.name.slice(0, 1).toUpperCase()}
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-semibold text-white">{channel.name}</p>
                        <p className="mt-1 text-[11px] text-zinc-500">{count.toLocaleString('es-ES')} mensajes compartidos</p>
                      </div>
                      <span className="text-xs text-zinc-600">{index + 1}</span>
                    </div>
                  ))}
                </div>
              </section>
              {superFriend && (
                <section className="rounded-3xl border border-white/10 bg-zinc-900/65 p-6">
                  <div className="flex items-center gap-2">
                    <Heart className="h-4 w-4 text-[#5865f2]" />
                    <h2 className="font-display text-lg font-bold text-white">Supercolega</h2>
                  </div>
                  <p className="mt-4 truncate text-xl font-bold text-white">{superFriend.channel.name}</p>
                  <p className="mt-1 text-xs text-zinc-400">{superFriend.count.toLocaleString('es-ES')} mensajes compartidos</p>
                  {superFriend.channel.participants.length > 0 && (
                    <p className="mt-2 truncate text-[11px] text-zinc-500">{superFriend.channel.participants.join(', ')}</p>
                  )}
                  <div className="mt-4 flex items-center justify-between border-t border-white/5 pt-4 text-xs text-zinc-500">
                    <span>Tiempo en voz: no disponible</span>
                    <a
                      href={`https://discord.com/channels/@me/${encodeURIComponent(superFriend.channel.id)}`}
                      target="_blank"
                      rel="noreferrer"
                      className="rounded-lg bg-[#5865f2] px-3 py-2 font-bold text-white hover:brightness-110"
                    >
                      Enviar mensaje
                    </a>
                  </div>
                </section>
              )}
            </div>
          )}
          {mostActivePrivateChat && (
            <p className="text-center text-xs text-zinc-500">
              Tu chat privado con más mensajes es <strong className="text-zinc-300">{mostActivePrivateChat.channel.name}</strong>.
              El archivo no incluye duración de voz/llamadas para estimar tiempo compartido.
            </p>
          )}
        </div>
      )}

      {activeTab === 'channels' && (
        <div className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-xl font-bold text-white">Servidores y chats</h2>
              <p className="mt-1 text-xs text-zinc-400">Ordena por volumen, actividad reciente o nombre.</p>
            </div>
            <label className="flex items-center gap-2 text-xs text-zinc-400">
              Ordenar
              <select value={channelSort} onChange={(event) => setChannelSort(event.target.value as ChannelSort)} className="rounded-lg border border-white/10 bg-[#11131c] px-3 py-2 text-white">
                <option value="messages">Más mensajes</option>
                <option value="recent">Más reciente</option>
                <option value="name">Nombre</option>
              </select>
            </label>
          </div>
          <div className="overflow-hidden rounded-2xl border border-white/10 bg-zinc-900/65">
            <div className="grid grid-cols-[minmax(0,1fr)_auto_auto] gap-3 border-b border-white/10 px-4 py-3 text-[11px] font-semibold uppercase tracking-wide text-zinc-500 sm:grid-cols-[minmax(0,1fr)_120px_140px_180px]">
              <span>Canal / chat</span><span className="hidden sm:block">Tipo</span><span>Mensajes</span><span className="hidden sm:block">Último mensaje</span>
            </div>
            <div className="divide-y divide-white/5">
              {channelStats.map(({ channel, count, latest }) => (
                <div key={channel.id} className="grid grid-cols-[minmax(0,1fr)_auto_auto] items-center gap-3 px-4 py-3 text-xs sm:grid-cols-[minmax(0,1fr)_120px_140px_180px]">
                  <div className="min-w-0">
                    <p className="truncate font-medium text-white">{channelLabel(channel)}</p>
                    {channel.participants.length > 0 && <p className="mt-1 truncate text-[11px] text-zinc-500">{channel.participants.join(', ')}</p>}
                  </div>
                  <span className="hidden text-zinc-400 sm:block">{CHANNEL_LABELS[channel.kind]}</span>
                  <span className="font-mono text-zinc-300">{count.toLocaleString('es-ES')}</span>
                  <span className="hidden text-zinc-400 sm:block">{formatDate(latest)}</span>
                </div>
              ))}
              {!channelStats.length && <p className="p-8 text-center text-sm text-zinc-500">No hay canales para los filtros seleccionados.</p>}
            </div>
          </div>
        </div>
      )}

      {activeTab === 'messages' && (
        <section className="space-y-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <h2 className="font-display text-xl font-bold text-white">Explorar mensajes</h2>
              <p className="mt-1 text-xs text-zinc-400">{matchingMessages.length.toLocaleString('es-ES')} resultados · el texto se conserva solo en esta sesión del navegador.</p>
            </div>
            <div className="flex flex-wrap gap-2">
              <label className="relative">
                <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-zinc-500" />
                <input value={messageSearch} onChange={(event) => { setMessageSearch(event.target.value); setVisibleMessageCount(100); }} placeholder="Buscar texto o canal..." className="w-full rounded-lg border border-white/10 bg-[#11131c] py-2 pl-9 pr-3 text-xs text-white placeholder:text-zinc-600 sm:w-64" />
              </label>
              <select value={messageSort} onChange={(event) => setMessageSort(event.target.value as MessageSort)} className="rounded-lg border border-white/10 bg-[#11131c] px-3 py-2 text-xs text-white">
                <option value="newest">Más recientes</option>
                <option value="oldest">Más antiguos</option>
                <option value="channel">Canal A-Z</option>
              </select>
              <button type="button" onClick={downloadCsv} className="inline-flex items-center gap-2 rounded-lg border border-white/10 bg-white/5 px-3 py-2 text-xs text-zinc-200 hover:bg-white/10">
                <Download className="h-3.5 w-3.5" /> Exportar CSV
              </button>
            </div>
          </div>
          <div className="space-y-2">
            {matchingMessages.slice(0, visibleMessageCount).map((message) => (
              <article key={message.id} className="rounded-2xl border border-white/10 bg-zinc-900/60 p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="min-w-0">
                    <span className="font-semibold text-white">{messageChannelLabel(message)}</span>
                    <span className="ml-2 rounded-md bg-white/5 px-2 py-0.5 text-[10px] text-zinc-400">{CHANNEL_LABELS[message.channelKind]}</span>
                  </div>
                  <time className="text-[11px] text-zinc-500">{formatDate(message.timestamp)}</time>
                </div>
                <p className="mt-2 whitespace-pre-wrap break-words text-sm leading-relaxed text-zinc-300">{message.content || <span className="italic text-zinc-500">Mensaje sin texto</span>}</p>
                {(message.attachmentCount > 0 || message.reactionCount > 0) && (
                  <p className="mt-2 text-[11px] text-zinc-500">
                    {message.attachmentCount > 0 && `${message.attachmentCount} adjunto${message.attachmentCount > 1 ? 's' : ''}`}
                    {message.attachmentCount > 0 && message.reactionCount > 0 && ' · '}
                    {message.reactionCount > 0 && `${message.reactionCount} ${message.reactionCount > 1 ? 'reacciones' : 'reacción'}`}
                  </p>
                )}
              </article>
            ))}
            {!matchingMessages.length && <p className="rounded-2xl border border-white/10 bg-zinc-900/60 p-8 text-center text-sm text-zinc-500">No hay mensajes que coincidan con los filtros y la búsqueda.</p>}
          </div>
          {visibleMessageCount < matchingMessages.length && (
            <button type="button" onClick={() => setVisibleMessageCount((count) => count + 100)} className="w-full rounded-xl border border-white/10 bg-white/5 py-3 text-xs font-semibold text-zinc-200 hover:bg-white/10">
              Cargar 100 mensajes más ({(matchingMessages.length - visibleMessageCount).toLocaleString('es-ES')} restantes)
            </button>
          )}
        </section>
      )}

      {activeTab === 'archive' && (
        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)]">
          <section className="rounded-3xl border border-white/10 bg-zinc-900/65 p-6">
            <div className="flex items-center gap-2">
              <Users className="h-4 w-4" style={{ color: platform.theme.primary }} />
              <h2 className="font-display text-lg font-bold text-white">Datos de cuenta detectados</h2>
            </div>
            {dataset.profile.length ? (
              <dl className="mt-4 space-y-3">
                {dataset.profile.map((field) => (
                  <div key={field.label} className="flex flex-wrap justify-between gap-2 border-b border-white/5 pb-3 text-xs">
                    <dt className="text-zinc-400">{field.label}</dt>
                    <dd className="max-w-[65%] break-all text-right text-zinc-200">{field.value}</dd>
                  </div>
                ))}
              </dl>
            ) : <p className="mt-4 text-sm text-zinc-500">El ZIP no contiene un perfil reconocible.</p>}
            <p className="mt-5 flex items-start gap-2 rounded-xl border border-emerald-500/20 bg-emerald-500/5 p-3 text-[11px] leading-relaxed text-emerald-100/80">
              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
              El paquete se procesa en el navegador. No mostramos correo, teléfono, información de pago ni otros datos de contacto.
            </p>
          </section>
          <section className="rounded-3xl border border-white/10 bg-zinc-900/65 p-6">
            <div className="flex items-center gap-2">
              <FileArchive className="h-4 w-4" style={{ color: platform.theme.primary }} />
              <h2 className="font-display text-lg font-bold text-white">Contenido del archivo</h2>
            </div>
            <p className="mt-1 text-xs text-zinc-400">
              {dataset.archiveFiles.length} archivos detectados · {dataset.unsupportedFiles} archivos no compatibles.
              Los archivos fuera de los formatos admitidos se contabilizan, pero no se abren.
            </p>
            <div className="mt-4 max-h-[28rem] space-y-2 overflow-auto">
              {dataset.archiveFiles.map((file) => (
                <div key={file.name} className="flex items-center justify-between gap-3 rounded-xl border border-white/5 bg-black/20 px-3 py-2.5 text-xs">
                  <span className="min-w-0 truncate font-mono text-zinc-300">{file.name}</span>
                  <span className="shrink-0 rounded-md bg-white/5 px-2 py-1 text-[10px] text-zinc-500">{file.category}</span>
                </div>
              ))}
              {!dataset.archiveFiles.length && <p className="text-sm text-zinc-500">No se detectó inventario de archivos.</p>}
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
