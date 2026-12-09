import { queryOptions, useSuspenseQuery } from '@tanstack/react-query';
import apiService from '@/services/api';

export const usageAnalyticsKeys = {
  all: ['usage-analytics'] as const,
  history: (from: string, to: string) => [...usageAnalyticsKeys.all, 'plans', from, to] as const,
  pressure: (planId: string, from: string, to: string) =>
    [...usageAnalyticsKeys.all, 'pressure', planId, from, to] as const,
};

export function planAnalyticsOptions(from: string, to: string) {
  return queryOptions({
    queryKey: usageAnalyticsKeys.history(from, to),
    queryFn: () => apiService.getUsagePlanAnalytics({ from, to }),
  });
}

export function planPressureOptions(planId: string, from: string, to: string) {
  return queryOptions({
    queryKey: usageAnalyticsKeys.pressure(planId, from, to),
    queryFn: () => apiService.getUsagePlanPressure(planId, { from, to }),
  });
}

// The analytics page renders its shell around these.
export function usePlanAnalyticsQuery(from: string, to: string) {
  return useSuspenseQuery(planAnalyticsOptions(from, to));
}

export function usePlanPressureQuery(planId: string, from: string, to: string) {
  return useSuspenseQuery(planPressureOptions(planId, from, to));
}
