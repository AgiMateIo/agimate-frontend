'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { useParams } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { ChatBubbleOvalLeftEllipsisIcon } from '@heroicons/react/24/outline';
import apiService from '@/services/api';
import { ErrorAlert } from '@/components/ui/ErrorAlert';
import WebchatSessionsPane from '@/components/webchat/WebchatSessionsPane';
import WebchatConversation from '@/components/webchat/WebchatConversation';
import WebchatMenu from '@/components/webchat/WebchatMenu';
import { WebchatComposerProvider } from '@/components/webchat/composerStore';
import AgentMcpUnavailable from '@/components/agents/AgentMcpUnavailable';
import { useAgentDetailSuspenseQuery } from '@/queries/agents';
import { useWebchatSessionsQuery } from '@/queries/webchat';
import { useApplySessionRow } from '@/queries/chat-sessions';
import { usePinnedSelection } from '@/hooks/usePinnedSelection';
import { useResyncEpoch } from '@/realtime/usePersonalChannel';
import { getErrorMessage } from '@/utils/error';
import { isMcpAgent } from '@/utils/agent';
import { parseBackendDate } from '@/utils/date';
import type { AgentResponse, ChatSessionResponse } from '@/types';

// A conversation untouched for over an hour is not where the user left off.
const STALE_SESSION_MS = 60 * 60 * 1000;
const isSessionStale = (session: ChatSessionResponse) =>
  Date.now() - parseBackendDate(session.lastActivityAt).getTime() > STALE_SESSION_MS;

export default function AgentChatPage() {
  const agentId = useParams().id as string;
  const { data: agent } = useAgentDetailSuspenseQuery(agentId);

  // A webchat session would implicitly create a channel, and the backend answers
  // 400 for an MCP agent — so the split happens before any session request.
  if (isMcpAgent(agent.type)) {
    return <AgentMcpUnavailable agentId={agentId} section="chat" />;
  }

  return <AgentChatView agent={agent} />;
}

function AgentChatView({ agent }: { agent: AgentResponse }) {
  const t = useTranslations('Chat');
  const agentId = agent.id;

  const [sessionsOpen, setSessionsOpen] = useState(false);
  // A new chat stays local until the first message is sent: no backend session
  // appears just for opening the composer.
  const [draftOpen, setDraftOpen] = useState(false);
  // Remount key for explicit session switches / new chats. Creating a session
  // from a draft keeps it unchanged so the draft conversation — and its
  // optimistic first message — stays mounted.
  const [viewSeq, setViewSeq] = useState(0);
  const [initialViewDecided, setInitialViewDecided] = useState(false);

  const sessionsQuery = useWebchatSessionsQuery(agentId);
  const applySessionRow = useApplySessionRow();

  const sessions = sessionsQuery.sessions;
  // Land straight in the newest conversation rather than an empty frame — the
  // backend sorts by lastActivityAt desc, so sessions[0] is where the user left
  // off — and stay there while live rows reorder the list or a chat started on
  // another device arrives on top.
  const [activeSession, setActiveSessionId] = usePinnedSelection(sessions);
  const resyncEpoch = useResyncEpoch();

  // Open on the newest conversation only while it is recent; once it has gone
  // quiet for over an hour, the page lands on a fresh draft instead — unless
  // some conversation still has unread messages, then that one wins.
  if (!initialViewDecided && !sessionsQuery.isPending) {
    setInitialViewDecided(true);
    const newest = sessions[0];
    if (newest && isSessionStale(newest)) {
      const unread = sessions.find((s) => s.unreadCount > 0);
      if (unread) {
        setActiveSessionId(unread.id);
      } else {
        setDraftOpen(true);
      }
    }
  }

  const error = sessionsQuery.error
    ? getErrorMessage(sessionsQuery.error, 'Failed to load chat data')
    : '';

  useEffect(() => {
    if (!sessionsOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setSessionsOpen(false);
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [sessionsOpen]);

  const draftSession = useMemo<ChatSessionResponse>(
    () => ({
      id: '',
      agentId,
      channelId: null,
      connectorCode: 'webchat',
      parentSessionId: null,
      title: null,
      lastActivityAt: '',
      closedAt: null,
      createdAt: '',
      unreadCount: 0,
      lastMessage: null,
      isRunning: false,
    }),
    [agentId],
  );

  const viewSession = draftOpen ? draftSession : activeSession;

  const handleNewSession = () => {
    setSessionsOpen(false);
    if (draftOpen) return;
    setDraftOpen(true);
    setViewSeq((v) => v + 1);
  };

  const handleCreateSession = useCallback(
    () => apiService.createWebchatSession(agentId),
    [agentId],
  );

  const handleSessionCreated = useCallback(
    (session: ChatSessionResponse) => {
      applySessionRow(session, true);
      setActiveSessionId(session.id);
      setDraftOpen(false);
    },
    [applySessionRow, setActiveSessionId],
  );

  const toggleSessions = () => setSessionsOpen((v) => !v);

  const menu = (
    <WebchatMenu
      sessionsOpen={sessionsOpen}
      onNewSession={handleNewSession}
      onToggleSessions={toggleSessions}
    />
  );

  return (
    // Above the conversation's `key={sessionId}` remount on purpose: the draft
    // text and the attachment tray of every session opened on this screen live
    // in here, and switching between them must not clear either.
    <WebchatComposerProvider>
      <div className="flex h-full min-h-[420px] flex-col gap-4">
        {error && <ErrorAlert>{error}</ErrorAlert>}

        <div className="relative flex flex-1 min-h-0 bg-surface rounded-xl border border-border overflow-hidden">
          <div className="flex flex-1 min-w-0 flex-col">
            {viewSession ? (
              <WebchatConversation
                // The epoch rebuilds the thread from history after a reconnect
                // that could not recover the messages it missed.
                key={`${viewSeq}:${resyncEpoch}`}
                session={viewSession}
                agentName={agent.name}
                agentType={agent.type}
                onSessionUpdated={applySessionRow}
                sessionsOpen={sessionsOpen}
                onNewSession={handleNewSession}
                onToggleSessions={toggleSessions}
                onCreateSession={draftOpen ? handleCreateSession : undefined}
                onSessionCreated={draftOpen ? handleSessionCreated : undefined}
              />
            ) : sessionsQuery.isPending ? (
              <div className="flex-1 grid place-items-center text-sm text-muted">
                {t('loadingSessions')}
              </div>
            ) : (
              <>
                <div className="flex h-16 shrink-0 items-center border-b border-border px-3 sm:px-4">
                  {menu}
                </div>
                {/* Only reachable with zero sessions now that the newest one is
                    auto-selected. */}
                <div className="flex-1 flex flex-col items-center justify-center gap-3 text-center p-8">
                  <ChatBubbleOvalLeftEllipsisIcon className="h-12 w-12 text-muted/50" />
                  <div className="text-sm font-medium text-foreground">{t('noSessionsTitle')}</div>
                  <div className="text-sm text-muted max-w-sm">{t('noSessionsHint')}</div>
                </div>
              </>
            )}
          </div>

          {sessionsOpen && (
            <div
              className="absolute inset-0 z-10 bg-black/30"
              onClick={() => setSessionsOpen(false)}
              aria-hidden="true"
            />
          )}
          <WebchatSessionsPane
            open={sessionsOpen}
            onClose={() => setSessionsOpen(false)}
            sessions={sessions}
            sessionsLoading={sessionsQuery.isPending}
            activeSessionId={draftOpen ? null : activeSession?.id ?? null}
            onSelectSession={(sessionId) => {
              setDraftOpen(false);
              setActiveSessionId(sessionId);
              setSessionsOpen(false);
              setViewSeq((v) => v + 1);
            }}
            hasMoreSessions={sessionsQuery.hasNextPage}
            loadingMoreSessions={sessionsQuery.isFetchingNextPage}
            onLoadMoreSessions={() => sessionsQuery.fetchNextPage()}
          />
        </div>
      </div>
    </WebchatComposerProvider>
  );
}
