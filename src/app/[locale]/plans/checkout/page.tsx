'use client';

import { Suspense, useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { useTranslations } from 'next-intl';
import {
  ArrowLeftIcon,
  CheckCircleIcon,
  CheckIcon,
  CreditCardIcon,
  QrCodeIcon,
} from '@heroicons/react/24/outline';
import { Link, usePathname, useRouter } from '@/i18n/navigation';
import { usePrimaryHref } from '@/contexts/PrimaryOriginContext';
import { useUser } from '@/contexts/UserContext';
import { useGrantUsagePlanGiftMutation, usePublicUsagePlansQuery } from '@/queries/usage-plans';
import { ApiError } from '@/services/api';
import { isCatalogCode } from '@/utils/plans';
import { Goals, trackGoal } from '@/utils/analytics';
import { resolvePurchaseEntry } from '@/utils/purchase-entry';
import LandingBackground from '@/components/landing/LandingBackground';
import LandingHeader from '@/components/landing/LandingHeader';
import LandingFooter from '@/components/landing/LandingFooter';
import { AuthSpinner } from '@/components/auth/AuthSpinner';
import { Button } from '@/components/ui/Button';
import { ErrorAlert } from '@/components/ui/ErrorAlert';

type PaymentMethod = 'sbp' | 'card';

type GiftErrorKey =
  | 'purchase.errorGeneric'
  | 'purchase.errorPlanUnavailable'
  | 'purchase.errorGiftReceived'
  | 'purchase.errorActivePlan'
  | 'purchase.errorConflict';

const PAYMENT_METHODS = [
  {
    id: 'sbp',
    icon: QrCodeIcon,
    labelKey: 'purchase.methodSbp',
    hintKey: 'purchase.methodSbpHint',
    badgeKey: 'purchase.methodSbpBadge',
  },
  {
    id: 'card',
    icon: CreditCardIcon,
    labelKey: 'purchase.methodCard',
    hintKey: 'purchase.methodCardHint',
  },
] as const;

const PRIMARY_LINK_CLASS =
  'inline-flex items-center justify-center gap-2 rounded-lg bg-accent px-4 py-2.5 font-medium text-accent-foreground transition-colors hover:bg-accent/90';
const OUTLINE_LINK_CLASS =
  'inline-flex items-center justify-center gap-2 rounded-lg border border-border px-4 py-2.5 font-medium text-foreground transition-colors hover:bg-surface-secondary';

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

function CheckoutSteps({ current }: { current: number }) {
  const t = useTranslations('PlansPage');
  const steps = [
    { id: 1, label: t('checkout.steps.plan') },
    { id: 2, label: t('checkout.steps.payment') },
    { id: 3, label: t('checkout.steps.done') },
  ] as const;

  return (
    <ol className="flex flex-wrap items-center gap-2 text-sm sm:gap-3">
      {steps.map((step, index) => {
        const done = step.id < current;
        const active = step.id === current;
        return (
          <li key={step.id} className="flex items-center gap-2 sm:gap-3">
            {index > 0 && <span className="h-px w-5 bg-border sm:w-10" aria-hidden="true" />}
            <span
              className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-semibold ${
                done
                  ? 'bg-accent text-accent-foreground'
                  : active
                    ? 'border border-accent text-accent'
                    : 'border border-border text-muted'
              }`}
            >
              {done ? <CheckIcon className="h-3.5 w-3.5" aria-hidden="true" /> : step.id}
            </span>
            <span className={active ? 'font-medium text-foreground' : 'text-muted'}>
              {step.label}
            </span>
          </li>
        );
      })}
    </ol>
  );
}

function CheckoutContent() {
  const t = useTranslations('PlansPage');
  const tUsagePlan = useTranslations('UsagePlan');
  const tCommon = useTranslations('Common');
  const searchParams = useSearchParams();
  const query = searchParams.toString();
  const router = useRouter();
  const pathname = usePathname();
  const { user, loading } = useUser();
  const publicPlans = usePublicUsagePlansQuery();
  const grant = useGrantUsagePlanGiftMutation();
  const dashboardHref = usePrimaryHref('/dashboard');

  const rawPlan = (searchParams.get('plan') ?? '').toLowerCase();
  const entry = resolvePurchaseEntry(searchParams.get('from'));
  const code = isCatalogCode(rawPlan) && rawPlan !== 'free' ? rawPlan : null;
  const backendPlan = code
    ? (publicPlans.data ?? []).find((p) => p.code.toLowerCase() === code) ?? null
    : null;
  const name = code
    ? t.has(`tiers.${code}.name`)
      ? t(`tiers.${code}.name`)
      : (backendPlan?.name ?? code)
    : '';
  const price = code ? t(`tiers.${code}.price`) : '';

  const [method, setMethod] = useState<PaymentMethod>('sbp');
  const [errorKey, setErrorKey] = useState<GiftErrorKey | null>(null);
  const [locked, setLocked] = useState(false);
  const [granted, setGranted] = useState(false);

  useEffect(() => {
    if (loading || user) return;
    const next = query ? `${pathname}?${query}` : pathname;
    router.replace(`/login?next=${encodeURIComponent(next)}`);
  }, [loading, user, pathname, query, router]);

  // Identity, not the object: a background refetch of the public plans must not
  // count the same checkout twice.
  const backendPlanId = backendPlan?.id ?? null;
  useEffect(() => {
    if (!user || !code || !backendPlanId || granted) return;
    trackGoal(Goals.CheckoutOpen, { plan: code, entry });
  }, [user, code, backendPlanId, granted, entry]);

  const handlePay = () => {
    if (!code || !backendPlan) return;
    setErrorKey(null);
    grant.mutate(
      { userId: user?.id ?? '', planId: backendPlan.id },
      {
        onSuccess: () => {
          trackGoal(Goals.Purchase, { plan: code, method, entry });
          setGranted(true);
        },
        onError: (err) => {
          setErrorKey(giftErrorKey(err));
          if (err instanceof ApiError && (err.status === 404 || err.status === 409)) {
            setLocked(true);
          }
        },
      },
    );
  };

  let body: React.ReactNode;

  if (loading || !user) {
    body = (
      <div className="mx-auto flex max-w-md items-center justify-center gap-2 rounded-xl border border-border bg-surface p-6 text-sm text-muted">
        <AuthSpinner className="h-4 w-4" />
        {tUsagePlan('loading')}
      </div>
    );
  } else if (!code) {
    body = (
      <div className="mx-auto max-w-md rounded-2xl border border-border/50 bg-surface p-6 text-center shadow-card">
        <p className="text-sm text-muted">{t('purchase.errorPlanUnavailable')}</p>
        <Link href="/plans" className={`${OUTLINE_LINK_CLASS} mt-5`}>
          {t('checkout.backToPlans')}
        </Link>
      </div>
    );
  } else if (publicPlans.isPending) {
    body = (
      <div className="mx-auto flex max-w-md items-center justify-center gap-2 rounded-xl border border-border bg-surface p-6 text-sm text-muted">
        <AuthSpinner className="h-4 w-4" />
        {tUsagePlan('loading')}
      </div>
    );
  } else if (publicPlans.isError) {
    body = (
      <div className="mx-auto max-w-md space-y-4 rounded-2xl border border-border/50 bg-surface p-6 text-center shadow-card">
        <p className="text-sm text-muted">{t('pricing.plansLoadFailed')}</p>
        <div className="flex flex-wrap justify-center gap-3">
          <Button variant="outline" onClick={() => void publicPlans.refetch()}>
            {tCommon('retry')}
          </Button>
          <Link href="/plans" className={OUTLINE_LINK_CLASS}>
            {t('checkout.backToPlans')}
          </Link>
        </div>
      </div>
    );
  } else if (!backendPlan) {
    body = (
      <div className="mx-auto max-w-md rounded-2xl border border-border/50 bg-surface p-6 text-center shadow-card">
        <p className="text-sm text-muted">{t('purchase.errorPlanUnavailable')}</p>
        <Link href="/plans" className={`${OUTLINE_LINK_CLASS} mt-5`}>
          {t('checkout.backToPlans')}
        </Link>
      </div>
    );
  } else if (granted) {
    body = (
      <div className="mx-auto max-w-xl">
        <CheckoutSteps current={4} />
        <div className="mt-8 rounded-2xl border border-border/50 bg-surface p-6 text-center shadow-card sm:p-8">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-success/10">
            <CheckCircleIcon className="h-7 w-7 text-success" aria-hidden="true" />
          </div>
          <h1 className="mt-4 text-2xl font-bold tracking-tight">{t('purchase.successTitle')}</h1>
          <p className="mt-2 text-sm leading-relaxed text-muted">
            {t('purchase.successText', { name })}
          </p>
          <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:justify-center">
            <Link href={dashboardHref} className={PRIMARY_LINK_CLASS}>
              {t('checkout.openDashboard')}
            </Link>
            <Link href="/plans" className={OUTLINE_LINK_CLASS}>
              {t('checkout.backToPlans')}
            </Link>
          </div>
        </div>
      </div>
    );
  } else {
    body = (
      <>
        <Link
          href="/plans"
          className="inline-flex items-center gap-1.5 text-sm text-muted transition-colors hover:text-foreground"
        >
          <ArrowLeftIcon className="h-4 w-4" aria-hidden="true" />
          {t('checkout.backToPlans')}
        </Link>
        <div className="mt-6">
          <CheckoutSteps current={2} />
        </div>
        <h1 className="mt-6 text-3xl font-bold tracking-tight sm:text-4xl">{t('checkout.title')}</h1>
        <p className="mt-2 max-w-2xl text-muted">{t('checkout.subtitle')}</p>

        <div className="mt-8 grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_360px]">
          <section className="rounded-2xl border border-border/50 bg-surface p-6 shadow-card">
            <h2 className="text-base font-semibold">{t('purchase.methodTitle')}</h2>
            <fieldset disabled={grant.isPending} className="mt-4">
              <legend className="sr-only">{t('purchase.methodTitle')}</legend>
              <div className="space-y-3">
                {PAYMENT_METHODS.map((option) => {
                  const selected = method === option.id;
                  const Icon = option.icon;
                  return (
                    <label
                      key={option.id}
                      className={`relative flex cursor-pointer items-start gap-3 rounded-xl border p-4 transition-colors focus-within:ring-2 focus-within:ring-accent/40 ${
                        selected
                          ? 'border-accent bg-accent/5 ring-1 ring-accent/30'
                          : 'border-border hover:bg-surface-secondary'
                      } ${grant.isPending ? 'cursor-not-allowed opacity-60' : ''}`}
                    >
                      <input
                        type="radio"
                        name="payment-method"
                        value={option.id}
                        checked={selected}
                        onChange={() => setMethod(option.id)}
                        className="sr-only"
                      />
                      <span
                        className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${
                          selected ? 'bg-accent/15 text-accent' : 'bg-surface-secondary text-muted'
                        }`}
                      >
                        <Icon className="h-5 w-5" aria-hidden="true" />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="flex flex-wrap items-center gap-2">
                          <span className="text-sm font-medium text-foreground">
                            {t(option.labelKey)}
                          </span>
                          {'badgeKey' in option && (
                            <span className="rounded-full bg-success/10 px-2 py-0.5 text-[11px] font-medium text-success">
                              {t(option.badgeKey)}
                            </span>
                          )}
                        </span>
                        <span className="mt-0.5 block text-sm text-muted">{t(option.hintKey)}</span>
                      </span>
                      <span
                        aria-hidden="true"
                        className={`mt-1 flex h-4 w-4 shrink-0 items-center justify-center rounded-full border ${
                          selected ? 'border-accent' : 'border-border'
                        }`}
                      >
                        {selected && <span className="h-2 w-2 rounded-full bg-accent" />}
                      </span>
                    </label>
                  );
                })}
              </div>
            </fieldset>
          </section>

          <aside className="lg:sticky lg:top-24">
            <div className="rounded-2xl border border-border/50 bg-surface p-6 shadow-card">
              <h2 className="text-base font-semibold">{t('checkout.summaryTitle')}</h2>
              <div className="mt-4">
                <p className="font-medium text-foreground">{name}</p>
                <p className="mt-0.5 text-sm text-muted">{t(`tiers.${code}.tagline`)}</p>
              </div>
              <div className="mt-5 flex items-baseline justify-between border-t border-border pt-4">
                <span className="text-sm text-muted">{t('checkout.total')}</span>
                <span className="flex items-baseline gap-1.5">
                  <span className="text-2xl font-bold tabular-nums">{price}</span>
                  <span className="text-xs text-muted">{t('pricing.perMonth')}</span>
                </span>
              </div>
              {user.email && (
                <div className="mt-4 border-t border-border pt-4">
                  <p className="text-xs text-muted">{t('checkout.accountLabel')}</p>
                  <p className="mt-0.5 break-all text-sm text-foreground">{user.email}</p>
                </div>
              )}
              {errorKey && (
                <div className="mt-4">
                  <ErrorAlert>{t(errorKey)}</ErrorAlert>
                </div>
              )}
              <Button
                variant="primary"
                className="mt-6 w-full"
                loading={grant.isPending}
                disabled={locked}
                onClick={handlePay}
              >
                {t('purchase.pay', { price })}
              </Button>
            </div>
          </aside>
        </div>
      </>
    );
  }

  return (
    <div className="flex min-h-screen flex-col text-foreground">
      <LandingBackground />
      <LandingHeader />
      <main className="mx-auto w-full max-w-5xl flex-1 px-4 pb-16 pt-8 sm:px-6 sm:pt-12">
        {body}
      </main>
      <LandingFooter />
    </div>
  );
}

export default function CheckoutPage() {
  return (
    <Suspense fallback={null}>
      <CheckoutContent />
    </Suspense>
  );
}
