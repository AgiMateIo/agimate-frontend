'use client';

import { useTranslations } from 'next-intl';
import { Placeholder } from '@/components/ui/Placeholder';

export default function AdminExpensesPlansPage() {
  const tCommon = useTranslations('Common');
  return <Placeholder>{tCommon('loading')}</Placeholder>;
}
