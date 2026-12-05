'use client';

import { useTranslations } from 'next-intl';
import { Alert } from '@/components/ui/Alert';
import { ErrorBoundary } from '@/components/ui/ErrorBoundary';
import { Placeholder } from '@/components/ui/Placeholder';
import AdminToolTariffs from '@/components/admin/llm/AdminToolTariffs';
import { useUser } from '@/contexts/UserContext';
import { useIsAdmin } from '@/hooks/useIsAdmin';

export default function AdminToolTariffsPage() {
  const t = useTranslations('LlmProviders');
  const tAdmin = useTranslations('Admin');
  const tCommon = useTranslations('Common');
  const { user, loading } = useUser();
  const isAdmin = useIsAdmin();

  const header = (
    <div>
      <h1 className="text-2xl font-bold text-foreground">{t('adminTariffsTitle')}</h1>
      <p className="text-muted mt-1">{t('adminTariffsSubtitle')}</p>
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
        <AdminToolTariffs />
      </ErrorBoundary>
    </div>
  );
}
