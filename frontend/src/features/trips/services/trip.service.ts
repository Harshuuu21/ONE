import { api } from '@/services/api';
import type { DestinationIdea, Trip, TripPlan } from '../types';

export const TripService = {
  list: () => api.get<Trip[]>('/trips'),
  suggestions: () => api.get<DestinationIdea[]>('/trips/suggestions'),
  create: (plan: TripPlan) => api.post<Trip>('/trips', plan),
  fund: (id: string, amount: number) => api.post<Trip>(`/trips/${id}/fund`, { amount }),
  addExpense: (id: string, label: string, amount: number) =>
    api.post<Trip>(`/trips/${id}/expenses`, { label, amount }),
  complete: (id: string) => api.patch<Trip>(`/trips/${id}`, { isCompleted: true }),
  remove: (id: string) => api.delete(`/trips/${id}`),
};
