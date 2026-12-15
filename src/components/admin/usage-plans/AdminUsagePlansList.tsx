'use client';

import { useLocale, useTranslations } from 'next-intl';
import { Link } from '@/i18n/navigation';
import { Chip } from '@/components/ui/Chip';
import { Placeholder } from '@/components/ui/Placeholder';
import { localeMap } from '@/i18n/routing';
import { useAdminUsagePlansQuery } from '@/queries/usage-plans';
import { formatPoints } from '@/utils/usage';

const COLUMNS =
  'sm:grid sm:grid-cols-[minmax(0,2fr)_minmax(0,1.2fr)_5rem_6rem] sm:items-center sm:gap-4';

// Every plan, system included: the free plan is where deleting an assigned plan
// sends its users, so it has to be visible even though it cannot be edited away.
export default function AdminUsagePlansList() {
  const t = useTranslations('UsagePlan');
  const locale = useLocale();
  const bcp47 = localeMap[locale];
  const { data: plans } = useAdminUsagePlansQuery();

  if (plans.length === 0) {
    return (
      <div className="rounded-xl border border-border bg-surface">
        <Placeholder size="sm">{t('plansEmpty')}</Placeholder>
      </div>
    );
  }

  return (
    <div className="overflow-hidden rounded-xl border border-border bg-surface">
      <div className={`hidden border-b border-border px-4 py-2 ${COLUMNS}`}>
        <span className="text-xs font-medium uppercase tracking-wide text-muted">
          {t('planName')}
        </span>
        <span className="text-xs font-medium uppercase tracking-wide text-muted">
          {t('columnLimits')}
        </span>
        <span className="text-xs font-medium uppercase tracking-wide text-muted">
          {t('columnCaps')}
        </span>
        <span className="text-xs font-medium uppercase tracking-wide text-muted">
          {t('columnAssignments')}
        </span>
      </div>

      <ul className="divide-y divide-border">
        {plans.map((plan) => (
          <li key={plan.id}>
            <Link
              href={`/dashboard/admin/usage-plans/${plan.id}`}
              className={`flex flex-col gap-2 px-4 py-3 transition-colors hover:bg-surface-secondary ${COLUMNS}`}
            >
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-sm font-medium text-foreground">{plan.name}</span>
                  {plan.system && (
                    <Chip strong tone="muted">
                      {t('planSystem')}
                    </Chip>
                  )}
                  <Chip strong tone={plan.enabled ? 'success' : 'warning'}>
                    {plan.enabled ? t('planEnabled') : t('planDisabled')}
                  </Chip>
                </div>
                <span className="font-mono text-xs text-muted">{plan.code}</span>
              </div>

              <div className="text-sm tabular-nums text-muted">
                <div>
                  {t('limitFiveHours')}: {formatPoints(plan.limits.fiveHours, bcp47)}
                </div>
                <div>
                  {t('limitWeek')}: {formatPoints(plan.limits.week, bcp47)}
                </div>
              </div>

              <div className="text-sm">
                <span className="text-muted sm:hidden">{t('columnCaps')}: </span>
                <span className="tabular-nums text-foreground">{plan.caps.length}</span>
              </div>

              <div className="text-sm">
                <span className="text-muted sm:hidden">{t('columnAssignments')}: </span>
                <span className="tabular-nums text-foreground">{plan.assignments}</span>
              </div>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
