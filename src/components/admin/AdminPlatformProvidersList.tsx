'use client';

import { useTranslations } from 'next-intl';
import LlmProvidersList from '@/components/llm-providers/LlmProvidersList';
import { useAdminLlmProvidersQuery } from '@/queries/admin-llm';
import { useLlmProviderCacheActions } from '@/queries/llm-providers';

// The admin endpoint answers platform rows only; the page guards the route
// before this mounts. The same card as the personal list, pointed at the admin
// detail route. Updates go through the shared cache action: the detail page
// reads the shared list, so both caches have to move together.
export default function AdminPlatformProvidersList() {
  const t = useTranslations('LlmProviders');
  const { data: providers } = useAdminLlmProvidersQuery();
  const { setProvider } = useLlmProviderCacheActions();

  return (
    <LlmProvidersList
      providers={providers}
      onUpdate={setProvider}
      hrefBase="/dashboard/admin/llm-providers"
      emptyText={t('platformProvidersEmpty')}
    />
  );
}
