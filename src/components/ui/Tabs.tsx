'use client';

import { ReactNode } from 'react';

interface Tab {
  id: string;
  label: ReactNode;
  content: ReactNode;
}

interface TabsProps {
  tabs: Tab[];
  activeTab: string;
  onTabChange: (tabId: string) => void;
  // Keep every panel mounted and hide the inactive ones. Forms inside a tab
  // keep their drafts when the user looks at another tab.
  keepMounted?: boolean;
}

export function Tabs({ tabs, activeTab, onTabChange, keepMounted = false }: TabsProps) {
  return (
    <div className="space-y-4">
      {/* Tab Headers */}
      <div className="border-b border-border">
        {/* Scrolls sideways rather than wrapping: four labels don't fit a phone,
            and a second row of tabs under the border reads as a broken header. */}
        <div className="flex gap-1 overflow-x-auto">
          {tabs.map((tab) => (
            <button
              key={tab.id}
              onClick={() => onTabChange(tab.id)}
              className={`shrink-0 whitespace-nowrap px-4 py-3 text-sm font-medium transition-colors relative ${
                activeTab === tab.id
                  ? 'text-accent'
                  : 'text-muted hover:text-foreground'
              }`}
            >
              {tab.label}
              {activeTab === tab.id && (
                <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-accent" />
              )}
            </button>
          ))}
        </div>
      </div>

      {/* Tab Content */}
      <div>
        {keepMounted
          ? tabs.map((tab) => (
              <div key={tab.id} hidden={tab.id !== activeTab}>
                {tab.content}
              </div>
            ))
          : tabs.find((tab) => tab.id === activeTab)?.content}
      </div>
    </div>
  );
}
