'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { ArrowPathIcon, PlusIcon, TrashIcon } from '@heroicons/react/24/outline';
import { SearchToolbar } from '@/components/ui/SearchToolbar';
import { useSkillAgentsQuery } from '@/queries/skills';
import { AgentSummaryResponse } from '@/types';
import apiService from '@/services/api';
import { getErrorMessage } from '@/utils/error';
import { Link } from '@/i18n/navigation';
import { Button } from '@/components/ui/Button';
import { Alert } from '@/components/ui/Alert';
import { Chip } from '@/components/ui/Chip';
import { ConfirmDeleteModal } from '@/components/ui/ConfirmDeleteModal';
import { ErrorAlert } from '@/components/ui/ErrorAlert';
import { useDebouncedValue } from '@/hooks/useDebouncedValue';
import DeleteAgentSkillModal from '@/components/agents/DeleteAgentSkillModal';
import AddSkillAgentModal from './AddSkillAgentModal';
import { Placeholder } from '@/components/ui/Placeholder';
import { Pagination } from '@/components/ui/Pagination';

interface SkillAgentsTabProps {
  skillId: string;
  skillName: string;
}

export default function SkillAgentsTab({ skillId, skillName }: SkillAgentsTabProps) {
  const t = useTranslations('SkillAgents');
  const tCommon = useTranslations('Common');

  const [search, setSearch] = useState('');
  const [page, setPage] = useState(0);
  const debouncedSearch = useDebouncedValue(search);

  const [deletingAgent, setDeletingAgent] = useState<AgentSummaryResponse | null>(null);
  // The agent whose binding is behind the skill — accepting is the only thing
  // that clears the mark, and it is scoped to this skill.
  const [refreshingAgent, setRefreshingAgent] = useState<AgentSummaryResponse | null>(null);
  const [showAdd, setShowAdd] = useState(false);

  const { data, isFetching: loading, error, refetch } = useSkillAgentsQuery(
    skillId,
    debouncedSearch,
    page,
  );

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex items-center justify-between gap-3">
        <div className="text-sm text-muted">
          {data ? t('total', { count: data.totalElements }) : t('loading')}
        </div>
        <Button onClick={() => setShowAdd(true)} className="flex items-center gap-2">
          <PlusIcon className="h-4 w-4" />
          {t('addAgent')}
        </Button>
      </div>

      {/* Search */}
      <SearchToolbar
        value={search}
        onChange={(value) => {
          setSearch(value);
          setPage(0);
        }}
        placeholder={t('searchPlaceholder')}
      />

      {error && <ErrorAlert>{getErrorMessage(error, 'Failed to load agents')}</ErrorAlert>}

      {loading && !data && (
        <Placeholder size="sm">{t('loading')}</Placeholder>
      )}

      {data && data.content.length === 0 && !loading && (
        <div className="bg-surface-secondary rounded-lg border border-border/50 p-8 text-center text-sm text-muted">
          {debouncedSearch ? t('emptySearch') : t('empty')}
        </div>
      )}

      {data && data.content.length > 0 && (
        <>
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b border-border">
                  <th className="text-left py-3 px-4 text-sm font-medium text-muted">
                    {t('name')}
                  </th>
                  <th className="text-left py-3 px-4 text-sm font-medium text-muted">
                    {t('description')}
                  </th>
                  <th className="text-left py-3 px-4 text-sm font-medium text-muted">
                    {t('status')}
                  </th>
                  <th className="text-right py-3 px-4 text-sm font-medium text-muted"></th>
                </tr>
              </thead>
              <tbody>
                {data.content.map((agent) => (
                  <tr
                    key={agent.id}
                    className="border-b border-border last:border-b-0 hover:bg-surface-secondary transition-colors"
                  >
                    <td className="py-3 px-4 text-sm">
                      <div className="flex flex-wrap items-center gap-2">
                        <Link
                          href={`/dashboard/agents/${agent.id}`}
                          className="font-medium text-foreground hover:text-accent transition-colors"
                        >
                          {agent.name}
                        </Link>
                        {agent.needsReinstall && (
                          <button
                            type="button"
                            onClick={() => setRefreshingAgent(agent)}
                            title={t('updateAvailableHint')}
                            className="cursor-pointer"
                          >
                            <Chip tone="warning" icon={ArrowPathIcon}>
                              {t('updateAvailable')}
                            </Chip>
                          </button>
                        )}
                      </div>
                    </td>
                    <td className="py-3 px-4 text-sm text-muted max-w-md">
                      <span className="line-clamp-2">
                        {agent.description || <span className="text-muted/60">—</span>}
                      </span>
                    </td>
                    <td className="py-3 px-4">
                      <span
                        className={`inline-block rounded px-2.5 py-1 text-xs font-medium ${
                          agent.enabled
                            ? 'bg-success/10 text-success'
                            : 'bg-muted/10 text-muted'
                        }`}
                      >
                        {agent.enabled ? t('enabled') : t('disabled')}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right">
                      <button
                        onClick={() => setDeletingAgent(agent)}
                        className="p-1.5 rounded-lg text-muted hover:text-error hover:bg-error/10 transition-colors"
                        title={t('removeSkill')}
                      >
                        <TrashIcon className="h-4 w-4" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Pagination */}
          <Pagination
            page={page}
            pageSize={data.size}
            totalElements={data.totalElements}
            totalPages={data.totalPages}
            onPageChange={setPage}
          />
        </>
      )}

      {deletingAgent && (
        <DeleteAgentSkillModal
          agentId={deletingAgent.id}
          skillId={skillId}
          skillName={skillName}
          onClose={() => setDeletingAgent(null)}
          onSuccess={() => {
            setDeletingAgent(null);
            refetch();
          }}
        />
      )}

      {showAdd && (
        <AddSkillAgentModal
          skillId={skillId}
          onClose={() => setShowAdd(false)}
          onSuccess={() => {
            setShowAdd(false);
            refetch();
          }}
        />
      )}

      {refreshingAgent && (
        <ConfirmDeleteModal
          title={t('refreshTitle')}
          confirmLabel={t('refreshLabel')}
          cancelLabel={tCommon('cancel')}
          confirmVariant="warning"
          defaultError={t('refreshFailed')}
          fullWidthButtons
          onConfirm={() => apiService.refreshAgentSkill(refreshingAgent.id, skillId)}
          onClose={() => setRefreshingAgent(null)}
          onSuccess={() => {
            setRefreshingAgent(null);
            refetch();
          }}
        >
          <p className="text-foreground">{t('refreshBody', { agent: refreshingAgent.name })}</p>
          <Alert variant="warning">{t('refreshWarning')}</Alert>
        </ConfirmDeleteModal>
      )}
    </div>
  );
}
