'use client';

import { useMemo, useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import apiService from '@/services/api';
import type { ModelPriceResponse } from '@/types';
import { getErrorMessage } from '@/utils/error';
import { localeMap } from '@/i18n/routing';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/FormField';
import { useLlmProviderCacheActions, useLlmProviderModelsQuery } from '@/queries/llm-providers';
import { useAdminLlmCacheActions, useAdminLlmProviderModelsQuery } from '@/queries/admin-llm';
import { ModelPickerList, type ModelRequirement } from './ModelPickerList';

interface ModelFieldProps {
  providerId: string;
  value: string;
  onChange: (model: string) => void;
  disabled?: boolean;
  // Capability the consuming purpose needs — filters and warns in the picker.
  requirement?: ModelRequirement;
  // Re-seeds the picker's search/filter state (see ModelPickerList).
  pickerKey?: string;
  onError?: (message: string) => void;
  // Admin purpose chains read the admin listing, which carries prices.
  scope?: 'user' | 'admin';
}

// Model input for the agent-binding forms: the registry picker when the provider
// has one, plain text otherwise. An empty registry is normal (never refreshed,
// or the provider exposes no listing) and the backend accepts any string — so
// free input plus a refresh shortcut, never a dead end.
export function ModelField({
  providerId,
  value,
  onChange,
  disabled,
  requirement,
  pickerKey,
  onError,
  scope = 'user',
}: ModelFieldProps) {
  const t = useTranslations('Agents');
  const locale = useLocale();
  const bcp47 = localeMap[locale];
  const [refreshing, setRefreshing] = useState(false);

  // Each scope reads its own listing: the personal registry (no prices) and the
  // admin one (prices plus the same capability fields).
  const registryQuery = useLlmProviderModelsQuery(scope === 'admin' ? null : providerId);
  const adminModelsQuery = useAdminLlmProviderModelsQuery(scope === 'admin' ? providerId : null);
  const { setProviderModels } = useLlmProviderCacheActions();
  const { invalidateProviderModels, invalidateModels } = useAdminLlmCacheActions();

  const modelsQuery = scope === 'admin' ? adminModelsQuery : registryQuery;
  const models = modelsQuery.data ?? [];
  const loading = modelsQuery.isPending;
  const registryEmpty = !loading && models.length === 0;

  // Points per million tokens, input / output; a price nobody set reads as "—".
  const prices = useMemo(() => {
    const map = new Map<string, ModelPriceResponse>();
    for (const row of adminModelsQuery.data ?? []) map.set(row.model, row);
    return map;
  }, [adminModelsQuery.data]);

  const formatPrice = (row: ModelPriceResponse | undefined): string | null => {
    if (!row) return null;
    const usd = [row.inputPointsPerMtok, row.outputPointsPerMtok];
    if (usd.every((price) => price.source === 'NONE')) return null;
    const fmt = (price: ModelPriceResponse['inputPointsPerMtok']) =>
      price.source === 'NONE' ? '—' : price.value.toLocaleString(bcp47);
    return `${fmt(row.inputPointsPerMtok)} / ${fmt(row.outputPointsPerMtok)}`;
  };

  const handleRefreshNow = async () => {
    if (!providerId) return;
    setRefreshing(true);
    try {
      if (scope === 'admin') {
        const result = await apiService.refreshAdminLlmProviderModels(providerId);
        setProviderModels(providerId, result.models);
        invalidateProviderModels();
        invalidateModels();
      } else {
        const result = await apiService.refreshLlmProviderModels(providerId);
        setProviderModels(providerId, result.models);
      }
    } catch (err) {
      onError?.(getErrorMessage(err, 'Failed to refresh models'));
    } finally {
      setRefreshing(false);
    }
  };

  if (loading) {
    return <p className="text-sm text-muted">{t('loadingModels')}</p>;
  }

  if (registryEmpty) {
    return (
      <div className="space-y-2">
        <Input
          type="text"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={t('modelPlaceholder')}
          disabled={disabled || refreshing}
          required
        />
        <div className="flex items-center gap-3 flex-wrap">
          <p className="text-sm text-muted">{t('registryEmptyHint')}</p>
          <Button
            type="button"
            variant="secondary"
            onClick={handleRefreshNow}
            loading={refreshing}
            disabled={disabled || !providerId}
          >
            {t('refreshNow')}
          </Button>
        </div>
      </div>
    );
  }

  return (
    <ModelPickerList
      key={pickerKey}
      models={models}
      value={value}
      onChange={onChange}
      disabled={disabled || refreshing}
      requirement={requirement}
      priceOf={scope === 'admin' ? (model) => formatPrice(prices.get(model.model)) : undefined}
    />
  );
}
