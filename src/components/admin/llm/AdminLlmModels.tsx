'use client';

import { useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { useQuery } from '@tanstack/react-query';
import { ArrowPathIcon, PencilIcon } from '@heroicons/react/24/outline';
import apiService from '@/services/api';
import type { ModelPrice, ModelPriceResponse } from '@/types';
import { getErrorMessage } from '@/utils/error';
import { useDebouncedValue } from '@/hooks/useDebouncedValue';
import { localeMap } from '@/i18n/routing';
import { Alert } from '@/components/ui/Alert';
import { ConfirmDeleteModal } from '@/components/ui/ConfirmDeleteModal';
import { ErrorAlert } from '@/components/ui/ErrorAlert';
import { Select } from '@/components/ui/FormField';
import { Pagination } from '@/components/ui/Pagination';
import { Placeholder } from '@/components/ui/Placeholder';
import { RowAction } from '@/components/ui/RowAction';
import { SearchToolbar } from '@/components/ui/SearchToolbar';
import {
  adminLlmProvidersOptions,
  useAdminLlmCacheActions,
  useAdminLlmModelsQuery,
} from '@/queries/admin-llm';
import ModelPriceEditModal from './ModelPriceEditModal';

const SOURCE_LETTER: Record<ModelPrice['source'], string> = {
  MANUAL: 'M',
  PROVIDER: 'P',
  SEED: 'S',
  FALLBACK: 'F',
  NONE: '',
};

const SOURCE_CLASS: Record<ModelPrice['source'], string> = {
  MANUAL: 'bg-accent/10 text-accent',
  PROVIDER: 'border border-border text-muted',
  SEED: 'border border-border text-muted',
  FALLBACK: 'bg-muted/10 text-muted',
  NONE: '',
};

function PriceCell({ price }: { price: ModelPrice }) {
  const t = useTranslations('LlmProviders');
  const locale = useLocale();
  if (price.source === 'NONE') return <span className="text-xs text-muted">—</span>;
  const label = t(`priceSource_${price.source}`);
  return (
    <span className="inline-flex items-center gap-1.5">
      <span className="text-sm tabular-nums text-foreground">
        {price.value.toLocaleString(localeMap[locale])}
      </span>
      <span
        title={`${label} — ${t(`priceSourceHint_${price.source}`)}`}
        aria-label={label}
        className={`inline-flex h-4 min-w-4 items-center justify-center rounded px-1 text-[10px] font-medium leading-none ${SOURCE_CLASS[price.source]}`}
      >
        {SOURCE_LETTER[price.source]}
      </span>
    </span>
  );
}

// Every price the platform charges, one row per model. The provider filter and
// the search are server-side; the table pages itself.
export default function AdminLlmModels() {
  const t = useTranslations('LlmProviders');
  const tc = useTranslations('Common');
  const { invalidateModels } = useAdminLlmCacheActions();

  const { data: providers = [] } = useQuery(adminLlmProvidersOptions());

  const [providerId, setProviderId] = useState('');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(0);
  const [pageSize] = useState(20);
  const [editing, setEditing] = useState<ModelPriceResponse | null>(null);
  const [resetting, setResetting] = useState<ModelPriceResponse | null>(null);

  const debouncedSearch = useDebouncedValue(search);
  const { data, isPending, error } = useAdminLlmModelsQuery({
    providerId: providerId || undefined,
    search: debouncedSearch.trim() || undefined,
    page,
    size: pageSize,
  });

  const rows = data?.content ?? [];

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
            placeholder={t('adminModelsSearchPlaceholder')}
          />
        </div>
        <div className="w-full sm:w-64 shrink-0">
          <Select
            value={providerId}
            onChange={(e) => {
              setProviderId(e.target.value);
              setPage(0);
            }}
            aria-label={t('colProvider')}
            // Match the search field's text scale, or the select sits 2px taller.
            className="text-base sm:text-sm"
          >
            <option value="">{t('adminModelsAllProviders')}</option>
            {providers.map((provider) => (
              <option key={provider.id} value={provider.id}>
                {provider.name}
              </option>
            ))}
          </Select>
        </div>
      </div>

      {error && <ErrorAlert>{getErrorMessage(error, t('adminModelsLoadFailed'))}</ErrorAlert>}

      {isPending ? (
        <Placeholder>{t('adminModelsLoading')}</Placeholder>
      ) : rows.length === 0 ? (
        <Placeholder>{t('adminModelsEmpty')}</Placeholder>
      ) : (
        <>
          <div className="bg-surface rounded-xl border border-border overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border text-left text-xs text-muted">
                  <th className="px-4 py-2.5 font-medium">{t('colModel')}</th>
                  <th className="px-4 py-2.5 font-medium">{t('colProvider')}</th>
                  <th className="px-4 py-2.5 font-medium text-right">{t('colInput')}</th>
                  <th className="px-4 py-2.5 font-medium text-right">{t('colOutput')}</th>
                  <th className="px-4 py-2.5 font-medium text-right">{t('colCacheRead')}</th>
                  <th className="px-4 py-2.5 font-medium text-right">{t('colCacheWrite')}</th>
                  <th className="px-4 py-2.5 font-medium text-right">{t('colCall')}</th>
                  <th className="px-4 py-2.5" />
                </tr>
              </thead>
              <tbody className="divide-y divide-border/60">
                {rows.map((row) => (
                  <tr key={row.id}>
                    <td className="px-4 py-2.5">
                      <div className="min-w-0">
                        <div className="font-mono text-foreground truncate max-w-[18rem]">{row.model}</div>
                        {row.displayName && (
                          <div className="text-xs text-muted truncate max-w-[18rem]">{row.displayName}</div>
                        )}
                      </div>
                    </td>
                    <td className="px-4 py-2.5 text-muted whitespace-nowrap">{row.providerName}</td>
                    <td className="px-4 py-2.5 text-right whitespace-nowrap"><PriceCell price={row.inputPointsPerMtok} /></td>
                    <td className="px-4 py-2.5 text-right whitespace-nowrap"><PriceCell price={row.outputPointsPerMtok} /></td>
                    <td className="px-4 py-2.5 text-right whitespace-nowrap"><PriceCell price={row.cacheReadPointsPerMtok} /></td>
                    <td className="px-4 py-2.5 text-right whitespace-nowrap"><PriceCell price={row.cacheWritePointsPerMtok} /></td>
                    <td className="px-4 py-2.5 text-right whitespace-nowrap"><PriceCell price={row.callPoints} /></td>
                    <td className="px-4 py-2.5">
                      <div className="flex items-center justify-end gap-2">
                        {row.manual && (
                          <RowAction
                            icon={ArrowPathIcon}
                            label={t('priceResetAction')}
                            onClick={() => setResetting(row)}
                          />
                        )}
                        <RowAction
                          icon={PencilIcon}
                          label={tc('edit')}
                          onClick={() => setEditing(row)}
                        />
                      </div>
                    </td>
                  </tr>
                ))}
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

      {editing && (
        <ModelPriceEditModal
          row={editing}
          onClose={() => setEditing(null)}
          onSuccess={() => {
            setEditing(null);
            invalidateModels();
          }}
        />
      )}

      {resetting && (
        <ConfirmDeleteModal
          title={t('priceResetTitle')}
          confirmLabel={t('priceResetAction')}
          cancelLabel={tc('cancel')}
          defaultError={t('priceResetFailed')}
          onConfirm={() => apiService.resetAdminLlmModelPrices(resetting.providerId, resetting.id)}
          onClose={() => setResetting(null)}
          onSuccess={() => {
            setResetting(null);
            invalidateModels();
          }}
        >
          <Alert variant="warning">{t('priceResetWarning', { model: resetting.model })}</Alert>
        </ConfirmDeleteModal>
      )}
    </div>
  );
}
