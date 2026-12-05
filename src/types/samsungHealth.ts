export type SamsungHealthMetricType =
  | 'steps'
  | 'sleep_hours'
  | 'activity_minutes'
  | 'distance_km'
  | 'calories'
  | 'heart_rate';

export interface SamsungHealthRecord {
  id: string;
  timestamp: number;
  dateKey: string;
  monthKey: string;
  type: SamsungHealthMetricType;
  value: number;
  unit: string;
  sourceFile: string;
  detail?: string;
}

export interface SamsungHealthDataset {
  isDemo: boolean;
  sourceFileNames: string[];
  records: SamsungHealthRecord[];
  unsupportedFiles: number;
  skippedRows: number;
}
