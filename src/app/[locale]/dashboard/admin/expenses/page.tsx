'use client';

import { Suspense, useState } from 'react';
import { useTranslations } from 'next-intl';
import { Alert } from '@/components/ui/Alert';
import { ErrorBoundary } from '@/components/ui/ErrorBoundary';
import { Placeholder } from '@/components/ui/Placeholder';
import { Tabs } from '@/components/ui/Tabs';
import AdminUsageLog from '@/components/admin/expenses/AdminUsageLog';
import { useUser } from '@/contexts/UserContext';
import { useIsAdmin } from '@/hooks/useIsAdmin';

// The admin analytics area. It opens on the raw usage journal; further
// analytical screens become tabs beside it, sharing this shell.
export default function AdminExpensesPage() {
  const t = useTranslations('Expenses');
  const tAdmin = useTranslations('Admin');
  const tCommon = useTranslations('Common');
  const { user, loading } = useUser();
  const isAdmin = useIsAdmin();
  const [tab, setTab] = useState('usage');

  const header = (
    <div>
      <h1 className="text-2xl font-bold text-foreground">{t('title')}</h1>
      <p className="mt-1 text-muted">{t('subtitle')}</p>
    </div>
  );

  if (!isAdmin) {
    return (
      <div className="space-y-6">
        {header}
        {loading || !user ? (
          <Placeholder>{tCommon('loading')}</Placeholder>
        ) : (
          <Alert variant="error">{tAdmin('noAccess')}</Alert>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {header}
      <ErrorBoundary>
        <Suspense fallback={<Placeholder>{tCommon('loading')}</Placeholder>}>
          <Tabs
            activeTab={tab}
            onTabChange={setTab}
            tabs={[{ id: 'usage', label: t('tabUsage'), content: <AdminUsageLog /> }]}
          />
        </Suspense>
      </ErrorBoundary>
    </div>
  );
}
