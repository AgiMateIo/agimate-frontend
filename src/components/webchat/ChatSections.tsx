'use client';

import { useEffect, useRef, useState, type AnimationEvent } from 'react';
import { useTranslations } from 'next-intl';
import type { AgentStarter, AgentStartersResponse, ChatSessionResponse } from '@/types';
import { WebchatSessionRow } from './WebchatSessionRow';
import { StarterItem, starterKey } from './ChatStarterItem';

// How many starters the section lists before "show more".
const STARTERS_PREVIEW = 6;
// Safety net for the animation-end handler; matches the chat-panel-* durations.
const SLIDE_FALLBACK_MS = 400;
type Section = 'dialogs' | 'starters';

// With previous chats around, the recent list and the starters share one area
// behind a segmented switch: one panel at a time, and switching slides them
// sideways like a horizontal scroll. The starters' expansion belongs to its
// tab and folds away on switching back.
export function ChatSections({
  recentSessions,
  hasMoreSessions,
  onSelectSession,
  onShowSessions,
  data,
  disabled,
  onPick,
  onHide,
}: {
  recentSessions: ChatSessionResponse[];
  hasMoreSessions: boolean;
  onSelectSession: (sessionId: string) => void;
  onShowSessions: () => void;
  data: AgentStartersResponse | null;
  disabled: boolean;
  onPick: (text: string) => void;
  onHide: (starter: AgentStarter) => void;
}) {
  const t = useTranslations('Chat');
  const starters = data?.starters ?? [];
  const [tab, setTab] = useState<Section>('dialogs');
  const [startersExpanded, setStartersExpanded] = useState(false);
  // The outgoing panel stays mounted for the length of the slide so the two
  // move together; both sit in one grid cell so the taller one sets the height.
  const [slide, setSlide] = useState<{ from: Section; dir: 1 | -1 } | null>(null);
  const slideTimer = useRef<number | null>(null);

  const clearSlideTimer = () => {
    if (slideTimer.current) {
      window.clearTimeout(slideTimer.current);
      slideTimer.current = null;
    }
  };
  useEffect(() => clearSlideTimer, []);

  const shownStarters = startersExpanded ? starters : starters.slice(0, STARTERS_PREVIEW);
  const restStarters = starters.length - shownStarters.length;
  const hasStarters = starters.length > 0;
  const activeTab: Section = hasStarters ? tab : 'dialogs';
  const tabClass = (active: boolean) =>
    `flex-1 rounded-lg px-3 py-1.5 text-center text-sm font-medium transition-colors ${
      active ? 'bg-surface text-foreground shadow-sm' : 'text-muted hover:text-foreground'
    }`;

  const finishSlide = (to: Section) => {
    clearSlideTimer();
    setSlide(null);
    // The expansion belongs to the starters tab; fold it once that panel is
    // out of sight.
    if (to === 'dialogs') setStartersExpanded(false);
  };

  const switchTab = (next: Section) => {
    if (next === activeTab || slide) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setTab(next);
      if (next === 'dialogs') setStartersExpanded(false);
      return;
    }
    setSlide({ from: activeTab, dir: next === 'starters' ? 1 : -1 });
    setTab(next);
    clearSlideTimer();
    slideTimer.current = window.setTimeout(() => finishSlide(next), SLIDE_FALLBACK_MS);
  };

  const handleIncomingAnimationEnd = (e: AnimationEvent<HTMLDivElement>) => {
    if (e.target === e.currentTarget) finishSlide(activeTab);
  };

  const renderPanel = (section: Section) => (
    <section className="rounded-xl bg-surface p-2">
      {section === 'dialogs' ? (
        <>
          <div className="flex flex-col gap-1">
            {recentSessions.map((s) => (
              <WebchatSessionRow
                key={s.id}
                session={s}
                isActive={false}
                onSelect={onSelectSession}
              />
            ))}
          </div>
          {hasMoreSessions && (
            <button
              type="button"
              onClick={onShowSessions}
              className="mt-1 w-full py-1 text-xs text-accent transition-colors hover:text-accent/80"
            >
              {t('showOtherSessions')}
            </button>
          )}
        </>
      ) : (
        <>
          <ul className="flex flex-col gap-1">
            {shownStarters.map((starter) => (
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
          {restStarters > 0 && (
            <button
              type="button"
              onClick={() => setStartersExpanded(true)}
              className="mt-1 w-full py-1 text-xs text-accent transition-colors hover:text-accent/80"
            >
              {t('moreStarters', { count: restStarters })}
            </button>
          )}
        </>
      )}
    </section>
  );

  return (
    <div className="flex flex-col gap-2">
      {hasStarters && (
        <div
          role="group"
          aria-label={t('sectionsLabel')}
          className="flex w-full rounded-xl bg-surface-secondary p-1"
        >
          <button
            type="button"
            aria-pressed={activeTab === 'dialogs'}
            onClick={() => switchTab('dialogs')}
            className={tabClass(activeTab === 'dialogs')}
          >
            {t('recentSessions')}
          </button>
          <button
            type="button"
            aria-pressed={activeTab === 'starters'}
            onClick={() => switchTab('starters')}
            className={tabClass(activeTab === 'starters')}
          >
            {t('tryStarters')}
          </button>
        </div>
      )}
      <div className="grid grid-cols-1 overflow-hidden">
        <div
          key={activeTab}
          onAnimationEnd={handleIncomingAnimationEnd}
          className={`col-start-1 row-start-1 min-w-0 ${
            slide
              ? slide.dir === 1
                ? 'animate-chat-panel-in-right'
                : 'animate-chat-panel-in-left'
              : ''
          }`}
        >
          {renderPanel(activeTab)}
        </div>
        {slide && (
          <div
            key={`out-${slide.from}`}
            aria-hidden="true"
            inert
            className={`pointer-events-none col-start-1 row-start-1 min-w-0 ${
              slide.dir === 1
                ? 'animate-chat-panel-out-left'
                : 'animate-chat-panel-out-right'
            }`}
          >
            {renderPanel(slide.from)}
          </div>
        )}
      </div>
    </div>
  );
}
