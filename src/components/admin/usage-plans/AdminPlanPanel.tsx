'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { Alert } from '@/components/ui/Alert';
import { Button } from '@/components/ui/Button';
import { ErrorAlert } from '@/components/ui/ErrorAlert';
import { FormField, Select } from '@/components/ui/FormField';
import { UsagePlanCard } from '@/components/usage-plans/UsagePlanCard';
import {
  useAdminUsagePlansListQuery,
  useAdminUserUsagePlanQuery,
  useAssignUsagePlanMutation,
  useUnassignUsagePlanMutation,
} from '@/queries/usage-plans';
import { getErrorMessage } from '@/utils/error';
import { Link } from '@/i18n/navigation';
import ResetWindowModal from './ResetWindowModal';

const PLACEHOLDER = 'rounded-xl border border-border bg-surface p-4 text-sm text-muted';

type Notice = 'assigned' | 'unassigned';

// The plan half of an expanded admin user row: the shared card, plan assignment
// and the way into a window reset. Non-suspense — the row is already on screen.
export default function AdminPlanPanel({ userId }: { userId: string }) {
  const t = useTranslations('UsagePlan');

  const { data: overview, isPending } = useAdminUserUsagePlanQuery(userId);
  const { data: plans, isError: plansError } = useAdminUsagePlansListQuery();
  const assign = useAssignUsagePlanMutation();
  const unassign = useUnassignUsagePlanMutation();

  // Untouched selection stays null so the select shows whatever the server last
  // said without a second piece of state to keep in sync.
  const [pickedCode, setPickedCode] = useState<string | null>(null);
  // The code this admin just saved, so the button does not flicker back on
  // while the invalidated overview is still in flight.
  const [savedCode, setSavedCode] = useState<string | null>(null);
  const [notice, setNotice] = useState<Notice | null>(null);
  const [error, setError] = useState('');
  const [resetOpen, setResetOpen] = useState(false);

  if (isPending) return <div className={PLACEHOLDER}>{t('loading')}</div>;
  // A failed background refetch keeps the last overview on screen; the failure
  // line belongs only to the case with nothing to show.
  if (!overview) return <div className={PLACEHOLDER}>{t('loadFailed')}</div>;

  const assignedCode = overview.plan.source === 'ASSIGNED' ? overview.plan.code : '';
  const selectedCode = pickedCode ?? assignedCode;

  // The system plan is never assigned explicitly — unassigning is the way back.
  const options = (plans ?? [])
    .filter((plan) => !plan.system)
    .map((plan) => ({
      code: plan.code,
      name: plan.enabled ? plan.name : `${plan.name} (${t('planDisabledShort')})`,
    }));
  // A system plan that is somehow current still has to show in the select.
  if (assignedCode && !options.some((option) => option.code === assignedCode)) {
    options.push({ code: assignedCode, name: overview.plan.name });
  }

  const selectedPlan = (plans ?? []).find((plan) => plan.code === selectedCode);
  const canAssign =
    !!selectedPlan &&
    selectedCode !== assignedCode &&
    selectedCode !== savedCode &&
    !assign.isPending &&
    !unassign.isPending;

  const handleAssign = async () => {
    if (!selectedPlan) return;
    setNotice(null);
    setError('');
    try {
      await assign.mutateAsync({ userId, planId: selectedPlan.id });
      setPickedCode(selectedPlan.code);
      setSavedCode(selectedPlan.code);
      setNotice('assigned');
    } catch (err) {
      setError(getErrorMessage(err, t('saveFailed')));
    }
  };

  const handleUnassign = async () => {
    setNotice(null);
    setError('');
    try {
      await unassign.mutateAsync(userId);
      setPickedCode('');
      setSavedCode('');
      setNotice('unassigned');
    } catch (err) {
      setError(getErrorMessage(err, t('saveFailed')));
    }
  };

  return (
    <section aria-label={t('currentPlan')} className="space-y-4">
      <UsagePlanCard overview={overview} density="full" />

      <div className="space-y-3">
        <FormField label={t('assignSelectLabel')} hint={t('upgradeResetsWindows')}>
          <Select
            value={selectedCode}
            onChange={(e) => {
              setPickedCode(e.target.value);
              setNotice(null);
              setError('');
            }}
            disabled={assign.isPending || unassign.isPending}
          >
            {(overview.plan.source === 'FREE' || selectedCode === '') && (
              <option value="">{t('planFree')}</option>
            )}
            {options.map((option) => (
              <option key={option.code} value={option.code}>
                {option.name}
              </option>
            ))}
          </Select>
        </FormField>

        {plansError && <ErrorAlert>{t('loadFailed')}</ErrorAlert>}

        <div className="flex flex-wrap items-center gap-2">
          <Button onClick={handleAssign} loading={assign.isPending} disabled={!canAssign}>
            {t('assignSave')}
          </Button>
          {overview.plan.source === 'ASSIGNED' && (
            <Button
              variant="secondary"
              onClick={handleUnassign}
              loading={unassign.isPending}
              disabled={assign.isPending || unassign.isPending || savedCode === ''}
            >
              {t('unassign')}
            </Button>
          )}
        </div>

        {notice === 'assigned' && <Alert variant="success">{t('assignmentSaved')}</Alert>}
        {notice === 'unassigned' && <Alert variant="success">{t('unassignedSaved')}</Alert>}
        {error && <ErrorAlert>{error}</ErrorAlert>}
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <Button variant="outline" onClick={() => setResetOpen(true)}>
          {t('resetWindow')}
        </Button>
        <Link
          href={`/dashboard/admin/expenses?userId=${userId}`}
          className="text-sm font-medium text-accent transition-colors hover:text-accent/80"
        >
          {t('openExpenses')} →
        </Link>
      </div>

      {resetOpen && (
        <ResetWindowModal
          userId={userId}
          overview={overview}
          onClose={() => setResetOpen(false)}
        />
      )}
    </section>
  );
}
