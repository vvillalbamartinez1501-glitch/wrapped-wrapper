import html2canvas from 'html2canvas';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  Download,
  Gamepad2,
  Heart,
  MessageCircle,
  Mic,
  Pause,
  Play,
  Server,
  Sparkles,
  Trophy,
  Users,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { DiscordChannel, DiscordHistoryDataset } from '../../types/discord';
import type { PlatformConfig } from '../../types/platform';
import { PlatformIcon } from '../PlatformIcon';

interface DiscordStoriesPlayerProps {
  dataset: DiscordHistoryDataset;
  platform: PlatformConfig;
  onSwitchToDashboard: () => void;
  onGoHome: () => void;
}

const SLIDE_DURATION_MS = 7000;
const numberFormat = new Intl.NumberFormat('es-ES');

function getPrivateChannelName(channel: DiscordChannel, username: string): string {
  const participant = channel.participants.find(
    (name) => name.toLocaleLowerCase() !== username.toLocaleLowerCase(),
  );
  return participant ?? channel.name;
}

function StoryStat({
  value,
  label,
  note,
  icon: Icon,
  accent,
}: {
  value: string;
  label: string;
  note?: string;
  icon: typeof Mic;
  accent: string;
}) {
  return (
    <div className="rounded-2xl border border-white/10 bg-black/30 p-4">
      <Icon className="mb-3 h-4 w-4" style={{ color: accent }} />
      <p className="font-display text-2xl font-bold leading-tight text-white">{value}</p>
      <p className="mt-1 text-xs font-semibold text-zinc-300">{label}</p>
      {note && <p className="mt-1 text-[10px] leading-relaxed text-zinc-500">{note}</p>}
    </div>
  );
}

export function DiscordStoriesPlayer({
  dataset,
  platform,
  onSwitchToDashboard,
  onGoHome,
}: DiscordStoriesPlayerProps) {
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const [progress, setProgress] = useState(0);
  const progressRef = useRef(0);
  const [isExporting, setIsExporting] = useState(false);
  const [exportError, setExportError] = useState<string | null>(null);
  const summaryRef = useRef<HTMLDivElement | null>(null);

  const storyData = useMemo(() => {
    const ownName =
      dataset.profile.find((item) => item.label === 'Nombre de usuario')?.value ??
      dataset.profile.find((item) => item.label === 'Nombre visible')?.value ??
      'Discorder';
    const latestYear = dataset.messages.reduce(
      (latest, message) => Math.max(latest, new Date(message.timestamp).getFullYear()),
      0,
    );
    const year = latestYear || new Date().getFullYear();
    const messages = dataset.messages.filter(
      (message) => new Date(message.timestamp).getFullYear() === year,
    );
    const activeDays = new Set(
      messages.map((message) => {
        const date = new Date(message.timestamp);
        return `${date.getFullYear()}-${date.getMonth()}-${date.getDate()}`;
      }),
    ).size;
    const emojis = new Map<string, number>();
    const servers = new Map<string, number>();
    const privateChannels = new Map<string, { channel: DiscordChannel; count: number }>();
    const channelById = new Map(dataset.channels.map((channel) => [channel.id, channel]));

    for (const message of messages) {
      for (const reaction of message.reactionEmojis) {
        emojis.set(reaction.name, (emojis.get(reaction.name) ?? 0) + reaction.count);
      }
      if (message.channelKind === 'server') {
        const name = message.serverName ?? 'Servidor sin nombre';
        servers.set(name, (servers.get(name) ?? 0) + 1);
      }
      if (message.channelKind === 'dm' || message.channelKind === 'group-dm') {
        const channel = channelById.get(message.channelId);
        if (channel) {
          const current = privateChannels.get(channel.id);
          privateChannels.set(channel.id, {
            channel,
            count: (current?.count ?? 0) + 1,
          });
        }
      }
    }

    const topEmojis = [...emojis.entries()].sort((a, b) => b[1] - a[1]).slice(0, 3);
    const topServers = [...servers.entries()].sort((a, b) => b[1] - a[1]).slice(0, 3);
    const closeGroup = [...privateChannels.values()]
      .sort((a, b) => b.count - a.count)
      .slice(0, 4)
      .map(({ channel, count }) => ({
        name: getPrivateChannelName(channel, ownName),
        count,
      }));
    const totalEmojiReactions = [...emojis.values()].reduce((sum, count) => sum + count, 0);

    return {
      ownName,
      year,
      messages,
      activeDays,
      topEmojis,
      topServers,
      closeGroup,
      totalEmojiReactions,
      bestFriend: closeGroup[0],
    };
  }, [dataset]);

  const slides = [
    { id: 'welcome', label: 'Tu año' },
    { id: 'voice', label: 'En voz' },
    { id: 'messages', label: 'Mensajes' },
    { id: 'emojis', label: 'Emojis' },
    { id: 'servers', label: 'Comunidades' },
    { id: 'friends', label: 'Tu gente' },
    { id: 'games', label: 'Gaming' },
    { id: 'recap', label: 'Tu resumen' },
  ];
  const isLastSlide = currentIndex === slides.length - 1;

  const goNext = useCallback(() => {
    progressRef.current = 0;
    setProgress(0);
    setCurrentIndex((index) => Math.min(index + 1, slides.length - 1));
  }, [slides.length]);
  const goPrevious = useCallback(() => {
    progressRef.current = 0;
    setProgress(0);
    setCurrentIndex((index) => Math.max(index - 1, 0));
  }, []);

  useEffect(() => {
    if (isPaused || isLastSlide) return;
    const tickMs = 50;
    const increment = (tickMs / SLIDE_DURATION_MS) * 100;
    const timer = window.setInterval(() => {
      const nextProgress = progressRef.current + increment;
      if (nextProgress >= 100) {
        progressRef.current = 0;
        setProgress(0);
        setCurrentIndex((index) => Math.min(index + 1, slides.length - 1));
        return;
      }
      progressRef.current = nextProgress;
      setProgress(nextProgress);
    }, tickMs);
    return () => window.clearInterval(timer);
  }, [currentIndex, isPaused, isLastSlide, slides.length]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'ArrowRight') goNext();
      if (event.key === 'ArrowLeft') goPrevious();
      if (event.key === ' ') {
        event.preventDefault();
        setIsPaused((paused) => !paused);
      }
      if (event.key === 'Escape') onSwitchToDashboard();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [goNext, goPrevious, onSwitchToDashboard]);

  const downloadSummary = async () => {
    if (!summaryRef.current || isExporting) return;
    setExportError(null);
    setIsExporting(true);
    try {
      const canvas = await html2canvas(summaryRef.current, {
        backgroundColor: '#11101d',
        scale: 2,
        logging: false,
      });
      const shareCanvas = document.createElement('canvas');
      shareCanvas.width = 720;
      shareCanvas.height = 1280;
      const context = shareCanvas.getContext('2d');
      if (!context) throw new Error('El navegador no pudo preparar el lienzo.');
      const background = context.createLinearGradient(0, 0, 720, 1280);
      background.addColorStop(0, '#11101d');
      background.addColorStop(1, '#1b1d37');
      context.fillStyle = background;
      context.fillRect(0, 0, shareCanvas.width, shareCanvas.height);
      context.fillStyle = '#bac0ff';
      context.font = '700 22px Inter, sans-serif';
      context.fillText(`DISCORD WRAPPED · ${storyData.year}`, 48, 112);
      const imageScale = Math.min(624 / canvas.width, 920 / canvas.height);
      const imageWidth = canvas.width * imageScale;
      const imageHeight = canvas.height * imageScale;
      context.drawImage(
        canvas,
        (shareCanvas.width - imageWidth) / 2,
        (shareCanvas.height - imageHeight) / 2,
        imageWidth,
        imageHeight,
      );
      context.fillStyle = '#a1a1aa';
      context.font = '500 16px Inter, sans-serif';
      context.fillText('Tu año, en tu comunidad.', 48, 1180);
      const link = document.createElement('a');
      link.download = `discord-wrapped-${storyData.year}.png`;
      link.href = shareCanvas.toDataURL('image/png');
      link.click();
    } catch (error) {
      setExportError(
        error instanceof Error
          ? `No se pudo crear la imagen: ${error.message}`
          : 'No se pudo crear la imagen. Inténtalo de nuevo.',
      );
    } finally {
      setIsExporting(false);
    }
  };

  const topEmoji = storyData.topEmojis[0];
  const topServer = storyData.topServers[0];

  return (
    <div className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-[#07070c] p-0 sm:p-5">
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_20%_18%,rgba(88,101,242,0.22),transparent_38%),radial-gradient(ellipse_at_85%_82%,rgba(180,74,255,0.16),transparent_36%)]" />
      <div className="relative z-20 mb-3 flex w-full max-w-[430px] items-center justify-between px-4 sm:px-0">
        <button
          type="button"
          onClick={onGoHome}
          className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-black/40 px-3 py-2 text-xs text-zinc-300 backdrop-blur transition hover:bg-white/10"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Inicio
        </button>
        <button
          type="button"
          onClick={onSwitchToDashboard}
          className="rounded-full border border-white/10 bg-white/[0.06] px-3.5 py-2 text-xs font-semibold text-white backdrop-blur transition hover:bg-white/10"
        >
          Explorar datos
        </button>
      </div>

      <section className="relative z-10 flex aspect-[9/16] max-h-[calc(100svh-76px)] min-h-0 w-full max-w-[430px] flex-col overflow-hidden rounded-none border border-white/10 bg-[#11101d] shadow-[0_30px_120px_rgba(0,0,0,0.7)] sm:rounded-[30px]">
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_85%_22%,rgba(88,101,242,0.16),transparent_38%),radial-gradient(circle_at_15%_85%,rgba(180,74,255,0.13),transparent_36%)]" />
        <div className="relative z-20 flex gap-1 px-4 pt-4">
          {slides.map((slide, index) => (
            <button
              key={slide.id}
              type="button"
              onClick={() => {
                progressRef.current = 0;
                setCurrentIndex(index);
                setProgress(0);
              }}
              aria-label={`Ir a historia ${index + 1}: ${slide.label}`}
              className="h-1.5 flex-1 overflow-hidden rounded-full bg-white/15"
            >
              <span
                className="block h-full rounded-full transition-[width] duration-75"
                style={{
                  width:
                    index < currentIndex
                      ? '100%'
                      : index === currentIndex
                        ? isLastSlide
                          ? '100%'
                          : `${progress}%`
                        : '0%',
                  backgroundColor: platform.theme.primary,
                }}
              />
            </button>
          ))}
        </div>

        <div className="relative z-20 flex items-center justify-between px-5 pt-4">
          <div className="flex items-center gap-2.5">
            <div className="grid h-8 w-8 place-items-center rounded-xl border border-white/10 bg-black/30 text-[#9ba5ff]">
              <PlatformIcon name={platform.iconName} className="h-4 w-4" />
            </div>
            <div>
              <p className="text-xs font-bold text-white">Discord Wrapped</p>
              <p className="text-[10px] text-zinc-500">{storyData.year} · Tu año en comunidad</p>
            </div>
          </div>
          {!isLastSlide && (
            <button
              type="button"
              onClick={() => setIsPaused((paused) => !paused)}
              aria-label={isPaused ? 'Reanudar historias' : 'Pausar historias'}
              className="rounded-full border border-white/10 bg-black/30 p-2 text-zinc-300 hover:bg-white/10"
            >
              {isPaused ? <Play className="h-3.5 w-3.5" /> : <Pause className="h-3.5 w-3.5" />}
            </button>
          )}
        </div>

        <div className="relative z-10 flex min-h-0 flex-1 flex-col justify-center px-6 py-5">
          <AnimatePresence mode="wait">
            <motion.div
              key={slides[currentIndex].id}
              initial={{ opacity: 0, y: 20, scale: 0.985 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -16, scale: 0.985 }}
              transition={{ duration: 0.3, ease: 'easeOut' }}
              className="w-full"
            >
              {currentIndex === 0 && (
                <div className="space-y-6">
                  <span className="inline-flex items-center gap-2 rounded-full border border-[#8790ff]/25 bg-[#5865f2]/10 px-3 py-1.5 text-[10px] font-bold uppercase tracking-[0.18em] text-[#bac0ff]">
                    <Sparkles className="h-3 w-3" /> Tu historia del año
                  </span>
                  <div className="relative py-4">
                    <div className="absolute -left-3 top-1 h-40 w-40 rounded-full bg-[#5865f2]/15 blur-3xl" />
                    <p className="relative text-sm font-medium text-zinc-400">Un año de momentos,</p>
                    <h1 className="relative mt-2 break-words font-display text-5xl font-extrabold leading-[0.98] tracking-tight text-white sm:text-6xl">
                      {storyData.ownName}<span className="text-[#929aff]">.</span>
                    </h1>
                    <p className="relative mt-4 font-display text-2xl font-bold text-zinc-300">
                      {storyData.year}<span className="text-[#929aff]">, en línea.</span>
                    </p>
                  </div>
                  <div className="rounded-2xl border border-white/10 bg-black/25 p-4">
                    <p className="text-xs leading-relaxed text-zinc-300">
                      {numberFormat.format(storyData.messages.length)} mensajes en tu historial
                      y {numberFormat.format(storyData.activeDays)} días con actividad.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={goNext}
                    className="inline-flex items-center gap-2 rounded-xl bg-[#5865f2] px-4 py-3 text-xs font-extrabold text-white shadow-lg shadow-[#5865f2]/20 transition hover:brightness-110"
                  >
                    Empezar mi Wrapped <ChevronRight className="h-4 w-4" />
                  </button>
                </div>
              )}

              {currentIndex === 1 && (
                <div className="space-y-5">
                  <StoryLabel icon={Mic} label="El rato en voz" />
                  <p className="font-display text-4xl font-extrabold leading-tight text-white">
                    Las mejores charlas no siempre dejan rastro.
                  </p>
                  <div className="rounded-3xl border border-[#8d91ff]/20 bg-[#5865f2]/10 p-6">
                    <p className="font-display text-6xl font-extrabold text-white">—</p>
                    <p className="mt-1 text-sm font-bold uppercase tracking-widest text-[#aeb4ff]">
                      minutos en voz
                    </p>
                  </div>
                  <p className="text-xs leading-relaxed text-zinc-400">
                    Discord no incluye la duración de llamadas en este paquete de datos, así que
                    no inventamos una cifra ni un percentil.
                  </p>
                </div>
              )}

              {currentIndex === 2 && (
                <div className="space-y-5">
                  <StoryLabel icon={MessageCircle} label="Se habló bastante" />
                  <p className="font-display text-4xl font-extrabold leading-tight text-white">
                    Conversaciones que hicieron comunidad.
                  </p>
                  <div className="py-2">
                    <p className="font-display text-7xl font-extrabold tracking-tight text-white">
                      {numberFormat.format(storyData.messages.length)}
                    </p>
                    <p className="mt-1 text-xs font-bold uppercase tracking-[0.18em] text-[#aeb4ff]">
                      mensajes en el historial
                    </p>
                  </div>
                  <div className="rounded-2xl border border-white/10 bg-black/25 p-4">
                    <p className="text-sm font-bold text-white">Percentil global: —</p>
                    <p className="mt-1 text-[11px] leading-relaxed text-zinc-500">
                      No hay datos comparativos de otras cuentas en tu exportación.
                    </p>
                  </div>
                </div>
              )}

              {currentIndex === 3 && (
                <div className="space-y-5">
                  <StoryLabel icon={Heart} label="Todo se dice con un emoji" />
                  <p className="font-display text-4xl font-extrabold leading-tight text-white">
                    Tu podio de reacciones.
                  </p>
                  <div className="flex h-36 items-end justify-center gap-3">
                    {storyData.topEmojis.length ? (
                      storyData.topEmojis.map(([emoji, count], index) => (
                        <div
                          key={emoji}
                          className={`flex w-[30%] flex-col items-center rounded-t-2xl border border-white/10 bg-white/[0.04] px-2 pt-3 ${
                            index === 0 ? 'h-36' : index === 1 ? 'h-28' : 'h-24'
                          }`}
                        >
                          <span className="text-3xl">{emoji}</span>
                          <span className="mt-2 text-xs font-bold text-white">{numberFormat.format(count)}</span>
                          <span className="mt-auto pb-2 text-[9px] font-bold uppercase tracking-widest text-zinc-500">
                            {index === 0 ? '1.º' : index === 1 ? '2.º' : '3.º'}
                          </span>
                        </div>
                      ))
                    ) : (
                      <p className="mb-8 text-xs text-zinc-500">No encontramos reacciones con emoji este año.</p>
                    )}
                  </div>
                  <div className="flex items-end justify-between border-t border-white/10 pt-4">
                    <div>
                      <p className="font-display text-3xl font-bold text-white">
                        {numberFormat.format(storyData.totalEmojiReactions)}
                      </p>
                      <p className="mt-1 text-[10px] uppercase tracking-wider text-zinc-500">reacciones registradas</p>
                    </div>
                    <p className="max-w-[46%] text-right text-[10px] leading-relaxed text-zinc-500">
                      Percentil global no disponible en el paquete.
                    </p>
                  </div>
                </div>
              )}

              {currentIndex === 4 && (
                <div className="space-y-5">
                  <StoryLabel icon={Server} label="Tus rincones de siempre" />
                  <p className="font-display text-4xl font-extrabold leading-tight text-white">
                    Comunidades donde más apareciste.
                  </p>
                  <div className="space-y-2.5">
                    {storyData.topServers.length ? storyData.topServers.map(([name, count], index) => (
                      <div key={name} className="rounded-2xl border border-white/10 bg-black/25 p-3.5">
                        <div className="flex items-center gap-3">
                          <span className={`grid h-8 w-8 shrink-0 place-items-center rounded-xl text-sm font-black ${index === 0 ? 'bg-[#5865f2] text-white' : 'bg-white/10 text-zinc-300'}`}>
                            {index + 1}
                          </span>
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-sm font-bold text-white">{name}</p>
                            <p className="mt-0.5 text-[10px] text-zinc-500">
                              {numberFormat.format(count)} mensajes · voz no incluida
                            </p>
                          </div>
                        </div>
                      </div>
                    )) : (
                      <p className="rounded-2xl border border-white/10 bg-black/25 p-4 text-xs text-zinc-500">
                        No se identificaron mensajes de servidores en este año.
                      </p>
                    )}
                  </div>
                  <p className="text-[10px] text-zinc-500">
                    Ranking calculado por mensajes; la exportación no aporta minutos de voz.
                  </p>
                </div>
              )}

              {currentIndex === 5 && (
                <div className="space-y-5">
                  <StoryLabel icon={Users} label="Tu círculo cercano" />
                  <p className="font-display text-4xl font-extrabold leading-tight text-white">
                    La gente que estuvo ahí.
                  </p>
                  {storyData.bestFriend ? (
                    <div className="rounded-3xl border border-[#8d91ff]/20 bg-gradient-to-br from-[#5865f2]/20 to-[#a855f7]/10 p-5">
                      <div className="mb-4 grid h-14 w-14 place-items-center rounded-2xl bg-[#5865f2] font-display text-2xl font-bold text-white">
                        {storyData.bestFriend.name.slice(0, 1).toUpperCase()}
                      </div>
                      <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-[#b8bcff]">
                        Tu chat más activo
                      </p>
                      <p className="mt-1 truncate font-display text-2xl font-bold text-white">
                        {storyData.bestFriend.name}
                      </p>
                      <p className="mt-2 text-xs text-zinc-300">
                        {numberFormat.format(storyData.bestFriend.count)} mensajes compartidos
                      </p>
                      <p className="mt-4 border-t border-white/10 pt-3 text-[10px] text-zinc-500">
                        Interacción de voz: no disponible en los datos.
                      </p>
                    </div>
                  ) : (
                    <p className="rounded-2xl border border-white/10 bg-black/25 p-4 text-xs text-zinc-400">
                      No hay chats privados identificados en el periodo.
                    </p>
                  )}
                  <div className="flex flex-wrap gap-2">
                    {storyData.closeGroup.slice(1).map((person) => (
                      <span key={person.name} className="rounded-full border border-white/10 bg-white/[0.04] px-3 py-1.5 text-[10px] font-semibold text-zinc-300">
                        {person.name}
                      </span>
                    ))}
                  </div>
                  <p className="text-[10px] leading-relaxed text-zinc-500">
                    El grupo cercano se ordena por volumen de mensajes en chats privados.
                  </p>
                </div>
              )}

              {currentIndex === 6 && (
                <div className="space-y-5">
                  <StoryLabel icon={Gamepad2} label="Cuando tocaba jugar" />
                  <p className="font-display text-4xl font-extrabold leading-tight text-white">
                    Tus sesiones también cuentan.
                  </p>
                  <div className="grid grid-cols-2 gap-3">
                    <StoryStat value="—" label="Juegos únicos" icon={Gamepad2} accent="#929aff" />
                    <StoryStat value="—" label="Días de juego" icon={Trophy} accent="#c084fc" />
                  </div>
                  <div className="rounded-2xl border border-white/10 bg-black/25 p-4">
                    <p className="text-xs font-bold text-white">Top títulos por sesiones: —</p>
                    <p className="mt-1 text-[10px] leading-relaxed text-zinc-500">
                      Los archivos de Discord no incluyen el historial de juegos ni las sesiones.
                      El percentil de juego tampoco está disponible.
                    </p>
                  </div>
                </div>
              )}

              {currentIndex === 7 && (
                <div className="space-y-4">
                  <div
                    ref={summaryRef}
                    className="relative flex min-h-[450px] flex-col overflow-hidden rounded-[26px] border border-white/10 bg-[#11101d] p-5"
                    style={{
                      background:
                        'radial-gradient(circle at 85% 12%, rgba(88,101,242,.28), transparent 34%), radial-gradient(circle at 10% 100%, rgba(168,85,247,.16), transparent 38%), #11101d',
                    }}
                  >
                    <div className="relative z-10 flex items-center justify-between">
                      <span className="text-[9px] font-extrabold uppercase tracking-[0.2em] text-[#bac0ff]">
                        Discord Wrapped
                      </span>
                      <span className="rounded-full border border-white/10 bg-black/20 px-2.5 py-1 text-[9px] font-bold text-zinc-300">
                        {storyData.year}
                      </span>
                    </div>
                    <h2 className="relative z-10 mt-4 font-display text-3xl font-extrabold leading-none text-white">
                      {storyData.ownName}<br />
                      <span className="text-[#aeb4ff]">en comunidad.</span>
                    </h2>
                    <div className="relative z-10 mt-4 grid grid-cols-2 gap-2">
                      <RecapMetric label="Mensajes" value={numberFormat.format(storyData.messages.length)} />
                      <RecapMetric label="Días activo" value={numberFormat.format(storyData.activeDays)} />
                      <RecapMetric label="Voz" value="No incluido" />
                      <RecapMetric label="Juegos" value="No incluidos" />
                      <RecapMetric
                        label="Reacción top"
                        value={topEmoji ? `${topEmoji[0]} ${numberFormat.format(topEmoji[1])}` : '—'}
                      />
                      <RecapMetric label="Percentiles" value="No disponibles" />
                    </div>
                    <div className="relative z-10 mt-3 rounded-2xl border border-white/10 bg-black/20 p-3">
                      <p className="mb-2 flex items-center gap-1.5 text-[9px] font-bold uppercase tracking-widest text-zinc-400">
                        <Server className="h-3 w-3 text-[#aeb4ff]" /> Tus comunidades
                      </p>
                      {storyData.topServers.length ? storyData.topServers.slice(0, 2).map(([name, count], index) => (
                        <div key={name} className="flex items-center justify-between gap-2 py-1 text-[10px]">
                          <span className="truncate text-zinc-200">{index + 1}. {name}</span>
                          <span className="shrink-0 text-zinc-500">{numberFormat.format(count)} msgs</span>
                        </div>
                      )) : <p className="text-[10px] text-zinc-500">Sin datos de servidores</p>}
                    </div>
                    <div className="relative z-10 mt-2 rounded-2xl border border-white/10 bg-black/20 p-3">
                        <p className="text-[9px] font-bold uppercase tracking-widest text-zinc-500">Tu chat top</p>
                        <p className="mt-1 truncate text-xs font-bold text-white">
                          {storyData.bestFriend?.name ?? '—'}
                        </p>
                    </div>
                    <div className="relative z-10 mt-auto flex items-center justify-between border-t border-white/10 pt-3">
                      <span className="text-[9px] font-semibold text-zinc-500">Hecho con tus datos, solo en tu navegador</span>
                      {topServer && <span className="text-[9px] font-bold text-[#bac0ff]">{topServer[0]}</span>}
                    </div>
                  </div>
                  <div className="flex flex-col gap-2">
                    <button
                      type="button"
                      onClick={() => void downloadSummary()}
                      disabled={isExporting}
                      className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#5865f2] px-4 py-3 text-xs font-extrabold text-white shadow-lg shadow-[#5865f2]/20 transition hover:brightness-110 disabled:opacity-60"
                    >
                      <Download className="h-4 w-4" />
                      {isExporting ? 'Preparando imagen…' : 'Descargar resumen PNG'}
                    </button>
                    {exportError && <p role="alert" className="text-[10px] text-rose-300">{exportError}</p>}
                    <p className="text-center text-[9px] text-zinc-500">Tarjeta vertical lista para compartir · PNG</p>
                  </div>
                </div>
              )}
            </motion.div>
          </AnimatePresence>
        </div>

        <div className="relative z-20 flex items-center justify-between border-t border-white/10 bg-black/20 px-5 py-3">
          <button
            type="button"
            onClick={goPrevious}
            disabled={currentIndex === 0}
            className="inline-flex items-center gap-1 rounded-xl border border-white/10 px-3 py-2 text-[10px] font-semibold text-zinc-300 transition hover:bg-white/10 disabled:opacity-30"
          >
            <ChevronLeft className="h-3.5 w-3.5" /> Atrás
          </button>
          <span className="font-mono text-[10px] text-zinc-500">{currentIndex + 1} / {slides.length}</span>
          {isLastSlide ? (
            <button
              type="button"
              onClick={onSwitchToDashboard}
              className="inline-flex items-center gap-1 rounded-xl bg-white/10 px-3 py-2 text-[10px] font-bold text-white transition hover:bg-white/15"
            >
              Explorar <ChevronRight className="h-3.5 w-3.5" />
            </button>
          ) : (
            <button
              type="button"
              onClick={goNext}
              className="inline-flex items-center gap-1 rounded-xl border border-white/10 bg-white/[0.04] px-3 py-2 text-[10px] font-bold text-white transition hover:bg-white/10"
            >
              Siguiente <ChevronRight className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </section>
    </div>
  );
}

function StoryLabel({ icon: Icon, label }: { icon: typeof Mic; label: string }) {
  return (
    <div className="inline-flex items-center gap-2 rounded-full border border-[#8790ff]/20 bg-[#5865f2]/10 px-3 py-1.5 text-[10px] font-bold uppercase tracking-[0.16em] text-[#bac0ff]">
      <Icon className="h-3 w-3" /> {label}
    </div>
  );
}

function RecapMetric({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl border border-white/10 bg-black/20 p-3">
      <p className="text-[9px] font-bold uppercase tracking-widest text-zinc-500">{label}</p>
      <p className="mt-1 truncate font-display text-lg font-bold text-white">{value}</p>
    </div>
  );
}
