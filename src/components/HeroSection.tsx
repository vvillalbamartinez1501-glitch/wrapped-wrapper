import { motion } from 'framer-motion';
import { Cpu, FileArchive, Lock, Sparkles } from 'lucide-react';

export function HeroSection() {
  return (
    <section className="relative mx-auto max-w-6xl px-4 pb-10 pt-12 sm:px-6 sm:pt-16">
      <motion.div
        initial={{ opacity: 0, y: 18 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.55, ease: 'easeOut' }}
        className="max-w-3xl"
      >
        <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.04] px-3.5 py-1.5 text-xs font-medium text-zinc-300">
          <Sparkles className="h-3.5 w-3.5 text-emerald-400" />
          <span>Local-First Analytics • Cero servidores, cero rastreo</span>
        </div>

        <h1 className="font-display text-4xl font-bold tracking-tight text-white sm:text-6xl sm:leading-[1.08]">
          Tus datos,{' '}
          <span className="bg-gradient-to-r from-emerald-300 via-cyan-300 to-indigo-400 bg-clip-text text-transparent">
            tu historia.
          </span>
        </h1>

        <p className="mt-5 max-w-2xl text-base leading-relaxed text-zinc-400 sm:text-lg">
          Sube tus historiales y descubre tus estadísticas ocultas. Transforma
          tus exportaciones GDPR y Google Takeout en experiencias estilo{' '}
          <span className="text-zinc-200 font-medium">Wrapped</span> directamente
          en la memoria de tu navegador.
        </p>

        <div className="mt-7 flex flex-wrap gap-3 text-xs text-zinc-300">
          <div className="flex items-center gap-2 rounded-xl border border-white/10 bg-zinc-900/60 px-3.5 py-2">
            <FileArchive className="h-4 w-4 text-emerald-400" />
            <span>Lee JSON, CSV y .ZIP sin descomprimir</span>
          </div>
          <div className="flex items-center gap-2 rounded-xl border border-white/10 bg-zinc-900/60 px-3.5 py-2">
            <Cpu className="h-4 w-4 text-cyan-400" />
            <span>Cálculo instantáneo en memoria</span>
          </div>
          <div className="flex items-center gap-2 rounded-xl border border-white/10 bg-zinc-900/60 px-3.5 py-2">
            <Lock className="h-4 w-4 text-indigo-400" />
            <span>Sin backend ni subida a la nube</span>
          </div>
        </div>
      </motion.div>
    </section>
  );
}
