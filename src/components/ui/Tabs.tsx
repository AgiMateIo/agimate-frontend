'use client';

import type { ReactNode } from 'react';
import { Link } from '@/i18n/navigation';

interface Tab {
  id: string;
  label: ReactNode;
  content?: ReactNode;
  // A tab that navigates to its own route instead of switching a panel.
  href?: string;
}

interface TabsProps {
  tabs: Tab[];
  activeTab: string;
  onTabChange?: (tabId: string) => void;
  // Keep every panel mounted and hide the inactive ones. Forms inside a tab
  // keep their drafts when the user looks at another tab.
  keepMounted?: boolean;
}

const TAB_CLASS =
  'shrink-0 whitespace-nowrap px-4 py-3 text-sm font-medium transition-colors relative';

export function Tabs({ tabs, activeTab, onTabChange, keepMounted = false }: TabsProps) {
  const activeContent = tabs.find((tab) => tab.id === activeTab)?.content;
  const hasPanel = keepMounted || activeContent != null;

  return (
    <div className="space-y-4">
      {/* Tab Headers */}
      <div className="border-b border-border">
        {/* Scrolls sideways rather than wrapping: four labels don't fit a phone,
            and a second row of tabs under the border reads as a broken header. */}
        <div className="flex gap-1 overflow-x-auto">
          {tabs.map((tab) => {
            const className = `${TAB_CLASS} ${
              activeTab === tab.id ? 'text-accent' : 'text-muted hover:text-foreground'
            }`;
            const underline = activeTab === tab.id && (
              <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-accent" />
            );

            return tab.href ? (
              <Link
                key={tab.id}
                href={tab.href}
                className={className}
                aria-current={activeTab === tab.id ? 'page' : undefined}
              >
                {tab.label}
                {underline}
              </Link>
            ) : (
              <button key={tab.id} onClick={() => onTabChange?.(tab.id)} className={className}>
                {tab.label}
                {underline}
              </button>
            );
          })}
        </div>
      </div>

      {/* Tab Content */}
      {hasPanel && (
        <div>
          {keepMounted
            ? tabs.map((tab) => (
                <div key={tab.id} hidden={tab.id !== activeTab}>
                  {tab.content}
                </div>
              ))
            : activeContent}
        </div>
      )}
    </div>
  );
}
