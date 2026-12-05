'use client';

import { useMemo, useState } from 'react';
import { useTranslations } from 'next-intl';
import { useSuspenseQueries } from '@tanstack/react-query';
import { Link } from '@/i18n/navigation';
import { Placeholder } from '@/components/ui/Placeholder';
import { Tabs } from '@/components/ui/Tabs';
import { PROVIDER_PURPOSES, purposeLabelKey, purposeRequirementLabelKey } from '@/components/llm-providers/llmPurpose';
import { adminLlmProvidersOptions, adminLlmPurposesOptions } from '@/queries/admin-llm';
import type { AgentLlmPurpose, PlatformLlmEntryResponse } from '@/types';
import PlatformPurposeCard from './PlatformPurposeCard';

// The platform's own answer to "which model serves this purpose" — the same
// ordered chains an agent holds, but global. Platform providers themselves live
// in the sibling providers section; this screen wires providers and models into
// purposes and carries each purpose's spending limits.
export default function AdminLlmPurposes() {
  const t = useTranslations('LlmProviders');
  const [active, setActive] = useState<AgentLlmPurpose>('CHAT');

  const [{ data: providers }, { data: entries }] = useSuspenseQueries({
    queries: [adminLlmProvidersOptions(), adminLlmPurposesOptions()],
  });

  // The admin endpoint answers platform rows only.
  const platformProviders = providers;

  // One flat list from the server: group it by purpose, keeping the served
  // priority order within each.
  const byPurpose = useMemo(() => {
    const map = new Map<AgentLlmPurpose, PlatformLlmEntryResponse[]>();
    for (const entry of entries) {
      const list = map.get(entry.purpose);
      if (list) list.push(entry);
      else map.set(entry.purpose, [entry]);
    }
    for (const list of map.values()) list.sort((a, b) => a.priority - b.priority);
    return map;
  }, [entries]);

  if (platformProviders.length === 0) {
    return (
      <Placeholder>
        <p>{t('platformPurposesNoProviders')}</p>
        <div className="mt-4">
          <Link href="/dashboard/admin/llm-providers" className="text-accent hover:text-accent/80 transition-colors">
            {t('platformPurposesCreateProvider')} →
          </Link>
        </div>
      </Placeholder>
    );
  }

  return (
    <Tabs
      activeTab={active}
      onTabChange={(id) => setActive(id as AgentLlmPurpose)}
      keepMounted
      tabs={PROVIDER_PURPOSES.map((purpose) => {
        const count = byPurpose.get(purpose)?.length ?? 0;
        return {
          id: purpose,
          label: (
            <span
              className="inline-flex items-center gap-1.5"
              title={t(purposeRequirementLabelKey[purpose])}
            >
              {/* The tab is too narrow for the full parenthetical; the tooltip
                  and the panel below carry it. */}
              {purpose === 'ROUTINE' ? t('purposeRoutineTab') : t(purposeLabelKey[purpose])}
              <span
                title={count === 0 ? t('purposeNoModels') : undefined}
                className={`min-w-[1.25rem] rounded-full px-1.5 py-0.5 text-center text-[10px] font-semibold leading-none tabular-nums ${
                  count > 0 ? 'bg-accent/10 text-accent' : 'bg-warning/10 text-warning'
                }`}
              >
                {count}
              </span>
            </span>
          ),
          content: (
            <PlatformPurposeCard
              purpose={purpose}
              entries={byPurpose.get(purpose) ?? []}
              providers={platformProviders}
            />
          ),
        };
      })}
    />
  );
}
