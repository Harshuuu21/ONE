export type TripTab = 'planning' | 'funding' | 'itinerary' | 'community';
export type BudgetTier = 'BUDGET' | 'COMFORT' | 'PREMIUM';

export interface Trip {
  id: string;
  destination: string;
  image: string | null;
  dates: string;
  days: number;
  budget: number;
  saved: number;
  spent: number;
  remaining: number;
  travelers: number;
  budgetTier: BudgetTier;
  status: 'planning' | 'funding' | 'active' | 'completed';
  breakdown: { label: string; planned: number; spent: number; tone: string }[];
  itinerary: { day: number; title: string; activities: string[] }[];
  intelligence: string;
}

export interface TripPlan {
  destination: string;
  budget: number;
  startDate?: string;
  endDate?: string;
  travelersCount: number;
  budgetTier: BudgetTier;
}

export interface DestinationIdea {
  name: string;
  country: string;
  image: string | null;
  estimate: number;
}

export interface TravelGroup {
  id: string;
  name: string;
  topic: string;
  memberCount: number;
  isJoined: boolean;
}
