// modules/usagePlans.ts
// Usage plans: one plan per user — the user's own read-only overview plus the
// admin surface over plans, assignments and resets.
import { httpClient } from '../httpClient';
import { API } from '@/config/constants';
import type {
  AssignUsagePlanRequest,
  CreateUsagePlanRequest,
  CreateUsageResetRequest,
  UpdateUsagePlanRequest,
  UsagePlanOverview,
  UsagePlanResponse,
  UsageResetResponse,
} from '@/types';

const BASE = `${API.ENDPOINTS.CONTROL_API}/manage/admin`;

export const usagePlansApi = {
  // --- Own plan ---

  // The caller's overview; not under /admin.
  async getUsagePlan(): Promise<UsagePlanOverview> {
    return httpClient.get<UsagePlanOverview>(`${API.ENDPOINTS.CONTROL_API}/manage/usage-plan/`);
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
};
