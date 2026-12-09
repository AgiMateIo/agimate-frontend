// The admin usage journal: one row per charge — a model call or a paid tool
// call. Names are not part of a row (ids only), so the screen resolves what it
// can and shows short ids for the rest.
import type { UsageResource } from './usage-plans';

export type UsageLogPayer = 'PLATFORM' | 'USER';

// 'ALL' is the UI's "no payer filter" value; the request sends it verbatim.
export type UsageLogPayerFilter = UsageLogPayer | 'ALL';

export type UsageLogPricingMode = 'REPORTED' | 'ESTIMATE' | 'ESTIMATE_FALLBACK' | 'FREE';

export type UsageLogSort =
  | 'CREATED_AT'
  | 'POINTS'
  | 'INPUT_TOKENS'
  | 'OUTPUT_TOKENS'
  | 'CACHE_READ_TOKENS'
  | 'CACHE_WRITE_TOKENS';

export type UsageLogDirection = 'ASC' | 'DESC';

export interface UsageLogRow {
  id: string;
  callId: string;
  // null when the worker did not know the run.
  runId: string | null;
  userId: string;
  agentId: string;
  // null on tool rows.
  providerId: string | null;
  model: string | null;
  modelPurpose: string | null;
  resource: UsageResource;
  // null on LLM rows.
  connectorCode: string | null;
  toolName: string | null;
  connectionId: string | null;
  // null on historical rows recorded before points.
  points: number | null;
  // null on historical rows.
  pricingMode: UsageLogPricingMode | null;
  // only where the provider reported the amount
  costRub: number | null;
  inputTokens: number;
  outputTokens: number;
  // null on historical rows and on tool rows.
  cacheReadTokens: number | null;
  cacheWriteTokens: number | null;
  payer: UsageLogPayer;
  createdAt: string;
}

export interface UsageLogFilters {
  payer?: UsageLogPayerFilter;
  userId?: string;
  agentId?: string;
  // UTC ISO without an offset, as the backend reads it.
  from?: string;
  // exclusive
  to?: string;
  sort?: UsageLogSort;
  direction?: UsageLogDirection;
}
