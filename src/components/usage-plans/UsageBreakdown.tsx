'use client';

import { useLocale, useTranslations } from 'next-intl';
import { localeMap } from '@/i18n/routing';
import { isKnownPurpose, purposeLabelKey } from '@/components/llm-providers/llmPurpose';
import { formatPercent, formatPoints } from '@/utils/usage';
import type { BreakdownRow } from '@/utils/usage';

// One label for both shapes of the breakdown: the dashboard's inline shares and
// the admin's vertical list. A purpose the backend added before the UI knew it
// reads as its code rather than crashing the row.
export function useBreakdownLabel() {
  const t = useTranslations('UsagePlan');
  const tLlm = useTranslations('LlmProviders');

  return (row: BreakdownRow): string => {
    if (row.kind === 'tool') {
      return row.toolName ? `${row.connectorCode}.${row.toolName}` : row.connectorCode;
    }
    if (row.purpose === null) return t('otherPurpose');
    const code: string = row.purpose;
    return isKnownPurpose(code) ? tLlm(purposeLabelKey[code]) : code;
  };
}

// The admin's breakdown: one resource per line, with calls and cap shares.
export function UsageBreakdown({ rows }: { rows: BreakdownRow[] }) {
  const t = useTranslations('UsagePlan');
  const locale = useLocale();
  const bcp47 = localeMap[locale];
  const label = useBreakdownLabel();

  if (rows.length === 0) return null;

  return (
    <ul className="divide-y divide-border/60">
      {rows.map((row) => (
        <li key={row.key} className="flex items-start justify-between gap-3 py-2">
          <div className="min-w-0">
            <div className="truncate text-sm text-foreground">{label(row)}</div>
            <div className="mt-0.5 text-xs text-muted">
              {t('callsCount', { count: row.calls })}
              {row.capPoints != null && (
                <>
                  {' · '}
                  {t('capShare', {
                    cap: formatPoints(row.capPoints, bcp47),
                    percent: formatPercent(row.percentOfCap ?? 0, bcp47),
                  })}
                </>
              )}
            </div>
          </div>
          <span className="shrink-0 text-sm tabular-nums text-muted">
            {formatPercent(row.percentOfSpend, bcp47)}
          </span>
        </li>
      ))}
    </ul>
  );
}
