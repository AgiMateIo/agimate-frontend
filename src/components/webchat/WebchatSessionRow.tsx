'use client';

import { useTranslations } from 'next-intl';
import { formatDateTimeShort } from '@/utils/date';
import type { ChatSessionResponse } from '@/types';
import { UnreadBadge } from '@/components/ui/UnreadBadge';

// One line of "what was last said". Who said it matters as much as the text, so
// an own message is prefixed; a message that was only attachments says so rather
// than rendering as a blank line (`text` is legitimately null there, and it is
// cut to 160 characters server-side).
function SessionPreview({ session }: { session: ChatSessionResponse }) {
  const t = useTranslations('Chat');
  const last = session.lastMessage;
  const body = last ? (last.text ?? (last.hasAttachments ? t('previewAttachment') : '')) : '';
  if (!last || !body) return <>{t('previewEmpty')}</>;
  return <>{last.direction === 'USER' ? t('previewYou', { text: body }) : body}</>;
}

// Shared by the sessions drawer and the new-chat screen's recent list so both
// present a conversation the same way.
export function WebchatSessionRow({
  session,
  isActive,
  onSelect,
}: {
  session: ChatSessionResponse;
  isActive: boolean;
  onSelect: (sessionId: string) => void;
}) {
  const t = useTranslations('Chat');
  // The open conversation is being read right now: it is marked read
  // on open and on every arriving reply, so a count that survives
  // a refetch racing that call is stale by definition.
  const unread = session.unreadCount > 0 && !isActive;
  return (
    <button
      type="button"
      onClick={() => onSelect(session.id)}
      className={`w-full text-left px-3 py-2.5 rounded-lg transition-colors
        ${isActive
          ? 'bg-accent/10 border border-accent/40'
          : 'border border-transparent hover:bg-surface-secondary'
        }`}
    >
      <div className="flex items-center justify-between gap-2">
        <span
          className={`truncate text-sm text-foreground ${unread ? 'font-semibold' : 'font-medium'}`}
        >
          {session.title || t('untitledSession')}
        </span>
        <span className="shrink-0 text-[11px] tabular-nums text-muted">
          {formatDateTimeShort(session.lastActivityAt)}
        </span>
      </div>
      {/* The line the eye lands on second: what was last said, or
          that the agent is still working on it. The badge sits at its
          right end rather than by the title — the count belongs to
          the message, and the timestamp already owns that corner. */}
      <div className="mt-0.5 flex items-center justify-between gap-2">
        {session.isRunning ? (
          <span className="flex min-w-0 items-center gap-1.5 text-xs text-accent">
            <span className="flex shrink-0 gap-0.5">
              <span className="h-1 w-1 rounded-full bg-accent animate-bounce [animation-delay:-0.3s]" />
              <span className="h-1 w-1 rounded-full bg-accent animate-bounce [animation-delay:-0.15s]" />
              <span className="h-1 w-1 rounded-full bg-accent animate-bounce" />
            </span>
            <span className="truncate">{t('working')}</span>
          </span>
        ) : (
          <span
            className={`min-w-0 flex-1 truncate text-xs ${unread ? 'text-foreground' : 'text-muted'}`}
          >
            <SessionPreview session={session} />
          </span>
        )}
        <span className="ml-auto flex shrink-0 items-center gap-1.5">
          {session.closedAt && (
            <span className="rounded bg-surface-secondary px-1.5 py-0.5 text-[10px] text-muted">
              {t('closedBadge')}
            </span>
          )}
          <UnreadBadge count={unread ? session.unreadCount : 0} />
        </span>
      </div>
    </button>
  );
}
