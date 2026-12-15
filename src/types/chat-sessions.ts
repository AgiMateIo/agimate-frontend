// A conversation with an agent — one resource for every channel it can go
// through: the dashboard's own webchat, a messenger, an IDE. `/manage/sessions`
// is the single listing, history and lifecycle; `connectorCode` says what the
// conversation is carried by (`webchat`, `telegram`, `acp`, …).
//
// Not to be confused with `UserSessionResponse` in `./sessions` — that is a
// sign-in on a device, from another service entirely.

import type { CallToolResult } from './agent-views';

export type ChatDirection = 'USER' | 'AGENT';

// null on USER messages; AGENT messages carry the stream kind.
export type ChatStream = 'progress' | 'answer' | 'error';

// Machine-readable descriptor of an error message (`stream === 'error'`).
// `code` is an open `area.event` vocabulary; `params` is flat strings (ids and
// timestamps), never display text — `text` stays the fallback rendering.
export interface MessageError {
  code: string;
  params: Record<string, string>;
}

// How to render an attachment part.
export type ChatPartType = 'image' | 'video' | 'audio' | 'file';

// An attachment on a message — AGENT answers and USER uploads alike. `fileId`
// is the file layer's `agf_…` id; the row itself lives in `/manage/files/` and
// outlives the message. `url` is a signed, short-lived (~15 min) link — either
// relative to the control context path or an absolute storage URL — so do not
// persist it; re-read history for a fresh one (cache by `fileId` **and
// `version`**, never by the id alone — see below).
// Optimistic USER messages temporarily carry a local `blob:` URL here instead.
export interface ChatPart {
  // What to render, and *not* what the file is: an agent's HTML report, a CSV
  // and a PDF are all `file` here. Anything that depends on the format reads
  // `mime` through `mediaType()` instead — it can arrive with parameters
  // (`text/html; charset=utf-8`) whenever a person uploaded the file.
  type: ChatPartType;
  fileId: string;
  mime: string;
  size: number;
  url: string;
  // Absent on an optimistic part until its echo lands; null wherever a name
  // never existed (a messenger photo). Files an agent writes always have one.
  name?: string | null;
  // Which version of the file this message sent. A file can be rewritten and
  // keeps its `agf_` id, so two messages in one conversation can carry the same
  // `fileId` with different versions — each must show its own, which is why
  // anything cached per attachment is keyed by both. `url` is already signed
  // for this version. Absent only on an optimistic part (a fresh upload's
  // version is the backend's to state); read it as 1.
  version?: number;
}

// Preview of a session's newest message, for a list row. `text` is cut to 160
// characters server-side, and is null on an attachment-only message — render
// "attachment" from `hasAttachments` rather than an empty line.
export interface ChatLastMessage {
  text: string | null;
  direction: ChatDirection;
  hasAttachments: boolean;
  createdAt: string;
}

// One row of GET /manage/sessions/ — and the answer of every other call about a
// session (by id, rename, close, and the webchat start), so a response can go
// straight back into the list.
export interface ChatSessionResponse {
  id: string;
  agentId: string;
  // The channel this conversation arrived through; null for a webchat session
  // and for a connection's channel-less event stream.
  channelId: string | null;
  // What carries the conversation: `webchat`, `telegram`, `acp`, `subagents`, …
  connectorCode: string;
  // The conversation this session works *for*: set on a subagent's session
  // (`connectorCode: 'subagents'`), null on everything a person talks to
  // directly. A subagent is a copy of the agent working on one errand in the
  // background, so its session is a child of the chat the errand came from —
  // never a conversation in its own right, and never a row of a chat list.
  parentSessionId: string | null;
  // Named by the platform as the conversation goes (for agents with the
  // `sessions` skill) and renamed again once it grows long, so it changes with
  // nobody touching it — read it from the live `session.updated` row, not from
  // the moment the list was opened. A rename by the user is final: the platform
  // never touches that title again. Null on a fresh session with no messages.
  title: string | null;
  lastActivityAt: string;
  closedAt: string | null;
  createdAt: string;
  // AGENT messages with stream answer/error past this session's read pointer —
  // `progress` never counts (one reply would read as a dozen), own messages
  // never count. Closing a session marks it read, so a closed row shows 0.
  //
  // Counted off the webchat log alone: outside webchat it is always 0, because
  // the messenger itself owns what is unread there. Never badge such a row.
  unreadCount: number;
  // Null until the session has a message — and outside webchat, always.
  lastMessage: ChatLastMessage | null;
  // An agent run for this session is executing or queued — "working…". Mostly
  // for restoring the state when a screen opens: it goes out live with the
  // answer/error event, and a run stuck in the queue stops counting after 15 min.
  //
  // Unlike the two fields above this one is *not* webchat-only: a subagent's
  // session carries it too, and it is the whole point of its row — the chat
  // stays silent until the last subagent has reported. Messenger rows are still
  // always false. A subagent that died quietly (the router refused, the queue
  // failed, somebody cancelled its run directly) keeps saying true for up to 15
  // minutes; nothing announces that, and the conversation's summary answer only
  // arrives when the user writes again.
  isRunning: boolean;
}

// History item from GET /manage/sessions/{id}/messages/, one shape whatever
// storage answered.
export interface ChatSessionMessageResponse {
  // The row's own id — what the read pointer is addressed by.
  id: string;
  // Delivery key, shared with the live `webchat.message` event and what dedupes
  // against it. **Null outside webchat**: an external channel has no such id, so
  // dedupe those by `id`.
  messageId: string | null;
  direction: ChatDirection;
  stream: ChatStream | null;
  // Null on attachment-only messages.
  text: string | null;
  // Attachments with freshly signed urls; null without files — and null outside
  // webchat, where attachments don't exist in this shape.
  parts: ChatPart[] | null;
  // Ids of the tool calls a TOOL_CALL progress line names; null on other lines.
  // `toolCalls` below is the fast path; fall back to
  // `/manage/sessions/{id}/tool-calls/{toolCallId}` per id only when it is null.
  toolCallIds?: string[] | null;
  // The line's calls as the backend resolved them. null — not resolved (old
  // backend, another line); [] — resolved, no call of this line is in the
  // journal. Can be shorter than `toolCallIds`: join by id, never by index.
  toolCalls?: SessionToolCallDescriptor[] | null;
  // Null/absent on everything but an error message (old backend included).
  error?: MessageError | null;
  createdAt: string;
}

// A call a TOOL_CALL line names, resolved against the agent's current catalog.
// `viewUri: null` means the call has no view; a missing entry means the journal
// did not have the call when the line was read.
export interface SessionToolCallDescriptor {
  toolCallId: string;
  name: string;
  connectionId: string;
  viewUri: string | null;
}

// One tool call of a session message as its inline view sees it. The endpoint
// resolves it against the agent's *current* catalog, so a revoked binding or a
// tool hidden from views answers without `viewUri`.
export interface SessionToolCallResponse {
  toolCallId: string;
  // Connector tool name.
  name: string;
  connectionId: string;
  // Absent when the call has no view.
  viewUri?: string;
  // Absent when there is no view (and possibly on a no-argument call).
  input?: Record<string, unknown>;
  // Absent while the call runs.
  result?: CallToolResult;
}

// Payload of `session.tool_call` on the personal channel: the calls whose
// results landed. Descriptors say which of them have views; null/absent means
// the old backend — resolve `toolCallIds` through the endpoint then.
export interface SessionToolCallPayload {
  sessionId: string;
  toolCallIds: string[];
  toolCalls?: SessionToolCallDescriptor[] | null;
}

// Events of the personal `user:{userId}` channel that carry a session row —
// **the whole row**, exactly as the listing returns it, gathered after the write.
// Applied by replacing the cached row, never by merging fields: the values are
// absolute, so a duplicate (delivery is at-least-once) is harmless. Sent on a
// new title, close, read (the badge drops on every device), a message (the
// agent's answer, or the user's own from another device — never `progress`) and
// `isRunning` flipping either way. Every connector's sessions go out here,
// errands included (`parentSessionId` set) — a screen filters out what it
// doesn't show. Best-effort: a lost one is repaired by the next listing.
export type SessionEventType = 'session.created' | 'session.updated';
