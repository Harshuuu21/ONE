import { addMonths, dayKey, DAY_MS, startOfDay, startOfMonth, startOfWeek } from '../../../shared/utils/dates.js';
import { DateRange, PeriodFilter } from '../spending-analytics.types.js';

const before = (date: Date) => new Date(date.getTime() - 1);

/** First and last instant of a period, in India Standard Time. */
export function calculatePeriodDateRange(
  period: PeriodFilter = 'THIS_MONTH',
  customStart?: Date | string,
  customEnd?: Date | string,
  referenceDate: Date = new Date()
): DateRange {
  const thisMonth = startOfMonth(referenceDate);
  const nextMonth = startOfMonth(referenceDate, 1);

  switch (period) {
    case 'THIS_WEEK': {
      const startDate = startOfWeek(referenceDate);
      return { startDate, endDate: new Date(startDate.getTime() + 7 * DAY_MS - 1) };
    }
    case 'LAST_MONTH':
      return { startDate: startOfMonth(referenceDate, -1), endDate: before(thisMonth) };
    case 'LAST_3_MONTHS':
      return { startDate: startOfMonth(referenceDate, -2), endDate: before(nextMonth) };
    case 'THIS_YEAR': {
      const january = startOfMonth(new Date(`${dayKey(referenceDate).slice(0, 4)}-01-15T00:00:00Z`));
      return { startDate: january, endDate: before(addMonths(january, 12)) };
    }
    case 'CUSTOM': {
      if (!customStart) break;
      const a = startOfDay(new Date(customStart));
      const b = startOfDay(customEnd ? new Date(customEnd) : referenceDate);
      const [first, last] = a <= b ? [a, b] : [b, a];
      return { startDate: first, endDate: new Date(last.getTime() + DAY_MS - 1) };
    }
  }
  return { startDate: thisMonth, endDate: before(nextMonth) };
}
