import type { UsagePlanOverview } from '@/types';

// Frontend catalogue keyed by the backend plan `code`: prices, copy and card
// order live here; availability and plan ids come from GET /public/plans/.
export const PLAN_CATALOG = ['free', 'plus', 'pro'] as const;
export type PlanCatalogCode = (typeof PLAN_CATALOG)[number];
export const POPULAR_CODE: PlanCatalogCode = 'plus';

export function isCatalogCode(code: string): code is PlanCatalogCode {
  return (PLAN_CATALOG as readonly string[]).includes(code);
}

export function planTierOf(overview: UsagePlanOverview | undefined): PlanCatalogCode | null {
  if (!overview) return null;
  if (overview.plan.source === 'FREE') return 'free';
  const code = overview.plan.code.toLowerCase();
  return isCatalogCode(code) ? code : null;
}
