import type { Role } from '@/lib/api/admin-staff';
import type { RoleOption } from './role-checklist';

/** Staff roles shaped for the pickers, marking those the viewer may not grant. */
export function toRoleOptions(roles: Role[], held: string[] | null): RoleOption[] {
  return roles
    .filter((role) => role.kind === 'STAFF')
    .map((role) => {
      const superAdmin = role.key === 'super_admin';
      return {
        key: role.key,
        name: role.name,
        description: role.description,
        permissionCount: role.permissions.length,
        superAdmin,
        grantable:
          held === null || (!superAdmin && role.permissions.every((key) => held.includes(key))),
      };
    });
}

/** The permissions a viewer may grant: null means all (super admin). */
export function heldPermissions(viewer: {
  roles: readonly string[];
  me: { permissions: string[] };
}): string[] | null {
  return viewer.roles.includes('super_admin') ? null : viewer.me.permissions;
}
