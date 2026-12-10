'use client';

import { useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { Alert } from '@/components/ui/Alert';
import { Button } from '@/components/ui/Button';
import { ErrorAlert } from '@/components/ui/ErrorAlert';
import { FormField, Input, Select } from '@/components/ui/FormField';
import { Modal } from '@/components/ui/Modal';
import { localeMap } from '@/i18n/routing';
import { useCreateUsageResetMutation } from '@/queries/usage-plans';
import type {
  UsagePlanOverview,
  UsageResetReason,
  UsageResetResponse,
  UsageWindowKind,
} from '@/types';
import { formatLocalMoment } from '@/utils/date';
import { getErrorMessage } from '@/utils/error';

const WINDOWS: UsageWindowKind[] = ['FIVE_HOURS', 'WEEK'];
const REASONS: UsageResetReason[] = ['SUPPORT', 'ADMIN', 'PURCHASE'];

const WINDOW_LABEL_KEY = {
  FIVE_HOURS: 'windowFiveHours',
  WEEK: 'windowWeek',
} as const satisfies Record<UsageWindowKind, string>;

const REASON_LABEL_KEY = {
  SUPPORT: 'resetReasonSupport',
  ADMIN: 'resetReasonAdmin',
  PURCHASE: 'resetReasonPurchase',
} as const satisfies Record<UsageResetReason, string>;

// A reset shifts a window's anchor; it does not zero a counter by hand.
// PURCHASE carries an idempotency key and only makes sense on an exhausted
// 5-hour window while the week still has room — the backend is the authority,
// the eligibility line is only a hint.
export default function ResetWindowModal({
  userId,
  overview,
  onClose,
}: {
  userId: string;
  overview: UsagePlanOverview;
  onClose: () => void;
}) {
  const t = useTranslations('UsagePlan');
  const tc = useTranslations('Common');
  const locale = useLocale();
  const bcp47 = localeMap[locale];
  const reset = useCreateUsageResetMutation();

  const fiveHours = overview.windows.find((window) => window.window === 'FIVE_HOURS');
  const week = overview.windows.find((window) => window.window === 'WEEK');
  const fiveHoursExhausted =
    !!fiveHours && fiveHours.usedPoints >= fiveHours.limitPoints;
  const purchaseEligible =
    fiveHoursExhausted && !!week && week.usedPoints < week.limitPoints;

  const [window, setWindow] = useState<UsageWindowKind>(
    fiveHoursExhausted ? 'FIVE_HOURS' : 'WEEK'
  );
  const [reason, setReason] = useState<UsageResetReason>('SUPPORT');
  const [externalRef, setExternalRef] = useState('');
  const [outcome, setOutcome] = useState<{
    response: UsageResetResponse;
    reason: UsageResetReason;
  } | null>(null);
  const [error, setError] = useState('');

  const isPurchase = reason === 'PURCHASE';
  // A purchase always resets the 5-hour window.
  const effectiveWindow: UsageWindowKind = isPurchase ? 'FIVE_HOURS' : window;
  const applied = outcome?.response.applied === true;
  const missingRef = isPurchase && externalRef.trim() === '';
  const busy = reset.isPending;

  const clearOutcome = () => {
    setOutcome(null);
    setError('');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (applied || missingRef || busy) return;
    clearOutcome();
    try {
      const response = await reset.mutateAsync({
        userId,
        window: effectiveWindow,
        reason,
        externalRef: isPurchase ? externalRef.trim() : null,
      });
      setOutcome({ response, reason });
    } catch (err) {
      setError(getErrorMessage(err, t('saveFailed')));
    }
  };

  return (
    <Modal isOpen onClose={busy ? () => {} : onClose} title={t('resetTitle')}>
      <form onSubmit={handleSubmit} className="space-y-4">
        <FormField label={t('capWindow')}>
          <Select
            value={effectiveWindow}
            onChange={(e) => {
              setWindow(e.target.value as UsageWindowKind);
              clearOutcome();
            }}
            disabled={isPurchase || applied || busy}
          >
            {WINDOWS.map((kind) => (
              <option key={kind} value={kind}>
                {t(WINDOW_LABEL_KEY[kind])}
              </option>
            ))}
          </Select>
        </FormField>

        <FormField label={t('resetReason')}>
          <Select
            value={reason}
            onChange={(e) => {
              setReason(e.target.value as UsageResetReason);
              clearOutcome();
            }}
            disabled={applied || busy}
          >
            {REASONS.map((value) => (
              <option key={value} value={value}>
                {t(REASON_LABEL_KEY[value])}
              </option>
            ))}
          </Select>
        </FormField>

        {isPurchase && (
          <Alert variant={purchaseEligible ? 'info' : 'warning'}>
            {purchaseEligible ? t('resetPurchaseHint') : t('resetPurchaseUnavailable')}
          </Alert>
        )}

        {isPurchase && (
          <FormField
            label={t('resetExternalRef')}
            required
            hint={t('resetExternalRefHint')}
          >
            <Input
              value={externalRef}
              onChange={(e) => {
                setExternalRef(e.target.value);
                clearOutcome();
              }}
              disabled={applied || busy}
            />
          </FormField>
        )}

        {outcome && outcome.response.applied && (
          <Alert variant="success">
            <span title={outcome.response.resetsAt ?? undefined}>
              {t('resetApplied', {
                moment:
                  outcome.response.resetsAt !== null
                    ? formatLocalMoment(outcome.response.resetsAt, bcp47)
                    : '…',
              })}
            </span>
          </Alert>
        )}

        {/* Not a failure: the backend applies nothing when the purchase was
            already used or the window was never opened. */}
        {outcome && !outcome.response.applied && (
          <Alert variant="info">
            {outcome.reason === 'PURCHASE'
              ? t('resetAlreadyPurchased')
              : t('resetNothingToReset')}
          </Alert>
        )}

        {error && <ErrorAlert>{error}</ErrorAlert>}

        <div className="flex justify-end gap-2">
          <Button
            type="button"
            variant="secondary"
            onClick={onClose}
            disabled={busy}
          >
            {applied ? tc('close') : tc('cancel')}
          </Button>
          <Button type="submit" loading={busy} disabled={applied || missingRef}>
            {t('resetSubmit')}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
