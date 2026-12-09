'use client';

import { Suspense, useId, useMemo, useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { Chip } from '@/components/ui/Chip';
import { ErrorBoundary } from '@/components/ui/ErrorBoundary';
import { Placeholder } from '@/components/ui/Placeholder';
import { usePurposeLabel } from '@/hooks/usePurposeLabel';
import { Link } from '@/i18n/navigation';
import { localeMap } from '@/i18n/routing';
import { usePlanAnalyticsQuery } from '@/queries/usage-analytics';
import { toLocalInput, toUtcParam } from '@/utils/date';
import { formatPoints, toolIdentity } from '@/utils/usage';
import {
  PERIOD_PRESET_HOURS,
  PeriodPicker,
  anchoredPeriod,
  usePeriodFilter,
} from '@/components/admin/expenses/PeriodPicker';
import type { PeriodPreset } from '@/components/admin/expenses/PeriodPicker';
import type { PlanAnalyticsRow } from '@/types';

// The backend rejects a longer analytics period with 400, so the screen does too
// before asking.
const MAX_PERIOD_DAYS = 366;
const MAX_PERIOD_MS = MAX_PERIOD_DAYS * 24 * 3_600_000;

const DEFAULT_PRESET = { id: 'MONTH', hours: PERIOD_PRESET_HOURS.MONTH };

// One card per plan in the list's order. BYOK figures sit on their own line and
// are never added to the plan's: they are outside it by definition.
export function PlanAnalytics() {
  const t = useTranslations('Expenses');
  const tCommon = useTranslations('Common');

  const presets: PeriodPreset[] = [
    { id: 'WEEK', hours: PERIOD_PRESET_HOURS.WEEK, label: t('periodWeek') },
    { id: 'MONTH', hours: PERIOD_PRESET_HOURS.MONTH, label: t('periodMonth') },
    { id: 'QUARTER', hours: PERIOD_PRESET_HOURS.QUARTER, label: t('periodQuarter') },
  ];

  const { period, update } = usePeriodFilter(anchoredPeriod(DEFAULT_PRESET));

  // An open end means "up to now": fix it once per period so the field error and
  // the request's cache key agree on one moment.
  const endInput = useMemo(() => period.to || toLocalInput(new Date()), [period]);

  const fromUtc = toUtcParam(period.from);
  const toUtc = toUtcParam(endInput);
  const fromMs = new Date(period.from).getTime();
  const toMs = new Date(endInput).getTime();
  const rangeInvalid = !fromUtc || !toUtc || fromMs >= toMs;
  const tooLong = !rangeInvalid && toMs - fromMs > MAX_PERIOD_MS;
  const query = fromUtc && toUtc && !rangeInvalid && !tooLong ? { from: fromUtc, to: toUtc } : null;

  return (
    <div className="space-y-4">
      <div className="space-y-3 rounded-xl border border-border bg-surface p-4">
        <PeriodPicker
          presets={presets}
          value={period}
          onChange={update}
          customLabel={t('periodCustom')}
        />
        {rangeInvalid && <p className="text-xs text-error">{t('periodInvalid')}</p>}
        {tooLong && (
          <p className="text-xs text-error">{t('periodTooLong', { days: MAX_PERIOD_DAYS })}</p>
        )}
      </div>

      {query && (
        <ErrorBoundary resetKeys={[query.from, query.to]}>
          <Suspense fallback={<Placeholder>{tCommon('loading')}</Placeholder>}>
            <PlanAnalyticsBody from={query.from} to={query.to} />
          </Suspense>
        </ErrorBoundary>
      )}
    </div>
  );
}

function PlanAnalyticsBody({ from, to }: { from: string; to: string }) {
  const t = useTranslations('Expenses');
  const locale = useLocale();
  const bcp47 = localeMap[locale];
  const { data } = usePlanAnalyticsQuery(from, to);

  if (data.plans.length === 0) {
    return <Placeholder>{t('analyticsEmpty')}</Placeholder>;
  }

  return (
    <div className="space-y-3">
      {data.plans.map((plan) => (
        <PlanCard key={plan.planId} plan={plan} bcp47={bcp47} />
      ))}
      <p className="text-xs text-muted">{t('analyticsReassignment')}</p>
    </div>
  );
}

function PlanCard({ plan, bcp47 }: { plan: PlanAnalyticsRow; bcp47: string }) {
  const t = useTranslations('Expenses');
  const purposeLabel = usePurposeLabel();
  const [open, setOpen] = useState(false);
  const breakdownId = useId();

  const number = (value: number) => value.toLocaleString(bcp47);
  const points = (value: number) => formatPoints(value, bcp47, 2);

  const purposeRows = plan.purposes.map((row) => ({
    key: `purpose:${row.purpose ?? 'other'}`,
    label: purposeLabel(row.purpose) ?? t('otherPurpose'),
    points: row.points,
    calls: row.calls,
  }));
  const toolRows = plan.tools.map((row) => ({
    key: `tool:${row.connectorCode}:${row.toolName}`,
    label: toolIdentity(row.connectorCode, row.toolName),
    mono: true,
    points: row.points,
    calls: row.calls,
  }));
  const hasBreakdown = purposeRows.length > 0 || toolRows.length > 0;

  return (
    <div className="rounded-xl border border-border bg-surface p-4">
      <div className="flex flex-wrap items-center gap-2">
        <Chip strong>{plan.code}</Chip>
        <span className="text-sm font-medium text-foreground">{plan.name}</span>
      </div>

      <div className="mt-2 flex flex-wrap items-baseline gap-x-5 gap-y-1 text-sm">
        <Stat label={t('analyticsActive')} value={number(plan.activeUsers)} />
        {/* `free` is the absence of an assignment, so "assigned" is a false zero
            there — the figure is left out rather than shown as 0. */}
        {plan.code !== 'free' && (
          <Stat label={t('analyticsAssigned')} value={number(plan.assignedUsers)} />
        )}
        <Stat
          label={t('analyticsPoints')}
          value={`${points(plan.points)} · ${t('analyticsCalls', { count: plan.calls })}`}
        />
      </div>

      <div className="mt-1.5 flex flex-wrap items-baseline gap-x-3 gap-y-1 text-sm">
        <Stat
          label={t('analyticsByok')}
          value={`${points(plan.byokPoints)} · ${t('analyticsCalls', { count: plan.byokCalls })}`}
        />
        <span className="text-xs text-muted">{t('byokNote')}</span>
      </div>

      <div
        className="mt-2 text-xs text-muted"
        title={t('perUserHint', {
          mean: points(plan.perUser.mean),
          p99: points(plan.perUser.p99),
        })}
      >
        {t('perUserLine', {
          p50: points(plan.perUser.p50),
          p90: points(plan.perUser.p90),
          max: points(plan.perUser.max),
        })}
      </div>

      <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
        {hasBreakdown ? (
          <button
            type="button"
            aria-expanded={open}
            aria-controls={open ? breakdownId : undefined}
            onClick={() => setOpen((value) => !value)}
            className="text-xs font-medium text-accent transition-colors hover:text-accent/80"
          >
            {open ? t('detailsHide') : t('detailsShow')}
          </button>
        ) : (
          <span />
        )}
        <Link
          href={`/dashboard/admin/expenses/pressure?planId=${plan.planId}`}
          className="text-xs font-medium text-accent transition-colors hover:text-accent/80"
        >
          {t('pressureLink')}
        </Link>
      </div>

      {open && hasBreakdown && (
        <div
          id={breakdownId}
          className="mt-3 grid gap-4 border-t border-border/60 pt-3 lg:grid-cols-2"
        >
          {purposeRows.length > 0 && (
            <section className="space-y-2">
              <h3 className="text-xs font-medium text-muted">{t('purposesTitle')}</h3>
              <BreakdownList rows={purposeRows} total={plan.points} bcp47={bcp47} />
            </section>
          )}
          {toolRows.length > 0 && (
            <section className="space-y-2">
              <h3 className="text-xs font-medium text-muted">{t('toolsTitle')}</h3>
              <BreakdownList rows={toolRows} total={plan.points} bcp47={bcp47} />
            </section>
          )}
        </div>
      )}
    </div>
  );
}

interface BreakdownEntry {
  key: string;
  label: string;
  points: number;
  calls: number;
  mono?: boolean;
}

// The validated chart palette has six slots; a seventh category would repaint.
const MAX_SERIES = 6;

// Colour follows the resource, not its rank: slots go out in key order
// (wrapping after six), so spend changes never repaint a row.
function BreakdownList({
  rows,
  total,
  bcp47,
}: {
  rows: BreakdownEntry[];
  total: number;
  bcp47: string;
}) {
  const t = useTranslations('Expenses');
  const slots = new Map(
    [...rows]
      .map((row) => row.key)
      .sort()
      .map((key, index) => [key, index])
  );

  return (
    <ul className="space-y-2">
      {rows.map((row) => {
        const share = total > 0 ? (row.points / total) * 100 : 0;
        const percent = `${formatPoints(share, bcp47, 2)}%`;

        return (
          <li key={row.key} className="space-y-1">
            <div className="flex items-baseline justify-between gap-3 text-sm">
              <span className={`truncate ${row.mono ? 'font-mono text-xs' : ''}`}>{row.label}</span>
              <span className="shrink-0 tabular-nums text-xs text-muted">
                {formatPoints(row.points, bcp47, 2)} ·{' '}
                {t('analyticsCalls', { count: row.calls })} ·{' '}
                <span title={t('shareOfPlan', { percent })}>{percent}</span>
              </span>
            </div>
            <div className="h-0.5 w-full overflow-hidden rounded-full bg-surface-secondary">
              <div
                className="h-full rounded-full"
                style={{
                  width: `${Math.min(100, Math.max(0, share))}%`,
                  backgroundColor: `var(--chart-series-${((slots.get(row.key) ?? 0) % MAX_SERIES) + 1})`,
                }}
              />
            </div>
          </li>
        );
      })}
    </ul>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <span className="inline-flex items-baseline gap-1.5">
      <span className="text-muted">{label}</span>
      <span className="font-medium tabular-nums text-foreground">{value}</span>
    </span>
  );
}
