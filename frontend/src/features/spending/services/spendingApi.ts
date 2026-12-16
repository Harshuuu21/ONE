import { api } from '@/services/api';
import type {
  CategoryCorrectionRequest,
  CategoryCorrectionResponse,
  PeriodFilter,
  SpendingDistributionResponse,
} from '../types/spending.types';

export const SpendingApi = {
  getDistribution: (period: PeriodFilter) =>
    api.get<SpendingDistributionResponse>('/spending/distribution', { period }),
  correctCategory: (transactionId: string, input: CategoryCorrectionRequest) =>
    api.patch<CategoryCorrectionResponse>(`/spending/transactions/${transactionId}/category`, input),
};
