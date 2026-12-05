import { AnimatePresence, motion } from 'framer-motion';
import {
  AlertCircle,
  ChevronDown,
  FileUp,
  HelpCircle,
  Play,
  ShieldCheck,
  Sparkles,
  UploadCloud,
  X,
} from 'lucide-react';
import { useCallback, useRef, useState } from 'react';
import { getPlatformParser } from '../parsers';
import type { PlatformConfig, WrappedReport } from '../types/platform';
import { PlatformIcon } from './PlatformIcon';

interface UploadModalProps {
  platform: PlatformConfig | null;
  onClose: () => void;
  onReportReady: (report: WrappedReport) => void;
}

export function UploadModal({
  platform,
  onClose,
  onReportReady,
}: UploadModalProps) {
  const [isDragging, setIsDragging] = useState(false);
  const [showInstructions, setShowInstructions] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [progress, setProgress] = useState(0);
  const [statusText, setStatusText] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const resetLocalState = useCallback(() => {
    setIsDragging(false);
    setIsProcessing(false);
    setProgress(0);
    setStatusText('');
    setErrorMsg(null);
  }, []);

  const handleClose = () => {
    if (isProcessing) return;
    resetLocalState();
    onClose();
  };

  const processFiles = async (files: File[]) => {
    if (!platform || files.length === 0) return;
    const parser = getPlatformParser(platform.id);
    if (!parser) {
      setErrorMsg(
        `El parser local para ${platform.name} estará disponible próximamente.`,
      );
      return;
    }

    setErrorMsg(null);
    setIsProcessing(true);
    setProgress(5);
    setStatusText('Iniciando lectura en memoria...');

    try {
      const report = await parser.parseFiles(files, (pct, text) => {
        setProgress(pct);
        setStatusText(text);
      });
      setTimeout(() => {
        resetLocalState();
        onReportReady(report);
      }, 280);
    } catch (err) {
      setIsProcessing(false);
      setProgress(0);
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'No pudimos leer el archivo. Verifica que el formato sea correcto.',
      );
    }
  };

  const handleRunDemo = async () => {
    if (!platform) return;
    const parser = getPlatformParser(platform.id);
    if (!parser) return;

    setErrorMsg(null);
    setIsProcessing(true);
    setProgress(10);
    setStatusText('Preparando datos de ejemplo...');

    try {
      const report = await parser.generateDemoReport((pct, text) => {
        setProgress(pct);
        setStatusText(text);
      });
      setTimeout(() => {
        resetLocalState();
        onReportReady(report);
      }, 220);
    } catch (err) {
      setIsProcessing(false);
      setErrorMsg(
        err instanceof Error ? err.message : 'Error generando la demo.',
      );
    }
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
    if (!platform || platform.status !== 'available' || isProcessing) return;

    const droppedFiles = Array.from(e.dataTransfer.files);
    void processFiles(droppedFiles);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const selected = e.target.files ? Array.from(e.target.files) : [];
    if (selected.length > 0) {
      void processFiles(selected);
    }
    e.target.value = '';
  };

  return (
    <AnimatePresence>
      {platform && (
        <motion.div
          key="upload-modal-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-md"
          onClick={handleClose}
        >
          <motion.div
            key="upload-modal-card"
            initial={{ opacity: 0, scale: 0.96, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 12 }}
            transition={{ duration: 0.22, ease: 'easeOut' }}
            onClick={(e) => e.stopPropagation()}
            className="relative w-full max-w-xl overflow-hidden rounded-3xl border border-white/15 bg-[#0d1018] shadow-2xl"
          >
            {/* Top gradient accent */}
            <div
              className="pointer-events-none absolute inset-x-0 top-0 h-32 opacity-40"
              style={{
                background: `radial-gradient(circle at top center, ${platform.theme.glowRgba}, transparent 70%)`,
              }}
            />

            {/* Header */}
            <div className="relative flex items-start justify-between gap-4 border-b border-white/10 px-6 py-5">
              <div className="flex items-center gap-3.5">
                <div
                  className="flex h-12 w-12 items-center justify-center rounded-2xl border border-white/15 bg-black/40"
                  style={{ color: platform.theme.primary }}
                >
                  <PlatformIcon name={platform.iconName} className="h-6 w-6" />
                </div>
                <div>
                  <h3 className="font-display text-xl font-bold text-white">
                    {platform.name} Wrapped
                  </h3>
                  <p className="text-xs text-zinc-400">
                    {platform.acceptedFilesLabel}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={handleClose}
                disabled={isProcessing}
                className="rounded-xl border border-white/10 bg-white/5 p-2 text-zinc-400 transition hover:bg-white/10 hover:text-white disabled:opacity-40"
                aria-label="Cerrar ventana"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Body */}
            <div className="relative space-y-5 p-6">
              {platform.status === 'available' ? (
                <>
                  {/* Dropzone or Processing State */}
                  {isProcessing ? (
                    <div className="rounded-2xl border border-white/10 bg-black/40 p-8 text-center">
                      <div
                        className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl border border-white/15 bg-white/5"
                        style={{ color: platform.theme.primary }}
                      >
                        <Sparkles className="h-7 w-7 animate-pulse" />
                      </div>
                      <p className="font-display text-base font-semibold text-white">
                        Procesando en tu navegador...
                      </p>
                      <p className="mt-1 text-xs text-zinc-400">{statusText}</p>

                      <div className="mt-5 h-2.5 w-full overflow-hidden rounded-full bg-zinc-800">
                        <motion.div
                          className="h-full rounded-full"
                          style={{ backgroundColor: platform.theme.primary }}
                          initial={{ width: '5%' }}
                          animate={{ width: `${progress}%` }}
                          transition={{ duration: 0.25 }}
                        />
                      </div>
                      <p className="mt-2 text-right text-xs font-mono text-zinc-400">
                        {progress}%
                      </p>
                    </div>
                  ) : (
                    <div
                      onDragOver={(e) => {
                        e.preventDefault();
                        setIsDragging(true);
                      }}
                      onDragLeave={() => setIsDragging(false)}
                      onDrop={handleDrop}
                      onClick={() => fileInputRef.current?.click()}
                      role="button"
                      tabIndex={0}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          fileInputRef.current?.click();
                        }
                      }}
                      className={`group cursor-pointer rounded-2xl border-2 border-dashed p-7 text-center transition-all duration-200 ${
                        isDragging
                          ? 'border-emerald-400 bg-emerald-500/10'
                          : 'border-white/15 bg-white/[0.02] hover:border-white/30 hover:bg-white/[0.04]'
                      }`}
                    >
                      <input
                        ref={fileInputRef}
                        type="file"
                        multiple
                        accept={platform.acceptedExtensions.join(',')}
                        onChange={handleFileChange}
                        className="hidden"
                      />

                      <div
                        className="mx-auto mb-3.5 flex h-14 w-14 items-center justify-center rounded-2xl border border-white/10 bg-zinc-900 transition-transform duration-200 group-hover:scale-105"
                        style={{ color: platform.theme.primary }}
                      >
                        <UploadCloud className="h-7 w-7" />
                      </div>

                      <p className="text-sm font-semibold text-white">
                        Arrastra aquí tu archivo o haz clic para seleccionarlo
                      </p>
                      <p className="mt-1.5 text-xs text-zinc-400">
                        Acepta los archivos de datos de {platform.name} en
                        formato{' '}
                        <span className="font-mono text-zinc-300">
                          {platform.acceptedExtensions.join(', ')}
                        </span>
                        .
                      </p>

                      <div className="mt-4 inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-black/40 px-3 py-1 text-[11px] text-zinc-400">
                        <FileUp className="h-3.5 w-3.5 text-emerald-400" />
                        {platform.id === 'spotify'
                          ? 'Puedes seleccionar varios archivos JSON a la vez'
                          : platform.id === 'google'
                            ? 'Puedes seleccionar varios ZIP de Takeout separados a la vez'
                          : 'El archivo se analiza localmente en tu navegador'}
                      </div>
                    </div>
                  )}

                  {/* Error Banner */}
                  {errorMsg && (
                    <div className="flex items-start gap-2.5 rounded-xl border border-red-500/30 bg-red-500/10 p-3.5 text-xs text-red-200">
                      <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-400" />
                      <span>{errorMsg}</span>
                    </div>
                  )}

                  {/* Demo CTA */}
                  {!isProcessing && (
                    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between rounded-2xl border border-white/10 bg-zinc-900/70 p-4">
                      <div>
                        <p className="text-sm font-semibold text-white">
                          ¿No tienes tu archivo a mano?
                        </p>
                        <p className="text-xs text-zinc-400">
                          Explora el Wrapped completo con un historial simulado
                          realista.
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={handleRunDemo}
                        className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-xs font-bold text-black shadow-lg transition hover:brightness-110 active:scale-[0.98]"
                        style={{ backgroundColor: platform.theme.primary }}
                      >
                        <Play className="h-3.5 w-3.5 fill-current" />
                        Probar con datos de ejemplo (Demo)
                      </button>
                    </div>
                  )}
                </>
              ) : (
                <div className="rounded-2xl border border-white/10 bg-zinc-900/60 p-6 text-center">
                  <div
                    className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl border border-white/15 bg-black/40"
                    style={{ color: platform.theme.primary }}
                  >
                    <Sparkles className="h-6 w-6" />
                  </div>
                  <h4 className="font-display text-lg font-bold text-white">
                    Integración en desarrollo
                  </h4>
                  <p className="mt-2 text-sm text-zinc-400">
                    {platform.description}
                  </p>
                  <div className="mt-4 flex flex-wrap justify-center gap-2">
                    {platform.sampleHighlights.map((item) => (
                      <span
                        key={item}
                        className="rounded-lg border border-white/10 bg-black/40 px-2.5 py-1 text-xs text-zinc-300"
                      >
                        {item}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {/* Collapsible Instructions */}
              <div className="overflow-hidden rounded-2xl border border-white/10 bg-white/[0.02]">
                <button
                  type="button"
                  onClick={() => setShowInstructions((prev) => !prev)}
                  className="flex w-full items-center justify-between px-4 py-3 text-left text-xs font-medium text-zinc-200 transition hover:bg-white/[0.03]"
                >
                  <span className="flex items-center gap-2">
                    <HelpCircle className="h-4 w-4 text-zinc-400" />
                    ¿Cómo consigo mis datos de {platform.name}?
                  </span>
                  <ChevronDown
                    className={`h-4 w-4 text-zinc-400 transition-transform duration-200 ${
                      showInstructions ? 'rotate-180' : ''
                    }`}
                  />
                </button>

                <AnimatePresence initial={false}>
                  {showInstructions && (
                    <motion.div
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: 'auto', opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      transition={{ duration: 0.2 }}
                      className="overflow-hidden"
                    >
                      <div className="space-y-3 border-t border-white/10 px-4 py-3.5">
                        {platform.instructions.map((step) => (
                          <div key={step.title}>
                            <p className="text-xs font-semibold text-white">
                              {step.title}
                            </p>
                            <p className="mt-0.5 text-xs leading-relaxed text-zinc-400">
                              {step.detail}
                            </p>
                          </div>
                        ))}
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>

              {/* Privacy Footer */}
              <div className="flex items-center justify-center gap-2 text-[11px] text-zinc-500">
                <ShieldCheck className="h-3.5 w-3.5 text-emerald-500" />
                <span>
                  100% procesamiento local • Ningún archivo sale de tu navegador
                </span>
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
