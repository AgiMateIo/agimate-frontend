'use client';

import { Suspense } from 'react';
import { useTranslations } from 'next-intl';
import { ErrorBoundary } from '@/components/ui/ErrorBoundary';
import { Placeholder } from '@/components/ui/Placeholder';
import { PlanAnalytics } from '@/components/admin/expenses/PlanAnalytics';

export default function AdminExpensesPlansPage() {
  const tCommon = useTranslations('Common');

  return (
    <ErrorBoundary>
      <Suspense fallback={<Placeholder>{tCommon('loading')}</Placeholder>}>
        <PlanAnalytics />
      </Suspense>
    </ErrorBoundary>
  );
}
