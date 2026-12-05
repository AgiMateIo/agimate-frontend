'use client';

import { useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { ArrowPathIcon, PencilIcon, PlusIcon, TrashIcon } from '@heroicons/react/24/outline';
import apiService from '@/services/api';
import type { ModelDefaultResponse } from '@/types';
import { getErrorMessage } from '@/utils/error';
import { useDebouncedValue } from '@/hooks/useDebouncedValue';
import { localeMap } from '@/i18n/routing';
import { Button } from '@/components/ui/Button';
import { Alert } from '@/components/ui/Alert';
import { Chip } from '@/components/ui/Chip';
import { ConfirmDeleteModal } from '@/components/ui/ConfirmDeleteModal';
import { ErrorAlert } from '@/components/ui/ErrorAlert';
import { Pagination } from '@/components/ui/Pagination';
import { Placeholder } from '@/components/ui/Placeholder';
import { RowAction } from '@/components/ui/RowAction';
import { SearchToolbar } from '@/components/ui/SearchToolbar';
import { formatContextWindow } from '@/components/llm-providers/modelRegistry';
import { useAdminLlmCacheActions, useAdminModelDefaultsQuery } from '@/queries/admin-llm';
import ModelDefaultModal from './ModelDefaultModal';

const modalityPair = (row: ModelDefaultResponse): string | null => {
  const input = row.inputModalities ?? [];
  const output = row.outputModalities ?? [];
  if (input.length === 0 && output.length === 0) return null;
  const side = (values: string[]) =>
    values.length > 0 ? values.map((v) => v.toLowerCase()).join(',') : '?';
  return `${side(input)} → ${side(output)}`;
};

const PRICE_FIELDS = [
  'inputPointsPerMtok',
  'outputPointsPerMtok',
  'cacheReadPointsPerMtok',
  'cacheWritePointsPerMtok',
  'callPoints',
] as const;

// Fallback rows for models a provider never described: searchable and paged on
// the server. A seeded row can be reset but not deleted — it would come back on
// the next start; a hand-added one can be deleted.
export default function AdminModelDefaults() {
  const t = useTranslations('LlmProviders');
  const tc = useTranslations('Common');
  const locale = useLocale();
  const bcp47 = localeMap[locale];
  const { invalidateDefaultModels } = useAdminLlmCacheActions();

  const [search, setSearch] = useState('');
  const [page, setPage] = useState(0);
  const [pageSize] = useState(20);
  const [adding, setAdding] = useState(false);
  const [editing, setEditing] = useState<ModelDefaultResponse | null>(null);
  const [resetting, setResetting] = useState<ModelDefaultResponse | null>(null);
  const [deleting, setDeleting] = useState<ModelDefaultResponse | null>(null);

  const debouncedSearch = useDebouncedValue(search);
  const { data, isPending, error } = useAdminModelDefaultsQuery({
    search: debouncedSearch.trim() || undefined,
    page,
    size: pageSize,
  });
  const rows = data?.content ?? [];

  const done = () => {
    invalidateDefaultModels();
    setAdding(false);
    setEditing(null);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="flex-1 min-w-0">
          <SearchToolbar
            value={search}
            onChange={(value) => {
              setSearch(value);
              setPage(0);
            }}
            placeholder={t('adminDefaultsSearchPlaceholder')}
          />
        </div>
        <Button onClick={() => setAdding(true)} className="shrink-0 inline-flex items-center gap-2">
          <PlusIcon className="h-4 w-4" />
          {t('defaultAdd')}
        </Button>
      </div>

      {error && <ErrorAlert>{getErrorMessage(error, t('adminDefaultsLoadFailed'))}</ErrorAlert>}

      {isPending ? (
        <Placeholder>{t('adminDefaultsLoading')}</Placeholder>
      ) : rows.length === 0 ? (
        <Placeholder>{t('adminDefaultsEmpty')}</Placeholder>
      ) : (
        <>
          <div className="bg-surface rounded-xl border border-border overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border text-left text-xs text-muted">
                  <th className="px-4 py-2.5 font-medium">{t('colModel')}</th>
                  <th className="px-4 py-2.5 font-medium text-right">{t('colInput')}</th>
                  <th className="px-4 py-2.5 font-medium text-right">{t('colOutput')}</th>
                  <th className="px-4 py-2.5 font-medium text-right">{t('colCacheRead')}</th>
                  <th className="px-4 py-2.5 font-medium text-right">{t('colCacheWrite')}</th>
                  <th className="px-4 py-2.5 font-medium text-right">{t('colCall')}</th>
                  <th className="px-4 py-2.5" />
                </tr>
              </thead>
              <tbody className="divide-y divide-border/60">
                {rows.map((row) => {
                  const pair = modalityPair(row);
                  return (
                    <tr key={row.id}>
                      <td className="px-4 py-2.5">
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="font-mono text-foreground truncate max-w-[18rem]">{row.model}</span>
                            {row.manual && <Chip tone="accent">{t('defaultManualBadge')}</Chip>}
                            {row.seeded && <Chip>{t('defaultSeededBadge')}</Chip>}
                          </div>
                          <div className="flex items-center gap-2 text-xs text-muted mt-0.5 min-w-0">
                            {row.displayName && (
                              <span className="truncate max-w-[16rem]">{row.displayName}</span>
                            )}
                            {pair && <span className="shrink-0">{pair}</span>}
                            {row.contextWindow != null && (
                              <span className="shrink-0">
                                {t('modelContextShort', { size: formatContextWindow(row.contextWindow) })}
                              </span>
                            )}
                            {row.maxOutputTokens != null && (
                              <span className="shrink-0">
                                {t('modelMaxOutputShort', { size: formatContextWindow(row.maxOutputTokens) })}
                              </span>
                            )}
                          </div>
                        </div>
                      </td>
                      {PRICE_FIELDS.map((field) => (
                        <td key={field} className="px-4 py-2.5 text-right tabular-nums text-foreground whitespace-nowrap">
                          {row[field] == null ? '—' : row[field].toLocaleString(bcp47)}
                        </td>
                      ))}
                      <td className="px-4 py-2.5">
                        <div className="flex items-center justify-end gap-2">
                          {row.seeded && (
                            <RowAction
                              icon={ArrowPathIcon}
                              label={t('defaultResetAction')}
                              onClick={() => setResetting(row)}
                            />
                          )}
                          <RowAction
                            icon={PencilIcon}
                            label={tc('edit')}
                            onClick={() => setEditing(row)}
                          />
                          {!row.seeded && (
                            <RowAction
                              icon={TrashIcon}
                              label={tc('delete')}
                              onClick={() => setDeleting(row)}
                            />
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <Pagination
            page={page}
            pageSize={pageSize}
            totalElements={data?.totalElements ?? 0}
            totalPages={data?.totalPages ?? 0}
            onPageChange={setPage}
          />
        </>
      )}

      {adding && <ModelDefaultModal onClose={() => setAdding(false)} onSuccess={done} />}

      {editing && (
        <ModelDefaultModal
          row={editing}
          onClose={() => setEditing(null)}
          onSuccess={done}
        />
      )}

      {resetting && (
        <ConfirmDeleteModal
          title={t('defaultResetTitle')}
          confirmLabel={t('defaultResetAction')}
          cancelLabel={tc('cancel')}
          defaultError={t('defaultResetFailed')}
          onConfirm={async () => {
            await apiService.resetAdminModelDefault(resetting.id);
          }}
          onClose={() => setResetting(null)}
          onSuccess={() => {
            setResetting(null);
            invalidateDefaultModels();
          }}
        >
          <Alert variant="warning">{t('defaultResetWarning', { model: resetting.model })}</Alert>
        </ConfirmDeleteModal>
      )}

      {deleting && (
        <ConfirmDeleteModal
          title={t('defaultDeleteTitle')}
          confirmLabel={tc('delete')}
          cancelLabel={tc('cancel')}
          defaultError={t('defaultDeleteFailed')}
          onConfirm={async () => {
            await apiService.deleteAdminModelDefault(deleting.id);
          }}
          onClose={() => setDeleting(null)}
          onSuccess={() => {
            setDeleting(null);
            invalidateDefaultModels();
          }}
        >
          <Alert variant="warning">{t('defaultDeleteWarning', { model: deleting.model })}</Alert>
        </ConfirmDeleteModal>
      )}
    </div>
  );
}
