'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { ArrowLeftIcon } from '@heroicons/react/24/outline';
import { Link, useRouter } from '@/i18n/navigation';
import { Alert } from '@/components/ui/Alert';
import { Button } from '@/components/ui/Button';
import { ConfirmDeleteModal } from '@/components/ui/ConfirmDeleteModal';
import { ErrorAlert } from '@/components/ui/ErrorAlert';
import { FormField, Input } from '@/components/ui/FormField';
import { Toggle } from '@/components/ui/Toggle';
import { Placeholder } from '@/components/ui/Placeholder';
import { useSetBreadcrumb } from '@/contexts/BreadcrumbContext';
import { useAsyncForm } from '@/hooks/useAsyncForm';
import { useAdminUsagePlansQuery, useUsagePlanCacheActions } from '@/queries/usage-plans';
import apiService, { ApiError } from '@/services/api';
import { getDetailedErrorMessage, getErrorMessage } from '@/utils/error';
import type { CreateUsagePlanRequest, UsagePlanLimits, UsagePlanResponse } from '@/types';
import {
  PlanCapsEditor,
  areCapsValid,
  draftFromCap,
  toCaps,
  type CapDraft,
} from './PlanCapsEditor';

const LIST_HREF = '/dashboard/admin/usage-plans';
const CODE_PATTERN = /^[a-z0-9][a-z0-9_-]{1,31}$/;

const isPositive = (value: number) => Number.isFinite(value) && value > 0;

// The backend has no single-plan GET, so edit reads its row from the list cache
// — which is why both pages suspend this form.
export default function UsagePlanForm({
  mode,
  planId,
}: {
  mode: 'create' | 'edit';
  planId?: string;
}) {
  const t = useTranslations('UsagePlan');
  const tCommon = useTranslations('Common');
  const router = useRouter();
  const { data: plans } = useAdminUsagePlansQuery();
  const { setPlan, removePlan, invalidateAdminList, invalidateOverviews } = useUsagePlanCacheActions();

  const plan = mode === 'edit' ? plans.find((row) => row.id === planId) : undefined;

  const [name, setName] = useState(plan?.name ?? '');
  const [code, setCode] = useState(plan?.code ?? '');
  const [fiveHours, setFiveHours] = useState(plan ? String(plan.limits.fiveHours) : '');
  const [week, setWeek] = useState(plan ? String(plan.limits.week) : '');
  const [drafts, setDrafts] = useState<CapDraft[]>(() => (plan?.caps ?? []).map(draftFromCap));
  const [enabled, setEnabled] = useState(plan?.enabled ?? true);
  const [toggling, setToggling] = useState(false);
  const [toggleError, setToggleError] = useState('');
  const [deleting, setDeleting] = useState(false);
  // Nothing is required until the user has been in the field: a fresh create
  // form starts quiet, like the two limit fields.
  const [nameTouched, setNameTouched] = useState(false);
  const [codeTouched, setCodeTouched] = useState(false);

  const defaultError = mode === 'create' ? t('planCreateFailed') : t('planSaveFailed');
  const { loading, error, handleSubmit } = useAsyncForm<UsagePlanResponse>({ defaultError });

  useSetBreadcrumb(planId ?? '', plan?.name);

  if (mode === 'edit' && !plan) {
    return (
      <div className="space-y-4">
        <BackLink label={t('backToPlans')} href={LIST_HREF} />
        <Placeholder>{t('planNotFound')}</Placeholder>
      </div>
    );
  }

  const limits: UsagePlanLimits = { fiveHours: Number(fiveHours), week: Number(week) };
  const nameValid = name.trim() !== '';
  const codeValid = mode === 'edit' || CODE_PATTERN.test(code);
  const limitsValid = isPositive(limits.fiveHours) && isPositive(limits.week);
  const capsValid = areCapsValid(drafts, limits);
  const canSave = nameValid && codeValid && limitsValid && capsValid;

  // Publishing is its own immediate request: PATCH replaces the whole set, so
  // send the saved plan's fields and only flip `enabled` — unsaved form edits
  // stay drafts until Save.
  const handleToggleEnabled = async (next: boolean) => {
    if (!plan || plan.system || toggling) return;
    setToggling(true);
    setToggleError('');
    try {
      const saved = await apiService.updateAdminUsagePlan(plan.id, {
        name: plan.name,
        limits: plan.limits,
        caps: plan.caps,
        inactivityDays: plan.inactivityDays,
        enabled: next,
      });
      setPlan(saved);
      setEnabled(saved.enabled);
      invalidateOverviews();
    } catch (err) {
      setToggleError(getErrorMessage(err, t('planSaveFailed')));
    } finally {
      setToggling(false);
    }
  };

  // Enter in a field submits the form even when the Save button is disabled, so
  // the guard has to live here as well.
  const onSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canSave) return;
    handleSubmit(e, async () => {
      try {
        const body = { name: name.trim(), limits, caps: toCaps(drafts) };

        if (mode === 'create') {
          const data: CreateUsagePlanRequest = { ...body, code };
          const saved = await apiService.createAdminUsagePlan(data);
          // setPlan only replaces an existing row, so a new plan needs the list
          // marked stale for the next mount to pick it up.
          setPlan(saved);
          invalidateAdminList();
          invalidateOverviews();
          router.push(LIST_HREF);
          return saved;
        }

        const saved = await apiService.updateAdminUsagePlan(planId!, {
          ...body,
          inactivityDays: plan?.inactivityDays ?? null,
          enabled,
        });
        setPlan(saved);
        invalidateOverviews();
        return saved;
      } catch (err) {
        // useAsyncForm moves an ApiError's `details` into fieldErrors, which
        // this form has no field slots for — keep the backend text in the alert.
        if (err instanceof ApiError && err.details && Object.keys(err.details).length > 0) {
          throw new Error(getDetailedErrorMessage(err, defaultError));
        }
        throw err;
      }
    });
  };

  return (
    <div className="space-y-6">
      <BackLink label={t('backToPlans')} href={LIST_HREF} />

      <form onSubmit={onSubmit} className="space-y-6">
        <section className="space-y-4 rounded-xl border border-border bg-surface p-5">
          <FormField
            label={t('planName')}
            required
            error={nameTouched && !nameValid ? t('nameRequired') : undefined}
          >
            <Input
              value={name}
              onChange={(e) => setName(e.target.value)}
              onBlur={() => setNameTouched(true)}
              disabled={loading}
              maxLength={100}
            />
          </FormField>

          <FormField
            label={t('planCode')}
            required={mode === 'create'}
            hint={t('planCodeHint')}
            error={
              codeTouched && mode === 'create' && !codeValid ? t('codeInvalid') : undefined
            }
          >
            <Input
              value={code}
              onChange={(e) => setCode(e.target.value.trim())}
              onBlur={() => setCodeTouched(true)}
              disabled={loading || mode === 'edit'}
              readOnly={mode === 'edit'}
              className="font-mono"
            />
          </FormField>

          <div className="grid gap-4 sm:grid-cols-2">
            <FormField
              label={t('limitFiveHours')}
              required
              error={
                fiveHours !== '' && !isPositive(limits.fiveHours) ? t('limitPositive') : undefined
              }
            >
              <Input
                type="number"
                min={0}
                step="any"
                inputMode="decimal"
                value={fiveHours}
                onChange={(e) => setFiveHours(e.target.value)}
                disabled={loading}
              />
            </FormField>

            <FormField
              label={t('limitWeek')}
              required
              error={week !== '' && !isPositive(limits.week) ? t('limitPositive') : undefined}
            >
              <Input
                type="number"
                min={0}
                step="any"
                inputMode="decimal"
                value={week}
                onChange={(e) => setWeek(e.target.value)}
                disabled={loading}
              />
            </FormField>
          </div>

          {mode === 'edit' && plan && (
            <div className="space-y-1 border-t border-border pt-4">
              <Toggle
                checked={enabled}
                onChange={(next) => void handleToggleEnabled(next)}
                disabled={loading || toggling || plan.system}
                label={t('planEnabled')}
              />
              <p className="text-xs text-muted">
                {plan.system ? t('planEnabledSystemHint') : t('planEnabledHint')}
              </p>
              {toggleError && <ErrorAlert>{toggleError}</ErrorAlert>}
            </div>
          )}
        </section>

        <section className="rounded-xl border border-border bg-surface p-5">
          <PlanCapsEditor drafts={drafts} limits={limits} onChange={setDrafts} />
        </section>

        {error && <ErrorAlert>{error}</ErrorAlert>}

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            {mode === 'edit' &&
              plan &&
              (plan.system ? (
                <p className="text-sm text-muted">{t('systemPlanNoDelete')}</p>
              ) : (
                <Button
                  type="button"
                  variant="danger"
                  onClick={() => setDeleting(true)}
                  disabled={loading}
                >
                  {t('deletePlan')}
                </Button>
              ))}
          </div>

          <div className="flex gap-2">
            <Button
              type="button"
              variant="secondary"
              onClick={() => router.push(LIST_HREF)}
              disabled={loading}
            >
              {tCommon('cancel')}
            </Button>
            <Button type="submit" loading={loading} disabled={!canSave || toggling}>
              {tCommon('save')}
            </Button>
          </div>
        </div>
      </form>

      {deleting && plan && (
        <ConfirmDeleteModal
          title={t('deletePlan')}
          confirmLabel={tCommon('delete')}
          cancelLabel={tCommon('cancel')}
          onConfirm={() => apiService.deleteAdminUsagePlan(plan.id)}
          onSuccess={() => {
            removePlan(plan.id);
            router.push(LIST_HREF);
          }}
          onClose={() => setDeleting(false)}
          defaultError={t('planDeleteFailed')}
        >
          <Alert variant="warning">{t('deletePlanWarning')}</Alert>
        </ConfirmDeleteModal>
      )}
    </div>
  );
}

function BackLink({ href, label }: { href: string; label: string }) {
  return (
    <Link
      href={href}
      className="inline-flex items-center gap-1.5 text-sm text-muted transition-colors hover:text-foreground"
    >
      <ArrowLeftIcon className="h-4 w-4" />
      {label}
    </Link>
  );
}
