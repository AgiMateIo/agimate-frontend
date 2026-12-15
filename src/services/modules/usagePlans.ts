// modules/usagePlans.ts
// Usage plans: one plan per user — the user's own read-only overview plus the
// admin surface over plans, assignments and resets.
import { httpClient } from '../httpClient';
import { API } from '@/config/constants';
import type {
  AssignUsagePlanRequest,
  CreateUsagePlanRequest,
  CreateUsageResetRequest,
  PlanAnalyticsList,
  PlanPressure,
  PublicUsagePlan,
  UpdateUsagePlanRequest,
  UsagePlanOverview,
  UsagePlanResponse,
  UsageResetResponse,
} from '@/types';

const BASE = `${API.ENDPOINTS.CONTROL_API}/manage/admin`;

// `?from=…&to=…` with only the parameters actually given.
function analyticsQuery(params: { from?: string; to?: string }): string {
  const query = new URLSearchParams();
  if (params.from) query.set('from', params.from);
  if (params.to) query.set('to', params.to);
  const encoded = query.toString();
  return encoded ? `?${encoded}` : '';
}

export const usagePlansApi = {
  // --- Own plan ---

  // The caller's overview; not under /admin.
  async getUsagePlan(): Promise<UsagePlanOverview> {
    return httpClient.get<UsagePlanOverview>(`${API.ENDPOINTS.CONTROL_API}/manage/usage-plan/`);
  },

  // Paid plans on the public pricing page; no token needed.
  async getPublicUsagePlans(): Promise<PublicUsagePlan[]> {
    return httpClient.publicGet<PublicUsagePlan[]>(`${API.ENDPOINTS.CONTROL_API}/public/plans/`);
  },

  // The checkout's final step grants the chosen plan as a 30-day gift and
  // answers the fresh overview.
  async grantUsagePlanGift(planId: string): Promise<UsagePlanOverview> {
    return httpClient.post<UsagePlanOverview>(
      `${API.ENDPOINTS.CONTROL_API}/manage/usage-plan/gift`,
      { planId },
    );
  },

  // --- Admin: any user's overview ---

  async getAdminUserUsagePlan(userId: string): Promise<UsagePlanOverview> {
    return httpClient.get<UsagePlanOverview>(
      `${BASE}/usage-plan/${encodeURIComponent(userId)}/`,
    );
  },

  // --- Admin: plans ---

  async getAdminUsagePlans(): Promise<UsagePlanResponse[]> {
    return httpClient.get<UsagePlanResponse[]>(`${BASE}/usage-plans/`);
  },

  async createAdminUsagePlan(data: CreateUsagePlanRequest): Promise<UsagePlanResponse> {
    return httpClient.post<UsagePlanResponse>(`${BASE}/usage-plans/`, data);
  },

  async updateAdminUsagePlan(
    planId: string,
    data: UpdateUsagePlanRequest,
  ): Promise<UsagePlanResponse> {
    return httpClient.patch<UsagePlanResponse>(
      `${BASE}/usage-plans/${encodeURIComponent(planId)}`,
      data,
    );
  },

  async deleteAdminUsagePlan(planId: string): Promise<void> {
    return httpClient.delete<void>(`${BASE}/usage-plans/${encodeURIComponent(planId)}`);
  },

  // --- Admin: assignments ---

  async assignAdminUsagePlan(userId: string, data: AssignUsagePlanRequest): Promise<void> {
    return httpClient.put<void>(
      `${BASE}/usage-plans/assignments/${encodeURIComponent(userId)}`,
      data,
    );
  },

  async unassignAdminUsagePlan(userId: string): Promise<void> {
    return httpClient.delete<void>(
      `${BASE}/usage-plans/assignments/${encodeURIComponent(userId)}`,
    );
  },

  // --- Admin: resets ---

  async createAdminUsageReset(data: CreateUsageResetRequest): Promise<UsageResetResponse> {
    return httpClient.post<UsageResetResponse>(`${BASE}/usage-resets/`, data);
  },

  // --- Admin: analytics ---

  // Spend history across plans in one period.
  async getUsagePlanAnalytics(
    params: { from?: string; to?: string } = {},
  ): Promise<PlanAnalyticsList> {
    return httpClient.get<PlanAnalyticsList>(
      `${BASE}/usage-plans/analytics/${analyticsQuery(params)}`,
    );
  },

  // One plan's window pressure and its heaviest users.
  async getUsagePlanPressure(
    planId: string,
    params: { from?: string; to?: string } = {},
  ): Promise<PlanPressure> {
    return httpClient.get<PlanPressure>(
      `${BASE}/usage-plans/${encodeURIComponent(planId)}/pressure/${analyticsQuery(params)}`,
    );
  },
};
