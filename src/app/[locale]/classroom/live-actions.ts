'use server';

import { z } from 'zod';
import { getClassLesson, type ClassLesson, type TicketRef } from '@/lib/api/classes';
import {
  createNetworkTest,
  disputeClass,
  endClass,
  getReadingPosition,
  listChat,
  recordJoinAttempt,
  sendChat,
  sendPresence,
  setReadingPosition,
} from '@/lib/api/classroom-live';
import {
  CHAT_MAX_LENGTH,
  DISPUTE_REASONS,
  EARLY_END_REASONS,
  MAX_MUSHAF_PAGE,
  type ChatMessage,
  type NetworkTestGrant,
  type ReadingPosition,
} from '@/lib/api/classroom-live-shared';
import type { ActionResult } from '@/lib/api/errors';
import { runAction } from '@/lib/api/run-action';

const sessionId = z.uuid();
const withSession = z.object({ sessionId });

/** GET /classes/:id/lesson: the learner reloads it when the Ustad changes it in class. */
export async function getLessonAction(input: unknown): Promise<ActionResult<ClassLesson>> {
  return runAction(withSession, input, ({ sessionId: id }) => getClassLesson(id));
}

/** POST /classes/:id/end (Ustad): closes the room for everyone. */
export async function endClassAction(
  input: unknown,
): Promise<ActionResult<{ status: string; finalized: boolean }>> {
  return runAction(
    z.object({
      sessionId,
      reason: z.enum(EARLY_END_REASONS).optional(),
      note: z.string().trim().min(1).max(500).optional(),
    }),
    input,
    ({ sessionId: id, ...body }) => endClass(id, body),
  );
}

export async function getReadingPositionAction(
  input: unknown,
): Promise<ActionResult<{ position: ReadingPosition | null }>> {
  return runAction(withSession, input, ({ sessionId: id }) => getReadingPosition(id));
}

/** PUT /classes/:id/reading-position (Ustad): reaches the learner through the room. */
export async function setReadingPositionAction(
  input: unknown,
): Promise<ActionResult<ReadingPosition>> {
  return runAction(
    z.object({
      sessionId,
      surahNumber: z.int().min(1).max(114).nullable(),
      ayah: z.int().min(1).max(286).nullable(),
      page: z.int().min(1).max(MAX_MUSHAF_PAGE).nullable(),
      juz: z.int().min(1).max(30).nullable(),
    }),
    input,
    ({ sessionId: id, ...position }) => setReadingPosition(id, position),
  );
}

export async function listChatAction(input: unknown): Promise<ActionResult<ChatMessage[]>> {
  return runAction(withSession, input, ({ sessionId: id }) => listChat(id));
}

export async function sendChatAction(input: unknown): Promise<ActionResult<ChatMessage>> {
  return runAction(
    z.object({
      sessionId,
      clientId: z.string().trim().min(8).max(64),
      body: z.string().trim().min(1).max(CHAT_MAX_LENGTH),
    }),
    input,
    ({ sessionId: id, ...body }) => sendChat(id, body),
  );
}

/** The classroom heartbeat (every 30 seconds while connected). */
export async function presenceAction(input: unknown): Promise<ActionResult<{ accepted: boolean }>> {
  return runAction(
    z.object({ sessionId, participantSid: z.string().trim().min(2).max(64) }),
    input,
    ({ sessionId: id, participantSid }) => sendPresence(id, participantSid),
  );
}

/** Join time and path, for the classes report. */
export async function joinAttemptAction(
  input: unknown,
): Promise<ActionResult<{ accepted: boolean }>> {
  return runAction(
    z.object({
      sessionId,
      outcome: z.enum(['CONNECTED', 'FAILED']),
      joinMs: z.int().min(0).max(600_000).optional(),
      errorCode: z.string().trim().max(80).optional(),
      candidateType: z.enum(['host', 'srflx', 'prflx', 'relay']).optional(),
      protocol: z.enum(['udp', 'tcp', 'tls']).optional(),
      networkVerdict: z.enum(['good', 'fair', 'weak', 'failed']).optional(),
      attemptedAt: z.iso.datetime(),
    }),
    input,
    ({ sessionId: id, ...attempt }) => recordJoinAttempt(id, attempt),
  );
}

/** A token for the pre-join network check's private test room. */
export async function networkTestAction(input: unknown): Promise<ActionResult<NetworkTestGrant>> {
  return runAction(withSession, input, ({ sessionId: id }) => createNetworkTest(id));
}

/** POST /classes/:id/dispute: the outcome goes to staff review. */
export async function disputeClassAction(input: unknown): Promise<ActionResult<TicketRef>> {
  return runAction(
    z.object({
      sessionId,
      reason: z.enum(DISPUTE_REASONS),
      details: z.string().trim().min(10).max(4000),
      idempotencyKey: z.uuid(),
    }),
    input,
    ({ sessionId: id, idempotencyKey, ...body }) => disputeClass(id, body, idempotencyKey),
    { refreshPage: true },
  );
}
