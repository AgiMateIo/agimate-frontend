'use client';

import { useTranslations } from 'next-intl';
import { Alert } from '@/components/ui/Alert';
import { Placeholder } from '@/components/ui/Placeholder';
import { Tabs } from '@/components/ui/Tabs';
import { useUser } from '@/contexts/UserContext';
import { useIsAdmin } from '@/hooks/useIsAdmin';
import { usePathname } from '@/i18n/navigation';

const BASE = '/dashboard/admin/expenses';
const PLANS = `${BASE}/plans`;
const PRESSURE = `${BASE}/pressure`;

function inSection(pathname: string, section: string): boolean {
  return pathname === section || pathname.startsWith(`${section}/`);
}

function activeTabOf(pathname: string): string {
  if (inSection(pathname, PLANS)) return 'plans';
  if (inSection(pathname, PRESSURE)) return 'pressure';
  return 'usage';
}

// The admin analytics area. Each analytical screen has its own path, and this
// shell keeps the gate, the header and the tab strip across all of them.
export default function AdminExpensesLayout({ children }: { children: React.ReactNode }) {
  const t = useTranslations('Expenses');
  const tAdmin = useTranslations('Admin');
  const tCommon = useTranslations('Common');
  const { user, loading } = useUser();
  const isAdmin = useIsAdmin();
  const pathname = usePathname();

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
      <Tabs
        activeTab={activeTabOf(pathname)}
        tabs={[
          { id: 'usage', label: t('tabUsage'), href: BASE },
          { id: 'plans', label: t('tabPlans'), href: PLANS },
          { id: 'pressure', label: t('tabPressure'), href: PRESSURE },
        ]}
      />
      {children}
    </div>
  );
}
