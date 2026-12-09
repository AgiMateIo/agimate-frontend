import {
  AgentLlmPurpose,
  LlmProviderModelResponse,
  LlmProviderResponse,
  LlmPurposePriority,
} from '@/types';
import type { CapabilityFilter } from './modelRegistry';

// A purpose is both the identity of an agent's model binding and a key of a
// provider's `purposePriority` map, so the vocabulary lives here rather than
// under components/agents. All labels below are `LlmProviders` message keys.

// Row order in the agent's models table — the two text purposes first (the
// conversation, then the platform's housekeeping over it), the media tools after.
export const LLM_PURPOSES: readonly AgentLlmPurpose[] = ['CHAT', 'ROUTINE', 'IMAGE', 'VISION', 'AUDIO_IN', 'AUDIO_OUT'];

// Purposes the purpose editors expose — the provider-level priority lists and
// the platform's own chains. The backend stores audio lists happily, but no
// speech-to-text/text-to-speech tool exists yet, so a list there would configure
// nothing — keep it out of the UI until one does.
export const PROVIDER_PURPOSES: readonly AgentLlmPurpose[] = ['CHAT', 'ROUTINE', 'VISION', 'IMAGE'];

// The backend's cap on one purpose's chain — POST past it answers 409.
export const MAX_PURPOSE_CHAIN = 5;

// The text purposes — the conversation and the platform's housekeeping over
// it — read as the norm; the media tools are what stands out in a list.
export function isTextPurpose(purpose: string): boolean {
  return purpose === 'CHAT' || purpose === 'ROUTINE';
}

export const purposeLabelKey = {
  CHAT: 'purposeChat',
  ROUTINE: 'purposeRoutine',
  IMAGE: 'purposeImage',
  VISION: 'purposeVision',
  AUDIO_IN: 'purposeAudioIn',
  AUDIO_OUT: 'purposeAudioOut',
} as const satisfies Record<AgentLlmPurpose, string>;

// What each purpose needs of its model. Media purposes are `hard`: a model whose
// metadata says it cannot do the job is folded away in the picker (still
// reachable, since provider listings are often incomplete). CHAT is soft: tool
// support is desirable, and a text model without it still holds a conversation.
// ROUTINE asks for nothing checkable — any text model will do, and the point is
// that it is a cheap one, which no metadata here says.
// The backend never applies this filter itself — it is a drafting aid for a
// choice the human confirms.
export const purposeRequirement: Record<AgentLlmPurpose, { filter: CapabilityFilter; hard: boolean }> = {
  CHAT: { filter: { input: [], output: [], params: ['tools'] }, hard: false },
  ROUTINE: { filter: { input: [], output: [], params: [] }, hard: false },
  IMAGE: { filter: { input: [], output: ['image'], params: [] }, hard: true },
  VISION: { filter: { input: ['image'], output: [], params: [] }, hard: true },
  AUDIO_IN: { filter: { input: ['audio'], output: [], params: [] }, hard: true },
  AUDIO_OUT: { filter: { input: [], output: ['audio'], params: [] }, hard: true },
};

// Sentence stating the requirement — the picker's mismatch warning and the
// model field's hint (free text has no metadata to check against).
export const purposeRequirementLabelKey = {
  CHAT: 'requirementChat',
  ROUTINE: 'requirementRoutine',
  IMAGE: 'requirementImage',
  VISION: 'requirementVision',
  AUDIO_IN: 'requirementAudioIn',
  AUDIO_OUT: 'requirementAudioOut',
} as const satisfies Record<AgentLlmPurpose, string>;

// 'unset' — the key is absent: this provider offers nothing for the purpose, and
//           a BYOK agent moves on to the next chat provider's list.
// 'off'   — an empty list: deliberately switched off, the chain stops here.
// 'list'  — a priority order of models.
export type PurposeState = 'unset' | 'off' | 'list';

export function purposeState(priority: LlmPurposePriority | null | undefined, purpose: AgentLlmPurpose): PurposeState {
  const models = priority?.[purpose];
  if (!models) return 'unset';
  return models.length === 0 ? 'off' : 'list';
}

// Purpose lists seeded from the provider catalog are unverified: they ship with
// the installation and can lag behind what the gateway actually lists. Once the
// registry has been fetched, these are the entries the backend would skip — a
// model it never listed, or one it has dropped. Returns [] while the registry is
// empty, since then there is nothing to compare against yet.
export function unusableSeededModels(
  priority: LlmPurposePriority | null | undefined,
  models: LlmProviderModelResponse[]
): { purpose: string; model: string }[] {
  if (models.length === 0) return [];
  const usable = new Set(models.filter((m) => m.status === 'AVAILABLE').map((m) => m.model));
  return Object.entries(priority ?? {}).flatMap(([purpose, list]) =>
    (list ?? [])
      .filter((model) => !usable.has(model))
      .map((model) => ({ purpose, model }))
  );
}

// The model the provider would try first for a purpose — what the UI shows when
// there is room for one name only. null when the purpose is unset or switched off.
export function firstPurposeModel(provider: LlmProviderResponse, purpose: AgentLlmPurpose): string | null {
  return provider.purposePriority?.[purpose]?.[0] ?? null;
}

// A purpose the backend added before this list learnt it — shown by its code
// rather than crashing the row. The agent's table iterates `LLM_PURPOSES` and
// never meets one; lists read off a provider's `purposePriority` can.
export function isKnownPurpose(purpose: string): purpose is AgentLlmPurpose {
  // hasOwnProperty, not `in`: `constructor` and friends live on the prototype
  // and would make the label lookup return a function.
  return Object.prototype.hasOwnProperty.call(purposeLabelKey, purpose);
}
