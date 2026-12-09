'use client';

import { Suspense } from 'react';
import { useTranslations } from 'next-intl';
import { PlusIcon } from '@heroicons/react/24/outline';
import { Alert } from '@/components/ui/Alert';
import { Button } from '@/components/ui/Button';
import { ErrorBoundary } from '@/components/ui/ErrorBoundary';
import { Placeholder } from '@/components/ui/Placeholder';
import AdminUsagePlansList from '@/components/admin/usage-plans/AdminUsagePlansList';
import { useUser } from '@/contexts/UserContext';
import { useIsAdmin } from '@/hooks/useIsAdmin';
import { useRouter } from '@/i18n/navigation';

export default function AdminUsagePlansPage() {
  const t = useTranslations('UsagePlan');
  const tAdmin = useTranslations('Admin');
  const tCommon = useTranslations('Common');
  const { user, loading } = useUser();
  const isAdmin = useIsAdmin();
  const router = useRouter();

  const header = (
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div>
        <h1 className="text-2xl font-bold text-foreground">{t('plansTitle')}</h1>
        <p className="mt-1 text-muted">{t('plansSubtitle')}</p>
      </div>
      {isAdmin && (
        <Button onClick={() => router.push('/dashboard/admin/usage-plans/new')}>
          <PlusIcon className="h-4 w-4" />
          {t('planCreate')}
        </Button>
      )}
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
          <AdminUsagePlansList />
        </Suspense>
      </ErrorBoundary>
    </div>
  );
}
