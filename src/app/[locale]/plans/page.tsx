'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { Link } from '@/i18n/navigation';
import { usePrimaryHref } from '@/contexts/PrimaryOriginContext';
import { useUser } from '@/contexts/UserContext';
import { useOwnUsagePlanQuery } from '@/queries/usage-plans';
import { UsagePlanCard } from '@/components/usage-plans/UsagePlanCard';
import LandingHeader from '@/components/landing/LandingHeader';
import LandingBackground from '@/components/landing/LandingBackground';
import LandingFooter from '@/components/landing/LandingFooter';
import { Button } from '@/components/ui/Button';
import { ArrowRightIcon, CheckIcon } from '@heroicons/react/24/outline';
import type { UsagePlanOverview } from '@/types';

const TIER_KEYS = ['free', 'plus', 'pro'] as const;
type TierKey = (typeof TIER_KEYS)[number];
const POPULAR_TIER: TierKey = 'plus';
const CTA_LINK_CLASS =
  'inline-flex w-full items-center justify-center gap-2 rounded-lg bg-accent px-4 py-2.5 font-medium text-accent-foreground transition-colors hover:bg-accent/90';

function tierOf(overview: UsagePlanOverview | undefined): TierKey | null {
  if (!overview) return null;
  if (overview.plan.source === 'FREE') return 'free';
  const code = overview.plan.code.toLowerCase();
  return code === 'free' || code === 'plus' || code === 'pro' ? code : null;
}

export default function PlansPage() {
  const t = useTranslations('PlansPage');
  const tUsagePlan = useTranslations('UsagePlan');
  const tCommon = useTranslations('Common');
  const { user, loading } = useUser();
  const plan = useOwnUsagePlanQuery(user?.id);
  const currentTier = tierOf(plan.data);
  const registerHref = usePrimaryHref('/register');
  const dashboardHref = usePrimaryHref('/dashboard');
  const [noticeTier, setNoticeTier] = useState<TierKey | null>(null);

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
            <UsagePlanCard overview={plan.data} density="compact" />
          </section>
        ) : user && plan.isError ? (
          <section className="mx-auto max-w-3xl px-4 pb-10 sm:px-6 sm:pb-12">
            <h2 className="mb-3 font-semibold text-foreground">{t('pricing.currentPlanTitle')}</h2>
            <div className="rounded-xl border border-border bg-surface p-4 text-sm text-muted">
              {t('pricing.currentPlanUnavailable')}
            </div>
          </section>
        ) : null}

        <section className="mx-auto max-w-5xl px-4 pb-12 sm:px-6 sm:pb-16 md:pb-20">
          <div className="grid gap-6 lg:grid-cols-3">
            {TIER_KEYS.map((tier) => {
              const name = t(`tiers.${tier}.name`);
              const features = t.raw(`tiers.${tier}.features`) as string[];
              const highlighted = tier === POPULAR_TIER;
              const opensPaymentNotice = tier !== 'free';
              const isCurrent = tier === currentTier;
              return (
                <div
                  key={tier}
                  className={`flex flex-col rounded-2xl border bg-surface shadow-card p-6 ${
                    highlighted
                      ? 'border-accent/60 ring-1 ring-accent/30 lg:-translate-y-4'
                      : 'border-border/50'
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
                  <p className="mt-1 text-sm text-muted">{t(`tiers.${tier}.tagline`)}</p>
                  <div className="mt-6 flex items-baseline gap-2">
                    <span className="text-4xl font-bold tabular-nums">
                      {t(`tiers.${tier}.price`)}
                    </span>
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
                    ) : !opensPaymentNotice ? (
                      user ? (
                        <Link href={dashboardHref} className={CTA_LINK_CLASS}>
                          {t('pricing.openDashboard')}
                        </Link>
                      ) : (
                        <Link href={registerHref} className={CTA_LINK_CLASS}>
                          {t('pricing.startFree')}
                        </Link>
                      )
                    ) : (
                      <>
                        <Button
                          variant={tier === 'pro' ? 'outline' : 'secondary'}
                          className="w-full"
                          onClick={() => setNoticeTier(tier)}
                        >
                          {t('pricing.choose', { name })}
                        </Button>
                        {noticeTier === tier && (
                          <p role="status" className="mt-2 text-xs text-muted">
                            {t('pricing.comingSoon')}
                          </p>
                        )}
                      </>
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
