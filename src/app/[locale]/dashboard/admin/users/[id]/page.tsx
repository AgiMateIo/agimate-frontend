'use client';

import { Suspense, useState } from 'react';
import { useParams } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { Alert } from '@/components/ui/Alert';
import { ErrorBoundary } from '@/components/ui/ErrorBoundary';
import { Placeholder } from '@/components/ui/Placeholder';
import { Tabs } from '@/components/ui/Tabs';
import AdminPlanPanel from '@/components/admin/usage-plans/AdminPlanPanel';
import { useUser } from '@/contexts/UserContext';
import { useIsAdmin } from '@/hooks/useIsAdmin';
import { useSetBreadcrumb } from '@/contexts/BreadcrumbContext';
import { useAdminUserQuery } from '@/queries/admin';
import { shortId } from '@/utils/id';

// One user in the admin area. The first tab is the same plan/spend panel the
// users list expands; further tabs land beside it.
export default function AdminUserPage() {
  const t = useTranslations('Admin');
  const tCommon = useTranslations('Common');
  const { user, loading } = useUser();
  const isAdmin = useIsAdmin();
  const params = useParams();
  const id = String(params.id);
  const [tab, setTab] = useState('plan');

  // The fetch itself is admin-gated, and even a row left in the cache by an
  // earlier admin session is ignored: a non-admin's header is the path alone.
  const { data } = useAdminUserQuery(id, isAdmin);
  const row = isAdmin ? data : undefined;
  const fullName = [row?.firstName, row?.lastName].filter(Boolean).join(' ');
  const name = row?.displayName?.trim() || fullName;
  const email = row?.email;
  // Name first, then the email below it; before the row arrives (or when the
  // lookup fails) the short id keeps the header honest.
  const label = name || email || shortId(id);
  const secondary = name && email ? email : null;

  useSetBreadcrumb(id, label);

  const header = (
    <div>
      <h1 className="text-2xl font-bold text-foreground break-all">{label}</h1>
      <p className="mt-1 text-muted">{secondary ?? t('userPageSubtitle')}</p>
    </div>
  );

  if (!isAdmin) {
    return (
      <div className="space-y-6">
        {header}
        {loading || !user ? (
          <Placeholder>{tCommon('loading')}</Placeholder>
        ) : (
          <Alert variant="error">{t('noAccess')}</Alert>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {header}
      <ErrorBoundary resetKeys={[id]}>
        <Suspense fallback={<Placeholder>{tCommon('loading')}</Placeholder>}>
          <Tabs
            activeTab={tab}
            onTabChange={setTab}
            tabs={[
              {
                id: 'plan',
                label: t('userTabPlan'),
                content: <AdminPlanPanel userId={id} />,
              },
            ]}
          />
        </Suspense>
      </ErrorBoundary>
    </div>
  );
}
