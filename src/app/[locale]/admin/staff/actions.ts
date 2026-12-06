'use server';

import { z } from 'zod';
import {
  createRole,
  inviteStaff,
  resendInvite,
  setRolePermissions,
  setStaffRoles,
  setStaffStatus,
} from '@/lib/api/admin-staff';
import type { ActionResult } from '@/lib/api/errors';
import { runAction } from '@/lib/api/run-action';

const roleKey = z.string().regex(/^[a-z][a-z0-9_]{2,40}$/);
const permissionKey = z.string().min(3).max(80);

/** Invites a staff member. Keycloak sends the setup email; the result says if it did. */
export async function inviteStaffAction(
  input: unknown,
): Promise<ActionResult<{ id: string; setupEmailSent: boolean }>> {
  return runAction(
    z.object({
      email: z.email().max(254),
      fullName: z.string().trim().min(2).max(120),
      roles: z.array(roleKey).min(1).max(10),
    }),
    input,
    async (body) => {
      const result = await inviteStaff(body);
      return { id: result.id, setupEmailSent: result.setupEmailSent };
    },
    { refreshPage: true },
  );
}

export async function resendInviteAction(
  input: unknown,
): Promise<ActionResult<{ setupEmailSent: boolean }>> {
  return runAction(z.object({ id: z.uuid() }), input, ({ id }) => resendInvite(id));
}

export async function setStaffRolesAction(input: unknown): Promise<ActionResult<undefined>> {
  return runAction(
    z.object({ id: z.uuid(), roles: z.array(roleKey).max(10) }),
    input,
    async ({ id, roles }) => {
      await setStaffRoles(id, roles);
      return undefined;
    },
    { refreshPage: true },
  );
}

/** Disable (suspend) or re-enable a staff account. The reason is audited. */
export async function setStaffStatusAction(input: unknown): Promise<ActionResult<undefined>> {
  return runAction(
    z.object({
      id: z.uuid(),
      action: z.enum(['disable', 'enable']),
      reason: z.string().trim().min(3).max(500),
    }),
    input,
    async ({ id, action, reason }) => {
      await setStaffStatus(id, action, reason);
      return undefined;
    },
    { refreshPage: true },
  );
}

export async function createRoleAction(input: unknown): Promise<ActionResult<{ key: string }>> {
  return runAction(
    z.object({
      key: roleKey,
      name: z.string().trim().min(2).max(80),
      description: z.string().trim().max(300).optional(),
      permissions: z.array(permissionKey).max(100),
    }),
    input,
    async ({ description, ...body }) => {
      const role = await createRole({ ...body, ...(description ? { description } : {}) });
      return { key: role.key };
    },
    { refreshPage: true },
  );
}

export async function setRolePermissionsAction(input: unknown): Promise<ActionResult<undefined>> {
  return runAction(
    z.object({ key: roleKey, permissions: z.array(permissionKey).max(100) }),
    input,
    async ({ key, permissions }) => {
      await setRolePermissions(key, permissions);
      return undefined;
    },
    { refreshPage: true },
  );
}
