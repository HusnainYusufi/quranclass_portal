'use server';

import { z } from 'zod';
import {
  endObservation,
  escalateObservation,
  observeClass,
  saveMonitoringNotes,
  terminateClass,
  type MonitoringLog,
  type ObserverToken,
  type TicketRef,
} from '@/lib/api/classes';
import type { ActionResult } from '@/lib/api/errors';
import { runAction } from '@/lib/api/run-action';

const id = z.uuid();

/**
 * POST /admin/classes/:id/observe. The API writes the monitoring log and the
 * audit row with the reason before it issues the hidden, listen-only token.
 */
export async function observeAction(input: unknown): Promise<ActionResult<ObserverToken>> {
  return runAction(
    z.object({ sessionId: id, reason: z.string().trim().min(10).max(1000) }),
    input,
    ({ sessionId, reason }) => observeClass(sessionId, reason),
  );
}

export async function saveNotesAction(input: unknown): Promise<ActionResult<MonitoringLog>> {
  return runAction(
    z.object({ logId: id, notes: z.string().trim().min(1).max(4000) }),
    input,
    ({ logId, notes }) => saveMonitoringNotes(logId, notes),
  );
}

export async function endObservationAction(input: unknown): Promise<ActionResult<MonitoringLog>> {
  return runAction(
    z.object({ logId: id, evaluation: z.int().min(1).max(5).optional() }),
    input,
    ({ logId, evaluation }) => endObservation(logId, evaluation),
  );
}

/** Opens an urgent, staff-only child-safety ticket about the observed class. */
export async function escalateAction(input: unknown): Promise<ActionResult<TicketRef>> {
  return runAction(
    z.object({ logId: id, summary: z.string().trim().min(10).max(4000) }),
    input,
    ({ logId, summary }) => escalateObservation(logId, summary),
  );
}

/** Emergency end (classes.terminate): closes the room; the class goes to review. */
export async function terminateAction(input: unknown): Promise<ActionResult<undefined>> {
  return runAction(
    z.object({ sessionId: id, reason: z.string().trim().min(10).max(1000) }),
    input,
    async ({ sessionId, reason }) => {
      await terminateClass(sessionId, reason);
      return undefined;
    },
  );
}
