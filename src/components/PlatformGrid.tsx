import { motion } from 'framer-motion';
import { ArrowUpRight, Clock, FileCode2, Play } from 'lucide-react';
import type { PlatformConfig } from '../types/platform';
import { PlatformIcon } from './PlatformIcon';

interface PlatformGridProps {
  platforms: PlatformConfig[];
  onSelectPlatform: (platform: PlatformConfig) => void;
}

export function PlatformGrid({
  platforms,
  onSelectPlatform,
}: PlatformGridProps) {
  return (
    <section className="mx-auto max-w-6xl px-4 pb-20 sm:px-6">
      <div className="mb-6 flex items-end justify-between gap-4">
        <div>
          <h2 className="font-display text-xl font-bold text-white sm:text-2xl">
            Elige una fuente de datos
          </h2>
          <p className="mt-1 text-sm text-zinc-400">
            Haz clic en cualquier plataforma para subir tu exportación o probar
            con una demo interactiva.
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
        {platforms.map((platform, idx) => {
          const isAvailable = platform.status === 'available';

          return (
            <motion.button
              key={platform.id}
              type="button"
              onClick={() => onSelectPlatform(platform)}
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.4, delay: idx * 0.05 }}
              whileHover={{ y: -4 }}
              className={`group relative flex flex-col justify-between overflow-hidden rounded-2xl border border-white/10 bg-zinc-900/65 p-6 text-left backdrop-blur-md transition-all duration-300 focus:outline-none focus:ring-2 focus:ring-white/25 ${
                platform.theme.borderHoverClass
              } ${platform.bentoSpanClass ?? ''}`}
            >
              {/* Subtle colored glow on hover */}
              <div
                className={`pointer-events-none absolute inset-0 bg-gradient-to-br ${platform.theme.gradientClass} opacity-45 transition-opacity duration-300 group-hover:opacity-90`}
              />
              <div
                className="pointer-events-none absolute -right-14 -top-14 h-44 w-44 rounded-full opacity-0 blur-3xl transition-opacity duration-500 group-hover:opacity-100"
                style={{ backgroundColor: platform.theme.glowRgba }}
              />

              <div className="relative z-10">
                {/* Top Row: Icon & Status */}
                <div className="flex items-start justify-between gap-3">
                  <div
                    className="flex h-12 w-12 items-center justify-center rounded-xl border border-white/15 bg-black/40 shadow-inner transition-transform duration-300 group-hover:scale-105"
                    style={{ color: platform.theme.primary }}
                  >
                    <PlatformIcon name={platform.iconName} className="h-6 w-6" />
                  </div>

                  {isAvailable ? (
                    <span
                      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-semibold ${platform.theme.badgeClass}`}
                    >
                      <span
                        className="h-1.5 w-1.5 rounded-full"
                        style={{ backgroundColor: platform.theme.primary }}
                      />
                      Disponible
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-white/5 px-2.5 py-1 text-xs font-medium text-zinc-400">
                      <Clock className="h-3 w-3" />
                      Próximamente
                    </span>
                  )}
                </div>

                {/* Title & Description */}
                <div className="mt-5">
                  <h3 className="font-display text-xl font-bold text-white">
                    {platform.name}
                  </h3>
                  <p className="mt-0.5 text-xs font-medium text-zinc-300">
                    {platform.subtitle}
                  </p>
                  <p className="mt-3 text-sm leading-relaxed text-zinc-400">
                    {platform.description}
                  </p>
                </div>

                {/* Highlight pills for featured wide card */}
                {isAvailable && (
                  <div className="mt-4 flex flex-wrap gap-2">
                    {platform.sampleHighlights.map((highlight) => (
                      <span
                        key={highlight}
                        className="rounded-lg border border-white/10 bg-black/30 px-2.5 py-1 text-xs text-zinc-300"
                      >
                        {highlight}
                      </span>
                    ))}
                  </div>
                )}
              </div>

              {/* Bottom Footer */}
              <div className="relative z-10 mt-6 flex flex-wrap items-center justify-between gap-2 border-t border-white/10 pt-4">
                <div className="flex items-center gap-1.5 text-xs text-zinc-400">
                  <FileCode2 className="h-3.5 w-3.5 shrink-0 text-zinc-500" />
                  <span className="truncate max-w-[230px] sm:max-w-[290px]">
                    {platform.acceptedFilesLabel}
                  </span>
                </div>

                <span
                  className="inline-flex items-center gap-1 text-xs font-semibold transition-transform duration-200 group-hover:translate-x-0.5"
                  style={{
                    color: isAvailable ? platform.theme.primary : '#a1a1aa',
                  }}
                >
                  {isAvailable ? (
                    <>
                      <Play className="h-3.5 w-3.5 fill-current" />
                      Abrir
                    </>
                  ) : (
                    <>
                      Detalles
                      <ArrowUpRight className="h-3.5 w-3.5" />
                    </>
                  )}
                </span>
              </div>
            </motion.button>
          );
        })}
      </div>
    </section>
  );
}
