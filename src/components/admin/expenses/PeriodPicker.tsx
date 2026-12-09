'use client';

import { useMemo, useState } from 'react';
import { useTranslations } from 'next-intl';
import { FormField, Input, Select } from '@/components/ui/FormField';
import { toLocalInput, toUtcParam } from '@/utils/date';

export interface PeriodPreset {
  id: string;
  hours: number;
  label: string;
}

// `from`/`to` are `datetime-local` strings (local time); an empty `to` is an
// open end, as the backend reads an absent one as "now".
export interface PeriodValue {
  preset: string;
  from: string;
  to: string;
}

const CUSTOM_PERIOD = 'CUSTOM';

// One hours map for every period picker, so "month" means the same window on
// the journal and both analytics screens.
export const PERIOD_PRESET_HOURS = {
  DAY: 24,
  WEEK: 7 * 24,
  MONTH: 30 * 24,
  QUARTER: 90 * 24,
} as const;

// A preset anchors its start when picked and leaves the end open, so charges
// arriving while the page is open still reach the next refresh.
export function anchoredPeriod(preset: { id: string; hours: number }): PeriodValue {
  return {
    preset: preset.id,
    from: toLocalInput(new Date(Date.now() - preset.hours * 3_600_000)),
    to: '',
  };
}

// Owns the period being edited. Custom keeps the numbers of the preset it
// replaces, so switching is a tweak rather than a blank form.
export function usePeriodFilter(initial: PeriodValue) {
  const [period, setPeriod] = useState(initial);

  // Apply a value from the picker: presets arrive already anchored, a custom
  // period keeps its numbers, and an unchanged value is a no-op.
  const update = (next: PeriodValue) =>
    setPeriod((current) =>
      current.preset === next.preset && current.from === next.from && current.to === next.to
        ? current
        : next
    );

  return { period, update };
}

export interface ResolvedPeriod {
  rangeInvalid: boolean;
  tooLong: boolean;
  // The request arguments, set only when the period is valid.
  query: { from: string; to: string } | null;
}

// Turns the edited period into request arguments and the two field errors.
// An open end means "up to now" and is fixed once per period, so the field
// error and the request's cache key agree on one moment.
export function useResolvedPeriod(period: PeriodValue, maxDays: number): ResolvedPeriod {
  const maxMs = maxDays * 24 * 3_600_000;

  return useMemo(() => {
    const endInput = period.to || toLocalInput(new Date());
    const fromUtc = toUtcParam(period.from);
    const toUtc = toUtcParam(endInput);
    const fromMs = new Date(period.from).getTime();
    const toMs = new Date(endInput).getTime();
    const rangeInvalid = !fromUtc || !toUtc || fromMs >= toMs;
    const tooLong = !rangeInvalid && toMs - fromMs > maxMs;
    const query =
      fromUtc && toUtc && !rangeInvalid && !tooLong ? { from: fromUtc, to: toUtc } : null;

    return { rangeInvalid, tooLong, query };
  }, [period, maxMs]);
}

// Presets as a `Select`; the two date fields appear only for a custom period.
// Controlled by the whole value, so the caller decides what a change means.
export function PeriodPicker({
  presets,
  value,
  onChange,
  customLabel,
}: {
  presets: PeriodPreset[];
  value: PeriodValue;
  onChange: (next: PeriodValue) => void;
  customLabel: string;
}) {
  const t = useTranslations('Expenses');

  const choosePreset = (id: string) => {
    if (id === value.preset) return;
    const preset = presets.find((candidate) => candidate.id === id);
    onChange(preset ? anchoredPeriod(preset) : { ...value, preset: CUSTOM_PERIOD });
  };

  const setPart = (part: 'from' | 'to') => (partValue: string) => {
    if (partValue === value[part]) return;
    onChange({ ...value, [part]: partValue });
  };

  return (
    <div className="space-y-3">
      <FormField label={t('period')}>
        <Select value={value.preset} onChange={(event) => choosePreset(event.target.value)}>
          {presets.map((preset) => (
            <option key={preset.id} value={preset.id}>
              {preset.label}
            </option>
          ))}
          <option value={CUSTOM_PERIOD}>{customLabel}</option>
        </Select>
      </FormField>

      {value.preset === CUSTOM_PERIOD && (
        <div className="grid gap-3 sm:grid-cols-2">
          <FormField label={t('periodFrom')}>
            <Input
              type="datetime-local"
              step="60"
              value={value.from}
              onChange={(event) => setPart('from')(event.target.value)}
            />
          </FormField>
          <FormField label={t('periodTo')}>
            <Input
              type="datetime-local"
              step="60"
              value={value.to}
              onChange={(event) => setPart('to')(event.target.value)}
            />
          </FormField>
        </div>
      )}
    </div>
  );
}
