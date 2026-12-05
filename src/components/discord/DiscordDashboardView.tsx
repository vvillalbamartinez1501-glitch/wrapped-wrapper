import {
  BarChart3,
  CalendarDays,
  Download,
  FileArchive,
  MessageCircle,
  Search,
  Server,
  ShieldCheck,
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

export function DiscordDashboardView({
  dataset,
  platform,
  onGoHome,
  onUploadAnother,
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
              {dataset.isDemo && (
                <span className="rounded-full border border-amber-400/30 bg-amber-500/15 px-2.5 py-0.5 text-xs font-semibold text-amber-300">
                  Datos de ejemplo
                </span>
              )}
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
              <h2 className="font-display text-lg font-bold text-white">Reacciones más recibidas</h2>
              <p className="mt-1 text-xs text-zinc-400">Emojis incluidos en las reacciones de los mensajes del periodo.</p>
              <div className="mt-4 flex flex-wrap gap-2">
                {topEmojis.map(([emoji, count]) => (
                  <span key={emoji} className="rounded-xl border border-white/10 bg-black/30 px-3 py-2 text-sm text-white">
                    {emoji} <span className="ml-1 font-mono text-xs text-zinc-400">{count}</span>
                  </span>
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
