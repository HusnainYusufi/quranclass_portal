import 'server-only';
import { unstable_rethrow } from 'next/navigation';
import { getAuth } from '@/lib/auth/session';
import { serverEnv } from '@/lib/env';
import { apiRequest } from './client';
import { ApiProblemError, ApiUnavailableError, NotSignedInError } from './errors';
import type { Page, PayoutMethod, Problem } from './types';

/**
 * The Ustad's earnings, withdrawals and payout accounts. Shapes mirror the
 * backend finance contracts (`src/modules/finance/finance.contracts.ts`).
 */

const auth = 'required' as const;

export const EARNING_STATUSES = [
  'PENDING',
  'AVAILABLE',
  'IN_PAYOUT',
  'PAID',
  'ON_HOLD',
  'REVERSED',
] as const;
export type EarningStatus = (typeof EARNING_STATUSES)[number];
export type PayoutStatus = 'REQUESTED' | 'APPROVED' | 'PAID' | 'REJECTED' | 'CANCELLED';

export interface EarningsSummary {
  currency: string;
  pendingMinor: number;
  availableMinor: number;
  inPayoutMinor: number;
  paidMinor: number;
  /** Smallest withdrawal allowed (finance.minPayoutMinor). */
  minPayoutMinor: number;
  /** When the next pending earning becomes available, if any. */
  nextAvailableAt: string | null;
  /** One withdrawal per settlement cycle (finance.settlementCycle). */
  settlementCycle: 'WEEKLY' | 'MONTHLY';
  currentCycleKey: string;
  nextCycleStartsAt: string;
  /** True when a withdrawal was already requested in the current cycle. */
  withdrawalThisCycle: boolean;
}

export interface Earning {
  id: string;
  /** SESSION for a delivered class; ADJUSTMENT for an approved clawback (negative) or credit. */
  kind: 'SESSION' | 'ADJUSTMENT';
  sessionId: string | null;
  bookingId: string | null;
  adjustmentId: string | null;
  grossMinor: number;
  commissionBasisPoints: number;
  commissionMinor: number;
  netMinor: number;
  currency: string;
  status: EarningStatus;
  availableAt: string;
  payoutId: string | null;
  createdAt: string;
}

export interface PayoutAccount {
  id: string;
  method: PayoutMethod | string;
  accountTitle: string;
  accountLast4: string;
  bankName: string | null;
  isDefault?: boolean;
}

export interface Payout {
  id: string;
  teacherId: string;
  amountMinor: number;
  currency: string;
  status: PayoutStatus;
  earningsCount: number;
  payoutAccount: PayoutAccount | null;
  rejectionReason: string | null;
  decidedAt: string | null;
  paidAt: string | null;
  reference: string | null;
  hasProof: boolean;
  cycleKey: string | null;
  createdAt: string;
}

/** GET /me/earnings/summary */
export function getEarningsSummary(): Promise<EarningsSummary> {
  return apiRequest<EarningsSummary>('/me/earnings/summary', { auth });
}

/** GET /me/earnings: one row per completed class, newest first. */
export function listEarnings(query: {
  status?: EarningStatus;
  cursor?: string;
  limit?: number;
}): Promise<Page<Earning>> {
  return apiRequest<Page<Earning>>('/me/earnings', { auth, query });
}

/** GET /withdrawals */
export function listPayouts(
  query: { cursor?: string; limit?: number } = {},
): Promise<Page<Payout>> {
  return apiRequest<Page<Payout>>('/withdrawals', { auth, query });
}

/**
 * POST /withdrawals. Takes the whole available balance: `amountMinor` must
 * equal the balance the Ustad saw, or the API answers `balance-changed`.
 */
export async function requestWithdrawal(
  input: { payoutAccountId: string; amountMinor: number },
  idempotencyKey: string,
): Promise<Payout> {
  // The shared client sends no custom headers, and this route requires an
  // Idempotency-Key, so a retried click can never pay out twice.
  const session = await getAuth();
  if (!session) throw new NotSignedInError();
  const url = `${serverEnv().API_BASE_URL.replace(/\/+$/, '')}/withdrawals`;
  let response: Response;
  try {
    response = await fetch(url, {
      method: 'POST',
      headers: {
        Accept: 'application/json, application/problem+json',
        'Content-Type': 'application/json',
        Authorization: `Bearer ${session.accessToken}`,
        'Idempotency-Key': idempotencyKey,
      },
      body: JSON.stringify(input),
      cache: 'no-store',
      signal: AbortSignal.timeout(8_000),
    });
  } catch (error) {
    unstable_rethrow(error);
    throw new ApiUnavailableError('API request failed: POST /withdrawals', { cause: error });
  }
  if (!response.ok) {
    let problem: Problem = {
      type: 'about:blank',
      title: response.statusText,
      status: response.status,
    };
    try {
      const body = (await response.json()) as Partial<Problem>;
      if (typeof body.title === 'string') problem = { ...problem, ...body } as Problem;
    } catch {
      // Not JSON: keep the status line.
    }
    throw new ApiProblemError(problem);
  }
  return (await response.json()) as Payout;
}

/** POST /withdrawals/:id/cancel: only while REQUESTED. */
export function cancelWithdrawal(id: string): Promise<Payout> {
  return apiRequest<Payout>(`/withdrawals/${id}/cancel`, { method: 'POST', auth });
}

/** An Ustad's own payout account (GET /me/payout-accounts). Accounts are added, never edited. */
export interface OwnPayoutAccount extends PayoutAccount {
  method: PayoutMethod;
  isDefault: boolean;
  verifiedAt: string | null;
  createdAt: string;
}

/** GET /me/payout-accounts: the default account first. */
export async function listPayoutAccounts(): Promise<OwnPayoutAccount[]> {
  const result = await apiRequest<{ items: OwnPayoutAccount[] }>('/me/payout-accounts', { auth });
  return result.items;
}

/** POST /me/payout-accounts: the first account becomes the default; the Ustad is emailed on each change. */
export function addPayoutAccount(input: {
  method: PayoutMethod;
  accountTitle: string;
  accountNumber: string;
  bankName?: string;
  makeDefault?: boolean;
}): Promise<OwnPayoutAccount> {
  return apiRequest<OwnPayoutAccount>('/me/payout-accounts', { method: 'POST', body: input, auth });
}

/** POST /me/payout-accounts/:id/default */
export function makeDefaultPayoutAccount(id: string): Promise<OwnPayoutAccount> {
  return apiRequest<OwnPayoutAccount>(`/me/payout-accounts/${id}/default`, {
    method: 'POST',
    auth,
  });
}

/** GET /withdrawals/:id/proof: a short-lived link to the transfer proof finance attached. */
export function getOwnPayoutProofUrl(id: string): Promise<{ url: string; expiresAt: string }> {
  return apiRequest(`/withdrawals/${encodeURIComponent(id)}/proof`, { auth });
}

export interface TeacherStatement {
  teacher: { id: string; displayName: string };
  from: string;
  to: string;
  timeZone: string;
  currency: string;
  generatedAt: string;
  earnings: {
    id: string;
    kind: 'SESSION' | 'ADJUSTMENT';
    at: string;
    sessionId: string | null;
    classAt: string | null;
    grossMinor: number;
    commissionMinor: number;
    netMinor: number;
    status: EarningStatus;
  }[];
  payouts: {
    id: string;
    at: string;
    amountMinor: number;
    status: PayoutStatus;
    reference: string | null;
    paidAt: string | null;
  }[];
  totals: {
    grossMinor: number;
    commissionMinor: number;
    netMinor: number;
    adjustmentsMinor: number;
    paidOutMinor: number;
  };
}

/** GET /me/earnings/statement: earnings and payouts for a date range (Asia/Karachi). */
export function getEarningsStatement(query: {
  from?: string;
  to?: string;
}): Promise<TeacherStatement> {
  return apiRequest('/me/earnings/statement', { auth, query });
}
