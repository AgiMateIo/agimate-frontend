'use client';

import { useMemo, useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { useQueries } from '@tanstack/react-query';
import { Link } from '@/i18n/navigation';
import apiService from '@/services/api';
import { AgentSkillConnectorStatus, AgentSkillResponse, SkillDisclosure } from '@/types';
import { ErrorAlert } from '@/components/ui/ErrorAlert';
import { Alert } from '@/components/ui/Alert';
import { Button } from '@/components/ui/Button';
import { Chip } from '@/components/ui/Chip';
import { Select } from '@/components/ui/FormField';
import { ConfirmDeleteModal } from '@/components/ui/ConfirmDeleteModal';
import {
  PlusIcon,
  TrashIcon,
  ArrowPathIcon,
  ExclamationTriangleIcon,
  LinkIcon,
  ShieldExclamationIcon,
} from '@heroicons/react/24/outline';
import { useAgentCacheActions, useAgentSkillsQuery } from '@/queries/agents';
import { connectionsListOptions } from '@/queries/connections';
import { connectorCatalogOptions } from '@/queries/connectors';
import { connectorNameOf } from '@/utils/connector';
import { formatDate } from '@/utils/date';
import { getErrorMessage } from '@/utils/error';
import AddAgentSkillModal from './AddAgentSkillModal';
import DeleteAgentSkillModal from './DeleteAgentSkillModal';
import SkillConnectionsModal from './SkillConnectionsModal';
import SkillConnectorChip, { connectorFix } from './SkillConnectorChip';
import { requirementConflicts, requirementKey } from './skillAccess';
import { Placeholder } from '@/components/ui/Placeholder';

// The loader is a skill like any other, told apart by the connector it declares
// — its name is the user's to change, that code is not.
const SKILL_LOADER_CODE = 'skill-loader';

// The three values of the selector: two overrides and the way back to the
// skill's own default.
const DISCLOSURE_CHOICES = ['INHERIT', 'EAGER', 'LAZY'] as const;

type DisclosureChoice = (typeof DISCLOSURE_CHOICES)[number];

interface AgentSkillsTabProps {
  agentId: string;
}

export default function AgentSkillsTab({ agentId }: AgentSkillsTabProps) {
  const t = useTranslations('Agents');
  const tCommon = useTranslations('Common');
  const locale = useLocale();
  const { invalidateAgentAccess, replaceAgentSkill } = useAgentCacheActions();

  const { data: page, isPending, error: queryError } = useAgentSkillsQuery(agentId);
  const [{ data: userConnections }, { data: catalog }] = useQueries({
    queries: [connectionsListOptions(), connectorCatalogOptions()],
  });

  const [showAdd, setShowAdd] = useState(false);
  const [deletingBinding, setDeletingBinding] = useState<AgentSkillResponse | null>(null);
  const [editingBinding, setEditingBinding] = useState<AgentSkillResponse | null>(null);
  // Inline fixes are per connector of per binding, so the spinner has to be too.
  const [pendingFix, setPendingFix] = useState<string | null>(null);
  // Carries the chosen value, not just the row: the select is controlled off
  // the cache, and holding only an id would show the old value again until the
  // answer landed.
  const [pendingDisclosure, setPendingDisclosure] = useState<{
    id: string;
    value: DisclosureChoice;
  } | null>(null);
  // The binding whose skill is behind its current version: accepting is per
  // skill, so the dialog carries the row rather than a yes/no flag.
  const [refreshingSkill, setRefreshingSkill] = useState<AgentSkillResponse | null>(null);
  const [actionError, setActionError] = useState('');

  const bindings = page?.content ?? [];
  // `=== false` is the verdict; a missing field is no verdict at all and must
  // not paint every skill red while a deployment is halfway out.
  const unsatisfied = bindings.filter((b) => b.satisfied === false);

  // Without the loader skill the axis is not read at all: every body goes into
  // the prompt whatever the bindings say. Said once, under the table, rather
  // than on every disabled row.
  const hasSkillLoader = bindings.some(
    (b) => b.connectors.length === 1 && b.connectors[0].connectorCode === SKILL_LOADER_CODE,
  );

  const connectorName = (code: string) => connectorNameOf(catalog, code);
  // Rules the skill declared that did not land, because a rule of another
  // origin holds the same (kind, name) — per binding, so the row says it once.
  const conflictsOf = (binding: AgentSkillResponse) =>
    binding.connectors.flatMap((c) => requirementConflicts(c).map((label) => `${c.title ?? connectorName(c.connectorCode)}: ${label}`));
  const disclosureName = (value: SkillDisclosure) =>
    value === 'LAZY' ? t('disclosureLazy') : t('disclosureEager');
  // The skill's default is only nameable while it is the one in effect: with an
  // override set the backend never says what inheriting would give.
  const disclosureOption = (choice: DisclosureChoice, binding: AgentSkillResponse) => {
    if (choice !== 'INHERIT') return disclosureName(choice);
    return binding.disclosureOverride === null
      ? t('disclosureInheritKnown', { value: disclosureName(binding.disclosure) })
      : t('disclosureInherit');
  };
  const instanceCount = useMemo(() => {
    const counts = new Map<string, number>();
    for (const c of userConnections ?? []) {
      counts.set(c.connectorCode, (counts.get(c.connectorCode) ?? 0) + 1);
    }
    return counts;
  }, [userConnections]);

  // Opening a connection is the fix for most red skills, and it is a single
  // request — done from the chip rather than by sending the user elsewhere.
  const openConnector = async (binding: AgentSkillResponse, c: AgentSkillConnectorStatus) => {
    setPendingFix(`${binding.id}:${requirementKey(c)}`);
    setActionError('');
    try {
      await apiService.bindAgentConnection(
        agentId,
        c.connectionId && !c.internal
          ? { connectionId: c.connectionId }
          : { connectorCode: c.connectorCode },
      );
      invalidateAgentAccess(agentId);
    } catch (err) {
      setActionError(getErrorMessage(err, t('openConnectionFailed')));
    } finally {
      setPendingFix(null);
    }
  };

  // Nothing but this row changes, and the answer is that row — no refetch, and
  // the connections list has no stake in it either.
  const changeDisclosure = async (binding: AgentSkillResponse, value: DisclosureChoice) => {
    setPendingDisclosure({ id: binding.id, value });
    setActionError('');
    try {
      const row = await apiService.updateAgentSkillDisclosure(agentId, binding.skillId, {
        disclosure: value,
      });
      replaceAgentSkill(agentId, row);
    } catch (err) {
      setActionError(getErrorMessage(err, t('disclosureFailed')));
    } finally {
      setPendingDisclosure(null);
    }
  };

  // Behind a confirmation: besides clearing `needsReinstall`, accepting a skill
  // puts its access rules back to what its author declared — rows the user
  // deleted come back, and that is not what "refresh" sounds like.
  const acceptSkill = (binding: AgentSkillResponse) =>
    apiService.refreshAgentSkill(agentId, binding.skillId);

  const handleMutationSuccess = () => {
    setShowAdd(false);
    setDeletingBinding(null);
    setEditingBinding(null);
    setRefreshingSkill(null);
    invalidateAgentAccess(agentId);
  };

  if (queryError) {
    return <ErrorAlert>{getErrorMessage(queryError, 'Failed to load skills')}</ErrorAlert>;
  }

  if (isPending) {
    return <Placeholder>{t('loadingSkills')}</Placeholder>;
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div className="text-sm text-muted">{t('skillsTotal', { count: page?.totalElements ?? 0 })}</div>
        <div className="flex items-center gap-2">
          <Button onClick={() => setShowAdd(true)} className="flex items-center gap-2">
            <PlusIcon className="h-4 w-4" />
            {t('addSkill')}
          </Button>
        </div>
      </div>

      {/* The gate is live: an unsatisfied skill is not handed to the agent, so
          this is the headline of the section, not a footnote in a row. */}
      {unsatisfied.length > 0 && (
        <Alert variant="warning">
          {t('skillsUnsatisfiedSummary', { count: unsatisfied.length, total: bindings.length })}
        </Alert>
      )}

      {actionError && <ErrorAlert>{actionError}</ErrorAlert>}

      {bindings.length === 0 ? (
        <Placeholder>{t('noAgentSkills')}</Placeholder>
      ) : (
        <>
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b border-border">
                  <th className="text-left py-3 px-4 text-sm font-medium text-muted">{t('skillName')}</th>
                  <th className="text-left py-3 px-4 text-sm font-medium text-muted">{t('skillConnectors')}</th>
                  <th
                    className="text-left py-3 px-4 text-sm font-medium text-muted"
                    title={t('disclosureHint')}
                  >
                    {t('disclosureColumn')}
                  </th>
                  <th className="text-left py-3 px-4 text-sm font-medium text-muted">{t('addedAt')}</th>
                  <th className="text-right py-3 px-4 text-sm font-medium text-muted"></th>
                </tr>
              </thead>
              <tbody>
                {bindings.map((binding) => {
                  const editable = binding.connectors.length > 0;
                  return (
                    <tr
                      key={binding.id}
                      className="border-b border-border last:border-b-0 hover:bg-surface-secondary transition-colors"
                    >
                      <td className="py-3 px-4 text-sm">
                        <div className="flex items-center gap-2 flex-wrap">
                          {binding.skillName ? (
                            <Link
                              href={`/dashboard/skills/${binding.skillId}`}
                              className="text-accent hover:text-accent/80 transition-colors"
                            >
                              {binding.skillName}
                            </Link>
                          ) : (
                            <span className="text-muted italic">{t('skillDeleted')}</span>
                          )}
                          {binding.satisfied === false && (
                            <span title={t('skillNotWorkingHint')}>
                              <Chip tone="error" icon={ExclamationTriangleIcon}>
                                {t('skillNotWorking')}
                              </Chip>
                            </span>
                          )}
                          {binding.needsReinstall && (
                            // The badge is the way in, and it accepts this one
                            // skill — the other bindings keep their version.
                            <button
                              type="button"
                              onClick={() => setRefreshingSkill(binding)}
                              title={t('needsReinstallHint')}
                              className="cursor-pointer"
                            >
                              <Chip tone="warning" icon={ArrowPathIcon}>
                                {t('needsReinstall')}
                              </Chip>
                            </button>
                          )}
                          {conflictsOf(binding).length > 0 && (
                            <Link
                              href={`/dashboard/agents/${agentId}/connections`}
                              title={t('skillPolicyConflictsHint', { list: conflictsOf(binding).join(', ') })}
                            >
                              <Chip tone="warning" icon={ShieldExclamationIcon}>
                                {t('skillPolicyConflictsChip', { count: conflictsOf(binding).length })}
                              </Chip>
                            </Link>
                          )}
                        </div>
                      </td>
                      <td className="py-3 px-4 text-sm">
                        {binding.connectors.length === 0 ? (
                          <span className="text-muted">—</span>
                        ) : (
                          <div className="flex flex-wrap gap-1">
                            {binding.connectors.map((c) => {
                              const fix = connectorFix(
                                c,
                                (instanceCount.get(c.connectorCode) ?? 0) > 0,
                              );
                              const key = requirementKey(c);
                              return (
                                <SkillConnectorChip
                                  key={key}
                                  connector={c}
                                  connectorName={c.title ?? connectorName(c.connectorCode)}
                                  fix={fix}
                                  pending={pendingFix === `${binding.id}:${key}`}
                                  // Choosing and creating are both the
                                  // connections modal now: it carries the
                                  // create form with the skill's pre-fills.
                                  onClick={
                                    fix === 'open'
                                      ? () => openConnector(binding, c)
                                      : fix === 'choose' || fix === 'connect'
                                        ? () => setEditingBinding(binding)
                                        : undefined
                                  }
                                />
                              );
                            })}
                          </div>
                        )}
                      </td>
                      <td className="py-3 px-4 text-sm">
                        {/* A row from a backend that predates the axis has no
                            verdict to show — a dash, not a guessed default. */}
                        {binding.disclosure ? (
                          <Select
                            size="xs"
                            fullWidth={false}
                            value={
                              pendingDisclosure?.id === binding.id
                                ? pendingDisclosure.value
                                : (binding.disclosureOverride ?? 'INHERIT')
                            }
                            disabled={!hasSkillLoader || pendingDisclosure?.id === binding.id}
                            onChange={(e) =>
                              changeDisclosure(
                                binding,
                                e.target.value as DisclosureChoice,
                              )
                            }
                            className="disabled:opacity-50 disabled:cursor-not-allowed"
                          >
                            {DISCLOSURE_CHOICES.map((choice) => (
                              <option key={choice} value={choice}>
                                {disclosureOption(choice, binding)}
                              </option>
                            ))}
                          </Select>
                        ) : (
                          <span className="text-muted">—</span>
                        )}
                      </td>
                      <td className="py-3 px-4 text-sm text-muted">
                        {formatDate(binding.createdAt, locale)}
                      </td>
                      <td className="py-3 px-4">
                        <div className="flex items-center justify-end gap-1">
                          {editable && (
                            <button
                              onClick={() => setEditingBinding(binding)}
                              title={t('skillConnectionsTitle')}
                              className="p-1.5 rounded-lg text-muted hover:text-accent hover:bg-accent/10 transition-colors"
                            >
                              <LinkIcon className="h-4 w-4" />
                            </button>
                          )}
                          <button
                            onClick={() => setDeletingBinding(binding)}
                            title={t('removeSkill')}
                            className="p-1.5 rounded-lg text-muted hover:text-error hover:bg-error/10 transition-colors"
                          >
                            <TrashIcon className="h-4 w-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* The switch is inert without the loader — say it once, under the
              table, instead of on every disabled row. */}
          {!hasSkillLoader && (
            <p className="text-xs text-muted">{t('disclosureNoLoaderHint')}</p>
          )}

          {/* One page holds every realistic agent; say so rather than paging. */}
          {page && page.totalElements > bindings.length && (
            <p className="text-xs text-muted">
              {t('skillsTruncated', { shown: bindings.length, total: page.totalElements })}
            </p>
          )}
        </>
      )}

      {showAdd && (
        <AddAgentSkillModal
          agentId={agentId}
          boundSkills={bindings}
          onClose={() => setShowAdd(false)}
          onSuccess={handleMutationSuccess}
        />
      )}

      {editingBinding && (
        <SkillConnectionsModal
          agentId={agentId}
          binding={editingBinding}
          onClose={() => setEditingBinding(null)}
          onSuccess={handleMutationSuccess}
        />
      )}

      {refreshingSkill && (
        <ConfirmDeleteModal
          title={t('refreshSkillConfirmTitle')}
          confirmLabel={t('refreshSkillLabel')}
          cancelLabel={tCommon('cancel')}
          confirmVariant="warning"
          defaultError={t('refreshSkillFailed')}
          fullWidthButtons
          onConfirm={() => acceptSkill(refreshingSkill)}
          onClose={() => setRefreshingSkill(null)}
          onSuccess={handleMutationSuccess}
        >
          <p className="text-foreground">
            {t('refreshSkillConfirm', {
              skill: refreshingSkill.skillName ?? t('skillDeleted'),
            })}
          </p>
          <Alert variant="warning">{t('refreshSkillConfirmWarning')}</Alert>
        </ConfirmDeleteModal>
      )}

      {deletingBinding && (
        <DeleteAgentSkillModal
          agentId={agentId}
          skillId={deletingBinding.skillId}
          skillName={deletingBinding.skillName}
          onClose={() => setDeletingBinding(null)}
          onSuccess={handleMutationSuccess}
        />
      )}
    </div>
  );
}
