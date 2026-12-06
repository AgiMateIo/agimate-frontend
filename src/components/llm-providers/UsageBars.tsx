'use client';

import { useLocale, useTranslations } from 'next-intl';
import { LlmUsageWindow, LlmUsageWindowKind } from '@/types';
import { localeMap } from '@/i18n/routing';

const WINDOW_ORDER: LlmUsageWindowKind[] = ['FIVE_HOURS', 'WEEK'];

const WINDOW_LABEL_KEY = {
  FIVE_HOURS: 'usageWindowFiveHours',
  WEEK: 'usageWindowWeek',
} as const satisfies Record<LlmUsageWindowKind, string>;

// BigDecimals arrive as numbers, but a malformed or missing figure must read as
// "unknown", not crash the formatter.
function useNumberFormat() {
  const locale = useLocale();
  const bcp47 = localeMap[locale];
  return (n: number | null | undefined) => {
    const value = Number(n);
    return Number.isFinite(value) ? value.toLocaleString(bcp47) : '—';
  };
}

const toCount = (n: number | null | undefined) => {
  const value = Number(n);
  return Number.isFinite(value) ? value : 0;
};

// One sliding window: points and tokens spent, request count, and a bar per quota
// the provider has for this window. No quota means there is nothing to fill.
export function UsageWindowRow({ window }: { window: LlmUsageWindow }) {
  const t = useTranslations('LlmUsage');
  const fmt = useNumberFormat();

  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between gap-3 text-sm">
        <span className="text-muted">
          {t(WINDOW_LABEL_KEY[window.window] ?? 'usageWindowWeek')}
        </span>
        <span className="text-foreground font-mono">
          {t('pointsSpent', { points: toCount(window.points) })}
        </span>
      </div>
      <div className="text-xs text-muted">
        {t('tokensSpent', { tokens: toCount(window.tokens) })} ·{' '}
        {t('requestsCount', { count: toCount(window.requests) })}
      </div>

      {window.quotas.map((quota, index) => {
        const limit = toCount(quota.limitAmount);
        const remaining = toCount(quota.remaining);
        const used = Math.max(0, limit - remaining);
        const pct = limit > 0 ? Math.min(100, Math.round((used / limit) * 100)) : 0;
        const nearLimit = pct >= 90;

        return (
          <div key={index} className="space-y-1 pt-1">
            <div className="flex items-center justify-between gap-3 text-xs">
              <span className="text-muted">{t('metricPoints')}</span>
              <span className="text-foreground font-mono">
                {t('usedOfLimit', { used: fmt(used), limit: fmt(limit) })}
              </span>
            </div>
            <div className="h-2 rounded-full bg-surface-secondary overflow-hidden">
              <div
                className={`h-full rounded-full transition-all ${nearLimit ? 'bg-warning' : 'bg-accent'}`}
                style={{ width: `${pct}%` }}
              />
            </div>
          </div>
        );
      })}
    </div>
  );
}

export function UsageBars({ windows }: { windows: LlmUsageWindow[] }) {
  // Fixed order regardless of backend ordering; an unknown kind sorts last.
  const ordered = [...windows].sort((a, b) => {
    const left = WINDOW_ORDER.indexOf(a.window);
    const right = WINDOW_ORDER.indexOf(b.window);
    return (left < 0 ? WINDOW_ORDER.length : left) - (right < 0 ? WINDOW_ORDER.length : right);
  });
  return (
    <div className="space-y-4">
      {ordered.map((w) => (
        <UsageWindowRow key={w.window} window={w} />
      ))}
    </div>
  );
}
