'use client';

import { useTranslations } from 'next-intl';
import { XMarkIcon } from '@heroicons/react/24/outline';
import { formatDateTimeShort } from '@/utils/date';
import type { ChatSessionResponse } from '@/types';
import { Placeholder } from '@/components/ui/Placeholder';
import { UnreadBadge } from '@/components/ui/UnreadBadge';

interface WebchatSessionsPaneProps {
  open: boolean;
  onClose: () => void;
  sessions: ChatSessionResponse[];
  sessionsLoading: boolean;
  activeSessionId: string | null;
  onSelectSession: (sessionId: string) => void;
  // Sessions arrive one page at a time; older ones load on demand.
  hasMoreSessions?: boolean;
  loadingMoreSessions?: boolean;
  onLoadMoreSessions?: () => void;
}

// One line of "what was last said". Who said it matters as much as the text, so
// an own message is prefixed; a message that was only attachments says so rather
// than rendering as a blank line (`text` is legitimately null there, and it is
// cut to 160 characters server-side).
function SessionPreview({ session }: { session: ChatSessionResponse }) {
  const t = useTranslations('Chat');
  const last = session.lastMessage;
  const body = last ? (last.text ?? (last.hasAttachments ? t('previewAttachment') : '')) : '';
  if (!last || !body) return t('previewEmpty');
  return last.direction === 'USER' ? t('previewYou', { text: body }) : body;
}

export default function WebchatSessionsPane({
  open,
  onClose,
  sessions,
  sessionsLoading,
  activeSessionId,
  onSelectSession,
  hasMoreSessions = false,
  loadingMoreSessions = false,
  onLoadMoreSessions,
}: WebchatSessionsPaneProps) {
  const t = useTranslations('Chat');
  const tCommon = useTranslations('Common');

  return (
    <aside
      inert={!open}
      aria-hidden={!open}
      className={`absolute inset-y-0 left-0 z-20 flex w-72 max-w-full flex-col bg-surface border-r border-border shadow-xl transition-transform duration-200 ${
        open ? 'translate-x-0' : '-translate-x-full'
      }`}
    >
      <div className="flex h-16 shrink-0 items-center justify-between border-b border-border px-3 sm:px-4">
        <span className="text-sm font-semibold text-foreground">{t('sessions')}</span>
        <button
          type="button"
          onClick={onClose}
          aria-label={tCommon('close')}
          className="grid h-9 w-9 place-items-center rounded-lg text-muted transition-colors hover:bg-surface-secondary hover:text-foreground"
        >
          <XMarkIcon className="h-5 w-5" />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto min-h-0 p-2 space-y-1">
        {sessionsLoading ? (
          <Placeholder size="sm">{t('loadingSessions')}</Placeholder>
        ) : sessions.length === 0 ? (
          <Placeholder size="sm">{t('noSessions')}</Placeholder>
        ) : (
          <>
            {sessions.map((s) => {
              const isActive = s.id === activeSessionId;
              // The open conversation is being read right now: it is marked read
              // on open and on every arriving reply, so a count that survives a
              // refetch racing that call is stale by definition.
              const unread = s.unreadCount > 0 && !isActive;
              return (
                <button
                  key={s.id}
                  onClick={() => onSelectSession(s.id)}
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
                      {s.title || t('untitledSession')}
                    </span>
                    <span className="shrink-0 text-[11px] tabular-nums text-muted">
                      {formatDateTimeShort(s.lastActivityAt)}
                    </span>
                  </div>
                  {/* The line the eye lands on second: what was last said, or
                      that the agent is still working on it. The badge sits at its
                      right end rather than by the title — the count belongs to
                      the message, and the timestamp already owns that corner. */}
                  <div className="mt-0.5 flex items-center justify-between gap-2">
                    {s.isRunning ? (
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
                        <SessionPreview session={s} />
                      </span>
                    )}
                    <span className="ml-auto flex shrink-0 items-center gap-1.5">
                      {s.closedAt && (
                        <span className="rounded bg-surface-secondary px-1.5 py-0.5 text-[10px] text-muted">
                          {t('closedBadge')}
                        </span>
                      )}
                      <UnreadBadge count={unread ? s.unreadCount : 0} />
                    </span>
                  </div>
                </button>
              );
            })}
            {hasMoreSessions && (
              <button
                type="button"
                onClick={onLoadMoreSessions}
                disabled={loadingMoreSessions}
                className="w-full px-3 py-2 text-xs text-accent transition-colors hover:text-accent/80 disabled:opacity-50"
              >
                {loadingMoreSessions ? t('loadingSessions') : tCommon('loadMore')}
              </button>
            )}
          </>
        )}
      </div>
    </aside>
  );
}
