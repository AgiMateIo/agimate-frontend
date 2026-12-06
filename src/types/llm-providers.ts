// LLM provider and agent LLM binding types

export type LlmProviderType = 'OPENAI' | 'ANTHROPIC' | 'GEMINI' | 'OPENAI_COMPATIBLE';

// How image *generation* is requested from this provider. Providers disagree here
// and `providerType` cannot tell them apart — OpenRouter and Polza are both
// OPENAI_COMPATIBLE — so the choice is the user's, not something we can derive.
//   CHAT_MODALITIES — chat/completions carrying image modalities (OpenRouter and
//                     proxies that pass it through). The backend default.
//   MEDIA_ENDPOINT  — a dedicated media endpoint (Polza, api.polza.ai).
// Getting it wrong is expensive, not just broken: a media-endpoint provider asked
// the chat way answers with a server error or — worse — an empty result that was
// still billed. Hence a visible field rather than a guess.
// Applies to generation only; VISION (image recognition) is identical everywhere.
export type LlmMediaTransport = 'CHAT_MODALITIES' | 'MEDIA_ENDPOINT';

// Extra request parameters merged into every chat/completions call (aggregator
// extensions like OpenRouter `provider` routing). Backend deep-merges provider-level
// ⊕ model-level (model wins, arrays replaced whole). Max 16 KB serialized; never
// a place for secrets — the value reaches workers in plain text.
export type LlmExtraBody = Record<string, unknown>;

// AVAILABLE — present in the provider's latest model listing.
// UNAVAILABLE — dropped from the listing (or never listed). Still bindable and
// still saveable (listings are incomplete often enough), but no longer harmless:
// inside a provider's purpose list such a model is skipped in favour of the next
// one, and as an agent's explicit binding it makes the call fail rather than be
// silently substituted. UI warns, never blocks.
export type LlmProviderModelStatus = 'AVAILABLE' | 'UNAVAILABLE';

// A row of the provider's model registry (null fields are omitted in JSON).
export interface LlmProviderModelResponse {
  id: string;
  // The model identifier at the provider — the key used when binding an agent.
  model: string;
  displayName?: string | null;
  // Context window in tokens, when the provider reports it (OpenRouter/Polza do).
  contextWindow?: number | null;
  // Response token ceiling, when the provider reports it.
  maxOutputTokens?: number | null;
  // Capability fields come from the provider verbatim (mixed case, open set) —
  // compare case-insensitively and render as-is. null = unknown, NOT "can't".
  // e.g. ["text", "image"] — "image" means the model accepts images (vision).
  inputModalities?: string[] | null;
  // e.g. ["text", "image"] — what the model produces (image = gen_image-capable).
  outputModalities?: string[] | null;
  // e.g. ["tools", "reasoning", "response_format", "temperature", ...]
  supportedParameters?: string[] | null;
  extraBody?: LlmExtraBody | null;
  status: LlmProviderModelStatus;
  // null = the provider never listed this model (row created by hand via extra-body upsert).
  firstSeenAt?: string | null;
  lastSeenAt?: string | null;
}

// Per-purpose ordered allow-list of models — the provider-level answer to "which
// model serves this purpose". Keys are uppercase `AgentLlmPurpose` values;
// a lowercase or unknown key is rejected with 400 while parsing the body.
//
// Three states, three meanings:
//   key absent   — the purpose is not configured at this provider; a BYOK agent
//                  moves on to the next chat provider's list (the platform is
//                  never a fallback in BYOK);
//   []           — the purpose is switched off deliberately; the chain stops here;
//   [a, b, …]    — priority order: the first model the registry does not mark
//                  UNAVAILABLE wins.
// It is an allow-list, not a UI preset: a model that is not in it is never used.
export type LlmPurposePriority = Partial<Record<AgentLlmPurpose, string[]>>;

export interface LlmProviderResponse {
  id: string;
  name: string;
  providerType: LlmProviderType;
  baseUrl: string | null;
  // null = never set — the backend treats it as CHAT_MODALITIES. Providers created
  // before the field existed answer null, which is "as it was", not a misconfiguration.
  mediaTransport: LlmMediaTransport | null;
  // null = nothing configured for any purpose. Platform providers always answer
  // null: their assignments live in `platform_llms` (see PlatformLlmEntryResponse)
  // and PATCH refuses this field on a platform row with a 400.
  purposePriority: LlmPurposePriority | null;
  apiKeyMask: string;
  modelsRefreshedAt: string | null;
  extraBody: LlmExtraBody | null;
  enabled: boolean;
  // true for the system-owned platform providers (visible to ADMIN only). There
  // can be several — one per vendor, each with its own key and quotas — and
  // their names are ordinary, unique among the platform rows. A platform row can
  // be deleted only while no platform assignment references it.
  platform: boolean;
  createdAt: string;
}

// GET /llm-providers/catalog/ — known gateways with ready-made values for the
// create form. Pre-fill only: the catalog takes no part in how a provider works,
// and later catalog changes never touch a provider that was already created.
// Server-sorted and server-filtered — render in the order received; entries
// disabled on this installation never arrive. An empty list is legal (no
// recommendations here), not an error: the form then opens blank, as before.
export interface LlmProviderCatalogEntry {
  // Record key (`openrouter`, `polza`) — the React key of the choice list.
  code: string;
  // Gateway name, for the choice screen only: `name` in the request is always
  // the user's (it must be unique within their account).
  name: string;
  // One sentence about the provider, in the installation's language.
  description?: string | null;
  providerType: LlmProviderType;
  // For OPENAI_COMPATIBLE this is the value the user cannot know by heart, and
  // creation without it is a 400.
  baseUrl?: string | null;
  // null = the default (CHAT_MODALITIES). A value, not a blank — do not render
  // it as "unfilled" or flag it.
  mediaTransport?: LlmMediaTransport | null;
  // Models to start with. Unverified: shipped with the installation, so it can
  // lag behind the provider's listing — reconcile against the registry after
  // refresh-models rather than trusting it.
  purposePriority?: LlmPurposePriority | null;
  // Page where the user gets the key.
  apiKeyUrl?: string | null;
}

export interface CreateLlmProviderRequest {
  name: string;
  providerType: LlmProviderType;
  baseUrl?: string | null;
  // Omitted = let the backend default to CHAT_MODALITIES.
  mediaTransport?: LlmMediaTransport;
  purposePriority?: LlmPurposePriority;
  apiKey: string;
  enabled?: boolean;
  extraBody?: LlmExtraBody;
}

export interface UpdateLlmProviderRequest {
  name?: string;
  // Absent/null = the type is kept. Validated together with the resulting
  // `baseUrl`: switching to OPENAI_COMPATIBLE while neither this request nor
  // the stored row carries one answers 400, so the edit form checks the pair
  // before sending.
  providerType?: LlmProviderType | null;
  baseUrl?: string | null;
  // Same partial semantics as the rest: absent = keep, present = overwrite.
  mediaTransport?: LlmMediaTransport;
  // Replaces the whole map — keys are not merged. Absent = keep, {} = clear.
  // Editing one purpose still means sending every other purpose back untouched.
  // Not accepted for a platform row (400): platform assignments are their own
  // resource, PUT/DELETE /manage/admin/platform-llms/{purpose}.
  purposePriority?: LlmPurposePriority;
  apiKey?: string;
  enabled?: boolean;
  // Partial semantics: absent/null = keep, {} = clear.
  extraBody?: LlmExtraBody | null;
}

// Create a system-owned platform provider (ADMIN only). `name` is required and
// unique among the platform rows (a duplicate answers 409); it is no longer
// forced to "platform". The row is created disabled; enable it via PATCH once
// its free-tier quotas are set. Purpose assignments are not created here — they
// live in `platform_llms` (PUT /manage/admin/platform-llms/{purpose}).
export interface CreatePlatformLlmProviderRequest {
  name: string;
  providerType: LlmProviderType;
  baseUrl?: string | null;
  apiKey: string;
}

// Refresh is an upsert: listed models become AVAILABLE, missing ones flip to
// UNAVAILABLE (never deleted). Returns the full registry.
export interface RefreshModelsResponse {
  models: LlmProviderModelResponse[];
  refreshedAt: string;
}

// PUT /llm-providers/{id}/models/extra-body — `model` travels in the body
// (model ids contain "/"). Upserts a registry row if the model was never listed.
export interface UpdateModelExtraBodyRequest {
  model: string;
  // null clears the per-model override (the row remains).
  extraBody: LlmExtraBody | null;
}

// Which way an agent's models are chosen. The two chains never mix:
//   PLATFORM — only the platform's purpose chains run; the agent's own bindings
//              stay stored but inactive (they can be deleted, not edited).
//   BYOK     — only the agent's own bindings and the purpose lists of its chat
//              providers; the platform is never substituted for any purpose.
// A brand-new agent is always PLATFORM; switching is an explicit request
// (PUT /agents/{agentId}/llm-source) because it changes who pays.
export type AgentLlmSource = 'PLATFORM' | 'BYOK';

// USER — a real `agent_llms` row.
// PLATFORM — an effective link of a platform chain. Synthesized from
// `platform_llms` (not persisted on the agent), not addressable
// (`llmProviderId` is null), so it must not be edited or deleted.
export type AgentLlmBindingSource = 'USER' | 'PLATFORM';

// CHAT — the agent's main conversation model; ROUTINE — the platform's own
// housekeeping over the agent's conversations (compressing a long one into a
// summary, naming it), where a cheap fast model beats a clever one; the rest are
// tool models for the media connector (image generation / vision /
// speech-to-text / text-to-speech).
// A purpose holds an ordered chain of up to five bindings: the server takes the
// first one it can use (provider enabled, model still listed, quota left, the
// model serves the purpose's modality) and reports no reason for skipping —
// order of attempts is all the UI can honestly show. The purpose travels in the
// PUT/DELETE path (uppercase — lowercase gives 400); a position inside it is
// `priority`, assigned by the server from the order it was given.
// Resolution follows `llmSource`:
//   PLATFORM — the platform's chain for the purpose;
//   BYOK     — the agent's own chain → `purposePriority` lists of the providers
//              carrying its CHAT bindings. Nothing found = the tool call fails,
//              and the user reads the reason verbatim in the chat.
// ROUTINE is the exception: it never fails — with nothing bound it takes a model
// of the CHAT provider and, failing that, the chat model itself.
// AUDIO_IN/AUDIO_OUT are accepted and stored everywhere, but no speech tools
// exist yet — bindings on them do nothing so far.
export type AgentLlmPurpose = 'CHAT' | 'ROUTINE' | 'IMAGE' | 'VISION' | 'AUDIO_IN' | 'AUDIO_OUT';

export interface AgentLlmResponse {
  model: string;
  purpose: AgentLlmPurpose;
  // Position in the purpose's chain, 0 = first attempt. Always a number now:
  // platform links are numbered like the agent's own.
  priority: number;
  // null for a PLATFORM row — the provider is system-owned and the id cannot be
  // sent to any agent-binding endpoint.
  llmProviderId: string | null;
  llmProviderName: string;
  providerType: LlmProviderType;
  source: AgentLlmBindingSource;
  // Whether this row takes part in resolution. PLATFORM rows are always active;
  // a BYOK agent's rows are always active; a PLATFORM agent's own rows are
  // inactive — kept so they can be deleted.
  active: boolean;
}

// One link of a chain in a PUT body — the position is its array index.
export interface AgentLlmBindingRequest {
  llmProviderId: string;
  model: string;
}

export interface CreateAgentLlmRequest {
  llmProviderId: string;
  model: string;
  // Omitted → CHAT. Appends to the end of the purpose's chain (priority = max + 1).
  // 409 when the chain is full (five links), this provider + model pair is
  // already in it, or a concurrent request took the position.
  purpose?: AgentLlmPurpose;
}

// Replaces the whole chain of one purpose, in the order given — the index is the
// priority. [] is equivalent to DELETE. There is no single-link update: editing
// one link sends every other one back untouched.
export interface UpdateAgentLlmRequest {
  bindings: AgentLlmBindingRequest[];
}

// --- Token usage & quotas ---

// Two sliding windows, both always ending "now". Points only: a point is a
// cent, and tokens are informational spend, never a limit.
export type LlmUsageWindowKind = 'FIVE_HOURS' | 'WEEK';

// One of the provider's quotas covering this window; `remaining` is a decimal.
// The cap is soft — `points` may exceed it by one call, so never clamp spend.
export interface LlmUsageQuota {
  limitAmount: number;
  remaining: number;
}

export interface LlmUsageWindow {
  window: LlmUsageWindowKind;
  // Start of the window in UTC.
  windowStart: string;
  // Points spent in the window (a point is a cent); tokens are informational.
  points: number;
  tokens: number;
  requests: number;
  // Empty when no quota is set for this window — show usage, no progress bar.
  quotas: LlmUsageQuota[];
}

export interface LlmUsageResponse {
  // null for platform providers (system-owned, not addressable). Several
  // platform rows can be present — one per enabled platform provider — so
  // `providerName` is what tells them apart; never assume a single one.
  llmProviderId: string | null;
  providerName: string;
  source: AgentLlmBindingSource;
  windows: LlmUsageWindow[];
}

// --- Platform purpose chains (ADMIN) ---

// GET /manage/admin/platform-llms/ — one link of a platform chain, flat. The
// server orders purposes by the enum and links within a purpose by `priority`.
export interface PlatformLlmEntryResponse {
  llmProviderId: string;
  providerName: string;
  providerType: LlmProviderType;
  purpose: AgentLlmPurpose;
  priority: number;
  model: string;
}

// PUT /manage/admin/platform-llms/{purpose} — replaces that purpose's chain in
// the order given; `[]` is the same as DELETE. Links must belong to platform
// providers; the server assigns `priority` from the array index.
export interface PlatformLlmBindingsRequest {
  bindings: AgentLlmBindingRequest[];
}

// --- Admin usage quotas (ADMIN) ---

// A quota covers exactly one scope: a platform provider as a whole, an LLM
// purpose, or a single tool. BYOK providers carry none.
export type UsageQuotaResource = 'LLM' | 'TOOL';

export type UsageQuotaWindow = 'FIVE_HOURS' | 'WEEK';

// GET /manage/admin/usage-quota/ — one row per cap; exactly one scope is set.
export interface UsageQuotaResponse {
  id: string;
  providerId: string | null;
  resource: UsageQuotaResource | null;
  modelPurpose: AgentLlmPurpose | null;
  connectorCode: string | null;
  toolName: string | null;
  window: UsageQuotaWindow;
  limitAmount: number;
}

// POST /manage/admin/usage-quota/ — `providerId` alone, or `resource` with the
// fields it needs; a mixed or incomplete scope is a 400.
export interface CreateUsageQuotaRequest {
  providerId?: string | null;
  resource?: UsageQuotaResource | null;
  modelPurpose?: AgentLlmPurpose | null;
  connectorCode?: string | null;
  toolName?: string | null;
  window: UsageQuotaWindow;
  limitAmount: number;
}

// PATCH /manage/admin/usage-quota/{quotaId} — only the limit moves; scope and
// window are the row's identity (delete and recreate to change them).
export interface UpdateUsageQuotaRequest {
  limitAmount: number;
}

// --- Admin LLM: model prices (ADMIN) ---

// Where a price came from: set in the admin area, reported by the provider, a
// curated snapshot, configuration fallbacks, or nowhere (value 0).
export type ModelPriceSource = 'MANUAL' | 'PROVIDER' | 'SEED' | 'FALLBACK' | 'NONE';

// Prices are points (US cents) per million tokens; `callPoints` is per call.
// `value` is always present — `source: NONE` means nobody set it, not “free”.
export interface ModelPrice {
  value: number;
  source: ModelPriceSource;
}

// GET /manage/admin/llm/models/ and /providers/{id}/models/
export interface ModelPriceResponse {
  id: string;
  providerId: string;
  providerName: string;
  model: string;
  displayName: string | null;
  status: LlmProviderModelStatus;
  inputPointsPerMtok: ModelPrice;
  outputPointsPerMtok: ModelPrice;
  cacheReadPointsPerMtok: ModelPrice;
  cacheWritePointsPerMtok: ModelPrice;
  callPoints: ModelPrice;
  manual: boolean;
  // The registry fields travel with the price row, so the admin picker filters
  // on capabilities without a second request. Same semantics: provider-verbatim,
  // null = unknown.
  contextWindow: number | null;
  maxOutputTokens: number | null;
  inputModalities: string[] | null;
  outputModalities: string[] | null;
  supportedParameters: string[] | null;
}

// PUT /providers/{providerId}/models/{rowId} — the whole set is replaced:
// null inherits, 0 makes the class free. An empty set is a 400, so every key
// travels on every write.
export interface UpdateModelPricesRequest {
  inputPointsPerMtok: number | null;
  outputPointsPerMtok: number | null;
  cacheReadPointsPerMtok: number | null;
  cacheWritePointsPerMtok: number | null;
  callPoints: number | null;
}

// --- Admin LLM: purpose quotas (ADMIN) ---

// Purpose limits are points only, over the same two sliding windows.
export type LlmQuotaWindowKind = UsageQuotaWindow;

// GET /manage/admin/llm/purposes/{purpose}/quotas/ — one row per window.
export interface PurposeQuotaResponse {
  id: string;
  providerId: string | null;
  resource: string;
  modelPurpose: AgentLlmPurpose;
  connectorCode: string | null;
  toolName: string | null;
  window: LlmQuotaWindowKind;
  limitAmount: number;
}

// A PUT names just the window. Blank or 0 means the window has no limit.
export interface PurposeQuotaInput {
  window: LlmQuotaWindowKind;
  limitAmount: number;
}

// PUT replaces the whole set: sent rows are created or updated, absent ones are
// deleted; a duplicate window is a 400 and a limit below 1 is a 400.
export interface UpdatePurposeQuotasRequest {
  quotas: PurposeQuotaInput[];
}

// --- Admin LLM: model fallbacks (ADMIN) ---

// GET /manage/admin/llm/default-models/ — a fallback row for models the provider
// says nothing about. `manual` rows survive the shipped snapshot; `seeded` ones
// can be reset to it.
export interface ModelDefaultResponse {
  id: string;
  model: string;
  displayName: string | null;
  contextWindow: number | null;
  maxOutputTokens: number | null;
  inputModalities: string[] | null;
  outputModalities: string[] | null;
  supportedParameters: string[] | null;
  // null = the price is not set on this row.
  inputPointsPerMtok: number | null;
  outputPointsPerMtok: number | null;
  cacheReadPointsPerMtok: number | null;
  cacheWritePointsPerMtok: number | null;
  callPoints: number | null;
  manual: boolean;
  seeded: boolean;
}

export interface CreateModelDefaultRequest {
  model: string;
  displayName?: string | null;
  contextWindow?: number | null;
  maxOutputTokens?: number | null;
  inputModalities?: string[] | null;
  outputModalities?: string[] | null;
  supportedParameters?: string[] | null;
  // null = no price recorded for that class.
  inputPointsPerMtok: number | null;
  outputPointsPerMtok: number | null;
  cacheReadPointsPerMtok: number | null;
  cacheWritePointsPerMtok: number | null;
  callPoints: number | null;
}

// PUT /default-models/{rowId} — every field except `model`, which is immutable.
export type UpdateModelDefaultRequest = Omit<CreateModelDefaultRequest, 'model'>;

// --- Admin LLM: tool prices (ADMIN) ---

// SEED — from the shipped price file; MANUAL — set in the admin. A missing row
// (null) means free, and an edit always makes the row MANUAL.
export type ToolPriceOrigin = 'SEED' | 'MANUAL';

// A raw `tool_tariffs` row: the price table's own listing, joined to connector
// tools by `(connectorCode, toolName)`. A row whose tool left the build is an orphan.
export interface ToolPointsRow {
  connectorCode: string;
  toolName: string;
  pointsPerCall: number | null;
  priceOrigin: ToolPriceOrigin | null;
}

export interface UpdateToolPointsRequest {
  pointsPerCall: number;
}
