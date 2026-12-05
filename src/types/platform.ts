import type { SpotifyHistoryDataset } from './spotify';
import type { DiscordHistoryDataset } from './discord';
import type { SamsungHealthDataset } from './samsungHealth';
import type { GoogleTakeoutDataset } from './google';

export type PlatformId =
  | 'spotify'
  | 'samsung-health'
  | 'discord'
  | 'google'
  | 'youtube'
  | 'messaging'
  | 'custom';

export type PlatformStatus = 'available' | 'coming-soon';

export interface PlatformTheme {
  /** Primary accent hex color */
  primary: string;
  /** Secondary accent hex color */
  secondary: string;
  /** Subtle glow rgba for dark cards */
  glowRgba: string;
  /** Tailwind gradient classes for accents */
  gradientClass: string;
  /** Border hover class */
  borderHoverClass: string;
  /** Badge background/text classes */
  badgeClass: string;
  /** Chart bar/area fill */
  chartFill: string;
  /** Chart secondary fill */
  chartSecondary: string;
}

export interface PlatformInstructionStep {
  title: string;
  detail: string;
}

export interface PlatformConfig {
  id: PlatformId;
  name: string;
  subtitle: string;
  description: string;
  status: PlatformStatus;
  acceptedFilesLabel: string;
  acceptedExtensions: string[];
  iconName:
    | 'Music2'
    | 'HeartPulse'
    | 'MessageSquare'
    | 'PlaySquare'
    | 'MessagesSquare'
    | 'Sparkles';
  bentoSpanClass?: string;
  theme: PlatformTheme;
  instructions: PlatformInstructionStep[];
  sampleHighlights: string[];
}

export interface RankedItem {
  name: string;
  subtitle?: string;
  value: number;
  formattedValue: string;
  percentage: number;
  count?: number;
}

export interface HourlyPoint {
  hour: number;
  label: string;
  value: number;
}

export interface MonthlyPoint {
  monthKey: string;
  label: string;
  value: number;
  secondaryValue?: number;
}

export interface WeekdayPoint {
  day: string;
  value: number;
}

export interface WrappedMetric {
  id: string;
  label: string;
  value: string;
  sublabel?: string;
  accent?: boolean;
}

export interface StorySlideData {
  id: string;
  kicker: string;
  headline: string;
  highlightValue?: string;
  highlightUnit?: string;
  description: string;
  variant:
    | 'intro'
    | 'hero-stat'
    | 'top-list'
    | 'peak-hour'
    | 'monthly-rhythm'
    | 'persona';
  items?: RankedItem[];
  hourlyData?: HourlyPoint[];
  monthlyData?: MonthlyPoint[];
  peakHour?: number;
  personaTitle?: string;
  personaTags?: string[];
}

export interface WrappedReport {
  platformId: PlatformId;
  platformName: string;
  isDemo: boolean;
  generatedAt: string;
  dateRangeLabel: string;
  totalEventsAnalyzed: number;
  sourceFileNames: string[];
  headlineTitle: string;
  headlineSubtitle: string;
  personaBadge: string;
  personaDescription: string;
  metrics: WrappedMetric[];
  topPrimary: RankedItem[];
  topPrimaryLabel: string;
  topSecondary: RankedItem[];
  topSecondaryLabel: string;
  hourlyActivity: HourlyPoint[];
  peakHour: number;
  peakHourLabel: string;
  monthlyActivity: MonthlyPoint[];
  monthlyMetricLabel: string;
  weekdayActivity: WeekdayPoint[];
  slides: StorySlideData[];
  /** Full raw history dataset for platforms supporting multi-view history exploration */
  spotifyDataset?: SpotifyHistoryDataset;
  discordDataset?: DiscordHistoryDataset;
  samsungHealthDataset?: SamsungHealthDataset;
  googleDataset?: GoogleTakeoutDataset;
}
