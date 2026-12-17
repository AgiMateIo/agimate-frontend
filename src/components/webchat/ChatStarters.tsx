'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import type { AgentStarter, AgentStartersResponse } from '@/types';
import { StarterItem, starterKey } from './ChatStarterItem';

// How many starters the list shows before "show more".
const STARTERS_PREVIEW = 6;

// The vertical starter list shared by the new-chat panel and the no-history
// screen: a column of cards with "show more" once the list outgrows the panel.
export function StarterList({
  starters,
  disabled,
  onPick,
  onHide,
  expanded,
  onExpand,
}: {
  starters: AgentStarter[];
  disabled: boolean;
  onPick: (text: string) => void;
  onHide: (starter: AgentStarter) => void;
  expanded: boolean;
  onExpand: () => void;
}) {
  const t = useTranslations('Chat');
  const shown = expanded ? starters : starters.slice(0, STARTERS_PREVIEW);
  const rest = starters.length - shown.length;

  return (
    <>
      <ul className="flex flex-col gap-1">
        {shown.map((starter) => (
          <StarterItem
            key={starterKey(starter)}
            starter={starter}
            disabled={disabled}
            onPick={onPick}
            onHide={onHide}
            className="w-full"
          />
        ))}
      </ul>
      {rest > 0 && (
        <button
          type="button"
          onClick={onExpand}
          className="mt-1 w-full py-1 text-xs text-accent transition-colors hover:text-accent/80"
        >
          {t('moreStarters', { count: rest })}
        </button>
      )}
    </>
  );
}

// The ready-made first messages of an agent with no history to show: the same
// panel the "start with" section uses when there are recent chats.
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
  const [expanded, setExpanded] = useState(false);
  const starters = data?.starters ?? [];

  if (starters.length === 0) return null;

  return (
    <section className="rounded-xl bg-surface/80 p-2 backdrop-blur-sm">
      <StarterList
        starters={starters}
        disabled={disabled}
        onPick={onPick}
        onHide={onHide}
        expanded={expanded}
        onExpand={() => setExpanded(true)}
      />
    </section>
  );
}
