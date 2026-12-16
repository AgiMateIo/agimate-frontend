import type { MessageError } from '@/types';

export interface QuotaExceededInfo {
  // 'FIVE_HOURS' | 'WEEK' or an unknown future value — callers fall back.
  windowKind: string | null;
  scope: 'PLAN' | 'CAP' | null;
  resetsAt: string | null;
  // Present only when scope is CAP.
  resource: 'LLM' | 'TOOL' | null;
  purpose: string | null;
  connectorCode: string | null;
  toolName: string | null;
}

const WORKER_ERROR_CODES = new Set([
  'agent.step_limit_exceeded',
  'llm.model_unavailable',
  'llm.auth_failed',
  'llm.call_failed',
  'llm.empty_response',
  'llm.response_truncated',
  'llm.response_filtered',
  'internal.error',
]);

export function parseQuotaError(
  error: MessageError | null | undefined,
): QuotaExceededInfo | null {
  if (!error || error.code !== 'plan.quota_exceeded') return null;
  const params = error.params ?? {};
  const scope = params.scope === 'PLAN' || params.scope === 'CAP' ? params.scope : null;
  const resource = params.resource === 'LLM' || params.resource === 'TOOL' ? params.resource : null;
  return {
    windowKind: params.window ?? null,
    scope,
    resetsAt: params.resetsAt ?? null,
    resource,
    purpose: params.purpose ?? null,
    connectorCode: params.connectorCode ?? null,
    toolName: params.toolName ?? null,
  };
}

export function isKnownWorkerError(
  error: MessageError | null | undefined,
): error is MessageError {
  return !!error && WORKER_ERROR_CODES.has(error.code);
}

// The frontend owns the wording for a code it knows, so the server's text is
// not shown beside it.
export function hasOwnErrorUi(error: MessageError | null | undefined): boolean {
  return parseQuotaError(error) !== null || isKnownWorkerError(error);
}
