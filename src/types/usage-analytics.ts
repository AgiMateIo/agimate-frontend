// Usage analytics: admin cross-plan spend history and per-plan window pressure.
// Endpoints live in services/modules/usagePlans.ts; queries in queries/usage-analytics.ts.
import type { AgentLlmPurpose, UsageWindowKind } from './llm-providers';

export interface PointsDistribution {
  users: number;
  mean: number;
  p50: number;
  p90: number;
  p99: number;
  max: number;
}

export interface PlanPurposeSpend {
  // null — historical rows without a stored purpose; render as "Other".
  purpose: AgentLlmPurpose | null;
  points: number;
  calls: number;
}

export interface PlanToolSpend {
  connectorCode: string;
  toolName: string;
  points: number;
  calls: number;
}

export interface PlanAnalyticsRow {
  planId: string;
  code: string;
  name: string;
  assignedUsers: number;
  activeUsers: number;
  points: number;
  calls: number;
  byokPoints: number;
  byokCalls: number;
  perUser: PointsDistribution;
  purposes: PlanPurposeSpend[];
  tools: PlanToolSpend[];
}

export interface PlanAnalyticsList {
  from: string;
  to: string;
  plans: PlanAnalyticsRow[];
}

export interface WindowPressure {
  window: UsageWindowKind;
  limit: number;
  exhaustedUsers: number;
  // share of the window's users at the limit, in percent, scale 2
  exhaustedShare: number;
  // censored: a peak is never reported above the window limit
  peaks: PointsDistribution;
}

export interface PlanPressureUser {
  userId: string;
  peak5h: number;
  peakWeek: number;
  points: number;
  calls: number;
}

export interface PlanPressure {
  planId: string;
  code: string;
  name: string;
  from: string;
  to: string;
  fiveHours: WindowPressure;
  week: WindowPressure;
  users: PlanPressureUser[];
}
