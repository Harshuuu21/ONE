'use client';

import { useMemo, useState } from 'react';
import { useResource } from '@/hooks/useResource';
import { SpendingApi } from '../services/spendingApi';
import type { PeriodFilter } from '../types/spending.types';
import { calculateDonutSlices } from '../utils/spendingChart.utils';

export function useSpendingDistribution(initialPeriod: PeriodFilter = 'THIS_MONTH') {
  const [period, setPeriodState] = useState<PeriodFilter>(initialPeriod);
  const [hoveredCategory, setHoveredCategory] = useState<string | null>(null);
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);
  const { data, loading, error, reload } = useResource(`spending/${period}`, () => SpendingApi.getDistribution(period));

  const slices = useMemo(() => calculateDonutSlices(data?.categories ?? []), [data]);
  const activeName = hoveredCategory ?? selectedCategory;

  return {
    period,
    setPeriod: (next: PeriodFilter) => {
      setPeriodState(next);
      setHoveredCategory(null);
      setSelectedCategory(null);
    },
    slices,
    loading,
    error,
    hoveredCategory,
    setHoveredCategory,
    selectedCategory,
    setSelectedCategory,
    activeSlice: slices.find((s) => s.name === activeName || s.categoryId === activeName) ?? null,
    isDemo: data?.isDemo ?? false,
    refetch: () => reload(),
  };
}
