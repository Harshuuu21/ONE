import { api } from '@/services/api';
import type { Briefing, CalendarEvent, Journey, Reports } from '../types';

export const DashboardService = {
  getBriefing: () => api.get<Briefing>('/dashboard/briefing'),
  getCalendar: () => api.get<CalendarEvent[]>('/dashboard/calendar'),
  getReports: () => api.get<Reports>('/dashboard/reports'),
  getJourney: () => api.get<Journey>('/dashboard/journey'),
};
