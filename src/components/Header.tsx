import { Layers, ShieldCheck } from 'lucide-react';

interface HeaderProps {
  onGoHome?: () => void;
  showBackHome?: boolean;
}

export function Header({ onGoHome, showBackHome = false }: HeaderProps) {
  return (
    <header className="sticky top-0 z-40 border-b border-white/10 bg-[#07080d]/80 backdrop-blur-xl">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3.5 sm:px-6">
        <button
          type="button"
          onClick={onGoHome}
          className="group flex items-center gap-3 text-left focus:outline-none"
        >
          <div className="relative flex h-10 w-10 items-center justify-center rounded-xl border border-white/15 bg-gradient-to-br from-emerald-500/25 via-cyan-500/15 to-violet-500/25 shadow-lg shadow-emerald-500/10 transition-transform duration-300 group-hover:scale-105">
            <Layers className="h-5 w-5 text-emerald-300" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="font-display text-lg font-bold tracking-tight text-white">
                wrapped-wrapper
              </span>
              {showBackHome && (
                <span className="rounded-md border border-white/10 bg-white/5 px-2 py-0.5 text-[11px] font-medium text-zinc-400">
                  Inicio
                </span>
              )}
            </div>
            <p className="hidden text-xs text-zinc-400 sm:block">
              Tus archivos GDPR convertidos en historias interactivas
            </p>
          </div>
        </button>

        <div
          className="flex items-center gap-2 rounded-full border border-emerald-500/25 bg-emerald-500/10 px-3 py-1.5 text-xs font-medium text-emerald-300 shadow-sm shadow-emerald-500/10"
          title="Procesamiento 100% en tu navegador sin servidor ni envío de archivos"
        >
          <span className="relative flex h-2 w-2 shrink-0">
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
            <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-400" />
          </span>
          <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
          <span className="hidden sm:inline">
            100% Local • Tus datos nunca salen de tu dispositivo
          </span>
          <span className="sm:hidden">100% Local</span>
        </div>
      </div>
    </header>
  );
}
