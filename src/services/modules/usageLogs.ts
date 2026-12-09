// modules/usageLogs.ts
// The admin usage journal: raw charges, one row per model call or paid tool
// call. Only ROLE_ADMIN reaches the path; the page is gated by path prefix.
import { httpClient, buildPagedQuery } from '../httpClient';
import { API } from '@/config/constants';
import type { PagedResponse, UsageLogFilters, UsageLogRow } from '@/types';

const BASE = `${API.ENDPOINTS.CONTROL_API}/manage/admin`;

export const usageLogsApi = {
  // `payer` defaults to PLATFORM on the backend; the UI always sends it so the
  // filter on screen and the rows it sees cannot drift apart.
  async getAdminUsageLog(
    params?: UsageLogFilters & { page?: number; size?: number },
  ): Promise<PagedResponse<UsageLogRow>> {
    const query = buildPagedQuery(
      {
        payer: params?.payer,
        userId: params?.userId,
        agentId: params?.agentId,
        from: params?.from,
        to: params?.to,
        sort: params?.sort,
        direction: params?.direction,
      },
      params,
    );
    return httpClient.get<PagedResponse<UsageLogRow>>(`${BASE}/usage-log/?${query}`);
  },
};
