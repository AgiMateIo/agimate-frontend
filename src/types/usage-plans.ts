// Usage plans: one tariff plan per user, two anchored windows in points, caps on
// slices. Endpoints live in services/modules/usagePlans.ts.
import type { AgentLlmPurpose, UsageWindowKind } from './llm-providers';

export interface UsagePlanRef {
  code: string;
  name: string;
  source: 'ASSIGNED' | 'FREE';
}

export type UsageResource = 'LLM' | 'TOOL';

export interface UsagePlanGroup {
  resource: UsageResource;
  points: number;
  capPoints: number;
  percentOfLimit: number;
  percentOfCap: number;
}

export interface UsagePlanPurposeSpend {
  // null — historical rows without a stored purpose; render as "Other".
  purpose: AgentLlmPurpose | null;
  points: number;
  percentOfLimit: number;
  // share of the window's spend
  percentOfSpend: number;
  calls: number;
  capPoints: number | null;
  percentOfCap: number | null;
}

export interface UsagePlanToolSpend {
  connectorCode: string;
  toolName: string;
  points: number;
  percentOfLimit: number;
  percentOfSpend: number;
  calls: number;
  capPoints: number | null;
  percentOfCap: number | null;
}

// windowStart/resetAt are UTC and null while the window is not open — a normal state.
export interface UsagePlanWindow {
  window: UsageWindowKind;
  windowStart: string | null;
  resetAt: string | null;
  limitPoints: number;
  usedPoints: number;
  // may be negative: the limit is soft
  remainingPoints: number;
  // may exceed 100
  percentOfLimit: number;
  groups: UsagePlanGroup[];
  purposes: UsagePlanPurposeSpend[];
  tools: UsagePlanToolSpend[];
}

export interface UsagePlanOverview {
  plan: UsagePlanRef;
  // always FIVE_HOURS, WEEK in that order
  windows: UsagePlanWindow[];
}

export interface UsagePlanLimits {
  fiveHours: number;
  week: number;
}

export interface UsagePlanCap {
  window: UsageWindowKind;
  limitPoints: number;
  resource: UsageResource;
  modelPurpose: AgentLlmPurpose | null;
  connectorCode: string | null;
  toolName: string | null;
}

export interface UsagePlanResponse {
  id: string;
  code: string;
  name: string;
  system: boolean;
  // Offered on /public/plans/ and giftable; toggled via PATCH (null = keep).
  enabled: boolean;
  limits: UsagePlanLimits;
  caps: UsagePlanCap[];
  assignments: number;
  // Days without activity before jobs/triggers are suspended; null disables.
  inactivityDays: number | null;
}

// A paid plan from GET /public/plans/ — enabled non-system plans only, ordered
// by code. Prices and copy live in the frontend catalog keyed by `code`.
export interface PublicUsagePlan {
  id: string;
  code: string;
  name: string;
  limits: UsagePlanLimits;
  caps: UsagePlanCap[];
}

export interface CreateUsagePlanRequest {
  code: string;
  name: string;
  limits: UsagePlanLimits;
  caps: UsagePlanCap[];
  inactivityDays?: number | null;
}

export interface UpdateUsagePlanRequest {
  name: string;
  limits: UsagePlanLimits;
  caps: UsagePlanCap[];
  inactivityDays?: number | null;
  enabled?: boolean | null;
}

export interface AssignUsagePlanRequest {
  planId: string;
}

export type UsageResetReason = 'PURCHASE' | 'SUPPORT' | 'ADMIN';

export interface CreateUsageResetRequest {
  userId: string;
  window: UsageWindowKind;
  reason: UsageResetReason;
  // required for PURCHASE (idempotency key), forbidden otherwise
  externalRef?: string | null;
}

export interface UsageResetResponse {
  applied: boolean;
  window: UsageWindowKind;
  resetsAt: string | null;
}
