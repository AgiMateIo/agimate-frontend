'use client';

import { useTranslations } from 'next-intl';
import { isKnownPurpose, purposeLabelKey } from '@/components/llm-providers/llmPurpose';

// One way to name a model purpose: translated when the UI knows it, its raw
// code when the backend is ahead of us, null when there is no purpose (the
// caller decides how to render that).
export function usePurposeLabel() {
  const t = useTranslations('LlmProviders');

  return (purpose: string | null | undefined): string | null => {
    if (!purpose) return null;
    return isKnownPurpose(purpose) ? t(purposeLabelKey[purpose]) : purpose;
  };
}
