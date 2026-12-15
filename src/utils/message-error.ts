import type { MessageError } from '@/types';

export interface QuotaExceededInfo {
  // 'FIVE_HOURS' | 'WEEK' or an unknown future value — callers fall back.
  windowKind: string | null;
  scope: 'PLAN' | 'CAP' | null;
  resetsAt: string | null;
}

// Only `plan.quota_exceeded` has a UI of its own; every other code is text-only.
export function parseQuotaError(
  error: MessageError | null | undefined,
): QuotaExceededInfo | null {
  if (!error || error.code !== 'plan.quota_exceeded') return null;
  const params = error.params ?? {};
  const scope = params.scope === 'PLAN' || params.scope === 'CAP' ? params.scope : null;
  return {
    windowKind: params.window ?? null,
    scope,
    resetsAt: params.resetsAt ?? null,
  };
}
