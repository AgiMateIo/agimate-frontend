'use client';

import { useId, useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { localeMap } from '@/i18n/routing';
import { isKnownPurpose, purposeLabelKey } from '@/components/llm-providers/llmPurpose';
import { formatPercent, formatPoints } from '@/utils/usage';
import type { BreakdownRow } from '@/utils/usage';

// Past six parts a segmented bar stops being readable; the tail folds into one.
const MAX_PARTS = 6;

// One label for every shape of the breakdown: the share bar's legend and the
// card's rows. A purpose the backend added before the UI knew it reads as its
// code rather than crashing the row.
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

// One whole (the window's spend) split into resource shares: a thin segmented
// bar for the glance, with the labelled rows folded behind a toggle. A pie was
// considered and dropped — the card already carries a donut for the limit, and
// a bar compares parts more exactly. `full` adds calls and cap shares, the only
// difference the admin surface needs.
export function UsageShareBar({
  rows,
  density,
}: {
  rows: BreakdownRow[];
  density: 'compact' | 'full';
}) {
  const t = useTranslations('UsagePlan');
  const locale = useLocale();
  const bcp47 = localeMap[locale];
  const label = useBreakdownLabel();
  const [expanded, setExpanded] = useState(false);
  const listId = useId();

  if (rows.length === 0) return null;

  const shown = rows.length > MAX_PARTS ? rows.slice(0, MAX_PARTS - 1) : rows;
  const rest = rows.slice(shown.length);

  const parts = shown.map((row) => ({
    key: row.key,
    label: label(row),
    percent: row.percentOfSpend,
    calls: row.calls,
    capPoints: row.capPoints,
    percentOfCap: row.percentOfCap,
  }));
  if (rest.length > 0) {
    parts.push({
      key: 'other-resources',
      label: t('otherResources'),
      percent: rest.reduce((sum, row) => sum + row.percentOfSpend, 0),
      calls: rest.reduce((sum, row) => sum + row.calls, 0),
      capPoints: null,
      percentOfCap: null,
    });
  }

  // Colour follows the resource, not its rank: slots are handed out in key
  // order, so a change in spend never repaints the surviving resources.
  const slotByKey = new Map(
    [...parts].map((part) => part.key).sort().map((key, index) => [key, index])
  );
  const colored = parts.map((part) => ({
    ...part,
    color: `var(--chart-series-${((slotByKey.get(part.key) ?? 0) % MAX_PARTS) + 1})`,
  }));

  return (
    <div className="space-y-1.5">
      <div className="flex h-2 w-full gap-[2px] overflow-hidden rounded-full" aria-hidden="true">
        {colored.map((part) => (
          <div
            key={part.key}
            title={`${part.label} — ${formatPercent(part.percent, bcp47)}`}
            className="h-full"
            style={{
              flexGrow: part.percent,
              flexBasis: 0,
              minWidth: 2,
              backgroundColor: part.color,
            }}
          />
        ))}
      </div>

      <button
        type="button"
        aria-expanded={expanded}
        aria-controls={listId}
        onClick={() => setExpanded((value) => !value)}
        className="text-xs font-medium text-accent transition-colors hover:text-accent/80"
      >
        {expanded ? t('legendHide') : t('legendShow')}
      </button>

      {expanded && (
        <ul id={listId} className="space-y-1">
          {colored.map((part) => (
            <li key={part.key} className="flex items-start gap-2 text-sm">
              <span
                className="mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full"
                style={{ backgroundColor: part.color }}
              />
              <div className="min-w-0 flex-1">
                <div className="flex items-baseline justify-between gap-2">
                  <span className="truncate text-foreground">{part.label}</span>
                  <span className="shrink-0 tabular-nums text-muted">
                    {formatPercent(part.percent, bcp47)}
                  </span>
                </div>
                {density === 'full' && (
                  <div className="text-xs text-muted">
                    {t('callsCount', { count: part.calls })}
                    {part.capPoints != null && (
                      <>
                        {' · '}
                        {t('capShare', {
                          cap: formatPoints(part.capPoints, bcp47),
                          percent: formatPercent(part.percentOfCap ?? 0, bcp47),
                        })}
                      </>
                    )}
                  </div>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
