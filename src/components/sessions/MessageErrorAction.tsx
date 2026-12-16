'use client';

import { useLocale, useTranslations } from 'next-intl';
import { Link } from '@/i18n/navigation';
import { localeMap } from '@/i18n/routing';
import { formatLocalMoment, parseUtcDate } from '@/utils/date';
import { parseQuotaError } from '@/utils/message-error';
import type { MessageError } from '@/types';

// Action row for machine-readable error descriptors that have a UI; everything
// else keeps rendering only `text`.
export default function MessageErrorAction({ error }: { error?: MessageError | null }) {
  const t = useTranslations('Chat');
  const locale = useLocale();
  const info = parseQuotaError(error);
  if (!info) return null;

  let moment: string | null = null;
  if (info.resetsAt) {
    const date = parseUtcDate(info.resetsAt);
    if (!Number.isNaN(date.getTime())) moment = formatLocalMoment(info.resetsAt, localeMap[locale] ?? locale);
  }
  const resetKey =
    info.windowKind === 'FIVE_HOURS'
      ? ('quotaResetFiveHours' as const)
      : info.windowKind === 'WEEK'
        ? ('quotaResetWeek' as const)
        : ('quotaReset' as const);

  return (
    <div className="mt-2 space-y-1.5 text-xs">
      {moment && <div className="text-error/80">{t(resetKey, { moment })}</div>}
      {info.scope === 'CAP' && <div className="text-error/80">{t('quotaCapNote')}</div>}
      <Link
        href="/plans?from=chat_quota"
        className="inline-flex items-center gap-1 rounded-md border border-error/40 px-2.5 py-1 font-medium text-error transition-colors hover:bg-error/10"
      >
        {t('quotaAction')}
      </Link>
    </div>
  );
}
