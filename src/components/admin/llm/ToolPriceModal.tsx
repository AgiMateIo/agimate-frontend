'use client';

import { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import apiService from '@/services/api';
import type { ToolPointsRow } from '@/types';
import { getErrorMessage } from '@/utils/error';
import { useDebouncedValue } from '@/hooks/useDebouncedValue';
import { Alert } from '@/components/ui/Alert';
import { Button } from '@/components/ui/Button';
import { ErrorAlert } from '@/components/ui/ErrorAlert';
import { FormField, Input } from '@/components/ui/FormField';
import { Modal } from '@/components/ui/Modal';
import { Pagination } from '@/components/ui/Pagination';
import { Placeholder } from '@/components/ui/Placeholder';
import { SearchToolbar } from '@/components/ui/SearchToolbar';
import { useAsyncForm } from '@/hooks/useAsyncForm';
import { connectorSearchOptions, useConnectorToolsQuery } from '@/queries/connectors';
import { useAdminLlmCacheActions, useAdminToolTariffsQuery } from '@/queries/admin-llm';

interface ToolPriceModalProps {
  // An existing row being repriced; absent opens the add flow.
  editing?: ToolPointsRow | null;
  onClose: () => void;
}

// The price is a points amount: 0 is allowed (free, row kept), negatives and an
// integer part past the column's width are not — the backend refuses the same set.
const PRICE_PATTERN = /^\d{1,14}(\.\d+)?$/;

interface SelectedConnector {
  code: string;
  name: string;
}

// Edit is one field. Add is two steps — connector, then one of its tools that
// has no price yet — because the catalog is paged and an empty answer says more
// than a long flat select.
export default function ToolPriceModal({ editing, onClose }: ToolPriceModalProps) {
  const t = useTranslations('LlmProviders');
  const tc = useTranslations('Common');
  const { setToolPrice } = useAdminLlmCacheActions();
  const isEdit = !!editing;

  const [search, setSearch] = useState('');
  const [page, setPage] = useState(0);
  const [selected, setSelected] = useState<SelectedConnector | null>(null);
  const [toolName, setToolName] = useState('');
  const [points, setPoints] = useState(
    editing?.pointsPerCall != null ? String(editing.pointsPerCall) : ''
  );
  const [showInvalid, setShowInvalid] = useState(false);

  const debouncedSearch = useDebouncedValue(search);
  const connectorsQuery = useQuery({
    ...connectorSearchOptions(debouncedSearch.trim(), page),
    enabled: !isEdit,
  });
  const connectors = connectorsQuery.data?.content ?? [];

  const toolsQuery = useConnectorToolsQuery(selected?.code);
  const tariffsQuery = useAdminToolTariffsQuery(selected?.code);

  const pricedNames = useMemo(
    () => new Set((tariffsQuery.data ?? []).map((row) => row.toolName)),
    [tariffsQuery.data]
  );
  const addableTools = (toolsQuery.data ?? []).filter((tool) => !pricedNames.has(tool.name));
  const toolsReady =
    !toolsQuery.isPending && !tariffsQuery.isPending && !tariffsQuery.isPlaceholderData;

  // Landing on the first available tool keeps the form one decision shorter.
  const effectiveToolName = addableTools.some((tool) => tool.name === toolName)
    ? toolName
    : (addableTools[0]?.name ?? '');
  const targetName = isEdit ? editing!.toolName : effectiveToolName;
  const targetConnectorCode = isEdit ? editing!.connectorCode : (selected?.code ?? '');

  const { loading, error, handleSubmit } = useAsyncForm({
    onSuccess: onClose,
    defaultError: t('toolPriceSaveFailed'),
  });

  const normalized = points.trim().replace(',', '.');
  const valid = PRICE_PATTERN.test(normalized);
  const isMedia = targetConnectorCode.toLowerCase() === 'media';

  const onSubmit = (e: React.FormEvent) => {
    if (!targetName || !valid) {
      e.preventDefault();
      if (!valid) setShowInvalid(true);
      return;
    }
    setShowInvalid(false);
    handleSubmit(e, async () => {
      const saved = await apiService.updateAdminToolTariff(targetConnectorCode, targetName, {
        pointsPerCall: Number(normalized),
      });
      setToolPrice(targetConnectorCode, targetName, saved.pointsPerCall, saved.priceOrigin);
    });
  };

  const priceField = (
    <FormField
      label={t('toolPricePoints')}
      required
      hint={t('toolPriceZeroHint')}
      error={showInvalid ? t('toolPriceInvalid') : undefined}
    >
      <Input
        type="number"
        min={0}
        step="any"
        inputMode="decimal"
        value={points}
        onChange={(e) => {
          setPoints(e.target.value);
          if (showInvalid) setShowInvalid(false);
        }}
        disabled={loading}
      />
    </FormField>
  );

  return (
    <Modal
      isOpen={true}
      onClose={onClose}
      title={isEdit ? t('toolPriceEditTitle') : t('toolPriceAddTitle')}
      size={isEdit ? 'md' : 'lg'}
    >
      <form onSubmit={onSubmit} className="space-y-4">
        {isEdit ? (
          <p className="text-xs text-muted">
            <span className="font-mono">{editing!.connectorCode}</span>
            {' · '}
            <span className="font-mono">{editing!.toolName}</span>
          </p>
        ) : !selected ? (
          <div className="space-y-3">
            <SearchToolbar
              value={search}
              onChange={(value) => {
                setSearch(value);
                setPage(0);
              }}
              placeholder={t('toolConnectorsSearchPlaceholder')}
            />

            {connectorsQuery.error ? (
              <ErrorAlert>
                {getErrorMessage(connectorsQuery.error, t('toolConnectorsLoadFailed'))}
              </ErrorAlert>
            ) : connectorsQuery.isPending ? (
              <Placeholder size="xs">{t('toolConnectorsLoading')}</Placeholder>
            ) : connectors.length === 0 ? (
              <Placeholder size="xs">{t('toolConnectorsEmpty')}</Placeholder>
            ) : (
              <div className="max-h-72 overflow-y-auto rounded-lg border border-border divide-y divide-border/60">
                {connectors.map((connector) => (
                  <button
                    key={connector.code}
                    type="button"
                    onClick={() => setSelected({ code: connector.code, name: connector.name })}
                    className="flex w-full flex-col px-3 py-2 text-left transition-colors hover:bg-surface-secondary"
                  >
                    <span className="truncate text-sm text-foreground">{connector.name}</span>
                    <span className="truncate font-mono text-xs text-muted">{connector.code}</span>
                  </button>
                ))}
              </div>
            )}

            {connectorsQuery.data && (
              <Pagination
                page={connectorsQuery.data.number}
                pageSize={connectorsQuery.data.size}
                totalElements={connectorsQuery.data.totalElements}
                totalPages={connectorsQuery.data.totalPages}
                onPageChange={setPage}
              />
            )}
          </div>
        ) : (
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2 min-w-0">
              <p className="min-w-0 truncate text-sm text-foreground">
                <span className="font-medium">{selected.name}</span>{' '}
                <span className="font-mono text-xs text-muted">{selected.code}</span>
              </p>
              <button
                type="button"
                onClick={() => {
                  setSelected(null);
                  setToolName('');
                }}
                className="shrink-0 text-xs text-accent hover:underline"
              >
                {t('toolPriceChangeConnector')}
              </button>
            </div>

            {isMedia && <Alert variant="info">{t('toolMediaHint')}</Alert>}

            {toolsQuery.error ? (
              <ErrorAlert>
                {getErrorMessage(toolsQuery.error, t('toolToolsLoadFailed'))}
              </ErrorAlert>
            ) : tariffsQuery.error ? (
              <ErrorAlert>
                {getErrorMessage(tariffsQuery.error, t('toolTariffsLoadFailed'))}
              </ErrorAlert>
            ) : !toolsReady ? (
              <Placeholder size="xs">{t('toolToolsLoading')}</Placeholder>
            ) : addableTools.length === 0 ? (
              <p className="text-sm text-muted">{t('toolPriceNoTools')}</p>
            ) : (
              <div className="max-h-60 overflow-y-auto rounded-lg border border-border divide-y divide-border/60">
                {addableTools.map((tool) => {
                  const active = tool.name === effectiveToolName;
                  return (
                    <button
                      key={tool.name}
                      type="button"
                      aria-pressed={active}
                      onClick={() => setToolName(tool.name)}
                      className={`flex w-full flex-col px-3 py-2 text-left transition-colors ${
                        active ? 'bg-accent/10' : 'hover:bg-surface-secondary'
                      }`}
                    >
                      <span className="truncate text-sm text-foreground">
                        {tool.title ?? tool.name}
                      </span>
                      <span className="truncate font-mono text-xs text-muted">{tool.name}</span>
                    </button>
                  );
                })}
              </div>
            )}

            {toolsReady && effectiveToolName && priceField}
          </div>
        )}

        {isEdit && priceField}

        {error && <ErrorAlert>{error}</ErrorAlert>}

        <div className="flex gap-3 pt-2">
          <Button type="button" variant="secondary" onClick={onClose} disabled={loading}>
            {tc('cancel')}
          </Button>
          <Button
            type="submit"
            loading={loading}
            disabled={loading || !targetName || normalized === '' || (!isEdit && !toolsReady)}
          >
            {tc('save')}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
