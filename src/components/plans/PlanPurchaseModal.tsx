'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { CheckCircleIcon } from '@heroicons/react/24/outline';
import { Modal } from '@/components/ui/Modal';
import { Button } from '@/components/ui/Button';
import { ErrorAlert } from '@/components/ui/ErrorAlert';
import { useGrantUsagePlanGiftMutation } from '@/queries/usage-plans';
import { ApiError } from '@/services/api';
import type { PublicUsagePlan } from '@/types';

type PaymentMethod = 'card' | 'sbp';

type GiftErrorKey =
  | 'purchase.errorGeneric'
  | 'purchase.errorPlanUnavailable'
  | 'purchase.errorGiftReceived'
  | 'purchase.errorActivePlan'
  | 'purchase.errorConflict';

interface PlanPurchaseModalProps {
  plan: PublicUsagePlan;
  name: string;
  price: string;
  userId: string;
  onClose: () => void;
}

// The backend gift endpoint has no machine error code; its three 409 messages
// are the only way to tell an already-received gift from an active plan.
function giftErrorKey(error: unknown): GiftErrorKey {
  if (error instanceof ApiError) {
    if (error.status === 404) return 'purchase.errorPlanUnavailable';
    if (error.status === 409) {
      const message = error.message.toLowerCase();
      if (message.includes('disabled') || message.includes('enabled') || message.includes('not available')) {
        return 'purchase.errorPlanUnavailable';
      }
      if (message.includes('assigned') || message.includes('active')) return 'purchase.errorActivePlan';
      if (message.includes('gift')) return 'purchase.errorGiftReceived';
      return 'purchase.errorConflict';
    }
  }
  return 'purchase.errorGeneric';
}

export default function PlanPurchaseModal({
  plan,
  name,
  price,
  userId,
  onClose,
}: PlanPurchaseModalProps) {
  const t = useTranslations('PlansPage');
  const grant = useGrantUsagePlanGiftMutation();
  const [method, setMethod] = useState<PaymentMethod>('card');
  const [errorKey, setErrorKey] = useState<GiftErrorKey | null>(null);
  const [locked, setLocked] = useState(false);
  const [granted, setGranted] = useState(false);

  const requestClose = () => {
    if (!grant.isPending) onClose();
  };

  const handlePay = () => {
    setErrorKey(null);
    grant.mutate(
      { userId, planId: plan.id },
      {
        onSuccess: () => setGranted(true),
        onError: (err) => {
          setErrorKey(giftErrorKey(err));
          if (err instanceof ApiError && (err.status === 404 || err.status === 409)) {
            setLocked(true);
          }
        },
      },
    );
  };

  return (
    <Modal
      isOpen
      onClose={requestClose}
      title={granted ? t('purchase.successTitle') : t('purchase.title', { name })}
      size="sm"
    >
      {granted ? (
        <div className="space-y-5">
          <div className="flex items-start gap-3 rounded-xl border border-success/30 bg-success/5 p-4">
            <CheckCircleIcon className="h-6 w-6 shrink-0 text-success" />
            <p className="text-sm leading-relaxed text-foreground">
              {t('purchase.successText', { name })}
            </p>
          </div>
          <Button variant="primary" className="w-full" onClick={onClose}>
            {t('purchase.close')}
          </Button>
        </div>
      ) : (
        <div className="space-y-5">
          <p className="text-sm text-muted">
            {t('purchase.planLine', { name, price, period: t('pricing.perMonth') })}
          </p>

          <div className="space-y-2">
            <div className="text-sm font-medium text-foreground">{t('purchase.methodTitle')}</div>
            <div className="grid grid-cols-2 gap-2">
              {(['card', 'sbp'] as const).map((option) => (
                <button
                  key={option}
                  type="button"
                  aria-pressed={method === option}
                  onClick={() => setMethod(option)}
                  disabled={grant.isPending}
                  className={`rounded-lg border px-3 py-2.5 text-sm font-medium transition-colors disabled:opacity-50 ${
                    method === option
                      ? 'border-accent bg-accent/10 text-accent'
                      : 'border-border text-foreground hover:bg-surface-secondary'
                  }`}
                >
                  {t(option === 'card' ? 'purchase.methodCard' : 'purchase.methodSbp')}
                </button>
              ))}
            </div>
          </div>

          {errorKey && <ErrorAlert>{t(errorKey)}</ErrorAlert>}

          <Button
            variant="primary"
            className="w-full"
            loading={grant.isPending}
            disabled={locked}
            onClick={handlePay}
          >
            {t('purchase.pay', { price })}
          </Button>
        </div>
      )}
    </Modal>
  );
}
