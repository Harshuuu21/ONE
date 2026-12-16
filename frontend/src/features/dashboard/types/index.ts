/** Where the figures come from, so the app can label simulated ones. */
export type DataSource = 'LIVE' | 'DEMO' | 'MIXED' | 'NONE';

export interface Briefing {
  headline: string;
  summary: string;
  dataSource: DataSource;
  safeToSpend: number | null;
  safeToSpendNote: string;
  topGoal: { id: string; title: string; progress: number } | null;
  upcomingTrip: { id: string; destination: string; progress: number } | null;
  circle: { id: string; name: string; progress: number } | null;
  insights: {
    id: string;
    kind: 'opportunity' | 'caution' | 'win' | 'nudge';
    title: string;
    body: string;
    action: string;
    href: string;
  }[];
}

export interface CalendarEvent {
  id: string;
  title: string;
  type: 'deadline' | 'trip' | 'reminder' | 'milestone';
  date: string;
  href: string;
}

export interface Reports {
  dataSource: DataSource;
  periodDays: number;
  monthlySpending: number;
  monthlySavings: number;
  categories: { key: string; label: string; amount: number; share: number }[];
}

export interface Journey {
  dataSource: DataSource;
  balanceNow: number | null;
  change: number | null;
  growthPercent: number | null;
  points: { label: string; value: number }[];
  milestones: { year: string; date: string; title: string; note: string }[];
}
