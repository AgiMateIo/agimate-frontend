import type { AgentLlmPurpose, UsageWindowKind } from '@/types/llm-providers';
import type { UsagePlanWindow } from '@/types/usage-plans';

export const USAGE_WINDOW_LABEL_KEY = {
  FIVE_HOURS: 'windowFiveHours',
  WEEK: 'windowWeek',
} as const satisfies Record<UsageWindowKind, string>;

// One line of a window's spend breakdown: a model purpose or a single tool.
export type BreakdownRow =
  | {
      kind: 'purpose';
      key: string;
      purpose: AgentLlmPurpose | null;
      points: number;
      calls: number;
      percentOfSpend: number;
      capPoints: number | null;
      percentOfCap: number | null;
    }
  | {
      kind: 'tool';
      key: string;
      connectorCode: string;
      toolName: string;
      points: number;
      calls: number;
      percentOfSpend: number;
      capPoints: number | null;
      percentOfCap: number | null;
    };

// Purposes and tools as one list, the largest share of spend first.
export function mergeBreakdown(window: UsagePlanWindow): BreakdownRow[] {
  const purposes: BreakdownRow[] = window.purposes.map((row) => ({
    kind: 'purpose',
    key: `purpose:${row.purpose ?? 'other'}`,
    purpose: row.purpose,
    points: row.points,
    calls: row.calls,
    percentOfSpend: row.percentOfSpend,
    capPoints: row.capPoints,
    percentOfCap: row.percentOfCap,
  }));

  const tools: BreakdownRow[] = window.tools.map((row) => ({
    kind: 'tool',
    key: `tool:${row.connectorCode}:${row.toolName}`,
    connectorCode: row.connectorCode,
    toolName: row.toolName,
    points: row.points,
    calls: row.calls,
    percentOfSpend: row.percentOfSpend,
    capPoints: row.capPoints,
    percentOfCap: row.percentOfCap,
  }));

  return [...purposes, ...tools].sort(
    (a, b) => b.percentOfSpend - a.percentOfSpend || b.points - a.points
  );
}

// A malformed or missing figure must read as "unknown", not "NaN". Plan
// aggregates use two decimals; a single journal charge needs the recorded
// precision (points are stored to 1e-6), so the caller can widen it.
export function formatPoints(value: number, locale: string, maximumFractionDigits = 2): string {
  if (!Number.isFinite(value)) return '—';
  return new Intl.NumberFormat(locale, { maximumFractionDigits }).format(value);
}

// The one way a connector tool is named: connector.tool, or the connector when
// a historical row has no tool name.
export function toolIdentity(connectorCode: string | null, toolName: string | null): string {
  if (!connectorCode) return '—';
  return toolName ? `${connectorCode}.${toolName}` : connectorCode;
}

// The API sends 0–100; `style: 'percent'` expects a fraction.
export function formatPercent(value: number, locale: string): string {
  if (!Number.isFinite(value)) return '—';
  return new Intl.NumberFormat(locale, {
    style: 'percent',
    maximumFractionDigits: 1,
  }).format(value / 100);
}
