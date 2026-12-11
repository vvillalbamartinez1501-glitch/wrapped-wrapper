import { useState } from 'react';
import { Header } from './components/Header';
import { HeroSection } from './components/HeroSection';
import { PlatformGrid } from './components/PlatformGrid';
import { UploadModal } from './components/UploadModal';
import { DashboardView } from './components/wrapped/DashboardView';
import { StoriesPlayer } from './components/wrapped/StoriesPlayer';
import { DiscordStoriesPlayer } from './components/discord/DiscordStoriesPlayer';
import { PLATFORMS, PLATFORM_MAP } from './themes/platforms';
import type { PlatformConfig, WrappedReport } from './types/platform';

type ViewMode = 'stories' | 'dashboard';

export function App() {
  const [selectedPlatform, setSelectedPlatform] =
    useState<PlatformConfig | null>(null);
  const [activeReport, setActiveReport] = useState<WrappedReport | null>(null);
  const [viewMode, setViewMode] = useState<ViewMode>('stories');

  const handleReportReady = (report: WrappedReport) => {
    setSelectedPlatform(null);
    setActiveReport(report);
    setViewMode(
      report.spotifyDataset || report.samsungHealthDataset || report.googleDataset
        ? 'dashboard'
        : 'stories',
    );
  };

  const handleGoHome = () => {
    setActiveReport(null);
    setSelectedPlatform(null);
  };

  const activePlatformConfig = activeReport
    ? PLATFORM_MAP[activeReport.platformId]
    : null;

  return (
    <div className="relative min-h-screen bg-[#07080d] text-zinc-100 bg-grid-pattern">
      {/* Ambient top radial glow */}
      <div className="pointer-events-none fixed inset-x-0 top-0 h-[420px] bg-[radial-gradient(ellipse_at_top,_rgba(16,185,129,0.12),_transparent_65%)]" />

      <Header onGoHome={handleGoHome} showBackHome={Boolean(activeReport)} />

      <main className="relative z-10">
        {!activeReport || !activePlatformConfig ? (
          <>
            <HeroSection />
            <PlatformGrid
              platforms={PLATFORMS}
              onSelectPlatform={(platform) => setSelectedPlatform(platform)}
            />
            <footer className="border-t border-white/10 py-8 text-center text-xs text-zinc-500">
              <p>
                wrapped-wrapper • Arquitectura modular 100% Client-Side • Sin
                cookies de rastreo ni servidores externos
              </p>
            </footer>
          </>
        ) : viewMode === 'stories' && activeReport.discordDataset ? (
          <DiscordStoriesPlayer
            dataset={activeReport.discordDataset}
            platform={activePlatformConfig}
            onSwitchToDashboard={() => setViewMode('dashboard')}
            onGoHome={handleGoHome}
          />
        ) : viewMode === 'stories' ? (
          <StoriesPlayer
            report={activeReport}
            platform={activePlatformConfig}
            onSwitchToDashboard={() => setViewMode('dashboard')}
            onGoHome={handleGoHome}
          />
        ) : (
          <DashboardView
            report={activeReport}
            platform={activePlatformConfig}
            onReplayStories={() => setViewMode('stories')}
            onUploadAnother={() => setSelectedPlatform(activePlatformConfig)}
            onGoHome={handleGoHome}
          />
        )}
      </main>

      <UploadModal
        platform={selectedPlatform}
        onClose={() => setSelectedPlatform(null)}
        onReportReady={handleReportReady}
      />
    </div>
  );
}

export default App;
