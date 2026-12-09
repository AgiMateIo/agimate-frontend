'use client';

import { Suspense } from 'react';
import { useTranslations } from 'next-intl';
import { ErrorBoundary } from '@/components/ui/ErrorBoundary';
import { Placeholder } from '@/components/ui/Placeholder';
import { PlanPressure } from '@/components/admin/expenses/PlanPressure';

export default function AdminExpensesPressurePage() {
  const tCommon = useTranslations('Common');

  return (
    <ErrorBoundary>
      <Suspense fallback={<Placeholder>{tCommon('loading')}</Placeholder>}>
        <PlanPressure />
      </Suspense>
    </ErrorBoundary>
  );
}
