/** Where the figures come from, so the app can label simulated ones. */
export type DataSource = 'LIVE' | 'DEMO' | 'MIXED' | 'NONE';

export interface Briefing {
  headline: string;
  summary: string;
  dataSource: DataSource;
  pace: { current: number; previous: number; changePercent: number | null };
  safeToSpend: number | null;
  safeToSpendNote: string;
  topGoal: { id: string; title: string; progress: number } | null;
  upcomingTrip: { id: string; destination: string; progress: number } | null;
  /** The newest discussion in a circle this member joined. */
  circle: { name: string; title: string; replies: number; isDemo: boolean } | null;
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
  /** Paid on loans each month. The balance line does not include it. */
  monthlyLoanPayments: number;
  points: { label: string; value: number }[];
  milestones: { year: string; date: string; title: string; note: string }[];
}
