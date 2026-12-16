'use client';

import { useEffect, useSyncExternalStore } from 'react';
import { useTranslations } from 'next-intl';
import { Link } from '@/i18n/navigation';
import { usePrimaryHref } from '@/contexts/PrimaryOriginContext';
import { useUser } from '@/contexts/UserContext';
import { useOwnUsagePlanQuery, usePublicUsagePlansQuery } from '@/queries/usage-plans';
import LandingHeader from '@/components/landing/LandingHeader';
import LandingBackground from '@/components/landing/LandingBackground';
import LandingFooter from '@/components/landing/LandingFooter';
import { Button } from '@/components/ui/Button';
import {
  PLAN_CATALOG,
  POPULAR_CODE,
  isCatalogCode,
  planTierOf,
  type PlanCatalogCode,
} from '@/utils/plans';
import { ArrowRightIcon, CheckIcon } from '@heroicons/react/24/outline';
import { Goals, trackGoal } from '@/utils/analytics';
import { resolvePurchaseEntry, type PurchaseEntry } from '@/utils/purchase-entry';
import type { PublicUsagePlan } from '@/types';

const warnedUnknownCodes = new Set<string>();

const subscribe = () => () => {};
const getEntrySnapshot = () => resolvePurchaseEntry(new URLSearchParams(window.location.search).get('from'));
const getEntryServerSnapshot = (): PurchaseEntry => 'direct';

const HERO_CTA_CLASS =
  'inline-flex items-center justify-center gap-2 rounded-lg bg-accent px-7 py-3.5 font-medium text-accent-foreground shadow-lg shadow-accent/25 transition-colors hover:bg-accent/90';
const CTA_LINK_BASE =
  'inline-flex w-full items-center justify-center gap-2 rounded-lg px-4 py-2.5 font-medium transition-colors';
const CTA_LINK_CLASS = `${CTA_LINK_BASE} bg-accent text-accent-foreground hover:bg-accent/90`;
const CTA_OUTLINE_LINK_CLASS = `${CTA_LINK_BASE} border border-border text-foreground hover:bg-surface-secondary`;

export default function PlansPage() {
  const t = useTranslations('PlansPage');
  const tUsagePlan = useTranslations('UsagePlan');
  const tCommon = useTranslations('Common');
  const { user, loading } = useUser();
  const plan = useOwnUsagePlanQuery(user?.id);
  const publicPlans = usePublicUsagePlansQuery();
  const currentTier = planTierOf(plan.data);
  const entry = useSyncExternalStore(subscribe, getEntrySnapshot, getEntryServerSnapshot);
  const registerHref = usePrimaryHref('/login', { mode: 'register' });
  const dashboardHref = usePrimaryHref('/dashboard');
  const plusLoginHref = usePrimaryHref('/login', {
    next: `/plans/checkout?plan=plus&from=${entry}`,
  });
  const proLoginHref = usePrimaryHref('/login', {
    next: `/plans/checkout?plan=pro&from=${entry}`,
  });

  useEffect(() => {
    trackGoal(Goals.PlanView, {
      entry: resolvePurchaseEntry(new URLSearchParams(window.location.search).get('from')),
    });
  }, []);

  // Paid plans must be present in both the backend list and the frontend
  // catalogue; free is a system plan the backend never lists, so it always
  // shows from the catalogue alone. Unknown backend codes are skipped with a
  // dev warning.
  const plansByCode = new Map<PlanCatalogCode, PublicUsagePlan>();
  for (const backendPlan of publicPlans.data ?? []) {
    const code = backendPlan.code.toLowerCase();
    if (isCatalogCode(code)) {
      plansByCode.set(code, backendPlan);
    } else if (process.env.NODE_ENV !== 'production' && !warnedUnknownCodes.has(backendPlan.code)) {
      warnedUnknownCodes.add(backendPlan.code);
      console.warn(`[plans] plan code "${backendPlan.code}" is not in the frontend catalog — skipped`);
    }
  }
  const cards: Array<{ code: PlanCatalogCode; plan: PublicUsagePlan | null }> = [];
  for (const code of PLAN_CATALOG) {
    const backendPlan = plansByCode.get(code) ?? null;
    if (backendPlan || code === 'free') cards.push({ code, plan: backendPlan });
  }
  const paidSlots = PLAN_CATALOG.filter((code) => code !== 'free').length;

  const planLabel = (code: PlanCatalogCode, backendPlan: PublicUsagePlan | null): string =>
    t.has(`tiers.${code}.name`) ? t(`tiers.${code}.name`) : (backendPlan?.name ?? code);

  return (
    <div className="flex min-h-screen flex-col text-foreground">
      <LandingBackground />
      <LandingHeader />
      <main className="flex-1">
        <section className="mx-auto max-w-6xl px-4 sm:px-6 pb-12 pt-14 sm:pb-16 sm:pt-16 md:pt-28 md:pb-20 text-center">
          <h1 className="text-4xl font-bold leading-tight tracking-tight sm:text-5xl md:text-6xl">
            {t('hero.title')}{' '}
            <span className="bg-gradient-to-r from-accent to-purple-400 bg-clip-text text-transparent">
              {t('hero.titleHighlight')}
            </span>
          </h1>
          <p className="mx-auto mt-6 max-w-2xl text-lg leading-relaxed text-muted">
            {t('hero.subtitle')}
          </p>
          {!loading && (
            <div className="mt-8 flex justify-center">
              {user ? (
                <Link href={dashboardHref} className={HERO_CTA_CLASS}>
                  {t('pricing.openDashboard')}
                  <ArrowRightIcon className="h-4 w-4" />
                </Link>
              ) : (
                <Link href={registerHref} className={HERO_CTA_CLASS}>
                  {t('pricing.startFree')}
                  <ArrowRightIcon className="h-4 w-4" />
                </Link>
              )}
            </div>
          )}
        </section>

        {loading || (user && plan.isPending) ? (
          <section className="mx-auto max-w-3xl px-4 pb-10 sm:px-6 sm:pb-12">
            <div className="rounded-xl border border-border bg-surface p-4 text-sm text-muted">
              {tUsagePlan('loading')}
            </div>
          </section>
        ) : user && plan.data ? (
          <section className="mx-auto max-w-3xl px-4 pb-10 sm:px-6 sm:pb-12">
            <h2 className="mb-3 font-semibold text-foreground">{t('pricing.currentPlanTitle')}</h2>
            <div className="rounded-xl border border-border bg-surface p-4 text-sm">
              <span className="font-medium text-foreground">
                {tUsagePlan('planLabel', { name: plan.data.plan.name })}
              </span>
            </div>
          </section>
        ) : user && plan.isError ? (
          <section className="mx-auto max-w-3xl px-4 pb-10 sm:px-6 sm:pb-12">
            <h2 className="mb-3 font-semibold text-foreground">{t('pricing.currentPlanTitle')}</h2>
            <div className="rounded-xl border border-border bg-surface p-4 text-sm text-muted">
              {t('pricing.currentPlanUnavailable')}
            </div>
          </section>
        ) : null}

        <section className="mx-auto max-w-4xl px-4 pb-12 sm:px-6 sm:pb-16 md:pb-20">
          {publicPlans.isError && (
            <div className="mx-auto mb-6 max-w-md space-y-3 rounded-2xl border border-border/50 bg-surface p-6 text-center">
              <p className="text-sm text-muted">{t('pricing.plansLoadFailed')}</p>
              <Button variant="outline" onClick={() => void publicPlans.refetch()}>
                {tCommon('retry')}
              </Button>
            </div>
          )}
          <div className="flex flex-wrap justify-center gap-6">
            {cards.map(({ code, plan: backendPlan }) => {
              const name = planLabel(code, backendPlan);
              const price = t(`tiers.${code}.price`);
              const features = t.raw(`tiers.${code}.features`) as string[];
              const highlighted = code === POPULAR_CODE;
              const isCurrent = code === currentTier;
              const isFree = code === 'free';
              return (
                <div
                  key={code}
                  className={`flex w-full max-w-md flex-col rounded-2xl border bg-surface shadow-card p-6 sm:w-[calc(50%-0.75rem)] ${
                    highlighted ? 'border-accent/60 ring-1 ring-accent/30' : 'border-border/50'
                  }`}
                >
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-lg font-semibold">{name}</h2>
                    {highlighted && (
                      <span className="rounded-full bg-accent/10 px-2.5 py-0.5 text-xs font-medium text-accent">
                        {t('pricing.popular')}
                      </span>
                    )}
                    {isCurrent && (
                      <span className="rounded-full bg-success/10 px-2.5 py-0.5 text-xs font-medium text-success">
                        {t('pricing.yourPlan')}
                      </span>
                    )}
                  </div>
                  <p className="mt-1 text-sm text-muted">{t(`tiers.${code}.tagline`)}</p>
                  <div className="mt-6 flex items-baseline gap-2">
                    <span className="text-4xl font-bold tabular-nums">{price}</span>
                    <span className="text-sm text-muted">{t('pricing.perMonth')}</span>
                  </div>
                  <div className="mt-6">
                    {isCurrent ? (
                      <Button variant="secondary" disabled className="w-full">
                        {t('pricing.yourPlan')}
                      </Button>
                    ) : loading ? (
                      <Button variant="secondary" disabled className="w-full">
                        {tCommon('loading')}
                      </Button>
                    ) : isFree ? (
                      user ? (
                        <Link href={dashboardHref} className={CTA_LINK_CLASS}>
                          {t('pricing.openDashboard')}
                        </Link>
                      ) : (
                        <Link href={registerHref} className={CTA_LINK_CLASS}>
                          {t('pricing.startFree')}
                        </Link>
                      )
                    ) : !user ? (
                      <Link
                        href={code === 'plus' ? plusLoginHref : proLoginHref}
                        onClick={() => trackGoal(Goals.PlanSelect, { plan: code, entry })}
                        className={CTA_LINK_CLASS}
                      >
                        {t('pricing.signInToPay')}
                      </Link>
                    ) : (
                      <Link
                        href={`/plans/checkout?plan=${code}&from=${entry}`}
                        onClick={() => trackGoal(Goals.PlanSelect, { plan: code, entry })}
                        className={highlighted ? CTA_LINK_CLASS : CTA_OUTLINE_LINK_CLASS}
                      >
                        {t('pricing.pay')}
                      </Link>
                    )}
                  </div>
                  <ul className="mt-6 space-y-2.5 text-sm">
                    {features.map((feature) => (
                      <li key={feature} className="flex items-start gap-2">
                        <CheckIcon className="mt-0.5 h-4 w-4 shrink-0 text-accent" />
                        <span className="text-muted">{feature}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              );
            })}
            {publicPlans.isPending &&
              Array.from({ length: paidSlots }, (_, i) => (
                <div
                  key={`skeleton-${i}`}
                  className="h-96 w-full max-w-md animate-pulse rounded-2xl border border-border/50 bg-surface sm:w-[calc(50%-0.75rem)]"
                />
              ))}
          </div>
        </section>

        <section className="mx-auto max-w-5xl px-4 pb-16 sm:px-6 sm:pb-20 md:pb-24">
          <div className="flex flex-col items-start justify-between gap-4 rounded-2xl border border-accent/20 bg-surface p-6 shadow-card sm:flex-row sm:items-center">
            <div>
              <h2 className="text-lg font-semibold">{t('businessBanner.title')}</h2>
              <p className="mt-1 text-sm text-muted">{t('businessBanner.subtitle')}</p>
            </div>
            <Link
              href="/business"
              className="inline-flex shrink-0 items-center gap-2 rounded-lg border border-border px-4 py-2.5 text-sm font-medium text-foreground transition-colors hover:bg-surface-secondary"
            >
              {t('businessBanner.cta')}
              <ArrowRightIcon className="h-4 w-4" />
            </Link>
          </div>
        </section>
      </main>
      <LandingFooter />
    </div>
  );
}
