'use client';

import { useTranslations } from 'next-intl';
import {
  AdjustmentsHorizontalIcon,
  BanknotesIcon,
  ChartBarIcon,
  CircleStackIcon,
  CpuChipIcon,
  CurrencyDollarIcon,
  RectangleStackIcon,
  ShieldCheckIcon,
  SparklesIcon,
  UsersIcon,
} from '@heroicons/react/24/outline';
import ContextNav, { type ContextSection } from './ContextNav';

type Section = {
  key: string;
  labelKey:
    | 'users'
    | 'usagePlans'
    | 'expenses'
    | 'presets'
    | 'llmProviders'
    | 'llmModels'
    | 'llmPurposes'
    | 'llmDefaults'
    | 'toolTariffs';
  href: string;
  icon: ContextSection['icon'];
};

const SECTIONS: Section[] = [
  { key: 'users', labelKey: 'users', href: '/dashboard/admin/users', icon: UsersIcon },
  { key: 'usage-plans', labelKey: 'usagePlans', href: '/dashboard/admin/usage-plans', icon: ChartBarIcon },
  { key: 'expenses', labelKey: 'expenses', href: '/dashboard/admin/expenses', icon: BanknotesIcon },
  { key: 'presets', labelKey: 'presets', href: '/dashboard/admin/presets', icon: RectangleStackIcon },
  { key: 'llm-providers', labelKey: 'llmProviders', href: '/dashboard/admin/llm-providers', icon: SparklesIcon },
  { key: 'llm-models', labelKey: 'llmModels', href: '/dashboard/admin/llm-models', icon: CpuChipIcon },
  { key: 'llm-purposes', labelKey: 'llmPurposes', href: '/dashboard/admin/llm-purposes', icon: AdjustmentsHorizontalIcon },
  { key: 'llm-defaults', labelKey: 'llmDefaults', href: '/dashboard/admin/llm-defaults', icon: CircleStackIcon },
  { key: 'tool-tariffs', labelKey: 'toolTariffs', href: '/dashboard/admin/tool-tariffs', icon: CurrencyDollarIcon },
];

// Administration has no entity to switch between and nothing to fetch — the same
// contextual shell as agents/teams, with a static header and static sections.
export default function AdminContextNav({
  currentSection,
  collapsed,
}: {
  currentSection: string;
  collapsed: boolean;
}) {
  const t = useTranslations('Sidebar');

  const sections: ContextSection[] = SECTIONS.map(({ key, labelKey, href, icon }) => ({
    key,
    href,
    label: t(labelKey),
    icon,
  }));

  return (
    <ContextNav
      collapsed={collapsed}
      backHref="/dashboard"
      backLabel={t('dashboard')}
      name={t('administration')}
      fallbackIcon={ShieldCheckIcon}
      sections={sections}
      currentSection={currentSection}
    />
  );
}
