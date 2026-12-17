'use client';

import { useTranslations } from 'next-intl';
import { XMarkIcon } from '@heroicons/react/24/outline';
import type { ChatSessionResponse } from '@/types';
import { Placeholder } from '@/components/ui/Placeholder';
import { WebchatSessionRow } from './WebchatSessionRow';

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
            {sessions.map((s) => (
              <WebchatSessionRow
                key={s.id}
                session={s}
                isActive={s.id === activeSessionId}
                onSelect={onSelectSession}
              />
            ))}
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
