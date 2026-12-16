// Public counter number, kept in code on purpose: Docker CI builds don't pass
// build-args, and NEXT_PUBLIC_* is inlined at build time.
export const COUNTER_ID = 108173586;

// Production only: dev visits from localhost must not land in the reports.
const ENABLED = process.env.NODE_ENV === 'production';

// Pages without third-party code: MCP consent hands out access to an agent.
// Path carries the locale, matching what `next/navigation` reports.
export function isAnalyticsFree(pathname: string | null): boolean {
  return !!pathname && /^\/[a-z]{2}\/mcp\/authorize(\/|$)/.test(pathname);
}

// Yandex Metrika goal identifiers; create a JS-event goal with each in the UI.
export const Goals = {
  SignUp: 'sign_up',
  SignUpConfirmed: 'sign_up_confirmed',
  SignIn: 'sign_in',
  PasswordReset: 'password_reset',
  PlanView: 'plan_view',
  PlanSelect: 'plan_select',
  CheckoutOpen: 'checkout_open',
  Purchase: 'purchase',
  AgentCreate: 'agent_create',
  ConnectionCreate: 'connection_create',
  SkillCreate: 'skill_create',
  ChatMessage: 'chat_message',
  CatalogAgentCta: 'catalog_agent_cta',
  CatalogConnectionCta: 'catalog_connection_cta',
} as const;

export type GoalName = (typeof Goals)[keyof typeof Goals];
export type GoalParams = Record<string, string | number | boolean>;

type PendingGoal = { name: GoalName; params?: GoalParams };

declare global {
  interface Window {
    ym?: (counterId: number, action: string, ...args: unknown[]) => void;
  }
}

let ready = false;
const pending: PendingGoal[] = [];
const firedOnce = new Set<string>();

function send(name: GoalName, params?: GoalParams) {
  window.ym?.(COUNTER_ID, 'reachGoal', name, params);
}

// Queues until the counter snippet has run, so goals fired on mount are not lost.
export function trackGoal(name: GoalName, params?: GoalParams): void {
  if (!ENABLED || typeof window === 'undefined') return;
  if (isAnalyticsFree(window.location.pathname)) return;
  if (!ready || !window.ym) {
    pending.push({ name, params });
    return;
  }
  send(name, params);
}

// Counts at most once per page load — for high-frequency actions like chat messages.
export function trackGoalOnce(key: string, name: GoalName, params?: GoalParams): void {
  if (firedOnce.has(key)) return;
  firedOnce.add(key);
  trackGoal(name, params);
}

// Called right after the snippet defines its stub; replays queued goals in order.
export function flushPendingGoals(): void {
  ready = true;
  if (!window.ym) return;
  for (const goal of pending.splice(0)) {
    send(goal.name, goal.params);
  }
}
