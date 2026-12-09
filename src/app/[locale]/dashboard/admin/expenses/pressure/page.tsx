'use client';

import { useTranslations } from 'next-intl';
import { Placeholder } from '@/components/ui/Placeholder';

export default function AdminExpensesPressurePage() {
  const tCommon = useTranslations('Common');
  return <Placeholder>{tCommon('loading')}</Placeholder>;
}
