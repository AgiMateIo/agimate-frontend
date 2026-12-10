'use client';

import { useLocale, useTranslations } from 'next-intl';
import { Chip } from '@/components/ui/Chip';
import { localeMap } from '@/i18n/routing';
import type { UsagePlanOverview, UsagePlanWindow, UsageWindowKind } from '@/types';
import { formatPercent, formatPoints, mergeBreakdown } from '@/utils/usage';
import { formatLocalMoment } from '@/utils/date';
import { UsageShareBar } from './UsageShareBar';

const WINDOW_LABEL_KEY = {
  FIVE_HOURS: 'windowFiveHours',
  WEEK: 'windowWeek',
} as const satisfies Record<UsageWindowKind, string>;

// The donut's geometry is fixed: a small ring beside the window's figures.
const DONUT_RADIUS = 24;
const DONUT_CIRCUMFERENCE = 2 * Math.PI * DONUT_RADIUS;

// One plan for every surface. The layout is shared; `density: 'full'` only adds
// the figures an admin needs (absolute spend, resource caps, calls and cap
// shares), so a change to the card lands on the dashboard and the admin row at
// once. Windows render in the order the backend serves them.
export function UsagePlanCard({
  overview,
  density,
}: {
  overview: UsagePlanOverview;
  density: 'compact' | 'full';
}) {
  const t = useTranslations('UsagePlan');
  const locale = useLocale();
  const bcp47 = localeMap[locale];

  return (
    <div className="space-y-4 rounded-xl border border-border bg-surface p-4">
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-sm font-medium text-foreground">
          {t('planLabel', { name: overview.plan.name })}
        </span>
        <Chip strong tone={overview.plan.source === 'ASSIGNED' ? 'accent' : 'default'}>
          {overview.plan.source === 'ASSIGNED' ? t('planAssigned') : t('planFree')}
        </Chip>
      </div>

      <div className="space-y-5">
        {overview.windows.map((window) => (
          <PlanWindow key={window.window} window={window} density={density} bcp47={bcp47} />
        ))}
      </div>
    </div>
  );
}

// Two columns per window: the window's overall limit on the left, what that
// limit was spent on on the right. The right side is the shared share bar in
// both densities.
function PlanWindow({
  window,
  density,
  bcp47,
}: {
  window: UsagePlanWindow;
  density: 'compact' | 'full';
  bcp47: string;
}) {
  const t = useTranslations('UsagePlan');
  const rows = mergeBreakdown(window);

  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-[minmax(0,0.85fr)_minmax(0,1.15fr)] sm:gap-6">
      <div className="flex items-start gap-3">
        <LimitDonut percent={window.percentOfLimit} bcp47={bcp47} />

        <div className="min-w-0 space-y-0.5">
          <div className="text-sm font-medium text-foreground">
            {t(WINDOW_LABEL_KEY[window.window])}
          </div>

          {/* Spent only: the donut already carries the share, and pairing it
              with a remaining figure said the same thing twice. */}
          <div className="text-xs tabular-nums text-muted">
            {t('usedOfLimit', {
              used: formatPoints(window.usedPoints, bcp47),
              limit: formatPoints(window.limitPoints, bcp47),
            })}
          </div>

          <div className="text-xs text-muted" title={window.resetAt ?? undefined}>
            {window.resetAt === null
              ? t('windowNotStarted')
              : t('resetsAt', { moment: formatLocalMoment(window.resetAt, bcp47) })}
          </div>

          {window.percentOfLimit > 100 && (
            <div className="text-xs text-warning">{t('limitExceeded')}</div>
          )}

          {density === 'full' && window.groups.length > 0 && (
            <div className="space-y-0.5 pt-1.5">
              <div className="text-xs text-muted">{t('groupsTitle')}</div>
              {window.groups.map((group) => (
                <div
                  key={group.resource}
                  className="flex flex-wrap items-baseline justify-between gap-x-3 text-xs"
                >
                  <span className="text-muted">
                    {group.resource === 'LLM' ? t('groupLlm') : t('groupTool')}
                  </span>
                  <span className="tabular-nums text-muted">
                    {t('groupShare', {
                      points: formatPoints(group.points, bcp47),
                      cap: formatPoints(group.capPoints, bcp47),
                      percent: formatPercent(group.percentOfCap, bcp47),
                    })}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      <div className="min-w-0 border-t border-border/60 pt-3 sm:border-l sm:border-t-0 sm:pl-6 sm:pt-0">
        <div className="mb-1.5 text-xs text-muted">{t('breakdownTitle')}</div>
        {rows.length === 0 ? (
          <div className="text-sm text-muted">—</div>
        ) : (
          <UsageShareBar rows={rows} density={density} />
        )}
      </div>
    </div>
  );
}

// Clamped for the ring only — the centre keeps the served figure, above 100 too.
function LimitDonut({ percent, bcp47 }: { percent: number; bcp47: string }) {
  const filled = Math.min(100, Math.max(0, percent));
  const nearLimit = percent >= 90;

  return (
    <div className="relative h-16 w-16 shrink-0">
      <svg viewBox="0 0 64 64" className="h-16 w-16 -rotate-90" aria-hidden="true">
        <circle
          cx="32"
          cy="32"
          r={DONUT_RADIUS}
          fill="none"
          strokeWidth="6"
          className="stroke-surface-secondary"
        />
        <circle
          cx="32"
          cy="32"
          r={DONUT_RADIUS}
          fill="none"
          strokeWidth="6"
          strokeLinecap="round"
          strokeDasharray={DONUT_CIRCUMFERENCE}
          strokeDashoffset={DONUT_CIRCUMFERENCE * (1 - filled / 100)}
          className={`transition-all ${nearLimit ? 'stroke-warning' : 'stroke-accent'}`}
        />
      </svg>
      <span
        className={`absolute inset-0 flex items-center justify-center text-xs font-semibold tabular-nums ${
          nearLimit ? 'text-warning' : 'text-foreground'
        }`}
      >
        {formatPercent(percent, bcp47)}
      </span>
    </div>
  );
}
