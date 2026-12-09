import 'server-only';
import { apiSend } from './bookings';
import { apiRequest } from './client';
import type {
  ChatMessage,
  EarlyEndReason,
  DisputeReason,
  JoinAttempt,
  NetworkTestGrant,
  ReadingPosition,
  ReadingPositionInput,
} from './classroom-live-shared';
import type { ObserverToken, TicketRef } from './classes';

/**
 * Live classroom calls (backend `classes` module, PRD §10–§12): end the
 * class, the shared reading position, chat, presence, join telemetry, the
 * network check and disputes.
 */

const auth = 'required' as const;

/** POST /classes/:id/end (Ustad). A reason is required before the scheduled end. */
export function endClass(
  id: string,
  input: { reason?: EarlyEndReason; note?: string },
): Promise<{ status: string; finalized: boolean }> {
  return apiRequest(`/classes/${id}/end`, { method: 'POST', body: input, auth });
}

export function getReadingPosition(id: string): Promise<{ position: ReadingPosition | null }> {
  return apiRequest(`/classes/${id}/reading-position`, { auth });
}

/** PUT /classes/:id/reading-position (Ustad): sent to the room as it is saved. */
export function setReadingPosition(
  id: string,
  input: ReadingPositionInput,
): Promise<ReadingPosition> {
  return apiRequest(`/classes/${id}/reading-position`, { method: 'PUT', body: input, auth });
}

export async function listChat(id: string): Promise<ChatMessage[]> {
  const page = await apiRequest<{ items: ChatMessage[] }>(`/classes/${id}/chat`, { auth });
  return page.items;
}

/** POST /classes/:id/chat: stored, then delivered to the room. `clientId` makes retries safe. */
export function sendChat(
  id: string,
  input: { clientId: string; body: string },
): Promise<ChatMessage> {
  return apiRequest(`/classes/${id}/chat`, { method: 'POST', body: input, auth });
}

/** The classroom's heartbeat, so attendance survives a lost webhook. */
export function sendPresence(id: string, participantSid: string): Promise<{ accepted: boolean }> {
  return apiRequest(`/classes/${id}/presence`, {
    method: 'POST',
    body: { participantSid },
    auth,
    timeoutMs: 5_000,
  });
}

export function recordJoinAttempt(id: string, input: JoinAttempt): Promise<{ accepted: boolean }> {
  return apiRequest(`/classes/${id}/join-attempts`, {
    method: 'POST',
    body: input,
    auth,
    timeoutMs: 5_000,
  });
}

/** A short-lived token for a private test room; it never counts as attendance. */
export function createNetworkTest(id: string): Promise<NetworkTestGrant> {
  return apiRequest(`/classes/${id}/network-test`, { method: 'POST', auth });
}

export function disputeClass(
  id: string,
  input: { reason: DisputeReason; details: string },
  idempotencyKey: string,
): Promise<TicketRef> {
  return apiSend<TicketRef>(`/classes/${id}/dispute`, {
    body: input,
    headers: { 'Idempotency-Key': idempotencyKey },
  });
}

// ── Staff ───────────────────────────────────────────────────────────────────

/** GET /admin/classes/:id/chat (classes.monitor): the stored chat log. */
export async function getClassChatLog(id: string): Promise<ChatMessage[]> {
  const page = await apiRequest<{ items: ChatMessage[] }>(`/admin/classes/${id}/chat`, { auth });
  return page.items;
}

/** POST /admin/monitoring/:logId/token: a fresh observer token for an open observation. */
export function refreshObserverToken(logId: string): Promise<ObserverToken> {
  return apiRequest(`/admin/monitoring/${logId}/token`, { method: 'POST', auth });
}
