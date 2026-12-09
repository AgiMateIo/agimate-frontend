'use client';

import { useTranslations } from 'next-intl';
import { useQuery } from '@tanstack/react-query';
import { PlusIcon, XMarkIcon } from '@heroicons/react/24/outline';
import { Button } from '@/components/ui/Button';
import { Input, Select } from '@/components/ui/FormField';
import { RowAction } from '@/components/ui/RowAction';
import { LLM_PURPOSES, purposeLabelKey } from '@/components/llm-providers/llmPurpose';
import { connectorCatalogOptions, useConnectorToolsQuery } from '@/queries/connectors';
import type {
  AgentLlmPurpose,
  UsagePlanCap,
  UsagePlanLimits,
  UsageResource,
  UsageWindowKind,
} from '@/types';

// A cap row while it is being edited: the limit stays a string so a blank field
// is a blank field rather than a zero the user never typed. Keyed drafts, never
// indexes — adding or removing a row must not move the state of another.
export interface CapDraft {
  key: string;
  window: UsageWindowKind;
  resource: UsageResource;
  modelPurpose: AgentLlmPurpose | null;
  connectorCode: string | null;
  toolName: string | null;
  limitPoints: string;
}

const WINDOWS: UsageWindowKind[] = ['FIVE_HOURS', 'WEEK'];
const RESOURCES: UsageResource[] = ['LLM', 'TOOL'];

// Reuses the list's window labels rather than inventing a second pair.
const WINDOW_LABEL_KEY = {
  FIVE_HOURS: 'limitFiveHours',
  WEEK: 'limitWeek',
} as const satisfies Record<UsageWindowKind, string>;

const RESOURCE_LABEL_KEY = {
  LLM: 'capResourceLlm',
  TOOL: 'capResourceTool',
} as const satisfies Record<UsageResource, string>;

// The draft's window enum against the plan's limits object, whose keys are the
// two window names rather than the enum values.
const LIMIT_KEY = {
  FIVE_HOURS: 'fiveHours',
  WEEK: 'week',
} as const satisfies Record<UsageWindowKind, keyof UsagePlanLimits>;

let capKeySeq = 0;

export function newCapDraft(): CapDraft {
  return {
    key: `cap-${++capKeySeq}`,
    window: 'FIVE_HOURS',
    resource: 'LLM',
    modelPurpose: null,
    connectorCode: null,
    toolName: null,
    limitPoints: '',
  };
}

export function draftFromCap(cap: UsagePlanCap): CapDraft {
  return {
    key: `cap-${++capKeySeq}`,
    window: cap.window,
    resource: cap.resource,
    modelPurpose: cap.modelPurpose,
    connectorCode: cap.connectorCode,
    toolName: cap.toolName,
    limitPoints: String(cap.limitPoints),
  };
}

// The backend accepts a TOOL cap only as a whole pair — one connector and one
// tool — or as neither, which means all tools. A connector with no tool is not
// a valid slice and is refused by validation rather than folded to all tools.
function sliceKey(draft: CapDraft): string {
  const purpose = draft.resource === 'LLM' ? draft.modelPurpose : null;
  const connectorCode = draft.resource === 'TOOL' ? draft.connectorCode : null;
  const toolName = draft.resource === 'TOOL' ? draft.toolName : null;
  return [
    draft.window,
    draft.resource,
    purpose ?? '',
    connectorCode ?? '',
    toolName ?? '',
  ].join('|');
}

export function toCaps(drafts: CapDraft[]): UsagePlanCap[] {
  return drafts.map((draft) => ({
    window: draft.window,
    limitPoints: Number(draft.limitPoints),
    resource: draft.resource,
    modelPurpose: draft.resource === 'LLM' ? draft.modelPurpose : null,
    connectorCode: draft.resource === 'TOOL' ? draft.connectorCode : null,
    toolName: draft.resource === 'TOOL' ? draft.toolName : null,
  }));
}

export type CapErrorCode = 'capPositive' | 'capAboveLimit' | 'capDuplicate' | 'capToolRequired';

// Validation is the same wording the backend would refuse with: a positive
// limit, one no higher than the plan's limit for that window, and no two rows
// carving out the same slice. Keyed by draft key so a row finds its own errors.
export function capErrors(
  drafts: CapDraft[],
  limits: UsagePlanLimits
): Record<string, CapErrorCode[]> {
  const counts = new Map<string, number>();
  for (const draft of drafts) {
    const key = sliceKey(draft);
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }

  const result: Record<string, CapErrorCode[]> = {};
  for (const draft of drafts) {
    const errors: CapErrorCode[] = [];
    const value = Number(draft.limitPoints);
    if (draft.limitPoints.trim() === '' || !Number.isFinite(value) || value <= 0) {
      errors.push('capPositive');
    } else {
      const limit = limits[LIMIT_KEY[draft.window]];
      // An empty limit field is Number('') === 0 on the form; it is not a plan
      // limit yet, so no cap can be "above" it.
      if (Number.isFinite(limit) && limit > 0 && value > limit) errors.push('capAboveLimit');
    }
    if ((counts.get(sliceKey(draft)) ?? 0) > 1) errors.push('capDuplicate');
    // A TOOL cap is either one connector with one tool, or neither.
    if (draft.resource === 'TOOL' && !!draft.connectorCode !== !!draft.toolName) {
      errors.push('capToolRequired');
    }
    if (errors.length > 0) result[draft.key] = errors;
  }
  return result;
}

export function areCapsValid(drafts: CapDraft[], limits: UsagePlanLimits): boolean {
  return Object.keys(capErrors(drafts, limits)).length === 0;
}

export function PlanCapsEditor({
  drafts,
  limits,
  onChange,
}: {
  drafts: CapDraft[];
  limits: UsagePlanLimits;
  onChange: (drafts: CapDraft[]) => void;
}) {
  const t = useTranslations('UsagePlan');
  const { data: connectors } = useQuery(connectorCatalogOptions());
  const errors = capErrors(drafts, limits);

  const update = (key: string, patch: Partial<CapDraft>) =>
    onChange(drafts.map((draft) => (draft.key === key ? { ...draft, ...patch } : draft)));
  const remove = (key: string) => onChange(drafts.filter((draft) => draft.key !== key));

  return (
    <section className="space-y-3">
      <div>
        <h2 className="text-base font-semibold text-foreground">{t('capsTitle')}</h2>
        <p className="mt-1 text-sm text-muted">{t('capsHint')}</p>
      </div>

      <ul className="space-y-2">
        {drafts.map((draft) => (
          <li key={draft.key}>
            <CapRow
              draft={draft}
              connectors={connectors ?? []}
              errors={errors[draft.key] ?? []}
              onChange={(patch) => update(draft.key, patch)}
              onRemove={() => remove(draft.key)}
            />
          </li>
        ))}
      </ul>

      <Button
        type="button"
        variant="outline"
        onClick={() => onChange([...drafts, newCapDraft()])}
      >
        <PlusIcon className="h-4 w-4" />
        {t('capAdd')}
      </Button>
    </section>
  );
}

function CapRow({
  draft,
  connectors,
  errors,
  onChange,
  onRemove,
}: {
  draft: CapDraft;
  connectors: { code: string; name: string }[];
  errors: CapErrorCode[];
  onChange: (patch: Partial<CapDraft>) => void;
  onRemove: () => void;
}) {
  const t = useTranslations('UsagePlan');
  // Purpose names already have a home in the LLM-provider namespace.
  const tl = useTranslations('LlmProviders');

  // One hook per row — that is why the row is a component and not a map body.
  const toolsQuery = useConnectorToolsQuery(
    draft.resource === 'TOOL' ? draft.connectorCode : null
  );
  const tools = toolsQuery.data ?? [];
  const toolsFailed =
    draft.resource === 'TOOL' && !!draft.connectorCode && toolsQuery.isError;
  const dynamic =
    draft.resource === 'TOOL' &&
    !!draft.connectorCode &&
    !toolsQuery.isPending &&
    !toolsQuery.isError &&
    tools.length === 0;

  const setResource = (resource: UsageResource) =>
    onChange({ resource, modelPurpose: null, connectorCode: null, toolName: null });

  return (
    <div className="space-y-2 rounded-lg border border-border p-3">
      <div className="flex flex-wrap items-end gap-2">
        <div className="w-36">
          <span className="mb-1 block text-xs font-medium text-muted">{t('capWindow')}</span>
          <Select
            size="sm"
            value={draft.window}
            onChange={(e) => onChange({ window: e.target.value as UsageWindowKind })}
          >
            {WINDOWS.map((kind) => (
              <option key={kind} value={kind}>
                {t(WINDOW_LABEL_KEY[kind])}
              </option>
            ))}
          </Select>
        </div>

        <div className="w-32">
          <span className="mb-1 block text-xs font-medium text-muted">{t('capResource')}</span>
          <Select
            size="sm"
            value={draft.resource}
            onChange={(e) => setResource(e.target.value as UsageResource)}
          >
            {RESOURCES.map((resource) => (
              <option key={resource} value={resource}>
                {t(RESOURCE_LABEL_KEY[resource])}
              </option>
            ))}
          </Select>
        </div>

        {draft.resource === 'LLM' ? (
          <div className="min-w-40 flex-1">
            <span className="mb-1 block text-xs font-medium text-muted">{t('capPurpose')}</span>
            <Select
              size="sm"
              value={draft.modelPurpose ?? ''}
              onChange={(e) =>
                onChange({ modelPurpose: (e.target.value || null) as AgentLlmPurpose | null })
              }
            >
              <option value="">{t('capAllPurposes')}</option>
              {LLM_PURPOSES.map((purpose) => (
                <option key={purpose} value={purpose}>
                  {tl(purposeLabelKey[purpose])}
                </option>
              ))}
            </Select>
          </div>
        ) : (
          <>
            <div className="min-w-40 flex-1">
              <span className="mb-1 block text-xs font-medium text-muted">{t('capConnector')}</span>
              <Select
                size="sm"
                value={draft.connectorCode ?? ''}
                onChange={(e) =>
                  onChange({ connectorCode: e.target.value || null, toolName: null })
                }
              >
                <option value="">{t('capAllTools')}</option>
                {connectors.map((connector) => (
                  <option key={connector.code} value={connector.code}>
                    {connector.name}
                  </option>
                ))}
              </Select>
            </div>

            {draft.connectorCode && tools.length > 0 && (
              <div className="min-w-40 flex-1">
                <span className="mb-1 block text-xs font-medium text-muted">{t('capTool')}</span>
                <Select
                  size="sm"
                  value={draft.toolName ?? ''}
                  onChange={(e) => onChange({ toolName: e.target.value || null })}
                >
                  <option value="">{t('capChooseTool')}</option>
                  {tools.map((tool) => (
                    <option key={tool.name} value={tool.name}>
                      {tool.title ?? tool.name}
                    </option>
                  ))}
                </Select>
              </div>
            )}
          </>
        )}

        <div className="w-28">
          <span className="mb-1 block text-xs font-medium text-muted">{t('capLimit')}</span>
          <Input
            type="number"
            min={0}
            step="any"
            inputMode="decimal"
            value={draft.limitPoints}
            onChange={(e) => onChange({ limitPoints: e.target.value })}
          />
        </div>

        <RowAction icon={XMarkIcon} label={t('capRemove')} onClick={onRemove} />
      </div>

      {errors.map((code) => (
        <p key={code} className="text-xs text-error">
          {t(code)}
        </p>
      ))}
      {dynamic && <p className="text-xs text-muted">{t('capDynamicHint')}</p>}
      {/* An unknown tool list is neither "dynamic" nor selectable; the row stays
          invalid through capToolRequired. */}
      {toolsFailed && <p className="text-xs text-muted">{t('capToolsLoadFailed')}</p>}
    </div>
  );
}
