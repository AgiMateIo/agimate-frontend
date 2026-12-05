'use client';

import { useTranslations } from 'next-intl';
import { Alert } from '@/components/ui/Alert';
import { ErrorBoundary } from '@/components/ui/ErrorBoundary';
import { Placeholder } from '@/components/ui/Placeholder';
import AdminLlmModels from '@/components/admin/llm/AdminLlmModels';
import { useUser } from '@/contexts/UserContext';
import { useIsAdmin } from '@/hooks/useIsAdmin';

export default function AdminLlmModelsPage() {
  const t = useTranslations('LlmProviders');
  const tAdmin = useTranslations('Admin');
  const tCommon = useTranslations('Common');
  const { user, loading } = useUser();
  const isAdmin = useIsAdmin();

  const header = (
    <div>
      <h1 className="text-2xl font-bold text-foreground">{t('adminModelsTitle')}</h1>
      <p className="text-muted mt-1">{t('adminModelsSubtitle')}</p>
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
        <AdminLlmModels />
      </ErrorBoundary>
    </div>
  );
}
