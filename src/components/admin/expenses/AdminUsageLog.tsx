'use client';

import { useState } from 'react';
import { ArrowDownIcon, ArrowUpIcon, ChevronUpDownIcon } from '@heroicons/react/24/outline';
import { useSearchParams } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import { useLocale, useTranslations } from 'next-intl';
import apiService from '@/services/api';
import { usePagedLogsQuery } from '@/queries/logs';
import { adminLlmProvidersOptions } from '@/queries/admin-llm';
import { usePurposeLabel } from '@/hooks/usePurposeLabel';
import { Link, usePathname, useRouter } from '@/i18n/navigation';
import { ErrorAlert } from '@/components/ui/ErrorAlert';
import { FormField, Input, Select } from '@/components/ui/FormField';
import { AdminUserFilter } from '@/components/admin/expenses/AdminUserFilter';
import { Pagination } from '@/components/ui/Pagination';
import { Placeholder } from '@/components/ui/Placeholder';
import { RefreshControls } from '@/components/ui/RefreshControls';
import { localeMap } from '@/i18n/routing';
import { parseUtcDate } from '@/utils/date';
import { formatPoints, toolIdentity } from '@/utils/usage';
import { shortId, UUID_RE } from '@/utils/id';
import type {
  UsageLogDirection,
  UsageLogPayerFilter,
  UsageLogPricingMode,
  UsageLogRow,
  UsageLogSort,
} from '@/types';

const PAYER_LABEL_KEY = {
  PLATFORM: 'payerPlatform',
  USER: 'payerUser',
  ALL: 'payerAll',
} as const satisfies Record<UsageLogPayerFilter, string>;

const PAYER_FILTERS = Object.keys(PAYER_LABEL_KEY) as UsageLogPayerFilter[];

const PRICING_LABEL_KEY = {
  REPORTED: 'pricingReported',
  ESTIMATE: 'pricingEstimate',
  ESTIMATE_FALLBACK: 'pricingFallback',
  FREE: 'pricingFree',
} as const satisfies Record<UsageLogPricingMode, string>;

// Same idea as the price-source badge on the model prices page: the mode is a
// single letter, the full wording lives in its tooltip.
const PRICING_LETTER: Record<UsageLogPricingMode, string> = {
  REPORTED: 'R',
  ESTIMATE: 'E',
  ESTIMATE_FALLBACK: 'F',
  FREE: '0',
};

const PRICING_CLASS: Record<UsageLogPricingMode, string> = {
  REPORTED: 'bg-accent/10 text-accent',
  ESTIMATE: 'border border-border text-muted',
  ESTIMATE_FALLBACK: 'bg-muted/10 text-muted',
  FREE: 'border border-border text-muted',
};

// The backend owns the enum; a mode it adds before this map learns it renders
// its raw code instead of throwing on an undefined message key.
const isKnownPricing = (mode: string): mode is UsageLogPricingMode =>
  Object.prototype.hasOwnProperty.call(PRICING_LABEL_KEY, mode);

// `datetime-local` holds local time; the backend reads the parameter as UTC and
// ignores an offset, so convert here and send the bare UTC moment.
const toUtcParam = (value: string): string | undefined => {
  if (!value) return undefined;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? undefined : date.toISOString().slice(0, 19);
};

const PERIOD_PRESET_HOURS = { DAY: 24, MONTH: 30 * 24 } as const;

type PeriodPreset = keyof typeof PERIOD_PRESET_HOURS | 'CUSTOM';

interface PeriodFilter {
  preset: PeriodPreset;
  from: string;
  to: string;
}

// `datetime-local` speaks local time in exactly this shape.
const toLocalInput = (date: Date): string => {
  const pad = (value: number) => String(value).padStart(2, '0');
  const day = `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
  return `${day}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
};

// A preset anchors its start when picked and leaves the end open, so charges
// arriving while the page is open still reach the next refresh.
const anchoredPeriod = (preset: keyof typeof PERIOD_PRESET_HOURS): PeriodFilter => ({
  preset,
  from: toLocalInput(new Date(Date.now() - PERIOD_PRESET_HOURS[preset] * 3_600_000)),
  to: '',
});

// The journal of raw charges. No aggregates and no name lookup: the endpoint
// returns ids only, so the screen shows the model/tool text it has and short ids
// for the rest. Filters are exact (UUIDs), and the period is a half-open range.
export default function AdminUsageLog() {
  const t = useTranslations('Expenses');
  const purposeLabel = usePurposeLabel();
  const locale = useLocale();
  const bcp47 = localeMap[locale];

  const searchParams = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const [payer, setPayer] = useState<UsageLogPayerFilter>('PLATFORM');
  // The URL owns the person filter: the users list links in with ?userId=, and
  // the sidebar drops the query without remounting the page — state seeded once
  // at mount would stay filtered while the address says otherwise.
  const linkedUserId = searchParams.get('userId')?.trim() ?? '';
  const userId = UUID_RE.test(linkedUserId) ? linkedUserId : '';
  const [agentId, setAgentId] = useState('');
  const [period, setPeriod] = useState<PeriodFilter>(() => anchoredPeriod('DAY'));
  const [sort, setSort] = useState<UsageLogSort>('CREATED_AT');
  const [direction, setDirection] = useState<UsageLogDirection>('DESC');

  const fromUtc = toUtcParam(period.from);
  const toUtc = toUtcParam(period.to);
  const rangeInvalid = !!fromUtc && !!toUtc && fromUtc >= toUtc;
  const agentIdInvalid = agentId.trim() !== '' && !UUID_RE.test(agentId.trim());
  const blocked = rangeInvalid || agentIdInvalid;

  const {
    content: rows,
    totalElements,
    totalPages,
    loading,
    error,
    page,
    setPage,
    pageSize,
    setPageSize,
    refreshInterval,
    setRefreshInterval,
    refresh,
  } = usePagedLogsQuery(
    'admin-usage-log',
    [payer, userId.trim(), agentId.trim(), fromUtc ?? '', toUtc ?? '', sort, direction],
    ({ page, size }) =>
      apiService.getAdminUsageLog({
        payer,
        userId: userId.trim() || undefined,
        agentId: agentId.trim() || undefined,
        from: fromUtc,
        to: toUtc,
        sort,
        direction,
        page,
        size,
      }),
    // A malformed period or id is a form error, not a request to make. The
    // disabled query keeps the last page on screen while the field is edited.
    { defaultError: t('loadFailed'), enabled: !blocked }
  );

  // Platform provider names live in the admin catalog; a BYOK row's provider is
  // not addressable from here and stays an id.
  const { data: providers } = useQuery(adminLlmProvidersOptions());
  const providerName = (id: string | null) =>
    id ? (providers?.find((provider) => provider.id === id)?.name ?? null) : null;

  // A platform-only view gets the own-key hint: that spend is never part of the
  // plan, so an empty journal here does not mean the person spent nothing.
  const noIdFilters = userId.trim() === '' && agentId.trim() === '';
  const emptyText =
    payer === 'PLATFORM' && noIdFilters ? t('emptyPlatform') : t('emptyFiltered');

  const rub = new Intl.NumberFormat(bcp47, {
    style: 'currency',
    currency: 'RUB',
    // A reported cost can be a fraction of a kopeck; two digits would show a
    // real charge as 0,00 ₽.
    maximumFractionDigits: 4,
  });
  const number = (value: number) => value.toLocaleString(bcp47);
  // A single charge can be a fraction of a point; plan aggregates round to two
  // decimals, the journal keeps the recorded precision.
  const points = (value: number | null) => (value == null ? '—' : formatPoints(value, bcp47, 6));

  // One page reset for every filter change. Re-selecting the current value is
  // not a change, so a stray event must not throw the reader to page 1.
  const change = <T,>(current: T, setter: (value: T) => void) => (value: T) => {
    if (value === current) return;
    setter(value);
    setPage(0);
  };
  const changePayer = change(payer, setPayer);
  const changeAgentId = change(agentId, setAgentId);

  // The picker writes the filter into the query string, so the address always
  // says what the journal is scoped to.
  const changeUserId = (id: string) => {
    if (id === userId) return;
    const params = new URLSearchParams(searchParams.toString());
    if (id) params.set('userId', id);
    else params.delete('userId');
    const query = params.toString();
    router.replace(query ? `${pathname}?${query}` : pathname, { scroll: false });
    setPage(0);
  };

  // Custom keeps the numbers of the preset it replaces, so switching to it is a
  // tweak rather than a blank form.
  const choosePreset = (preset: PeriodPreset) => {
    if (preset === period.preset) return;
    setPeriod(preset === 'CUSTOM' ? { ...period, preset } : anchoredPeriod(preset));
    setPage(0);
  };
  const setPeriodPart = (part: 'from' | 'to') => (value: string) => {
    setPeriod((current) => ({ ...current, [part]: value }));
    setPage(0);
  };
  const changeFrom = setPeriodPart('from');
  const changeTo = setPeriodPart('to');

  // A header click sorts by that column; clicking the active one flips the
  // direction. A new column starts descending (largest / newest first).
  const handleSort = (field: UsageLogSort) => {
    if (field === sort) {
      setDirection(direction === 'DESC' ? 'ASC' : 'DESC');
    } else {
      setSort(field);
      setDirection('DESC');
    }
    setPage(0);
  };

  return (
    <div className="space-y-4">
      <div className="space-y-3 rounded-xl border border-border bg-surface p-4">
        <div className="grid gap-3 sm:grid-cols-2">
          <FormField label={t('payer')}>
            <Select
              value={payer}
              onChange={(e) => changePayer(e.target.value as UsageLogPayerFilter)}
            >
              {PAYER_FILTERS.map((value) => (
                <option key={value} value={value}>
                  {t(PAYER_LABEL_KEY[value])}
                </option>
              ))}
            </Select>
          </FormField>

          <FormField label={t('period')}>
            <Select
              value={period.preset}
              onChange={(e) => choosePreset(e.target.value as PeriodPreset)}
            >
              <option value="DAY">{t('periodDay')}</option>
              <option value="MONTH">{t('periodMonth')}</option>
              <option value="CUSTOM">{t('periodCustom')}</option>
            </Select>
          </FormField>
        </div>

        {period.preset === 'CUSTOM' && (
          <div className="grid gap-3 sm:grid-cols-2">
            <FormField label={t('periodFrom')}>
              <Input
                type="datetime-local"
                step="60"
                value={period.from}
                onChange={(e) => changeFrom(e.target.value)}
              />
            </FormField>
            <FormField label={t('periodTo')}>
              <Input
                type="datetime-local"
                step="60"
                value={period.to}
                onChange={(e) => changeTo(e.target.value)}
              />
            </FormField>
          </div>
        )}

        {rangeInvalid && <p className="text-xs text-error">{t('periodInvalid')}</p>}

        <div className="grid gap-3 sm:grid-cols-2">
          <FormField label={t('userId')}>
            <AdminUserFilter value={userId} onChange={changeUserId} />
          </FormField>
          <FormField
            label={t('agentId')}
            error={agentIdInvalid ? t('uuidInvalid') : undefined}
          >
            <Input
              value={agentId}
              placeholder={t('uuidPlaceholder')}
              onChange={(e) => changeAgentId(e.target.value)}
            />
          </FormField>
        </div>

        <p className="text-xs text-muted">{t('filtersHint')}</p>
        {payer !== 'PLATFORM' && <p className="text-xs text-muted">{t('payerHint')}</p>}
      </div>

      {/* Refresh belongs to the table; the sort lives in its column headers. */}
      <div className="flex flex-wrap items-center gap-3">
        {rows.length > 0 && (
          <div className="text-sm text-muted">{t('recordsTotal', { count: totalElements })}</div>
        )}
        <div className="ml-auto">
          <RefreshControls
            value={refreshInterval}
            onChange={setRefreshInterval}
            onRefresh={() => {
              if (!blocked) refresh();
            }}
          />
        </div>
      </div>

      {error ? (
        <ErrorAlert>{error}</ErrorAlert>
      ) : blocked && rows.length === 0 ? null : loading ? (
        <Placeholder>{t('loading')}</Placeholder>
      ) : (
        <>
          {rows.length === 0 ? (
            <Placeholder>{emptyText}</Placeholder>
          ) : (
            <>
              <div className="overflow-x-auto rounded-xl border border-border bg-surface">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-border">
                      <SortableTh
                        label={t('columnTime')}
                        field="CREATED_AT"
                        sort={sort}
                        direction={direction}
                        onSort={handleSort}
                        directionLabel={
                          direction === 'DESC' ? t('directionDesc') : t('directionAsc')
                        }
                      />
                      <th className="px-4 py-3 text-left text-sm font-medium text-muted">
                        {t('columnSubject')}
                      </th>
                      <th className="px-4 py-3 text-left text-sm font-medium text-muted">
                        {t('columnResource')}
                      </th>
                      <SortableTh
                        label={t('columnPoints')}
                        field="POINTS"
                        sort={sort}
                        direction={direction}
                        onSort={handleSort}
                        align="right"
                        title={t('pointsScaleHint')}
                        directionLabel={
                          direction === 'DESC' ? t('directionDesc') : t('directionAsc')
                        }
                      />
                      <SortableTh
                        label={t('columnTokensIn')}
                        field="INPUT_TOKENS"
                        sort={sort}
                        direction={direction}
                        onSort={handleSort}
                        directionLabel={
                          direction === 'DESC' ? t('directionDesc') : t('directionAsc')
                        }
                      />
                      <SortableTh
                        label={t('columnTokensOut')}
                        field="OUTPUT_TOKENS"
                        sort={sort}
                        direction={direction}
                        onSort={handleSort}
                        directionLabel={
                          direction === 'DESC' ? t('directionDesc') : t('directionAsc')
                        }
                      />
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((row) => (
                      <UsageLogTableRow
                        key={row.id}
                        row={row}
                        bcp47={bcp47}
                        number={number}
                        rub={rub}
                        points={points}
                        purposeLabel={purposeLabel}
                        providerName={providerName(row.providerId)}
                      />
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}

          {/* Kept even when this page is empty: with `keepPreviousData` a stale
              totalPages can send the reader to an empty page, and the control is
              the only way back. */}
          {totalPages > 0 && (
            <Pagination
              page={page}
              pageSize={pageSize}
              totalElements={totalElements}
              totalPages={totalPages}
              onPageChange={setPage}
              onPageSizeChange={setPageSize}
              rowsPerPageLabel={t('rowsPerPage')}
            />
          )}
        </>
      )}
    </div>
  );
}

function UsageLogTableRow({
  row,
  bcp47,
  number,
  rub,
  points,
  purposeLabel,
  providerName,
}: {
  row: UsageLogRow;
  bcp47: string;
  number: (value: number) => string;
  rub: Intl.NumberFormat;
  points: (value: number | null) => string;
  purposeLabel: (value: string | null) => string | null;
  providerName: string | null;
}) {
  const t = useTranslations('Expenses');

  // `createdAt` is UTC without an offset; parse it as UTC and show it in the
  // reader's local time, with the raw UTC moment in the tooltip.
  const created = parseUtcDate(row.createdAt);
  const valid = !Number.isNaN(created.getTime());
  // Date above, time below: the column stays narrow while both stay readable.
  const shortDate = valid
    ? created.toLocaleDateString(bcp47, { dateStyle: 'short' })
    : row.createdAt;
  const shortTimeOfDay = valid
    ? created.toLocaleTimeString(bcp47, { timeStyle: 'short' })
    : '';
  const fullTime = valid
    ? created.toLocaleString(bcp47, { dateStyle: 'medium', timeStyle: 'medium' })
    : row.createdAt;

  const title = [
    `${fullTime} (${row.createdAt} UTC)`,
    `${t('callId')}: ${row.callId}`,
    row.runId ? `${t('runId')}: ${row.runId}` : null,
  ]
    .filter(Boolean)
    .join('\n');

  return (
    <tr className="border-b border-border last:border-b-0 hover:bg-surface-secondary/50">
      <td className="whitespace-nowrap px-4 py-3 align-top">
        <div className="text-xs text-muted" title={title}>
          {shortDate}
        </div>
        <div className="text-sm tabular-nums text-foreground" title={title}>
          {shortTimeOfDay}
        </div>
      </td>

      <td className="whitespace-nowrap px-4 py-3 align-top">
        <Link
          href={`/dashboard/admin/users/${row.userId}`}
          title={row.userId}
          className="block font-mono text-xs text-foreground transition-colors hover:text-accent"
        >
          {shortId(row.userId)}
        </Link>
        <div className="font-mono text-[11px] text-muted" title={row.agentId}>
          {shortId(row.agentId)}
        </div>
      </td>

      <td className="px-4 py-3 align-top">
        {/* First line names what the call was for (purpose, or connector + tool);
            the second carries the concrete identity (model, connection). */}
        <div className="flex items-baseline gap-1.5">
          <span className="text-[11px] uppercase tracking-wide text-muted">
            {row.resource === 'LLM' ? t('resourceLlm') : t('resourceTool')}
          </span>
          <span className="text-xs text-foreground">
            {row.resource === 'LLM' ? (
              (purposeLabel(row.modelPurpose) ?? '—')
            ) : (
              <span className="font-mono">
                {toolIdentity(row.connectorCode, row.toolName)}
              </span>
            )}
          </span>
        </div>

        {row.resource === 'LLM' ? (
          <div className="text-[11px] text-muted" title={row.providerId ?? undefined}>
            <span className="font-mono">{row.model ?? '—'}</span>
            {providerName && ` · ${providerName}`}
          </div>
        ) : (
          row.connectionId && (
            <div className="font-mono text-[11px] text-muted" title={row.connectionId}>
              {shortId(row.connectionId)}
            </div>
          )
        )}
      </td>

      <td className="whitespace-nowrap px-4 py-3 text-right align-top">
        <div className="inline-flex items-center gap-1.5">
          <PointsBar value={row.points} label={points(row.points)} />
          {row.pricingMode && <PricingBadge mode={row.pricingMode} />}
        </div>
        {row.costRub != null && (
          <div className="text-[11px] text-muted" title={t('priceRubHint')}>
            {rub.format(row.costRub)}
          </div>
        )}
      </td>

      {/* Two columns: what went in and what came out. The input total sits on
          top with the cached part under it — cache is read and written on the
          input side, so the output column carries one number. */}
      <td className="whitespace-nowrap px-4 py-3 align-top">
        {row.resource === 'LLM' ? (
          <>
            <div className="text-xs tabular-nums">{number(row.inputTokens)}</div>
            {(row.cacheReadTokens ?? 0) > 0 || (row.cacheWriteTokens ?? 0) > 0 ? (
              <div className="text-[11px] tabular-nums text-muted" title={t('tokensCacheHint')}>
                {/* A half the provider did not report is left out rather than
                    drawn as a dash; the column already says this is cache. */}
                {t('tokensCache')}:{' '}
                {[row.cacheReadTokens, row.cacheWriteTokens]
                  .filter((value): value is number => value != null)
                  .map(number)
                  .join(' / ')}
              </div>
            ) : null}
          </>
        ) : (
          <span className="text-xs text-muted">—</span>
        )}
      </td>

      <td className="whitespace-nowrap px-4 py-3 align-top">
        {row.resource === 'LLM' ? (
          <div className="text-xs tabular-nums">{number(row.outputTokens)}</div>
        ) : (
          <span className="text-xs text-muted">—</span>
        )}
      </td>
    </tr>
  );
}

// A charge on a log-like scale quartered at the powers of ten: 0→1, 1→10,
// 10→100, 100→1000+. Each quarter is linear inside itself, so the many
// fractional-point charges still show a readable length; 1000 and above fills
// the bar. Colour is the band, taken from the validated chart palette (green,
// amber, orange, pink) — a cue only, since the number sits inside the bar.
const POINT_BANDS = [1, 10, 100, 1000] as const;

const POINT_BAND_COLORS = [
  'var(--chart-series-6)',
  'var(--chart-series-4)',
  'var(--chart-series-2)',
  'var(--chart-series-5)',
] as const;

const pointBand = (points: number): number => {
  if (points < POINT_BANDS[0]) return 0;
  if (points < POINT_BANDS[1]) return 1;
  if (points < POINT_BANDS[2]) return 2;
  return 3;
};

const pointFraction = (points: number): number => {
  if (points <= 0) return 0;
  const band = pointBand(points);
  const lower = band === 0 ? 0 : POINT_BANDS[band - 1];
  const within = Math.min((points - lower) / (POINT_BANDS[band] - lower), 1);
  return (band + within) / POINT_BANDS.length;
};

// The points column as a meter: length and colour carry the magnitude, the
// number stays inside for the exact value. Null is a historical row, not zero.
function PointsBar({ value, label }: { value: number | null; label: string }) {
  const amount = value != null && value > 0 ? value : null;

  return (
    <div className="relative h-5 w-28 overflow-hidden rounded-md border border-border bg-surface-secondary">
      {amount != null && (
        <div
          className="absolute inset-y-0 left-0"
          style={{
            width: `${pointFraction(amount) * 100}%`,
            backgroundColor: POINT_BAND_COLORS[pointBand(amount)],
            opacity: 0.45,
          }}
        />
      )}
      {/* Quarter ticks keep the log scale visible under the fill. */}
      {[25, 50, 75].map((left) => (
        <div
          key={left}
          aria-hidden="true"
          className="absolute inset-y-0 w-px bg-border/70"
          style={{ left: `${left}%` }}
        />
      ))}
      <div
        className={`relative flex h-full items-center justify-center px-1 text-[11px] tabular-nums ${
          amount != null ? 'text-foreground' : 'text-muted'
        }`}
      >
        {label}
      </div>
    </div>
  );
}

// A column header that sorts: click a new column (descending first), click the
// active one to flip. The arrow lives in the header, so the table needs no
// separate sort control.
function SortableTh({
  label,
  field,
  sort,
  direction,
  onSort,
  align = 'left',
  title,
  directionLabel,
}: {
  label: string;
  field: UsageLogSort;
  sort: UsageLogSort;
  direction: UsageLogDirection;
  onSort: (field: UsageLogSort) => void;
  align?: 'left' | 'right';
  title?: string;
  directionLabel: string;
}) {
  const active = sort === field;
  const hint = [active ? directionLabel : null, title].filter(Boolean).join(' · ');

  return (
    <th
      className={`whitespace-nowrap px-4 py-3 text-sm font-medium text-muted ${
        align === 'right' ? 'text-right' : 'text-left'
      }`}
      aria-sort={active ? (direction === 'ASC' ? 'ascending' : 'descending') : 'none'}
    >
      <button
        type="button"
        onClick={() => onSort(field)}
        title={hint || undefined}
        className={`inline-flex w-full items-center gap-1 transition-colors hover:text-foreground ${
          align === 'right' ? 'justify-end' : 'justify-start'
        }`}
      >
        {label}
        {active ? (
          direction === 'DESC' ? (
            <ArrowDownIcon className="h-3.5 w-3.5 text-accent" />
          ) : (
            <ArrowUpIcon className="h-3.5 w-3.5 text-accent" />
          )
        ) : (
          <ChevronUpDownIcon className="h-3.5 w-3.5 opacity-50" />
        )}
      </button>
    </th>
  );
}

// The price mode as a single letter, the full wording in the tooltip — the same
// pattern as the price-source badge on the model prices page.
function PricingBadge({ mode }: { mode: UsageLogPricingMode }) {
  const t = useTranslations('Expenses');
  if (!isKnownPricing(mode)) {
    return <span className="text-[10px] text-muted">{mode}</span>;
  }
  const label = t(PRICING_LABEL_KEY[mode]);
  return (
    <span
      title={label}
      aria-label={label}
      className={`inline-flex h-4 min-w-4 items-center justify-center rounded px-1 text-[10px] font-medium leading-none ${PRICING_CLASS[mode]}`}
    >
      {PRICING_LETTER[mode]}
    </span>
  );
}
