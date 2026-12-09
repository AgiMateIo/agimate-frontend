'use client';

import type { DashboardResources } from '@/queries/dashboard';
import AttentionBanner from './AttentionBanner';
import PlanUsageWidget from './PlanUsageWidget';
import QuickActions from './QuickActions';
import ResourceCardGrid from './ResourceCardGrid';
import SetupProgress from './SetupProgress';

export default function OverviewMode({
  resources,
  attentionCount,
}: {
  resources: DashboardResources;
  attentionCount: number;
}) {
  return (
    <div className="space-y-6">
      <AttentionBanner count={attentionCount} />
      <SetupProgress resources={resources} />
      <PlanUsageWidget />
      <ResourceCardGrid resources={resources} />
      <QuickActions firstAgentId={resources.firstAgentId} />
    </div>
  );
}
