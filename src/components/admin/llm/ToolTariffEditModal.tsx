'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import apiService from '@/services/api';
import type { ToolTariffResponse } from '@/types';
import { Modal } from '@/components/ui/Modal';
import { Button } from '@/components/ui/Button';
import { ErrorAlert } from '@/components/ui/ErrorAlert';
import { FormField, Input } from '@/components/ui/FormField';
import { useAsyncForm } from '@/hooks/useAsyncForm';

interface ToolTariffEditModalProps {
  row: ToolTariffResponse;
  onClose: () => void;
  onSuccess: () => void;
  // Called when the backend refuses: the row on screen may no longer be real.
  onStale?: () => void;
}

// Only a BILLABLE tariff has an editable price. 0 is how a tool is made free
// without deleting its row (which the backend refuses for BILLABLE).
export default function ToolTariffEditModal({ row, onClose, onSuccess, onStale }: ToolTariffEditModalProps) {
  const t = useTranslations('LlmProviders');
  const tc = useTranslations('Common');
  const [points, setPoints] = useState(row.pointsPerCall != null ? String(row.pointsPerCall) : '');
  const [invalid, setInvalid] = useState(false);

  const { loading, error, handleSubmit } = useAsyncForm({
    onSuccess,
    defaultError: t('tariffSaveFailed'),
  });

  const onSubmit = (e: React.FormEvent) => {
    const parsed = Number(points.trim());
    if (points.trim() === '' || !Number.isFinite(parsed) || parsed < 0) {
      e.preventDefault();
      setInvalid(true);
      return;
    }
    setInvalid(false);
    handleSubmit(e, async () => {
      try {
        await apiService.updateAdminToolTariff(row.connectorCode, row.toolName, { pointsPerCall: parsed });
      } catch (err) {
        onStale?.();
        throw err;
      }
    });
  };

  return (
    <Modal isOpen={true} onClose={onClose} title={t('tariffSaveTitle')}>
      <form onSubmit={onSubmit} className="space-y-4">
        <p className="text-xs text-muted">
          <span className="font-mono">{row.connectorCode}</span>
          {' · '}
          <span className="font-mono">{row.toolName}</span>
        </p>

        <FormField
          label={t('tariffPointsPerCall')}
          required
          hint={t('tariffFreeHint')}
          error={invalid ? t('defaultInvalidNumber') : undefined}
        >
          <Input
            type="number"
            min={0}
            step="any"
            inputMode="decimal"
            value={points}
            onChange={(e) => {
              setPoints(e.target.value);
              if (invalid) setInvalid(false);
            }}
            disabled={loading}
          />
        </FormField>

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
