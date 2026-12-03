import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  LayoutDashboard,
  Pause,
  Play,
  Sparkles,
} from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import {
  Bar,
  BarChart,
  Cell,
  ResponsiveContainer,
  XAxis,
} from 'recharts';
import type {
  PlatformConfig,
  StorySlideData,
  WrappedReport,
} from '../../types/platform';
import { PlatformIcon } from '../PlatformIcon';

interface StoriesPlayerProps {
  report: WrappedReport;
  platform: PlatformConfig;
  onSwitchToDashboard: () => void;
  onGoHome: () => void;
}

const SLIDE_DURATION_MS = 6500;

function AnimatedBigNumber({ value }: { value: string }) {
  return (
    <motion.span
      initial={{ opacity: 0, scale: 0.8, y: 20 }}
      animate={{ opacity: 1, scale: 1, y: 0 }}
      transition={{ type: 'spring', stiffness: 160, damping: 18 }}
      className="inline-block font-display text-5xl font-extrabold tracking-tight text-white sm:text-7xl"
    >
      {value}
    </motion.span>
  );
}

const SLIDE_GRADIENTS = [
  'radial-gradient(circle at 20% 20%, rgba(29, 185, 84, 0.35), transparent 55%), radial-gradient(circle at 80% 80%, rgba(16, 185, 129, 0.25), transparent 55%)',
  'radial-gradient(circle at 80% 20%, rgba(6, 182, 212, 0.35), transparent 55%), radial-gradient(circle at 20% 80%, rgba(29, 185, 84, 0.25), transparent 55%)',
  'radial-gradient(circle at 50% 15%, rgba(168, 85, 247, 0.32), transparent 55%), radial-gradient(circle at 80% 85%, rgba(29, 185, 84, 0.25), transparent 55%)',
  'radial-gradient(circle at 15% 75%, rgba(236, 72, 153, 0.3), transparent 55%), radial-gradient(circle at 85% 25%, rgba(59, 130, 246, 0.28), transparent 55%)',
  'radial-gradient(circle at 75% 20%, rgba(245, 158, 11, 0.3), transparent 55%), radial-gradient(circle at 25% 80%, rgba(29, 185, 84, 0.25), transparent 55%)',
  'radial-gradient(circle at 25% 25%, rgba(16, 185, 129, 0.35), transparent 55%), radial-gradient(circle at 80% 75%, rgba(99, 102, 241, 0.3), transparent 55%)',
  'radial-gradient(circle at 50% 35%, rgba(29, 185, 84, 0.4), transparent 60%), radial-gradient(circle at 20% 90%, rgba(6, 182, 212, 0.25), transparent 50%)',
];

export function StoriesPlayer({
  report,
  platform,
  onSwitchToDashboard,
  onGoHome,
}: StoriesPlayerProps) {
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const [progressPct, setProgressPct] = useState(0);

  const slides = report.slides;
  const totalSlides = slides.length;
  const currentSlide: StorySlideData = slides[currentIndex];
  const isLastSlide = currentIndex === totalSlides - 1;

  const goNext = useCallback(() => {
    setProgressPct(0);
    setCurrentIndex((prev) => (prev < totalSlides - 1 ? prev + 1 : prev));
  }, [totalSlides]);

  const goPrev = useCallback(() => {
    setProgressPct(0);
    setCurrentIndex((prev) => (prev > 0 ? prev - 1 : 0));
  }, []);

  // Auto-advance timer
  useEffect(() => {
    if (isPaused || isLastSlide) return;

    const tickMs = 50;
    const step = (tickMs / SLIDE_DURATION_MS) * 100;
    const timer = window.setInterval(() => {
      setProgressPct((prev) => {
        if (prev + step >= 100) {
          goNext();
          return 0;
        }
        return prev + step;
      });
    }, tickMs);

    return () => window.clearInterval(timer);
  }, [isPaused, isLastSlide, currentIndex, goNext]);

  // Keyboard navigation
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight') {
        goNext();
      } else if (e.key === 'ArrowLeft') {
        goPrev();
      } else if (e.key === ' ') {
        e.preventDefault();
        setIsPaused((p) => !p);
      } else if (e.key === 'Escape') {
        onSwitchToDashboard();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [goNext, goPrev, onSwitchToDashboard]);

  return (
    <div className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-[#05060a] p-0 sm:p-6">
      {/* Ambient background glow */}
      <div
        className="pointer-events-none absolute inset-0 transition-all duration-700"
        style={{
          background: SLIDE_GRADIENTS[currentIndex % SLIDE_GRADIENTS.length],
        }}
      />

      {/* Top utility bar outside card on desktop */}
      <div className="relative z-20 mb-3 flex w-full max-w-lg items-center justify-between px-4 pt-3 sm:px-0 sm:pt-0">
        <button
          type="button"
          onClick={onGoHome}
          className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-black/50 px-3 py-1.5 text-xs font-medium text-zinc-300 backdrop-blur-md transition hover:bg-white/10 hover:text-white"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Inicio
        </button>

        <button
          type="button"
          onClick={onSwitchToDashboard}
          className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/10 px-3.5 py-1.5 text-xs font-semibold text-white backdrop-blur-md transition hover:bg-white/20"
        >
          <LayoutDashboard className="h-3.5 w-3.5" />
          Ver Dashboard Resumen
        </button>
      </div>

      {/* Story Card Frame (9:16 mobile feel on desktop, fullscreen on mobile) */}
      <div className="relative z-10 flex h-full w-full max-w-lg flex-col overflow-hidden bg-[#0b0e16]/90 shadow-2xl sm:h-[760px] sm:max-h-[84vh] sm:rounded-3xl sm:border sm:border-white/15 backdrop-blur-xl">
        {/* Slide background gradient inside frame */}
        <div
          className="pointer-events-none absolute inset-0 opacity-80 transition-all duration-700"
          style={{
            background: SLIDE_GRADIENTS[currentIndex % SLIDE_GRADIENTS.length],
          }}
        />

        {/* Progress Bars */}
        <div className="relative z-20 flex gap-1.5 px-4 pt-4">
          {slides.map((slide, idx) => {
            const width =
              idx < currentIndex
                ? '100%'
                : idx === currentIndex
                  ? isLastSlide
                    ? '100%'
                    : `${progressPct}%`
                  : '0%';
            return (
              <button
                key={slide.id}
                type="button"
                aria-label={`Ir a diapositiva ${idx + 1}`}
                onClick={() => {
                  setCurrentIndex(idx);
                  setProgressPct(0);
                }}
                className="h-1.5 flex-1 overflow-hidden rounded-full bg-white/20"
              >
                <div
                  className="h-full rounded-full transition-[width] duration-75"
                  style={{
                    width,
                    backgroundColor: platform.theme.primary,
                  }}
                />
              </button>
            );
          })}
        </div>

        {/* Header inside Story */}
        <div className="relative z-20 flex items-center justify-between px-5 pt-4">
          <div className="flex items-center gap-2.5">
            <div
              className="flex h-8 w-8 items-center justify-center rounded-lg border border-white/15 bg-black/40"
              style={{ color: platform.theme.primary }}
            >
              <PlatformIcon name={platform.iconName} className="h-4 w-4" />
            </div>
            <div>
              <p className="text-xs font-bold text-white">
                {platform.name} Wrapped
              </p>
              <p className="text-[11px] text-zinc-400">
                {report.dateRangeLabel}
                {report.isDemo ? ' • Demo' : ''}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setIsPaused((p) => !p)}
            className="rounded-full border border-white/15 bg-black/40 p-2 text-zinc-200 transition hover:bg-white/15"
            aria-label={isPaused ? 'Reanudar' : 'Pausar'}
          >
            {isPaused ? (
              <Play className="h-3.5 w-3.5 fill-current" />
            ) : (
              <Pause className="h-3.5 w-3.5" />
            )}
          </button>
        </div>

        {/* Main Animated Slide Content */}
        <div className="relative z-10 flex flex-1 flex-col justify-center px-6 py-6">
          <AnimatePresence mode="wait">
            <motion.div
              key={currentSlide.id}
              initial={{ opacity: 0, y: 24, scale: 0.97 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -18, scale: 0.97 }}
              transition={{ duration: 0.35, ease: 'easeOut' }}
              className="space-y-5"
            >
              <span
                className="inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[11px] font-bold tracking-wider uppercase"
                style={{
                  borderColor: `${platform.theme.primary}55`,
                  backgroundColor: `${platform.theme.primary}20`,
                  color: platform.theme.secondary,
                }}
              >
                <Sparkles className="h-3 w-3" />
                {currentSlide.kicker}
              </span>

              <h2 className="font-display text-3xl font-extrabold leading-tight text-white sm:text-4xl">
                {currentSlide.headline}
              </h2>

              {currentSlide.highlightValue && (
                <div className="py-2">
                  <AnimatedBigNumber value={currentSlide.highlightValue} />
                  {currentSlide.highlightUnit && (
                    <p
                      className="mt-1 font-display text-lg font-bold uppercase tracking-wide"
                      style={{ color: platform.theme.primary }}
                    >
                      {currentSlide.highlightUnit}
                    </p>
                  )}
                </div>
              )}

              {/* Top 5 list variant */}
              {currentSlide.variant === 'top-list' && currentSlide.items && (
                <div className="space-y-2.5 pt-1">
                  {currentSlide.items.map((item, i) => (
                    <motion.div
                      key={`${item.name}-${i}`}
                      initial={{ opacity: 0, x: -16 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ delay: 0.12 + i * 0.08 }}
                      className="relative overflow-hidden rounded-2xl border border-white/10 bg-black/45 p-3.5"
                    >
                      <div
                        className="absolute inset-y-0 left-0 opacity-20"
                        style={{
                          width: `${item.percentage}%`,
                          backgroundColor: platform.theme.primary,
                        }}
                      />
                      <div className="relative z-10 flex items-center justify-between gap-3">
                        <div className="flex min-w-0 items-center gap-3">
                          <span
                            className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg font-display text-sm font-bold text-black"
                            style={{
                              backgroundColor:
                                i === 0 ? platform.theme.primary : '#e4e4e7',
                            }}
                          >
                            {i + 1}
                          </span>
                          <div className="min-w-0">
                            <p className="truncate text-sm font-bold text-white">
                              {item.name}
                            </p>
                            {item.subtitle && (
                              <p className="truncate text-xs text-zinc-400">
                                {item.subtitle}
                              </p>
                            )}
                          </div>
                        </div>
                        <span className="shrink-0 font-mono text-xs font-semibold text-zinc-200">
                          {item.formattedValue}
                        </span>
                      </div>
                    </motion.div>
                  ))}
                </div>
              )}

              {/* Peak hour chart inside story */}
              {currentSlide.variant === 'peak-hour' &&
                currentSlide.hourlyData && (
                  <div className="h-44 w-full rounded-2xl border border-white/10 bg-black/40 p-3">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={currentSlide.hourlyData}>
                        <XAxis
                          dataKey="hour"
                          tick={{ fill: '#a1a1aa', fontSize: 10 }}
                          tickLine={false}
                          axisLine={false}
                          interval={3}
                          tickFormatter={(h) => `${h}h`}
                        />
                        <Bar dataKey="value" radius={[4, 4, 0, 0]}>
                          {currentSlide.hourlyData.map((entry) => (
                            <Cell
                              key={`hour-${entry.hour}`}
                              fill={
                                entry.hour === currentSlide.peakHour
                                  ? platform.theme.primary
                                  : 'rgba(255,255,255,0.22)'
                              }
                            />
                          ))}
                        </Bar>
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                )}

              {/* Monthly chart inside story */}
              {currentSlide.variant === 'monthly-rhythm' &&
                currentSlide.monthlyData && (
                  <div className="h-44 w-full rounded-2xl border border-white/10 bg-black/40 p-3">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={currentSlide.monthlyData}>
                        <XAxis
                          dataKey="label"
                          tick={{ fill: '#a1a1aa', fontSize: 10 }}
                          tickLine={false}
                          axisLine={false}
                        />
                        <Bar
                          dataKey="value"
                          fill={platform.theme.primary}
                          radius={[6, 6, 0, 0]}
                        />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                )}

              {/* Persona tags */}
              {currentSlide.variant === 'persona' && currentSlide.personaTags && (
                <div className="flex flex-wrap gap-2 pt-1">
                  {currentSlide.personaTags.map((tag) => (
                    <span
                      key={tag}
                      className="rounded-xl border border-white/15 bg-black/40 px-3 py-1.5 text-xs font-medium text-zinc-200"
                    >
                      #{tag}
                    </span>
                  ))}
                </div>
              )}

              <p className="text-sm leading-relaxed text-zinc-300">
                {currentSlide.description}
              </p>

              {isLastSlide && (
                <div className="pt-3">
                  <button
                    type="button"
                    onClick={onSwitchToDashboard}
                    className="inline-flex w-full items-center justify-center gap-2 rounded-2xl px-5 py-3.5 text-sm font-bold text-black shadow-xl transition hover:brightness-110"
                    style={{ backgroundColor: platform.theme.primary }}
                  >
                    <LayoutDashboard className="h-4 w-4" />
                    Abrir Dashboard Completo & Descargar PNG
                  </button>
                </div>
              )}
            </motion.div>
          </AnimatePresence>
        </div>

        {/* Bottom Navigation Controls */}
        <div className="relative z-20 flex items-center justify-between border-t border-white/10 bg-black/40 px-5 py-3.5">
          <button
            type="button"
            onClick={goPrev}
            disabled={currentIndex === 0}
            className="inline-flex items-center gap-1 rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-xs font-medium text-zinc-200 transition hover:bg-white/10 disabled:opacity-30"
          >
            <ChevronLeft className="h-4 w-4" />
            Anterior
          </button>

          <span className="font-mono text-xs text-zinc-400">
            {currentIndex + 1} / {totalSlides}
          </span>

          {isLastSlide ? (
            <button
              type="button"
              onClick={onSwitchToDashboard}
              className="inline-flex items-center gap-1 rounded-xl px-3.5 py-2 text-xs font-bold text-black transition hover:brightness-110"
              style={{ backgroundColor: platform.theme.primary }}
            >
              Resumen
              <ChevronRight className="h-4 w-4" />
            </button>
          ) : (
            <button
              type="button"
              onClick={goNext}
              className="inline-flex items-center gap-1 rounded-xl border border-white/15 bg-white/10 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-white/20"
            >
              Siguiente
              <ChevronRight className="h-4 w-4" />
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
