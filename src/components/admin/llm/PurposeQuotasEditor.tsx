'use client';

import { useMemo, useState } from 'react';
import { useTranslations } from 'next-intl';
import apiService from '@/services/api';
import type { AgentLlmPurpose, LlmQuotaWindowKind, PurposeQuotaResponse } from '@/types';
import { getErrorMessage } from '@/utils/error';
import { Button } from '@/components/ui/Button';
import { ConfirmDeleteModal } from '@/components/ui/ConfirmDeleteModal';
import { ErrorAlert } from '@/components/ui/ErrorAlert';
import { FormField, Input } from '@/components/ui/FormField';
import { useAdminLlmCacheActions, useAdminPurposeQuotasQuery } from '@/queries/admin-llm';

// Model and tool limits are points only — one row per window, no metric.
const WINDOWS: LlmQuotaWindowKind[] = ['THREE_HOURS', 'DAY', 'WEEK', 'MONTH'];

type Draft = Record<LlmQuotaWindowKind, string>;

const EMPTY: Draft = { THREE_HOURS: '', DAY: '', WEEK: '', MONTH: '' };

const toDraft = (quotas: PurposeQuotaResponse[]): Draft => {
  const draft = { ...EMPTY };
  for (const quota of quotas) draft[quota.window] = String(quota.limitAmount);
  return draft;
};

const amountOf = (value: string) => (value.trim() === '' ? 0 : Number(value));
const comparable = (draft: Draft) =>
  JSON.stringify(WINDOWS.map((window) => Math.max(0, amountOf(draft[window]) || 0)));

// Limits are a set of windows: the PUT replaces every row, and a window left
// blank or at 0 is simply absent from the body — the same state as DELETE.
export default function PurposeQuotasEditor({ purpose }: { purpose: AgentLlmPurpose }) {
  const t = useTranslations('LlmProviders');
  const tc = useTranslations('Common');
  const { data: quotas } = useAdminPurposeQuotasQuery(purpose);
  const { setQuotas } = useAdminLlmCacheActions();

  const seed = useMemo(() => toDraft(quotas), [quotas]);
  const [draft, setDraft] = useState<Draft>(seed);
  const [saving, setSaving] = useState(false);
  const [clearing, setClearing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const invalidWindows = WINDOWS.filter((window) => {
    const raw = draft[window].trim();
    if (raw === '') return false;
    const parsed = Number(raw);
    return !Number.isInteger(parsed) || parsed < 0;
  });
  const dirty = comparable(draft) !== comparable(seed);

  const handleSave = async () => {
    if (invalidWindows.length > 0) return;
    setSaving(true);
    setError(null);
    try {
      const saved = await apiService.updateAdminPurposeQuotas(purpose, {
        quotas: WINDOWS
          .map((window) => ({ window, limitAmount: amountOf(draft[window]) }))
          .filter((quota) => quota.limitAmount >= 1),
      });
      setDraft(toDraft(saved));
      setQuotas(purpose, saved);
    } catch (err) {
      setError(getErrorMessage(err, t('quotaSaveFailed')));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="border-t border-border pt-4 space-y-3">
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div className="min-w-0">
          <h3 className="text-sm font-semibold text-foreground">{t('purposeQuotasTitle')}</h3>
          <p className="text-xs text-muted mt-0.5">{t('purposeQuotasHint')}</p>
        </div>
        {dirty && <span className="text-xs text-warning">{t('platformPurposeUnsaved')}</span>}
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {WINDOWS.map((window) => (
          <FormField
            key={window}
            label={t(`quotaWindow_${window}`)}
            error={invalidWindows.includes(window) ? t('quotaInvalid') : undefined}
          >
            <Input
              type="number"
              min={0}
              step="1"
              inputMode="numeric"
              placeholder={t('quotaNoLimitShort')}
              value={draft[window]}
              onChange={(e) => setDraft((prev) => ({ ...prev, [window]: e.target.value }))}
              disabled={saving}
            />
          </FormField>
        ))}
      </div>

      {error && <ErrorAlert>{error}</ErrorAlert>}

      <div className="flex items-center gap-3 flex-wrap">
        <Button
          onClick={handleSave}
          loading={saving}
          disabled={saving || !dirty || invalidWindows.length > 0}
        >
          {tc('save')}
        </Button>
        <Button
          variant="secondary"
          onClick={() => {
            setDraft(seed);
            setError(null);
          }}
          disabled={saving || !dirty}
        >
          {t('purposesReset')}
        </Button>
        {quotas.length > 0 && (
          <Button
            variant="danger"
            onClick={() => setClearing(true)}
            disabled={saving || clearing}
            className="ml-auto"
          >
            {t('quotaClear')}
          </Button>
        )}
      </div>

      {clearing && (
        <ConfirmDeleteModal
          title={t('quotaClear')}
          confirmLabel={t('quotaClear')}
          cancelLabel={tc('cancel')}
          defaultError={t('quotaClearFailed')}
          onConfirm={() => apiService.deleteAdminPurposeQuotas(purpose)}
          onClose={() => setClearing(false)}
          onSuccess={() => {
            setDraft(EMPTY);
            setClearing(false);
            setError(null);
            setQuotas(purpose, []);
          }}
        >
          <p className="text-foreground">{t('quotaClearWarning')}</p>
        </ConfirmDeleteModal>
      )}
    </div>
  );
}
