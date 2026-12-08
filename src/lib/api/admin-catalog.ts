import 'server-only';
import { apiRequest } from './client';
import type { BookingType } from './admin-bookings';
import type { PaymentMethod } from './admin-finance';
import type { Page, TeacherRank } from './types';

/**
 * Staff catalog API: packages, platform holidays, commission rules, the
 * accounts payers send money to, and coupons. Prices are minor units; rates
 * are basis points (10000 = 100%).
 */

const auth = 'required' as const;

export interface Package {
  id: string;
  key: string;
  name: string;
  nameUr: string | null;
  description: string | null;
  descriptionUr: string | null;
  type: BookingType;
  sessionsPerWeek: number;
  durationMinutes: number;
  sessionCount: number;
  fixedPriceMinor: number | null;
  active: boolean;
  sortOrder: number;
}

export interface PackageInput {
  name: string;
  nameUr?: string | null;
  description?: string | null;
  descriptionUr?: string | null;
  sessionsPerWeek: number;
  durationMinutes: number;
  sessionCount: number;
  fixedPriceMinor?: number | null;
  active: boolean;
  sortOrder: number;
}

export interface Holiday {
  id: string;
  name: string;
  nameUr: string | null;
  startsOn: string;
  endsOn: string;
}

export const COMMISSION_SCOPES = ['TEACHER_PACKAGE', 'TEACHER', 'RANK', 'PACKAGE'] as const;
export type CommissionScope = (typeof COMMISSION_SCOPES)[number];

export interface CommissionRule {
  id: string;
  scope: CommissionScope;
  teacherId: string | null;
  packageId: string | null;
  rank: TeacherRank | 'NOT_QUALIFIED' | null;
  basisPoints: number;
  active: boolean;
  note: string | null;
  createdAt: string;
}

export interface CommissionOverview {
  defaultBasisPoints: number;
  rules: CommissionRule[];
}

export interface PaymentAccount {
  id: string;
  method: PaymentMethod;
  title: string;
  accountName: string;
  accountNumber: string;
  iban: string | null;
  bankName: string | null;
  instructions: string | null;
  instructionsUr: string | null;
  active: boolean;
  sortOrder: number;
}

export interface PaymentAccountInput {
  method: PaymentMethod;
  title: string;
  accountName: string;
  accountNumber: string;
  iban?: string;
  bankName?: string;
  instructions?: string;
  instructionsUr?: string;
  active: boolean;
  sortOrder: number;
}

export type CouponKind = 'PERCENT' | 'FIXED';

export interface Coupon {
  id: string;
  code: string;
  description: string | null;
  kind: CouponKind;
  percentBasisPoints: number | null;
  amountMinor: number | null;
  currency: string;
  bookingTypes: BookingType[];
  maxRedemptions: number | null;
  perUserLimit: number;
  redeemedCount: number;
  validFrom: string | null;
  validUntil: string | null;
  active: boolean;
  createdAt: string;
}

export type CouponInput = {
  code: string;
  description?: string;
  bookingTypes: BookingType[];
  maxRedemptions: number | null;
  perUserLimit: number;
  validFrom: string | null;
  validUntil: string | null;
  active: boolean;
} & ({ kind: 'PERCENT'; percentBasisPoints: number } | { kind: 'FIXED'; amountMinor: number });

// ── Packages ───────────────────────────────────────────────────────────────

export function listAdminPackages(): Promise<Package[]> {
  return apiRequest('/admin/packages', { auth });
}

export function createPackage(
  body: PackageInput & { key: string; type: BookingType },
): Promise<Package> {
  return apiRequest('/admin/packages', { method: 'POST', body, auth });
}

export function updatePackage(id: string, body: Partial<PackageInput>): Promise<Package> {
  return apiRequest(`/admin/packages/${encodeURIComponent(id)}`, { method: 'PATCH', body, auth });
}

// ── Holidays ───────────────────────────────────────────────────────────────

export function listHolidays(from?: string): Promise<Holiday[]> {
  return apiRequest('/admin/holidays', { query: { from }, auth });
}

export function createHoliday(body: {
  name: string;
  nameUr?: string;
  startsOn: string;
  endsOn: string;
  /** Required (true) when booked classes fall on these dates; otherwise the API answers 409. */
  acknowledgeConflicts?: boolean;
}): Promise<Holiday> {
  return apiRequest('/admin/holidays', { method: 'POST', body, auth });
}

export function deleteHoliday(id: string): Promise<void> {
  return apiRequest(`/admin/holidays/${encodeURIComponent(id)}`, { method: 'DELETE', auth });
}

// ── Commission ─────────────────────────────────────────────────────────────

export function getCommission(): Promise<CommissionOverview> {
  return apiRequest('/admin/commission', { auth });
}

export function createCommissionRule(body: {
  scope: CommissionScope;
  teacherId?: string;
  packageId?: string;
  rank?: TeacherRank;
  basisPoints: number;
  note?: string;
}): Promise<CommissionRule> {
  return apiRequest('/admin/commission/rules', { method: 'POST', body, auth });
}

export function updateCommissionRule(
  id: string,
  body: { basisPoints?: number; active?: boolean; note?: string },
): Promise<CommissionRule> {
  return apiRequest(`/admin/commission/rules/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    body,
    auth,
  });
}

// ── Ustad directory ────────────────────────────────────────────────────────

export const TEACHER_DIRECTORY_STATUSES = [
  'PENDING_AGREEMENT',
  'ACTIVE',
  'SUSPENDED',
  'DEACTIVATED',
] as const;
export type TeacherDirectoryStatus = (typeof TEACHER_DIRECTORY_STATUSES)[number];

export interface TeacherDirectoryEntry {
  id: string;
  displayName: string;
  status: TeacherDirectoryStatus;
  rank: TeacherRank | 'NOT_QUALIFIED' | null;
}

/**
 * Every Ustad past the application stage, published or not, for staff pickers.
 * `q` matches the display name and needs at least 2 characters.
 */
export function listTeacherDirectory(query: {
  q?: string;
  status?: TeacherDirectoryStatus;
  cursor?: string;
  limit?: number;
}): Promise<Page<TeacherDirectoryEntry>> {
  return apiRequest('/admin/teacher-directory', { query: { ...query }, auth });
}

/**
 * Display names for the given Ustads. The directory has no id filter, so this
 * pages through it (50 at a time, at most 10 pages) until every id is found.
 */
export async function teacherNames(ids: Iterable<string>): Promise<Map<string, string>> {
  const wanted = new Set(ids);
  const names = new Map<string, string>();
  let cursor: string | undefined;
  for (let page = 0; wanted.size > 0 && page < 10; page += 1) {
    const result = await listTeacherDirectory({ cursor, limit: 50 });
    for (const entry of result.items) {
      if (wanted.delete(entry.id)) names.set(entry.id, entry.displayName);
    }
    if (!result.nextCursor) break;
    cursor = result.nextCursor;
  }
  return names;
}

// ── Payment accounts ───────────────────────────────────────────────────────

export function listAdminPaymentAccounts(): Promise<PaymentAccount[]> {
  return apiRequest('/admin/payment-accounts', { auth });
}

export function createPaymentAccount(body: PaymentAccountInput): Promise<PaymentAccount> {
  return apiRequest('/admin/payment-accounts', { method: 'POST', body, auth });
}

/** On update, `iban: null` and `bankName: null` clear them; empty instructions clear too. */
export type PaymentAccountPatch = Partial<Omit<PaymentAccountInput, 'iban' | 'bankName'>> & {
  iban?: string | null;
  bankName?: string | null;
};

export function updatePaymentAccount(
  id: string,
  body: PaymentAccountPatch,
): Promise<PaymentAccount> {
  return apiRequest(`/admin/payment-accounts/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    body,
    auth,
  });
}

// ── Coupons ────────────────────────────────────────────────────────────────

export function listCoupons(query: { cursor?: string; limit?: number }): Promise<Page<Coupon>> {
  return apiRequest('/admin/coupons', { query: { ...query }, auth });
}

export function createCoupon(body: CouponInput): Promise<Coupon> {
  return apiRequest('/admin/coupons', { method: 'POST', body, auth });
}

export function updateCoupon(
  id: string,
  body: {
    /** An empty string clears it. */
    description?: string;
    maxRedemptions?: number | null;
    perUserLimit?: number;
    validFrom?: string | null;
    validUntil?: string | null;
    active?: boolean;
  },
): Promise<Coupon> {
  return apiRequest(`/admin/coupons/${encodeURIComponent(id)}`, { method: 'PATCH', body, auth });
}
