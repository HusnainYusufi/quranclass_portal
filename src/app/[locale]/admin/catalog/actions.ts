'use server';

import { z } from 'zod';
import { setSetting } from '@/lib/api/admin';
import { BOOKING_TYPES } from '@/lib/api/admin-bookings';
import {
  COMMISSION_SCOPES,
  createCommissionRule,
  createCoupon,
  createHoliday,
  createPackage,
  createPaymentAccount,
  deleteHoliday,
  listTeacherDirectory,
  updateCommissionRule,
  updateCoupon,
  updatePackage,
  updatePaymentAccount,
} from '@/lib/api/admin-catalog';
import { PAYMENT_METHODS } from '@/lib/api/admin-finance';
import type { ActionResult } from '@/lib/api/errors';
import { runAction } from '@/lib/api/run-action';
import { TEACHER_RANKS } from '@/lib/api/types';

const id = z.uuid();

/** The discriminator is for this module only; the API does not accept it. */
function withoutMode<T extends { mode: string }>(body: T): Omit<T, 'mode'> {
  const copy: Partial<T> = { ...body };
  delete copy.mode;
  return copy as Omit<T, 'mode'>;
}
const bp = z.int().min(0).max(10_000);
const optionalText = (max: number) => z.string().trim().max(max).optional();
const isoDate = z.iso.date();
const instant = z.iso.datetime({ offset: true });

const packageFields = z.object({
  name: z.string().trim().min(1).max(120),
  nameUr: z.string().trim().max(120).nullable(),
  description: z.string().trim().max(1000).nullable(),
  descriptionUr: z.string().trim().max(1000).nullable(),
  sessionsPerWeek: z.int().min(0).max(7),
  durationMinutes: z.int().min(10).max(180),
  sessionCount: z.int().min(1).max(60),
  fixedPriceMinor: z.int().min(0).max(100_000_000).nullable(),
  active: z.boolean(),
  sortOrder: z.int().min(0).max(1000),
});

/** POST /admin/packages or PATCH /admin/packages/:id. Key and type never change. */
export async function savePackageAction(input: unknown): Promise<ActionResult<null>> {
  return runAction(
    z.discriminatedUnion('mode', [
      packageFields.extend({
        mode: z.literal('create'),
        key: z
          .string()
          .trim()
          .regex(/^[a-z0-9][a-z0-9-]{1,60}$/),
        type: z.enum(BOOKING_TYPES),
      }),
      packageFields.extend({ mode: z.literal('update'), packageId: id }),
    ]),
    input,
    async (body) => {
      if (body.mode === 'create') {
        await createPackage(withoutMode(body));
      } else {
        const { packageId, ...rest } = withoutMode(body);
        await updatePackage(packageId, rest);
      }
      return null;
    },
    { refreshPage: true, tags: ['catalog'] },
  );
}

/** POST /admin/holidays (dates in Pakistan time). */
export async function createHolidayAction(input: unknown): Promise<ActionResult<null>> {
  return runAction(
    z.object({
      name: z.string().trim().min(2).max(120),
      nameUr: z.string().trim().min(1).max(120).optional(),
      startsOn: isoDate,
      endsOn: isoDate,
      /** Add it even though booked classes fall on these dates; everyone affected is told. */
      acknowledgeConflicts: z.boolean().optional(),
    }),
    input,
    async (body) => {
      await createHoliday(body);
      return null;
    },
    { refreshPage: true, tags: ['catalog'] },
  );
}

export async function deleteHolidayAction(input: unknown): Promise<ActionResult<null>> {
  return runAction(
    z.object({ holidayId: id }),
    input,
    async ({ holidayId }) => {
      await deleteHoliday(holidayId);
      return null;
    },
    { refreshPage: true, tags: ['catalog'] },
  );
}

/** PUT /admin/settings/finance.commissionBasisPoints (needs settings.manage). */
export async function setDefaultCommissionAction(input: unknown): Promise<ActionResult<null>> {
  return runAction(
    z.object({ basisPoints: bp }),
    input,
    async ({ basisPoints }) => {
      await setSetting('finance.commissionBasisPoints', basisPoints);
      return null;
    },
    { refreshPage: true, tags: ['catalog'] },
  );
}

/** POST /admin/commission/rules: the API checks which target fields each scope needs. */
export async function createRuleAction(input: unknown): Promise<ActionResult<null>> {
  return runAction(
    z.object({
      scope: z.enum(COMMISSION_SCOPES),
      teacherId: id.optional(),
      packageId: id.optional(),
      rank: z.enum(TEACHER_RANKS).optional(),
      basisPoints: bp,
      note: optionalText(500),
    }),
    input,
    async (body) => {
      await createCommissionRule(body);
      return null;
    },
    { refreshPage: true, tags: ['catalog'] },
  );
}

export async function updateRuleAction(input: unknown): Promise<ActionResult<null>> {
  return runAction(
    z.object({ ruleId: id, basisPoints: bp, note: optionalText(500) }),
    input,
    async ({ ruleId, ...body }) => {
      await updateCommissionRule(ruleId, body);
      return null;
    },
    { refreshPage: true, tags: ['catalog'] },
  );
}

const accountFields = z.object({
  method: z.enum(PAYMENT_METHODS),
  title: z.string().trim().min(1).max(120),
  accountName: z.string().trim().min(1).max(120),
  accountNumber: z.string().trim().min(1).max(64),
  iban: z.string().trim().min(1).max(34).optional(),
  bankName: z.string().trim().min(1).max(120).optional(),
  /** An empty string clears the instructions on update. */
  instructions: optionalText(2000),
  instructionsUr: optionalText(2000),
  active: z.boolean(),
  sortOrder: z.int().min(0).max(1000),
});

/** POST /admin/payment-accounts or PATCH /admin/payment-accounts/:id. */
export async function saveAccountAction(input: unknown): Promise<ActionResult<null>> {
  return runAction(
    z.discriminatedUnion('mode', [
      accountFields.extend({ mode: z.literal('create') }),
      accountFields.extend({
        mode: z.literal('update'),
        accountId: id,
        /** `null` clears the field. */
        iban: z.string().trim().min(1).max(34).nullable(),
        bankName: z.string().trim().min(1).max(120).nullable(),
      }),
    ]),
    input,
    async (body) => {
      if (body.mode === 'create') {
        await createPaymentAccount(withoutMode(body));
      } else {
        const { accountId, ...rest } = withoutMode(body);
        await updatePaymentAccount(accountId, rest);
      }
      return null;
    },
    { refreshPage: true, tags: ['catalog'] },
  );
}

const couponLimits = {
  description: optionalText(500),
  maxRedemptions: z.int().min(1).max(1_000_000).nullable(),
  perUserLimit: z.int().min(1).max(100),
  validFrom: instant.nullable(),
  validUntil: instant.nullable(),
  active: z.boolean(),
};

const couponCode = z
  .string()
  .trim()
  .toUpperCase()
  .regex(/^[A-Z0-9-]{3,32}$/);
const bookingTypes = z.array(z.enum(BOOKING_TYPES)).max(5);

/** POST /admin/coupons or PATCH /admin/coupons/:id (code and discount never change). */
export async function saveCouponAction(input: unknown): Promise<ActionResult<null>> {
  return runAction(
    z.discriminatedUnion('mode', [
      z.object({
        mode: z.literal('create'),
        code: couponCode,
        kind: z.literal('PERCENT'),
        percentBasisPoints: z.int().min(1).max(10_000),
        bookingTypes,
        ...couponLimits,
      }),
      z.object({
        mode: z.literal('create-fixed'),
        code: couponCode,
        amountMinor: z.int().min(1).max(1_000_000_000),
        bookingTypes,
        ...couponLimits,
      }),
      z.object({ mode: z.literal('update'), couponId: id, ...couponLimits }),
    ]),
    input,
    async (body) => {
      if (body.mode === 'create') {
        await createCoupon(withoutMode(body));
      } else if (body.mode === 'create-fixed') {
        await createCoupon({ ...withoutMode(body), kind: 'FIXED' });
      } else {
        const { couponId, ...rest } = withoutMode(body);
        await updateCoupon(couponId, rest);
      }
      return null;
    },
    { refreshPage: true, tags: ['catalog'] },
  );
}

export interface TeacherOption {
  id: string;
  displayName: string;
  status: string;
}

/** Ustad search for pickers (GET /admin/teacher-directory). Under 2 characters lists the first page. */
export async function searchTeachersAction(input: unknown): Promise<ActionResult<TeacherOption[]>> {
  return runAction(z.object({ q: z.string().trim().max(100) }), input, async ({ q }) => {
    const page = await listTeacherDirectory({ ...(q.length >= 2 ? { q } : {}), limit: 20 });
    return page.items.map(({ id: teacherId, displayName, status }) => ({
      id: teacherId,
      displayName,
      status,
    }));
  });
}

/** Turns a package, payment account, coupon or commission rule on or off. */
export async function toggleActiveAction(input: unknown): Promise<ActionResult<null>> {
  return runAction(
    z.object({
      kind: z.enum(['package', 'account', 'coupon', 'rule']),
      id,
      active: z.boolean(),
    }),
    input,
    async ({ kind, id: targetId, active }) => {
      if (kind === 'package') await updatePackage(targetId, { active });
      else if (kind === 'account') await updatePaymentAccount(targetId, { active });
      else if (kind === 'coupon') await updateCoupon(targetId, { active });
      else await updateCommissionRule(targetId, { active });
      return null;
    },
    { refreshPage: true, tags: ['catalog'] },
  );
}
