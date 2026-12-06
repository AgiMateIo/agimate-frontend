'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { UsageQuotaWindow } from '@/types';
import { getErrorMessage } from '@/utils/error';
import { Modal } from '@/components/ui/Modal';
import { Button } from '@/components/ui/Button';
import { FormField, Input, Select } from '@/components/ui/FormField';
import { ErrorAlert } from '@/components/ui/ErrorAlert';
import { useCreateAdminUsageQuotaMutation } from '@/queries/admin-llm';

interface AddQuotaModalProps {
  providerId: string;
  // Windows already capped — blocked to pre-empt the backend 409.
  taken: Set<UsageQuotaWindow>;
  onClose: () => void;
  onSuccess: () => void;
}

const WINDOWS: UsageQuotaWindow[] = ['FIVE_HOURS', 'WEEK'];

const WINDOW_LABEL = {
  FIVE_HOURS: 'windowFiveHours',
  WEEK: 'windowWeek',
} as const satisfies Record<UsageQuotaWindow, string>;

export default function AddQuotaModal({ providerId, taken, onClose, onSuccess }: AddQuotaModalProps) {
  const t = useTranslations('LlmUsage');
  const tc = useTranslations('Common');

  const [window, setWindow] = useState<UsageQuotaWindow>(
    WINDOWS.find((w) => !taken.has(w)) ?? WINDOWS[0],
  );
  const [limit, setLimit] = useState('');
  const [error, setError] = useState<string | null>(null);

  const mutation = useCreateAdminUsageQuotaMutation();

  const limitValue = Number(limit);
  const duplicate = taken.has(window);
  const valid = Number.isInteger(limitValue) && limitValue >= 1 && !duplicate;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!valid) return;
    setError(null);
    try {
      await mutation.mutateAsync({ providerId, window, limitAmount: limitValue });
      onSuccess();
    } catch (err) {
      setError(getErrorMessage(err, t('quotaCreateFailed')));
    }
  };

  const busy = mutation.isPending;

  return (
    <Modal isOpen={true} onClose={busy ? () => {} : onClose} title={t('addQuota')}>
      <form onSubmit={handleSubmit} className="space-y-4">
        <FormField label={t('window')}>
          <Select
            value={window}
            onChange={(e) => setWindow(e.target.value as UsageQuotaWindow)}
            disabled={busy}
          >
            {WINDOWS.map((w) => (
              <option key={w} value={w}>{t(WINDOW_LABEL[w])}</option>
            ))}
          </Select>
        </FormField>

        <FormField
          label={t('limitPoints')}
          required
          error={duplicate ? t('quotaExists') : undefined}
          hint={t('limitPointsHint')}
        >
          <Input
            type="number"
            min={1}
            step={1}
            value={limit}
            onChange={(e) => setLimit(e.target.value)}
            placeholder="1000"
            disabled={busy}
            required
          />
        </FormField>

        {error && <ErrorAlert>{error}</ErrorAlert>}

        <div className="flex gap-3 pt-2">
          <Button type="button" variant="secondary" onClick={onClose} disabled={busy}>
            {tc('cancel')}
          </Button>
          <Button type="submit" loading={busy} disabled={busy || !valid}>
            {t('addQuota')}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
