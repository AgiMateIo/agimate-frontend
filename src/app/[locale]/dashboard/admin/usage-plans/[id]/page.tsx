'use client';

import { Suspense } from 'react';
import { useParams } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { Alert } from '@/components/ui/Alert';
import { ErrorBoundary } from '@/components/ui/ErrorBoundary';
import { Placeholder } from '@/components/ui/Placeholder';
import UsagePlanForm from '@/components/admin/usage-plans/UsagePlanForm';
import { useUser } from '@/contexts/UserContext';
import { useIsAdmin } from '@/hooks/useIsAdmin';

export default function EditUsagePlanPage() {
  const t = useTranslations('UsagePlan');
  const tAdmin = useTranslations('Admin');
  const tCommon = useTranslations('Common');
  const { user, loading } = useUser();
  const isAdmin = useIsAdmin();
  const { id } = useParams<{ id: string }>();

  const header = (
    <div>
      <h1 className="text-2xl font-bold text-foreground">{t('plansTitle')}</h1>
      <p className="mt-1 text-muted">{t('plansSubtitle')}</p>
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
      <ErrorBoundary resetKeys={[id]}>
        <Suspense fallback={<Placeholder>{tCommon('loading')}</Placeholder>}>
          <UsagePlanForm key={id} mode="edit" planId={id} />
        </Suspense>
      </ErrorBoundary>
    </div>
  );
}
