'use client';

import { getAgentAvatarUrl } from '@/utils/avatar';

// The top of a new-chat screen: who the agent is. The greeting is the agent's
// own introduction, drawn as a card, never as a bubble in the thread.
export function ChatIntro({ agentName, greeting }: { agentName: string; greeting: string | null }) {
  return (
    <div className="flex flex-col items-center gap-4 pb-1 pt-2 sm:pb-2 sm:pt-4">
      <img src={getAgentAvatarUrl(agentName)} alt="" className="h-12 w-12 rounded-xl" />
      {greeting && (
        <p className="max-w-xl whitespace-pre-wrap break-words text-center text-sm text-foreground">
          {greeting}
        </p>
      )}
    </div>
  );
}
