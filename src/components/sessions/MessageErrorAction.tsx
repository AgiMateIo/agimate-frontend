'use client';

import { useLocale, useTranslations } from 'next-intl';
import { Link } from '@/i18n/navigation';
import { localeMap } from '@/i18n/routing';
import { formatLocalMoment, parseUtcDate } from '@/utils/date';
import { isKnownWorkerError, parseQuotaError } from '@/utils/message-error';
import type { MessageError } from '@/types';

type QuotaKey =
  | 'quotaExceededPlan'
  | 'quotaExceededCapModels'
  | 'quotaExceededCapPurpose'
  | 'quotaExceededCapTool'
  | 'quotaExceededCapTools';

type PurposeKey =
  | 'quotaPurposeChat'
  | 'quotaPurposeRoutine'
  | 'quotaPurposeImage'
  | 'quotaPurposeVision'
  | 'quotaPurposeAudioIn'
  | 'quotaPurposeAudioOut';

type WorkerKey =
  | 'errorStepLimitExceeded'
  | 'errorModelNotConfigured'
  | 'errorModelUnavailable'
  | 'errorModelUnavailableGeneric'
  | 'errorAuthFailed'
  | 'errorCallFailed'
  | 'errorCallFailedStatus'
  | 'errorEmptyResponse'
  | 'errorResponseTruncated'
  | 'errorResponseFiltered'
  | 'errorInternal';

const PURPOSE_KEYS: Record<string, PurposeKey> = {
  CHAT: 'quotaPurposeChat',
  ROUTINE: 'quotaPurposeRoutine',
  IMAGE: 'quotaPurposeImage',
  VISION: 'quotaPurposeVision',
  AUDIO_IN: 'quotaPurposeAudioIn',
  AUDIO_OUT: 'quotaPurposeAudioOut',
};

function workerError(
  error: MessageError,
): { key: WorkerKey; values?: Record<string, string> } {
  const params = error.params ?? {};
  switch (error.code) {
    case 'agent.step_limit_exceeded':
      return { key: 'errorStepLimitExceeded' };
    case 'llm.model_unavailable':
      if (params.reason === 'not_configured') return { key: 'errorModelNotConfigured' };
      if (params.reason === 'unavailable') return { key: 'errorModelUnavailable' };
      return { key: 'errorModelUnavailableGeneric' };
    case 'llm.auth_failed':
      return { key: 'errorAuthFailed' };
    case 'llm.call_failed':
      return params.httpStatus
        ? { key: 'errorCallFailedStatus', values: { status: params.httpStatus } }
        : { key: 'errorCallFailed' };
    case 'llm.empty_response':
      return { key: 'errorEmptyResponse' };
    case 'llm.response_truncated':
      return { key: 'errorResponseTruncated' };
    case 'llm.response_filtered':
      return { key: 'errorResponseFiltered' };
    default:
      return { key: 'errorInternal' };
  }
}

// Body for machine-readable error descriptors that have a UI of their own;
// everything else keeps rendering only the server's `text`.
export default function MessageErrorAction({ error }: { error?: MessageError | null }) {
  const t = useTranslations('Chat');
  const locale = useLocale();
  const info = parseQuotaError(error);
  if (!info) {
    if (!isKnownWorkerError(error)) return null;
    const { key, values } = workerError(error);
    return <div className="text-sm">{t(key, values)}</div>;
  }

  let moment: string | null = null;
  if (info.resetsAt) {
    const date = parseUtcDate(info.resetsAt);
    if (!Number.isNaN(date.getTime())) moment = formatLocalMoment(info.resetsAt, localeMap[locale] ?? locale);
  }

  const window = info.windowKind ?? '';
  let headlineKey: QuotaKey = 'quotaExceededPlan';
  let headlineValues: Record<string, string> = { window };
  if (info.scope === 'CAP') {
    if (info.resource === 'LLM') {
      if (info.purpose) {
        const purposeKey = PURPOSE_KEYS[info.purpose];
        headlineKey = 'quotaExceededCapPurpose';
        headlineValues = { window, purpose: purposeKey ? t(purposeKey) : info.purpose };
      } else {
        headlineKey = 'quotaExceededCapModels';
      }
    } else if (info.resource === 'TOOL') {
      if (info.connectorCode && info.toolName) {
        headlineKey = 'quotaExceededCapTool';
        headlineValues = { window, tool: `${info.connectorCode}.${info.toolName}` };
      } else {
        headlineKey = 'quotaExceededCapTools';
      }
    }
  }

  return (
    <div className="space-y-1.5">
      <div className="text-sm">{t(headlineKey, headlineValues)}</div>
      {moment && <div className="text-xs text-error/80">{t('quotaReset', { moment })}</div>}
      {info.scope === 'CAP' && <div className="text-xs text-error/80">{t('quotaCapNote')}</div>}
      <Link
        href="/plans?from=chat_quota"
        className="inline-flex items-center gap-1 rounded-md border border-error/40 px-2.5 py-1 text-xs font-medium text-error transition-colors hover:bg-error/10"
      >
        {t('quotaAction')}
      </Link>
    </div>
  );
}
