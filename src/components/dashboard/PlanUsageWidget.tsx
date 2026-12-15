'use client';

import { useTranslations } from 'next-intl';
import { UsagePlanCard } from '@/components/usage-plans/UsagePlanCard';
import { useOwnUsagePlanQuery } from '@/queries/usage-plans';
import { useUser } from '@/contexts/UserContext';

const PLACEHOLDER = 'rounded-xl border border-border bg-surface p-4 text-sm text-muted';

// Plan balance for the dashboard home. Non-suspense, so a slow usage service
// never holds up the page; a failure keeps the block in place instead of vanishing.
export default function PlanUsageWidget() {
  const t = useTranslations('UsagePlan');
  const { user } = useUser();
  const { data, isPending } = useOwnUsagePlanQuery(user?.id);

  return (
    <section className="space-y-3">
      <h2 className="font-semibold text-foreground">{t('planWidgetTitle')}</h2>

      {/* Cached data wins over a failed background refetch. */}
      {isPending ? (
        <div className={PLACEHOLDER}>{t('loading')}</div>
      ) : data ? (
        <UsagePlanCard overview={data} density="compact" />
      ) : (
        <div className={PLACEHOLDER}>{t('loadFailed')}</div>
      )}
    </section>
  );
}
