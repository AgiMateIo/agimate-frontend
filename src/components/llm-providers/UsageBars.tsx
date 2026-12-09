'use client';

import { useTranslations } from 'next-intl';
import { LlmUsageWindow, UsageWindowKind } from '@/types';

const WINDOW_ORDER: UsageWindowKind[] = ['FIVE_HOURS', 'WEEK'];

const WINDOW_LABEL_KEY = {
  FIVE_HOURS: 'usageWindowFiveHours',
  WEEK: 'usageWindowWeek',
} as const satisfies Record<UsageWindowKind, string>;

// One sliding window: points, tokens and request count. The messages pluralise
// the numbers themselves. A window the backend has not opened reports null
// times, so say so instead of letting zeroes pass for spend.
export function UsageWindowRow({ window }: { window: LlmUsageWindow }) {
  const t = useTranslations('LlmUsage');

  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between gap-3 text-sm">
        <span className="text-muted">
          {t(WINDOW_LABEL_KEY[window.window] ?? 'usageWindowWeek')}
        </span>
        <span className="text-foreground font-mono">
          {t('pointsSpent', { points: window.points })}
        </span>
      </div>
      <div className="text-xs text-muted">
        {t('tokensSpent', { tokens: window.tokens })} ·{' '}
        {t('requestsCount', { count: window.requests })}
      </div>
      {window.windowStart === null && (
        <div className="text-xs text-muted">{t('usageWindowNotStarted')}</div>
      )}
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
