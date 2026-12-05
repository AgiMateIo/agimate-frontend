'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import apiService from '@/services/api';
import type { CreateModelDefaultRequest, ModelDefaultResponse } from '@/types';
import { Modal } from '@/components/ui/Modal';
import { Button } from '@/components/ui/Button';
import { ErrorAlert } from '@/components/ui/ErrorAlert';
import { FormField, Input } from '@/components/ui/FormField';
import { useAsyncForm } from '@/hooks/useAsyncForm';

const PRICE_FIELDS = [
  'inputPointsPerMtok',
  'outputPointsPerMtok',
  'cacheReadPointsPerMtok',
  'cacheWritePointsPerMtok',
  'callPoints',
] as const;

type PriceField = (typeof PRICE_FIELDS)[number];

const PRICE_LABEL_KEY = {
  inputPointsPerMtok: 'colInput',
  outputPointsPerMtok: 'colOutput',
  cacheReadPointsPerMtok: 'colCacheRead',
  cacheWritePointsPerMtok: 'colCacheWrite',
  callPoints: 'colCall',
} as const;

const listText = (values: string[] | null) => (values ?? []).join(', ');
const parseList = (text: string) => {
  const values = text.split(',').map((v) => v.trim()).filter(Boolean);
  return values.length > 0 ? values : null;
};

interface ModelDefaultModalProps {
  row?: ModelDefaultResponse;
  onClose: () => void;
  onSuccess: () => void;
}

// The fallback row for models the provider says nothing about. Once edited it is
// `manual` and the shipped snapshot leaves it alone; editing never changes the
// model id, which is the row's identity.
export default function ModelDefaultModal({ row, onClose, onSuccess }: ModelDefaultModalProps) {
  const t = useTranslations('LlmProviders');
  const tc = useTranslations('Common');

  const [model, setModel] = useState(row?.model ?? '');
  const [displayName, setDisplayName] = useState(row?.displayName ?? '');
  const [contextWindow, setContextWindow] = useState(row?.contextWindow != null ? String(row.contextWindow) : '');
  const [maxOutputTokens, setMaxOutputTokens] = useState(
    row?.maxOutputTokens != null ? String(row.maxOutputTokens) : ''
  );
  const [inputModalities, setInputModalities] = useState(listText(row?.inputModalities ?? null));
  const [outputModalities, setOutputModalities] = useState(listText(row?.outputModalities ?? null));
  const [supportedParameters, setSupportedParameters] = useState(listText(row?.supportedParameters ?? null));
  const [prices, setPrices] = useState<Record<PriceField, string>>(() =>
    Object.fromEntries(
      PRICE_FIELDS.map((field) => [
        field,
        row?.[field] != null ? String(row[field]) : '',
      ])
    ) as Record<PriceField, string>
  );
  const [invalid, setInvalid] = useState<string | null>(null);

  const { loading, error, handleSubmit } = useAsyncForm({
    onSuccess,
    defaultError: t('defaultSaveFailed'),
  });

  const optionalNumber = (text: string) => (text.trim() === '' ? null : Number(text));

  const onSubmit = (e: React.FormEvent) => {
    const body = {} as CreateModelDefaultRequest;
    for (const field of PRICE_FIELDS) {
      const raw = prices[field].trim();
      if (raw === '') {
        body[field] = null;
        continue;
      }
      const parsed = Number(raw);
      if (!Number.isFinite(parsed) || parsed < 0) {
        e.preventDefault();
        setInvalid(field);
        return;
      }
      body[field] = parsed;
    }
    const context = optionalNumber(contextWindow);
    const maxOutput = optionalNumber(maxOutputTokens);
    if ((context !== null && (!Number.isFinite(context) || context < 0)) ||
        (maxOutput !== null && (!Number.isFinite(maxOutput) || maxOutput < 0))) {
      e.preventDefault();
      setInvalid('context');
      return;
    }
    setInvalid(null);

    body.displayName = displayName.trim() || null;
    body.contextWindow = context;
    body.maxOutputTokens = maxOutput;
    body.inputModalities = parseList(inputModalities);
    body.outputModalities = parseList(outputModalities);
    body.supportedParameters = parseList(supportedParameters);

    if (row) {
      const { model: _model, ...update } = body;
      void _model;
      handleSubmit(e, async () => {
        await apiService.updateAdminModelDefault(row.id, update);
      });
    } else {
      body.model = model.trim();
      handleSubmit(e, async () => {
        await apiService.createAdminModelDefault(body);
      });
    }
  };

  return (
    <Modal
      isOpen={true}
      onClose={onClose}
      title={row ? t('defaultEditTitle') : t('defaultAddTitle')}
      size="md"
    >
      <form onSubmit={onSubmit} className="space-y-4">
        <FormField label={t('defaultModel')} required hint={row ? t('defaultModelImmutable') : undefined}>
          <Input
            type="text"
            value={model}
            onChange={(e) => setModel(e.target.value)}
            disabled={loading || !!row}
            required
            maxLength={200}
            className="font-mono"
          />
        </FormField>

        <FormField label={t('defaultDisplayName')}>
          <Input
            type="text"
            value={displayName}
            onChange={(e) => setDisplayName(e.target.value)}
            disabled={loading}
            maxLength={200}
          />
        </FormField>

        <div className="grid gap-3 sm:grid-cols-2">
          <FormField
            label={t('defaultContextWindow')}
            error={invalid === 'context' ? t('defaultInvalidNumber') : undefined}
          >
            <Input
              type="number"
              min={0}
              step="1"
              value={contextWindow}
              onChange={(e) => {
                setContextWindow(e.target.value);
                if (invalid === 'context') setInvalid(null);
              }}
              disabled={loading}
            />
          </FormField>
          <FormField label={t('defaultMaxOutputTokens')}>
            <Input
              type="number"
              min={0}
              step="1"
              value={maxOutputTokens}
              onChange={(e) => {
                setMaxOutputTokens(e.target.value);
                if (invalid === 'context') setInvalid(null);
              }}
              disabled={loading}
            />
          </FormField>
        </div>

        <FormField label={t('defaultInputModalities')} hint={t('defaultListHint')}>
          <Input
            type="text"
            value={inputModalities}
            onChange={(e) => setInputModalities(e.target.value)}
            disabled={loading}
          />
        </FormField>

        <FormField label={t('defaultOutputModalities')} hint={t('defaultListHint')}>
          <Input
            type="text"
            value={outputModalities}
            onChange={(e) => setOutputModalities(e.target.value)}
            disabled={loading}
          />
        </FormField>

        <FormField label={t('defaultSupportedParameters')} hint={t('defaultListHint')}>
          <Input
            type="text"
            value={supportedParameters}
            onChange={(e) => setSupportedParameters(e.target.value)}
            disabled={loading}
          />
        </FormField>

        <div className="grid gap-3 sm:grid-cols-2">
          {PRICE_FIELDS.map((field) => (
            <FormField
              key={field}
              label={t(PRICE_LABEL_KEY[field])}
              error={invalid === field ? t('defaultInvalidNumber') : undefined}
            >
              <Input
                type="number"
                min={0}
                step="any"
                inputMode="decimal"
                value={prices[field]}
                onChange={(e) => {
                  setPrices((prev) => ({ ...prev, [field]: e.target.value }));
                  if (invalid === field) setInvalid(null);
                }}
                disabled={loading}
              />
            </FormField>
          ))}
        </div>

        {error && <ErrorAlert>{error}</ErrorAlert>}

        <div className="flex gap-3 pt-2">
          <Button type="button" variant="secondary" onClick={onClose} disabled={loading}>
            {tc('cancel')}
          </Button>
          <Button
            type="submit"
            loading={loading}
            disabled={loading || !model.trim()}
          >
            {tc('save')}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
