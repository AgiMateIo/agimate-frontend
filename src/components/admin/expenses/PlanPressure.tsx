'use client';

import { Suspense, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { useLocale, useTranslations } from 'next-intl';
import { Chip } from '@/components/ui/Chip';
import { ErrorBoundary } from '@/components/ui/ErrorBoundary';
import { FormField, Input, Select } from '@/components/ui/FormField';
import { Placeholder } from '@/components/ui/Placeholder';
import { Link, usePathname, useRouter } from '@/i18n/navigation';
import { localeMap } from '@/i18n/routing';
import { useAdminUsagePlansListQuery } from '@/queries/usage-plans';
import { usePlanPressureQuery } from '@/queries/usage-analytics';
import { formatLocalMoment } from '@/utils/date';
import { shortId } from '@/utils/id';
import { formatPoints } from '@/utils/usage';
import {
  PERIOD_PRESET_HOURS,
  PeriodPicker,
  anchoredPeriod,
  usePeriodFilter,
  useResolvedPeriod,
} from './PeriodPicker';
import type { PeriodPreset } from './PeriodPicker';
import type { PlanPressureUser, WindowPressure } from '@/types';

// The endpoint refuses a longer pressure period, so the screen checks first.
const MAX_PERIOD_DAYS = 92;

const DEFAULT_PRESET = { id: 'MONTH', hours: PERIOD_PRESET_HOURS.MONTH };

// The plan is in the address so a pressure screen survives a reload and can be
// linked from the plans list; the period is transient and stays in state.
export function PlanPressure() {
  const t = useTranslations('Expenses');
  const tPlan = useTranslations('UsagePlan');
  const tCommon = useTranslations('Common');
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const planId = searchParams.get('planId')?.trim() ?? '';

  const { data: plans, isError: plansError } = useAdminUsagePlansListQuery();
  // A failed background refetch keeps the cached list usable; only an error
  // with nothing to show disables the select.
  const plansUnavailable = plansError && !plans;
  // An id from the address that the list does not carry still needs an option,
  // or the control would render blank while the 404 alert shows.
  const planKnown = (plans ?? []).some((plan) => plan.id === planId);

  const presets: PeriodPreset[] = [
    { id: 'WEEK', hours: PERIOD_PRESET_HOURS.WEEK, label: t('periodWeek') },
    { id: 'MONTH', hours: PERIOD_PRESET_HOURS.MONTH, label: t('periodMonth') },
    { id: 'QUARTER', hours: PERIOD_PRESET_HOURS.QUARTER, label: t('periodQuarter') },
  ];

  const { period, update } = usePeriodFilter(anchoredPeriod(DEFAULT_PRESET));

  const { rangeInvalid, tooLong, query } = useResolvedPeriod(period, MAX_PERIOD_DAYS);

  const changePlan = (id: string) => {
    if (id === planId) return;
    const params = new URLSearchParams(searchParams.toString());
    params.set('planId', id);
    const next = params.toString();
    router.replace(next ? `${pathname}?${next}` : pathname, { scroll: false });
  };

  return (
    <div className="space-y-4">
      <div className="space-y-3 rounded-xl border border-border bg-surface p-4">
        <FormField
          label={t('pressurePlan')}
          error={plansUnavailable ? t('pressurePlansFailed') : undefined}
        >
          <Select
            value={planId}
            onChange={(event) => changePlan(event.target.value)}
            disabled={plansUnavailable}
          >
            {!planId && <option value="">{t('pressurePickPlan')}</option>}
            {planId && !planKnown && <option value={planId}>{shortId(planId)}</option>}
            {(plans ?? []).map((plan) => (
              <option key={plan.id} value={plan.id}>
                {plan.name} · {plan.code}
                {!plan.enabled ? ` · ${tPlan('planDisabledShort')}` : ''}
              </option>
            ))}
          </Select>
        </FormField>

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

      {!planId ? (
        <Placeholder>{t('pressurePickPlan')}</Placeholder>
      ) : query ? (
        <ErrorBoundary resetKeys={[planId, query.from, query.to]}>
          <Suspense fallback={<Placeholder>{tCommon('loading')}</Placeholder>}>
            <PlanPressureView planId={planId} from={query.from} to={query.to} />
          </Suspense>
        </ErrorBoundary>
      ) : null}
    </div>
  );
}

function PlanPressureView({ planId, from, to }: { planId: string; from: string; to: string }) {
  const t = useTranslations('Expenses');
  const locale = useLocale();
  const bcp47 = localeMap[locale];
  const { data } = usePlanPressureQuery(planId, from, to);

  // The period travels to the journal as the same bare UTC moments the request
  // carried, so both screens end up over one range.
  const journalHref = (userId: string) =>
    `/dashboard/admin/expenses?userId=${encodeURIComponent(userId)}&from=${encodeURIComponent(
      from
    )}&to=${encodeURIComponent(to)}`;

  return (
    <div className="space-y-4">
      <div>
        <div className="flex flex-wrap items-center gap-2">
          <Chip strong>{data.code}</Chip>
          <span className="text-sm font-medium text-foreground">{data.name}</span>
        </div>
        <p
          className="mt-1 text-xs tabular-nums text-muted"
          title={`${data.from} – ${data.to}`}
        >
          {formatLocalMoment(data.from, bcp47)} – {formatLocalMoment(data.to, bcp47)}
        </p>
      </div>

      <div className="grid gap-3 lg:grid-cols-2">
        <WindowCard
          title={t('columnPeak5h')}
          pressure={data.fiveHours}
          users={data.users}
          peakOf={(user) => user.peak5h}
          bcp47={bcp47}
        />
        <WindowCard
          title={t('columnPeakWeek')}
          pressure={data.week}
          users={data.users}
          peakOf={(user) => user.peakWeek}
          bcp47={bcp47}
        />
      </div>

      <section className="space-y-2">
        <h2 className="text-sm font-medium text-foreground">{t('pressureUsers')}</h2>
        <p className="text-xs text-muted">{t('pressureCensored')}</p>

        {data.users.length === 0 ? (
          <div className="rounded-xl border border-border bg-surface">
            <Placeholder size="sm">{t('pressureUsersEmpty')}</Placeholder>
          </div>
        ) : (
          <div className="overflow-x-auto rounded-xl border border-border bg-surface">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border">
                  <th className="px-4 py-3 text-left text-sm font-medium text-muted">
                    {t('pressureUsers')}
                  </th>
                  <th className="px-4 py-3 text-right text-sm font-medium text-muted">
                    {t('columnPeak5h')}
                  </th>
                  <th className="px-4 py-3 text-right text-sm font-medium text-muted">
                    {t('columnPeakWeek')}
                  </th>
                  <th className="px-4 py-3 text-right text-sm font-medium text-muted">
                    {t('columnPointsShort')}
                  </th>
                  <th className="px-4 py-3 text-right text-sm font-medium text-muted">
                    <span className="sr-only">{t('openJournal')}</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {data.users.map((user) => (
                  <tr
                    key={user.userId}
                    className="border-b border-border last:border-b-0 hover:bg-surface-secondary/50"
                  >
                    <td className="whitespace-nowrap px-4 py-3">
                      <Link
                        href={`/dashboard/admin/users/${user.userId}`}
                        title={user.userId}
                        className="font-mono text-xs text-foreground transition-colors hover:text-accent"
                      >
                        {shortId(user.userId)}
                      </Link>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-right tabular-nums text-foreground">
                      {formatPoints(user.peak5h, bcp47, 2)}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-right tabular-nums text-foreground">
                      {formatPoints(user.peakWeek, bcp47, 2)}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-right">
                      <div className="tabular-nums text-foreground">
                        {formatPoints(user.points, bcp47, 2)}
                      </div>
                      <div className="text-[11px] text-muted">
                        {t('analyticsCalls', { count: user.calls })}
                      </div>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-right">
                      <Link
                        href={journalHref(user.userId)}
                        className="text-xs font-medium text-accent transition-colors hover:text-accent/80"
                      >
                        {t('openJournal')}
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}

function WindowCard({
  title,
  pressure,
  users,
  peakOf,
  bcp47,
}: {
  title: string;
  pressure: WindowPressure;
  users: PlanPressureUser[];
  peakOf: (user: PlanPressureUser) => number;
  bcp47: string;
}) {
  const t = useTranslations('Expenses');
  const points = (value: number) => formatPoints(value, bcp47, 2);
  const { peaks } = pressure;

  return (
    <section className="space-y-3 rounded-xl border border-border bg-surface p-4">
      <h2 className="text-sm font-medium text-foreground">{title}</h2>

      <div className="flex flex-wrap items-baseline gap-x-5 gap-y-1 text-sm">
        <Stat label={t('pressureLimit')} value={points(pressure.limit)} />
        <Stat label={t('pressureExhausted')} value={String(pressure.exhaustedUsers)} />
        <Stat
          label={t('pressureShare')}
          value={`${formatPoints(pressure.exhaustedShare, bcp47, 2)}%`}
        />
      </div>

      <p className="text-xs tabular-nums text-muted">
        {t('pressurePeaks', {
          p50: points(peaks.p50),
          p90: points(peaks.p90),
          p99: points(peaks.p99),
          max: points(peaks.max),
        })}
      </p>

      <Simulator
        key={pressure.limit}
        pressure={pressure}
        users={users}
        peakOf={peakOf}
        bcp47={bcp47}
      />
    </section>
  );
}

// Recomputed over the loaded users on every keystroke — the list is the whole
// model, so a candidate limit costs no request.
function Simulator({
  pressure,
  users,
  peakOf,
  bcp47,
}: {
  pressure: WindowPressure;
  users: PlanPressureUser[];
  peakOf: (user: PlanPressureUser) => number;
  bcp47: string;
}) {
  const t = useTranslations('Expenses');
  const [candidate, setCandidate] = useState(() => String(pressure.limit));
  const points = (value: number) => formatPoints(value, bcp47, 2);

  const parsed = Number(candidate);
  const valid = candidate.trim() !== '' && Number.isFinite(parsed);
  const hits = valid ? users.filter((user) => peakOf(user) >= parsed).length : 0;
  const percent = formatPoints(users.length > 0 ? (hits / users.length) * 100 : 0, bcp47, 2);

  const quickValues = [
    { label: 'p50', value: pressure.peaks.p50 },
    { label: 'p90', value: pressure.peaks.p90 },
    { label: t('pressureLimit'), value: pressure.limit },
  ];

  return (
    <div className="space-y-2 rounded-lg border border-border bg-surface-secondary/40 p-3">
      <h3 className="text-xs font-medium text-muted">{t('pressureSimulation')}</h3>

      <FormField label={t('pressureCandidate')}>
        <Input
          type="number"
          min={0}
          step="any"
          inputMode="decimal"
          value={candidate}
          onChange={(event) => setCandidate(event.target.value)}
        />
      </FormField>

      <div className="flex flex-wrap gap-1.5">
        {quickValues.map((quick) => (
          <button
            key={quick.label}
            type="button"
            onClick={() => setCandidate(String(quick.value))}
            className="rounded-md border border-border px-2 py-1 text-xs text-muted transition-colors hover:text-foreground"
          >
            {quick.label} · {points(quick.value)}
          </button>
        ))}
      </div>

      {valid && (
        <p className="text-sm text-foreground">
          {t('pressureWouldHit', { count: hits, percent })}
        </p>
      )}
    </div>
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
