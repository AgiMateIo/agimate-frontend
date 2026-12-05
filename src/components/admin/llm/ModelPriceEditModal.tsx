'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import apiService from '@/services/api';
import type { ModelPriceResponse, UpdateModelPricesRequest } from '@/types';
import { Modal } from '@/components/ui/Modal';
import { Alert } from '@/components/ui/Alert';
import { Button } from '@/components/ui/Button';
import { ErrorAlert } from '@/components/ui/ErrorAlert';
import { FormField, Input } from '@/components/ui/FormField';
import { useAsyncForm } from '@/hooks/useAsyncForm';

const PRICE_FIELDS = [
  'inputPointsPerMtok',
  'outputPointsPerMtok',
  'cacheReadPointsPerMtok',
  'cacheWritePointsPerMtok',
  'callPoints',
] as const;

type PriceField = (typeof PRICE_FIELDS)[number];

const FIELD_LABEL_KEY = {
  inputPointsPerMtok: 'colInput',
  outputPointsPerMtok: 'colOutput',
  cacheReadPointsPerMtok: 'colCacheRead',
  cacheWritePointsPerMtok: 'colCacheWrite',
  callPoints: 'colCall',
} as const;

interface ModelPriceEditModalProps {
  row: ModelPriceResponse;
  onClose: () => void;
  onSuccess: (updated: ModelPriceResponse) => void;
}

// Blank inherits, 0 is genuinely free — the two must never be conflated, so the
// initial value is the effective one and clearing the field sends null.
export default function ModelPriceEditModal({ row, onClose, onSuccess }: ModelPriceEditModalProps) {
  const t = useTranslations('LlmProviders');
  const tc = useTranslations('Common');

  const [values, setValues] = useState<Record<PriceField, string>>(() =>
    Object.fromEntries(
      PRICE_FIELDS.map((field) => [
        field,
        row[field].source === 'NONE' ? '' : String(row[field].value),
      ])
    ) as Record<PriceField, string>
  );
  const [invalid, setInvalid] = useState<PriceField | null>(null);

  const { loading, error, handleSubmit } = useAsyncForm<ModelPriceResponse>({
    onSuccess,
    defaultError: t('priceSaveFailed'),
  });

  const onSubmit = (e: React.FormEvent) => {
    const body = {} as UpdateModelPricesRequest;
    for (const field of PRICE_FIELDS) {
      const raw = values[field].trim();
      if (raw === '') {
        body[field] = null;
        continue;
      }
      const parsed = Number(raw);
      if (!Number.isFinite(parsed) || parsed < 0) {
        e.preventDefault();
        setInvalid(field);
        return;
      }
      body[field] = parsed;
    }
    setInvalid(null);
    handleSubmit(e, () => apiService.updateAdminLlmModelPrices(row.providerId, row.id, body));
  };

  return (
    <Modal isOpen={true} onClose={onClose} title={t('priceEditTitle')} size="md">
      <form onSubmit={onSubmit} className="space-y-4">
        <Alert variant="info">
          <p className="font-mono text-xs break-all">{row.model}</p>
          <p className="text-xs mt-1">{t('priceEditHint')}</p>
        </Alert>

        <div className="grid gap-3 sm:grid-cols-2">
          {PRICE_FIELDS.map((field) => (
            <FormField
              key={field}
              label={t(FIELD_LABEL_KEY[field])}
              error={invalid === field ? t('priceInvalid') : undefined}
              hint={t(`priceSource_${row[field].source}`)}
            >
              <Input
                type="number"
                min={0}
                step="any"
                inputMode="decimal"
                value={values[field]}
                onChange={(e) => {
                  setValues((prev) => ({ ...prev, [field]: e.target.value }));
                  if (invalid === field) setInvalid(null);
                }}
                disabled={loading}
              />
            </FormField>
          ))}
        </div>

        {error && <ErrorAlert>{error}</ErrorAlert>}

        <div className="flex gap-3 pt-2">
          <Button type="button" variant="secondary" onClick={onClose} disabled={loading}>
            {tc('cancel')}
          </Button>
          <Button type="submit" loading={loading} disabled={loading}>
            {tc('save')}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
