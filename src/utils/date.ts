import { UI } from '@/config/constants';

/**
 * Parse a backend timestamp as UTC.
 *
 * Both services store UTC without an offset; `parseUtcDate` attaches one, so
 * formatters can turn it into the reader's local time.
 */
export function parseBackendDate(dateString: string): Date {
  return parseUtcDate(dateString);
}

/**
 * Format date for display using specified locale
 *
 * @param dateString - UTC timestamp from the backend
 * @param locale - BCP 47 locale string (e.g., 'ru-RU', 'en-US')
 * @param options - Intl.DateTimeFormatOptions (default: from constants)
 * @returns Formatted date string in the reader's local time
 */
export function formatDate(
  dateString: string,
  locale: string,
  options: Intl.DateTimeFormatOptions = UI.DATE_FORMAT_OPTIONS
): string {
  const date = parseBackendDate(dateString);
  return new Intl.DateTimeFormat(locale, options).format(date);
}

/**
 * Format a full local timestamp ("yyyy-MM-dd HH:mm:ss").
 * Returns the input unchanged if it cannot be parsed.
 */
export function formatDateTimeFull(dateStr: string): string {
  const d = parseBackendDate(dateStr);
  if (Number.isNaN(d.getTime())) return dateStr;
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
}

/**
 * Newest first, for a list the backend hands over in its own order. The stamps
 * are UTC without an offset, so the comparison goes through `parseBackendDate`
 * rather than comparing the strings.
 */
export const newestFirst = <T extends { createdAt: string }>(a: T, b: T): number =>
  parseBackendDate(b.createdAt).getTime() - parseBackendDate(a.createdAt).getTime();

/**
 * Format a compact local timestamp: "HH:mm" when the date is today, otherwise
 * "dd.MM HH:mm". Returns the input unchanged if it cannot be parsed.
 */
export function formatDateTimeShort(dateStr: string): string {
  const d = parseBackendDate(dateStr);
  if (Number.isNaN(d.getTime())) return dateStr;
  const now = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  const time = `${pad(d.getHours())}:${pad(d.getMinutes())}`;
  if (d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth() && d.getDate() === now.getDate()) {
    return time;
  }
  return `${pad(d.getDate())}.${pad(d.getMonth() + 1)} ${time}`;
}

const HAS_UTC_OFFSET = /(?:[zZ]|[+-]\d{2}:?\d{2})$/;

// Backend LocalDateTime is UTC without an offset. An empty or unparseable
// string yields an Invalid Date, as `new Date` does.
export function parseUtcDate(dateString: string): Date {
  const trimmed = dateString.trim();
  if (!trimmed) return new Date(NaN);
  const iso = trimmed.replace(' ', 'T');
  return new Date(HAS_UTC_OFFSET.test(iso) ? iso : `${iso}Z`);
}

// `datetime-local` speaks local time in exactly this shape.
export function toLocalInput(date: Date): string {
  const pad = (value: number) => String(value).padStart(2, '0');
  const day = `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
  return `${day}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

// `datetime-local` holds local time; the backend reads the parameter as UTC and
// ignores an offset, so convert here and send the bare UTC moment.
export function toUtcParam(value: string): string | undefined {
  if (!value) return undefined;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? undefined : date.toISOString().slice(0, 19);
}

// "13:40 GMT+3" when the moment falls on the current day in that zone,
// otherwise "10.12, 13:40 GMT+3".
function formatMoment(dateString: string, locale: string, timeZone: string): string {
  const date = parseUtcDate(dateString);
  if (Number.isNaN(date.getTime())) return '—';

  // h23 keeps "13:40" for en-US too, where a bare 2-digit hour turns into PM.
  const time = new Intl.DateTimeFormat(locale, {
    timeZone,
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
    timeZoneName: 'shortOffset',
  }).format(date);

  const dayKey = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  });
  if (dayKey.format(date) === dayKey.format(new Date())) return time;

  const day = new Intl.DateTimeFormat(locale, {
    timeZone,
    day: '2-digit',
    month: '2-digit',
  }).format(date);
  return `${day}, ${time}`;
}

// For anything a person reads: show it where the reader lives.
export function formatLocalMoment(dateString: string, locale: string): string {
  return formatMoment(dateString, locale, Intl.DateTimeFormat().resolvedOptions().timeZone);
}
