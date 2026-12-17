'use client';

import { useTranslations } from 'next-intl';
import { EyeSlashIcon } from '@heroicons/react/24/outline';
import type { AgentStarter } from '@/types';

export const starterKey = (s: AgentStarter) => s.id ?? `${s.agentSkillId}:${s.text}`;

// One ready-made first message: a card that sends its text as an ordinary
// message. Shared by the horizontal starter row and the new-chat sections.
export function StarterItem({
  starter,
  disabled,
  onPick,
  onHide,
  className,
}: {
  starter: AgentStarter;
  disabled: boolean;
  onPick: (text: string) => void;
  onHide: (starter: AgentStarter) => void;
  className: string;
}) {
  const t = useTranslations('Chat');
  return (
    <li className={`group relative ${className}`}>
      {/* Shown whole, never cut: a skill's starter is somebody else's
          text going out under the user's name. */}
      <button
        type="button"
        onClick={() => onPick(starter.text)}
        disabled={disabled}
        className={`flex h-full w-full flex-col items-start gap-0.5 rounded-xl border border-border bg-surface px-3 py-2.5 text-left transition-colors hover:border-accent/60 hover:bg-surface-secondary disabled:cursor-default disabled:opacity-50 ${
          starter.agentSkillId ? 'pr-9' : ''
        }`}
      >
        <span className="break-words text-sm text-foreground">{starter.text}</span>
        {starter.skillTitle && (
          <span className="text-xs text-muted">
            {t('starterFromSkill', { skill: starter.skillTitle })}
          </span>
        )}
      </button>
      {/* Only a skill's starter can be hidden; the agent's own are
          deleted in its settings instead. */}
      {starter.agentSkillId && (
        <button
          type="button"
          onClick={() => onHide(starter)}
          title={t('hideStarter')}
          aria-label={t('hideStarter')}
          className="absolute right-1.5 top-1.5 grid h-7 w-7 place-items-center rounded-lg text-muted transition-colors hover:bg-surface hover:text-foreground sm:opacity-0 sm:group-hover:opacity-100 sm:focus-visible:opacity-100"
        >
          <EyeSlashIcon className="h-4 w-4" />
        </button>
      )}
    </li>
  );
}
