'use client';

import { useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { PencilIcon, PlusIcon, TrashIcon } from '@heroicons/react/24/outline';
import apiService, { ApiError } from '@/services/api';
import type { ToolPointsRow } from '@/types';
import { getErrorMessage } from '@/utils/error';
import { localeMap } from '@/i18n/routing';
import { Button } from '@/components/ui/Button';
import { Chip } from '@/components/ui/Chip';
import { ConfirmDeleteModal } from '@/components/ui/ConfirmDeleteModal';
import { ErrorAlert } from '@/components/ui/ErrorAlert';
import { Placeholder } from '@/components/ui/Placeholder';
import { RowAction } from '@/components/ui/RowAction';
import { useAdminLlmCacheActions, useAdminToolTariffRowsQuery } from '@/queries/admin-llm';
import ToolPriceModal from './ToolPriceModal';

// The table is the price table itself: every row here is a tool that costs
// points. A tool with no row is free and stays out; adding a price is the modal,
// which picks a connector and one of its not-yet-priced tools.
export default function AdminToolPrices() {
  const t = useTranslations('LlmProviders');
  const tc = useTranslations('Common');
  const locale = useLocale();
  const bcp47 = localeMap[locale];
  const { setToolPrice } = useAdminLlmCacheActions();

  const [adding, setAdding] = useState(false);
  const [editing, setEditing] = useState<ToolPointsRow | null>(null);
  const [deleting, setDeleting] = useState<ToolPointsRow | null>(null);

  const { data, isPending, error } = useAdminToolTariffRowsQuery();
  const rows = data ?? [];

  return (
    <div className="space-y-4">
      <div className="flex justify-end">
        <Button onClick={() => setAdding(true)} className="inline-flex items-center gap-2">
          <PlusIcon className="h-4 w-4" />
          {t('toolPriceAdd')}
        </Button>
      </div>

      {error && <ErrorAlert>{getErrorMessage(error, t('adminToolPricesLoadFailed'))}</ErrorAlert>}

      {isPending ? (
        <Placeholder>{t('adminToolPricesLoading')}</Placeholder>
      ) : rows.length === 0 ? (
        <Placeholder>{t('adminToolPricesEmpty')}</Placeholder>
      ) : (
        <div className="bg-surface rounded-xl border border-border overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-border text-left text-xs text-muted">
                <th className="px-4 py-2.5 font-medium">{t('colConnector')}</th>
                <th className="px-4 py-2.5 font-medium">{t('colTool')}</th>
                <th className="px-4 py-2.5 font-medium text-right">{t('colPoints')}</th>
                <th className="px-4 py-2.5 font-medium">{t('toolColSource')}</th>
                <th className="px-4 py-2.5" />
              </tr>
            </thead>
            <tbody className="divide-y divide-border/60">
              {rows.map((row) => (
                <tr key={`${row.connectorCode}:${row.toolName}`}>
                  <td className="px-4 py-2.5 font-mono text-foreground whitespace-nowrap">
                    {row.connectorCode}
                  </td>
                  <td className="px-4 py-2.5 font-mono text-foreground whitespace-nowrap">
                    {row.toolName}
                  </td>
                  <td className="px-4 py-2.5 text-right tabular-nums text-foreground whitespace-nowrap">
                    {row.pointsPerCall == null ? '—' : row.pointsPerCall.toLocaleString(bcp47)}
                  </td>
                  <td className="px-4 py-2.5 whitespace-nowrap">
                    <Chip
                      tone={row.priceOrigin === 'SEED' ? 'default' : 'accent'}
                      title={
                        row.priceOrigin === 'SEED'
                          ? t('toolPriceSeededHint')
                          : t('toolPriceManualHint')
                      }
                    >
                      {row.priceOrigin === 'SEED' ? t('toolPriceSeeded') : t('toolPriceManual')}
                    </Chip>
                  </td>
                  <td className="px-4 py-2.5">
                    <div className="flex items-center justify-end gap-2">
                      <RowAction icon={PencilIcon} label={tc('edit')} onClick={() => setEditing(row)} />
                      <RowAction
                        icon={TrashIcon}
                        label={tc('delete')}
                        onClick={() => setDeleting(row)}
                      />
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {adding && <ToolPriceModal onClose={() => setAdding(false)} />}

      {editing && (
        <ToolPriceModal editing={editing} onClose={() => setEditing(null)} />
      )}

      {deleting && (
        <ConfirmDeleteModal
          title={t('toolPriceRemoveTitle')}
          confirmLabel={tc('delete')}
          cancelLabel={tc('cancel')}
          defaultError={t('toolPriceRemoveFailed')}
          onConfirm={async () => {
            try {
              await apiService.deleteAdminToolTariff(deleting.connectorCode, deleting.toolName);
            } catch (err) {
              // 404 means the row is already gone — that is the outcome we wanted.
              if (!(err instanceof ApiError && err.status === 404)) throw err;
            }
            setToolPrice(deleting.connectorCode, deleting.toolName, null, null);
          }}
          onClose={() => setDeleting(null)}
          onSuccess={() => setDeleting(null)}
        >
          <p className="text-foreground">{t('toolPriceRemoveWarning')}</p>
        </ConfirmDeleteModal>
      )}
    </div>
  );
}
