import { queryOptions, useMutation, useQuery, useQueryClient, useSuspenseQuery } from '@tanstack/react-query';
import apiService, { ApiError } from '@/services/api';
import type { CreateUsageResetRequest, UsagePlanResponse } from '@/types';

export const usagePlanKeys = {
  all: ['usage-plans'] as const,
  ownAll: () => [...usagePlanKeys.all, 'own'] as const,
  own: (userId: string) => [...usagePlanKeys.ownAll(), userId] as const,
  publicList: () => [...usagePlanKeys.all, 'public', 'list'] as const,
  adminList: () => [...usagePlanKeys.all, 'admin', 'list'] as const,
  adminUser: (userId: string) => [...usagePlanKeys.all, 'admin', 'user', userId] as const,
};

export function publicUsagePlansOptions() {
  return queryOptions({
    queryKey: usagePlanKeys.publicList(),
    queryFn: () => apiService.getPublicUsagePlans(),
    // Mirrors the endpoint's Cache-Control: public, max-age=300; an open tab
    // revalidates on the same cadence.
    staleTime: 5 * 60 * 1000,
    refetchInterval: 5 * 60 * 1000,
  });
}

export function usePublicUsagePlansQuery() {
  return useQuery(publicUsagePlansOptions());
}

export function ownUsagePlanOptions(userId: string) {
  return queryOptions({
    queryKey: usagePlanKeys.own(userId),
    queryFn: () => apiService.getUsagePlan(),
  });
}

export function adminUsagePlansOptions() {
  return queryOptions({
    queryKey: usagePlanKeys.adminList(),
    queryFn: () => apiService.getAdminUsagePlans(),
  });
}

export function adminUserUsagePlanOptions(userId: string) {
  return queryOptions({
    queryKey: usagePlanKeys.adminUser(userId),
    queryFn: () => apiService.getAdminUserUsagePlan(userId),
  });
}

// Non-suspense: the dashboard card and the public /plans page must not suspend.
// Disabled without a user id, so a guest never sends the request.
export function useOwnUsagePlanQuery(userId: string | null | undefined) {
  return useQuery({
    ...ownUsagePlanOptions(userId ?? ''),
    enabled: !!userId,
  });
}

export function useGrantUsagePlanGiftMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ planId }: { userId: string; planId: string }) =>
      apiService.grantUsagePlanGift(planId),
    // The response is the fresh overview — show it without a second request.
    onSuccess: (overview, { userId }) => {
      if (userId) queryClient.setQueryData(usagePlanKeys.own(userId), overview);
      else queryClient.invalidateQueries({ queryKey: usagePlanKeys.ownAll() });
    },
    // 404/409 mean the public list or the user's plan changed underneath us.
    onError: (error) => {
      if (!(error instanceof ApiError)) return;
      if (error.status === 404 || error.status === 409) {
        queryClient.invalidateQueries({ queryKey: usagePlanKeys.publicList() });
        queryClient.invalidateQueries({ queryKey: usagePlanKeys.ownAll() });
      }
    },
  });
}

// Suspense: the plans page renders its shell around this.
export function useAdminUsagePlansQuery() {
  return useSuspenseQuery(adminUsagePlansOptions());
}

// Non-suspense with the same options and key: the plan select inside an expanded
// user row must not suspend the users list.
export function useAdminUsagePlansListQuery() {
  return useQuery(adminUsagePlansOptions());
}

// Non-suspense: rendered inside a row that is already on screen.
export function useAdminUserUsagePlanQuery(userId: string) {
  return useQuery(adminUserUsagePlanOptions(userId));
}

// An admin changing a plan may be changing their own, so "own" is invalidated
// beside the affected user and the list.
function useInvalidateUsagePlanWrites() {
  const queryClient = useQueryClient();
  return (userId: string) => {
    queryClient.invalidateQueries({ queryKey: usagePlanKeys.adminList() });
    queryClient.invalidateQueries({ queryKey: usagePlanKeys.adminUser(userId) });
    queryClient.invalidateQueries({ queryKey: usagePlanKeys.ownAll() });
  };
}

export function useAssignUsagePlanMutation() {
  const invalidate = useInvalidateUsagePlanWrites();
  return useMutation({
    mutationFn: ({ userId, planId }: { userId: string; planId: string }) =>
      apiService.assignAdminUsagePlan(userId, { planId }),
    onSuccess: (_data, { userId }) => invalidate(userId),
  });
}

export function useUnassignUsagePlanMutation() {
  const invalidate = useInvalidateUsagePlanWrites();
  return useMutation({
    mutationFn: (userId: string) => apiService.unassignAdminUsagePlan(userId),
    onSuccess: (_data, userId) => invalidate(userId),
  });
}

export function useCreateUsageResetMutation() {
  const invalidate = useInvalidateUsagePlanWrites();
  return useMutation({
    mutationFn: (data: CreateUsageResetRequest) => apiService.createAdminUsageReset(data),
    // Reset's body carries the user it applies to.
    onSuccess: (_data, data) => invalidate(data.userId),
  });
}

export function useUsagePlanCacheActions() {
  const queryClient = useQueryClient();
  return {
    // Replace one row after a save; a list that is not cached is left alone.
    setPlan: (plan: UsagePlanResponse) => {
      queryClient.setQueryData<UsagePlanResponse[]>(usagePlanKeys.adminList(), (prev) =>
        prev ? prev.map((p) => (p.id === plan.id ? plan : p)) : prev
      );
      queryClient.invalidateQueries({ queryKey: usagePlanKeys.publicList() });
    },
    removePlan: (planId: string) => {
      queryClient.setQueryData<UsagePlanResponse[]>(usagePlanKeys.adminList(), (prev) =>
        prev ? prev.filter((p) => p.id !== planId) : prev
      );
      queryClient.invalidateQueries({ queryKey: usagePlanKeys.publicList() });
    },
    invalidateAdminList: () =>
      queryClient.invalidateQueries({ queryKey: usagePlanKeys.adminList() }),
    // Overviews are computed server-side per user and a plan edit can move
    // anyone on it, so both families go rather than the edited plan's holders.
    invalidateOverviews: () => {
      queryClient.invalidateQueries({ queryKey: [...usagePlanKeys.all, 'admin', 'user'] });
      queryClient.invalidateQueries({ queryKey: usagePlanKeys.ownAll() });
    },
  };
}
