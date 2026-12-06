'use client';

import { useLocale, useTranslations } from 'next-intl';
import { Link } from '@/i18n/navigation';
import { localeMap } from '@/i18n/routing';
import { useLlmUsageQuery } from '@/queries/llm-providers';

const RADIUS = 26;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;

// Free-tier balance card for the dashboard home. Renders nothing unless the
// backend reports a platform (free-tier) entry with a quota — i.e. a platform
// provider is enabled and this user is on it. With several platform providers
// the card shows the first one that has a quota; the full picture is in the
// dashboard's spend section.
export default function PlatformUsageWidget() {
  const t = useTranslations('LlmUsage');
  const locale = useLocale();
  const bcp47 = localeMap[locale];
  const fmt = (n: number | null | undefined) => {
    const value = Number(n);
    return Number.isFinite(value) ? value.toLocaleString(bcp47) : '—';
  };

  const { data } = useLlmUsageQuery();
  // There can be several platform providers; the ring shows the first one that
  // actually has a free-tier quota. The short window is the tight one, so it
  // wins; a provider capped only weekly still gets a ring.
  const platform = data?.find(
    (u) => u.source === 'PLATFORM' && u.windows.some((w) => w.quotas.length > 0),
  );
  const windowWithQuota =
    platform?.windows.find((w) => w.window === 'FIVE_HOURS' && w.quotas.length > 0) ??
    platform?.windows.find((w) => w.quotas.length > 0);
  const quota = windowWithQuota?.quotas[0];

  if (!platform || !windowWithQuota || !quota) return null;

  // The ring shows what is left, not what is spent — this is a balance card.
  const limit = Number(quota.limitAmount);
  const remaining = Number(quota.remaining);
  const remainingPct =
    limit > 0 && Number.isFinite(remaining)
      ? Math.max(0, Math.min(100, Math.round((remaining / limit) * 100)))
      : 0;
  const low = remainingPct <= 10;

  return (
    <div className="flex items-center gap-5 rounded-xl border border-border bg-surface p-5">
      <div className="relative h-16 w-16 shrink-0">
        <svg viewBox="0 0 64 64" className="h-16 w-16 -rotate-90">
          <circle
            cx="32"
            cy="32"
            r={RADIUS}
            fill="none"
            strokeWidth="6"
            className="stroke-surface-secondary"
          />
          <circle
            cx="32"
            cy="32"
            r={RADIUS}
            fill="none"
            strokeWidth="6"
            strokeLinecap="round"
            strokeDasharray={CIRCUMFERENCE}
            strokeDashoffset={CIRCUMFERENCE * (1 - remainingPct / 100)}
            className={`transition-all ${low ? 'stroke-warning' : 'stroke-accent'}`}
          />
        </svg>
        <span
          className={`absolute inset-0 flex items-center justify-center text-sm font-semibold tabular-nums ${
            low ? 'text-warning' : 'text-foreground'
          }`}
        >
          {remainingPct}%
        </span>
      </div>

      <div className="min-w-0">
        <div className="text-sm font-medium text-muted">{t('freeTierTitle')}</div>
        <div className="text-xs text-muted">{platform.providerName}</div>
        <div className="mt-0.5 text-foreground">
          {t('remainingInWindow', { remaining: fmt(remaining), limit: fmt(limit) })}
        </div>
        <div className="mt-0.5 text-sm text-muted">
          {t('requestsCount', { count: windowWithQuota.requests })}
        </div>
        <Link
          href="/dashboard/llm-providers"
          className="mt-2 inline-block text-sm font-medium text-accent transition-colors hover:text-accent/80"
        >
          {t('connectOwnKey')} →
        </Link>
      </div>
    </div>
  );
}
