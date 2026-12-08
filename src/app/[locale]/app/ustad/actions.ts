'use server';

import { z } from 'zod';
import { assessmentFieldsSchema } from '@/components/classroom/schemas';
import {
  acceptReschedule,
  cancelReschedule,
  declineReschedule,
  proposeReschedule,
  saveAssessmentDraft,
  submitAssessment,
  type Assessment,
  type Reschedule,
} from '@/lib/api/classes';
import {
  addPayoutAccount,
  cancelWithdrawal,
  makeDefaultPayoutAccount,
  requestWithdrawal,
  type OwnPayoutAccount,
  type Payout,
} from '@/lib/api/earnings';
import type { ActionResult } from '@/lib/api/errors';
import { runAction } from '@/lib/api/run-action';
import {
  acceptRequest,
  createOwnException,
  declineRequest,
  deleteOwnException,
  EXCEPTION_KINDS,
  proposeRates,
  putOwnAvailability,
  withdrawRateProposal,
  type Availability,
  type AvailabilityException,
  type BookingRequest,
  type RateProposal,
} from '@/lib/api/teaching';

const id = z.uuid();
const refresh = { refreshPage: true } as const;

// ── Booking requests ────────────────────────────────────────────────────────

export async function acceptRequestAction(input: unknown): Promise<ActionResult<BookingRequest>> {
  return runAction(
    z.object({ requestId: id }),
    input,
    ({ requestId }) => acceptRequest(requestId),
    refresh,
  );
}

export async function declineRequestAction(input: unknown): Promise<ActionResult<BookingRequest>> {
  return runAction(
    z.object({ requestId: id, reason: z.string().trim().min(3).max(1000) }),
    input,
    ({ requestId, reason }) => declineRequest(requestId, reason),
    refresh,
  );
}

// ── Availability ────────────────────────────────────────────────────────────

const windowSchema = z
  .object({
    weekday: z.int().min(1).max(7),
    startMinute: z.int().min(0).max(1439),
    endMinute: z.int().min(1).max(1440),
  })
  .refine((w) => w.endMinute > w.startMinute);

export async function saveAvailabilityAction(input: unknown): Promise<ActionResult<Availability>> {
  return runAction(
    z.object({
      timezone: z.string().min(1).max(64).optional(),
      windows: z.array(windowSchema).max(70),
    }),
    input,
    (body) => putOwnAvailability(body),
    refresh,
  );
}

export async function addExceptionAction(
  input: unknown,
): Promise<ActionResult<AvailabilityException>> {
  return runAction(
    z
      .object({
        kind: z.enum(EXCEPTION_KINDS),
        startsAt: z.iso.datetime({ offset: true }),
        endsAt: z.iso.datetime({ offset: true }),
        reason: z.string().trim().max(500).optional(),
        /** Add it even though booked classes fall inside; those learners are told. */
        acknowledgeConflicts: z.boolean().optional(),
      })
      .refine((e) => new Date(e.endsAt) > new Date(e.startsAt)),
    input,
    ({ reason, ...rest }) => createOwnException(reason ? { ...rest, reason } : rest),
    refresh,
  );
}

export async function removeExceptionAction(input: unknown): Promise<ActionResult<undefined>> {
  return runAction(
    z.object({ exceptionId: id }),
    input,
    async ({ exceptionId }) => {
      await deleteOwnException(exceptionId);
      return undefined;
    },
    refresh,
  );
}

// ── Reschedules ─────────────────────────────────────────────────────────────

export async function proposeRescheduleAction(input: unknown): Promise<ActionResult<Reschedule>> {
  return runAction(
    z.object({
      sessionId: id,
      proposedStartsAt: z.iso.datetime({ offset: true }),
      reason: z.string().trim().max(500).optional(),
    }),
    input,
    ({ sessionId, proposedStartsAt, reason }) =>
      proposeReschedule(sessionId, reason ? { proposedStartsAt, reason } : { proposedStartsAt }),
    refresh,
  );
}

export async function answerRescheduleAction(input: unknown): Promise<ActionResult<Reschedule>> {
  return runAction(
    z.object({
      requestId: id,
      answer: z.enum(['accept', 'decline', 'cancel']),
      reason: z.string().trim().max(500).optional(),
    }),
    input,
    ({ requestId, answer, reason }) =>
      answer === 'accept'
        ? acceptReschedule(requestId)
        : answer === 'decline'
          ? declineReschedule(requestId, reason)
          : cancelReschedule(requestId),
    refresh,
  );
}

// ── Assessments ─────────────────────────────────────────────────────────────

const assessmentInput = assessmentFieldsSchema.extend({ sessionId: id });

/** PUT /classes/:id/assessment: a draft, saved as the Ustad works. */
export async function saveAssessmentAction(input: unknown): Promise<ActionResult<Assessment>> {
  return runAction(assessmentInput, input, ({ sessionId, ...fields }) =>
    saveAssessmentDraft(sessionId, fields),
  );
}

/** POST /classes/:id/assessment: final once the class is completed or interrupted. */
export async function submitAssessmentAction(input: unknown): Promise<ActionResult<Assessment>> {
  return runAction(
    assessmentInput,
    input,
    ({ sessionId, ...fields }) => submitAssessment(sessionId, fields),
    refresh,
  );
}

// ── Earnings ────────────────────────────────────────────────────────────────

/**
 * POST /withdrawals. The key comes from the client, made once per attempt, so
 * a retried submit (double tap, flaky network) can never pay out twice.
 */
export async function withdrawAction(input: unknown): Promise<ActionResult<Payout>> {
  return runAction(
    z.object({
      payoutAccountId: id,
      amountMinor: z.int().positive(),
      idempotencyKey: z.string().min(8).max(128),
    }),
    input,
    ({ idempotencyKey, ...body }) => requestWithdrawal(body, idempotencyKey),
    refresh,
  );
}

export async function cancelWithdrawalAction(input: unknown): Promise<ActionResult<Payout>> {
  return runAction(
    z.object({ payoutId: id }),
    input,
    ({ payoutId }) => cancelWithdrawal(payoutId),
    refresh,
  );
}

// ── Payout accounts ─────────────────────────────────────────────────────────

/** POST /me/payout-accounts: added, never edited; a bank name is needed for bank transfers. */
export async function addPayoutAccountAction(
  input: unknown,
): Promise<ActionResult<OwnPayoutAccount>> {
  return runAction(
    z
      .object({
        method: z.enum(['BANK_TRANSFER', 'JAZZCASH', 'EASYPAISA']),
        accountTitle: z.string().trim().min(2).max(120),
        accountNumber: z
          .string()
          .trim()
          .transform((value) => value.replace(/[\s-]/g, '').toUpperCase())
          .pipe(z.string().regex(/^[A-Z0-9+]{6,34}$/)),
        bankName: z.string().trim().min(2).max(120).optional(),
        makeDefault: z.boolean().optional(),
      })
      .refine((body) => body.method !== 'BANK_TRANSFER' || body.bankName !== undefined),
    input,
    (body) => addPayoutAccount(body),
    refresh,
  );
}

export async function makeDefaultPayoutAccountAction(
  input: unknown,
): Promise<ActionResult<OwnPayoutAccount>> {
  return runAction(
    z.object({ accountId: id }),
    input,
    ({ accountId }) => makeDefaultPayoutAccount(accountId),
    refresh,
  );
}

// ── Rates ───────────────────────────────────────────────────────────────────

const rate = z.int().positive().max(100_000_000).nullable();

export async function proposeRatesAction(input: unknown): Promise<ActionResult<RateProposal>> {
  return runAction(
    z
      .object({
        hourlyRateMinor: rate,
        monthlyRateMinor: rate,
        note: z.string().trim().max(1000).optional(),
      })
      .refine((body) => body.hourlyRateMinor !== null || body.monthlyRateMinor !== null),
    input,
    ({ note, ...rates }) => proposeRates(note ? { ...rates, note } : rates),
    refresh,
  );
}

export async function withdrawRatesAction(input: unknown): Promise<ActionResult<RateProposal>> {
  return runAction(
    z.object({ proposalId: id }),
    input,
    ({ proposalId }) => withdrawRateProposal(proposalId),
    refresh,
  );
}
