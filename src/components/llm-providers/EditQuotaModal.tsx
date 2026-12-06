'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { UsageQuotaResponse, UsageQuotaWindow } from '@/types';
import { getErrorMessage } from '@/utils/error';
import { Modal } from '@/components/ui/Modal';
import { Button } from '@/components/ui/Button';
import { FormField, Input } from '@/components/ui/FormField';
import { ErrorAlert } from '@/components/ui/ErrorAlert';
import { useUpdateAdminUsageQuotaMutation } from '@/queries/admin-llm';

interface EditQuotaModalProps {
  quota: UsageQuotaResponse;
  onClose: () => void;
  onSuccess: () => void;
}

const WINDOW_LABEL = {
  FIVE_HOURS: 'windowFiveHours',
  WEEK: 'windowWeek',
} as const satisfies Record<UsageQuotaWindow, string>;

// Changes only the limit of an existing quota via PATCH. The window and the
// scope are the quota's key and are shown read-only (delete + recreate to move).
export default function EditQuotaModal({ quota, onClose, onSuccess }: EditQuotaModalProps) {
  const t = useTranslations('LlmUsage');
  const tc = useTranslations('Common');

  const [limit, setLimit] = useState(String(quota.limitAmount));
  const [error, setError] = useState<string | null>(null);

  const mutation = useUpdateAdminUsageQuotaMutation();

  const limitValue = Number(limit);
  const valid = Number.isInteger(limitValue) && limitValue >= 1;
  const unchanged = limitValue === quota.limitAmount;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!valid || unchanged) return;
    setError(null);
    try {
      await mutation.mutateAsync({ quotaId: quota.id, data: { limitAmount: limitValue } });
      onSuccess();
    } catch (err) {
      setError(getErrorMessage(err, t('quotaUpdateFailed')));
    }
  };

  const busy = mutation.isPending;

  return (
    <Modal isOpen={true} onClose={busy ? () => {} : onClose} title={t('editQuota')}>
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="text-sm text-foreground font-medium">
          {t(WINDOW_LABEL[quota.window])}
        </div>

        <FormField label={t('limitPoints')} required hint={t('limitPointsHint')}>
          <Input
            type="number"
            min={1}
            step={1}
            value={limit}
            onChange={(e) => setLimit(e.target.value)}
            placeholder="1000"
            disabled={busy}
            required
            autoFocus
          />
        </FormField>

        {error && <ErrorAlert>{error}</ErrorAlert>}

        <div className="flex gap-3 pt-2">
          <Button type="button" variant="secondary" onClick={onClose} disabled={busy}>
            {tc('cancel')}
          </Button>
          <Button type="submit" loading={busy} disabled={busy || !valid || unchanged}>
            {tc('save')}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
