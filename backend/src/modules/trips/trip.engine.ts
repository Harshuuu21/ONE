import { DAY_MS, daysBetween } from '../../shared/utils/dates.js';
import { splitProportionally } from '../../shared/utils/money.js';
import { DESTINATIONS, Destination } from './trip.destinations.js';

/** Pure trip planning: rough costs, a starting budget split and a starting itinerary. */
export type BudgetTier = 'BUDGET' | 'COMFORT' | 'PREMIUM';

export interface BreakdownLine {
  label: string;
  planned: number;
}

export interface ItineraryDay {
  day: number;
  title: string;
  activities: string[];
}

/** Multiplies the COMFORT cost. Provisional planning figures, not quotes. */
const TIER_COST: Record<BudgetTier, number> = { BUDGET: 0.7, COMFORT: 1, PREMIUM: 1.8 };

const SPLIT: Record<BudgetTier, Record<string, number>> = {
  BUDGET: { Travel: 35, Stays: 25, Food: 20, 'Local transport': 10, Experiences: 10 },
  COMFORT: { Travel: 30, Stays: 30, Food: 18, 'Local transport': 8, Experiences: 14 },
  PREMIUM: { Travel: 27, Stays: 38, Food: 15, 'Local transport': 6, Experiences: 14 },
};

export function estimateCost(place: Destination, days: number, travelers: number, tier: BudgetTier): number {
  const cost = travelers * (place.travelPerPerson + place.perPersonPerDay * days) * TIER_COST[tier];
  return Math.round(cost / 500) * 500;
}

export const findDestination = (name: string): Destination | undefined => {
  const query = name.trim().toLowerCase();
  return DESTINATIONS.find((d) => {
    const place = d.name.toLowerCase();
    return query.includes(place) || place.includes(query) || d.alsoKnownAs.some((a) => query.includes(a));
  });
};

/** Destinations that fit the budget come first, the closest fit leading. */
export function suggestDestinations(options: { budget?: number; days: number; travelers: number; tier: BudgetTier }) {
  return DESTINATIONS.map((d) => {
    const estimate = estimateCost(d, options.days, options.travelers, options.tier);
    return {
      name: d.name,
      country: d.country,
      image: d.image,
      highlights: d.activities.slice(0, 3),
      estimate,
      withinBudget: options.budget == null ? null : estimate <= options.budget,
    };
  }).sort((a, b) => {
    if (a.withinBudget !== b.withinBudget) return a.withinBudget ? -1 : 1;
    return a.withinBudget ? b.estimate - a.estimate : a.estimate - b.estimate;
  });
}

export function buildBreakdown(budget: number, tier: BudgetTier): BreakdownLine[] {
  const entries = Object.entries(SPLIT[tier]);
  const amounts = splitProportionally(budget, entries.map(([, weight]) => weight));
  return entries.map(([label], i) => ({ label, planned: amounts[i] }));
}

const FREE_DAY = ['Keep the morning open', 'Return to a place you liked', 'Try a neighbourhood you have not seen yet'];
const ACTIVITIES_PER_DAY = 2;

export function buildItinerary(destination: string, days: number): ItineraryDay[] {
  const pool = findDestination(destination)?.activities ?? [];
  return Array.from({ length: days }, (_, i) => {
    const day = i + 1;
    if (day === 1) {
      return {
        day,
        title: `Arrive in ${destination}`,
        activities: ['Check in and settle down', 'Take an easy walk nearby', 'Have an early dinner'],
      };
    }
    if (day === days) return { day, title: 'Head home', activities: ['Pack and check out', 'Travel back'] };
    const activities = pool.slice((i - 1) * ACTIVITIES_PER_DAY, i * ACTIVITIES_PER_DAY);
    return activities.length > 0
      ? { day, title: `Explore ${destination}`, activities }
      : { day, title: 'A day at your own pace', activities: FREE_DAY };
  });
}

export const tripDays = (start: Date | null, end: Date | null): number | null =>
  start && end ? daysBetween(start, end) + 1 : null;

export type TripPhase = 'planning' | 'funding' | 'active' | 'completed';

export function tripPhase(
  trip: { saved: number; startDate: Date | null; endDate: Date | null; isCompleted: boolean },
  now: Date
): TripPhase {
  if (trip.isCompleted || (trip.endDate && now.getTime() > trip.endDate.getTime() + DAY_MS)) return 'completed';
  if (trip.startDate && now >= trip.startDate) return 'active';
  return trip.saved > 0 ? 'funding' : 'planning';
}
