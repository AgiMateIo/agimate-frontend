'use client';

import { Suspense } from 'react';
import { useTranslations } from 'next-intl';
import { ErrorBoundary } from '@/components/ui/ErrorBoundary';
import { Placeholder } from '@/components/ui/Placeholder';
import AdminUsageLog from '@/components/admin/expenses/AdminUsageLog';

export default function AdminExpensesPage() {
  const tCommon = useTranslations('Common');

  return (
    <ErrorBoundary>
      <Suspense fallback={<Placeholder>{tCommon('loading')}</Placeholder>}>
        <AdminUsageLog />
      </Suspense>
    </ErrorBoundary>
  );
}
