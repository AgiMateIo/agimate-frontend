'use client';

import { useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { PencilIcon, TrashIcon } from '@heroicons/react/24/outline';
import apiService from '@/services/api';
import type { ToolTariffResponse, ToolTariffUsageMode } from '@/types';
import { getErrorMessage } from '@/utils/error';
import { useDebouncedValue } from '@/hooks/useDebouncedValue';
import { localeMap } from '@/i18n/routing';
import { Chip, type ChipTone } from '@/components/ui/Chip';
import { ConfirmDeleteModal } from '@/components/ui/ConfirmDeleteModal';
import { ErrorAlert } from '@/components/ui/ErrorAlert';
import { Placeholder } from '@/components/ui/Placeholder';
import { RowAction } from '@/components/ui/RowAction';
import { SearchToolbar } from '@/components/ui/SearchToolbar';
import { useAdminLlmCacheActions, useAdminToolTariffsQuery } from '@/queries/admin-llm';
import ToolTariffEditModal from './ToolTariffEditModal';

const MODE_TONE: Record<Exclude<ToolTariffUsageMode, null>, ChipTone> = {
  BILLABLE: 'accent',
  FREE: 'muted',
  LLM: 'default',
};

// Tool prices: only BILLABLE rows can be edited; a non-billable row can only be
// deleted. The backend enforces the same split, so the screen never offers an
// action it knows will be refused.
export default function AdminToolTariffs() {
  const t = useTranslations('LlmProviders');
  const tc = useTranslations('Common');
  const locale = useLocale();
  const bcp47 = localeMap[locale];
  const { invalidateTariffs } = useAdminLlmCacheActions();

  const [connectorCode, setConnectorCode] = useState('');
  const [editing, setEditing] = useState<ToolTariffResponse | null>(null);
  const [deleting, setDeleting] = useState<ToolTariffResponse | null>(null);

  const debouncedCode = useDebouncedValue(connectorCode);
  const { data, isPending, error } = useAdminToolTariffsQuery(debouncedCode.trim() || undefined);
  const rows = data ?? [];

  return (
    <div className="space-y-4">
      <SearchToolbar
        value={connectorCode}
        onChange={setConnectorCode}
        placeholder={t('adminTariffsFilterPlaceholder')}
      />

      {error && <ErrorAlert>{getErrorMessage(error, t('adminTariffsLoadFailed'))}</ErrorAlert>}

      {isPending ? (
        <Placeholder>{t('adminTariffsLoading')}</Placeholder>
      ) : rows.length === 0 ? (
        <Placeholder>{t('adminTariffsEmpty')}</Placeholder>
      ) : (
        <div className="bg-surface rounded-xl border border-border overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-border text-left text-xs text-muted">
                <th className="px-4 py-2.5 font-medium">{t('colConnector')}</th>
                <th className="px-4 py-2.5 font-medium">{t('colTool')}</th>
                <th className="px-4 py-2.5 font-medium text-right">{t('colPoints')}</th>
                <th className="px-4 py-2.5 font-medium">{t('colMode')}</th>
                <th className="px-4 py-2.5" />
              </tr>
            </thead>
            <tbody className="divide-y divide-border/60">
              {rows.map((row) => (
                <tr key={`${row.connectorCode}:${row.toolName}`}>
                  <td className="px-4 py-2.5 font-mono text-foreground whitespace-nowrap">{row.connectorCode}</td>
                  <td className="px-4 py-2.5 font-mono text-foreground whitespace-nowrap">{row.toolName}</td>
                  <td className="px-4 py-2.5 text-right tabular-nums text-foreground whitespace-nowrap">
                    {row.pointsPerCall == null ? '—' : row.pointsPerCall.toLocaleString(bcp47)}
                  </td>
                  <td className="px-4 py-2.5 whitespace-nowrap">
                    <Chip tone={row.usageMode ? MODE_TONE[row.usageMode] : 'warning'}>
                      {row.usageMode ? t(`tariffMode_${row.usageMode}`) : t('tariffMode_ORPHAN')}
                    </Chip>
                  </td>
                  <td className="px-4 py-2.5">
                    <div className="flex items-center justify-end gap-2">
                      {row.usageMode === 'BILLABLE' ? (
                        <RowAction
                          icon={PencilIcon}
                          label={tc('edit')}
                          onClick={() => setEditing(row)}
                        />
                      ) : (
                        <RowAction
                          icon={TrashIcon}
                          label={tc('delete')}
                          onClick={() => setDeleting(row)}
                        />
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {editing && (
        <ToolTariffEditModal
          row={editing}
          onClose={() => {
            setEditing(null);
            invalidateTariffs();
          }}
          onSuccess={() => {
            setEditing(null);
            invalidateTariffs();
          }}
          onStale={invalidateTariffs}
        />
      )}

      {deleting && (
        <ConfirmDeleteModal
          title={t('tariffDeleteTitle')}
          confirmLabel={tc('delete')}
          cancelLabel={tc('cancel')}
          defaultError={t('tariffDeleteFailed')}
          onConfirm={async () => {
            try {
              await apiService.deleteAdminToolTariff(deleting.connectorCode, deleting.toolName);
            } catch (err) {
              // The row may have changed under us; re-read before the user retries.
              invalidateTariffs();
              throw err;
            }
          }}
          onClose={() => {
            setDeleting(null);
            invalidateTariffs();
          }}
          onSuccess={() => {
            setDeleting(null);
            invalidateTariffs();
          }}
        >
          <p className="text-foreground">{t('tariffDeleteWarning')}</p>
        </ConfirmDeleteModal>
      )}
    </div>
  );
}
