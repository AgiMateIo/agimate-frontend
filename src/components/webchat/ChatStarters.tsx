'use client';

import type { AgentStarter, AgentStartersResponse } from '@/types';
import { StarterItem, starterKey } from './ChatStarterItem';

// The ready-made first messages of an empty chat with no history to show: one
// row above the composer, scrolled sideways rather than stacked, so the input
// stays in reach.
export function ChatStarters({
  data,
  disabled,
  onPick,
  onHide,
}: {
  data: AgentStartersResponse | null;
  disabled: boolean;
  onPick: (text: string) => void;
  onHide: (starter: AgentStarter) => void;
}) {
  const starters = data?.starters ?? [];

  if (starters.length === 0) return null;

  return (
    <ul className="-mx-3 flex w-[calc(100%+1.5rem)] gap-2 overflow-x-auto px-3 pb-1 sm:mx-0 sm:w-full sm:px-0">
      {starters.map((starter) => (
        <StarterItem
          key={starterKey(starter)}
          starter={starter}
          disabled={disabled}
          onPick={onPick}
          onHide={onHide}
          className="w-60 shrink-0 sm:w-64"
        />
      ))}
    </ul>
  );
}
