import 'server-only';
import { apiRequest } from './client';
import type { Page } from './types';

/** Staff accounts, roles, permissions and people search (backend `identity` module, PRD §26). */

export const ACCOUNT_STATUSES = ['ACTIVE', 'SUSPENDED', 'DEACTIVATED'] as const;
export type AccountStatus = (typeof ACCOUNT_STATUSES)[number];

export const PEOPLE_TYPES = ['STUDENT', 'PARENT', 'USTAD_APPLICANT', 'CHILD', 'STAFF'] as const;
export type PeopleType = (typeof PEOPLE_TYPES)[number];

export interface RoleRef {
  key: string;
  name: string;
  kind: 'CUSTOMER' | 'STAFF';
}

export interface StaffMember {
  id: string;
  email: string | null;
  fullName: string;
  status: AccountStatus;
  roles: RoleRef[];
  /** True once linked to a Keycloak login. */
  hasLogin: boolean;
  createdAt: string;
}

export interface InviteResult extends StaffMember {
  /** False when Keycloak could not send the setup email; resend it. */
  setupEmailSent: boolean;
}

export interface Role {
  key: string;
  name: string;
  description: string | null;
  kind: 'CUSTOMER' | 'STAFF';
  isSystem: boolean;
  /** super_admin holds every permission implicitly and lists none. */
  permissions: string[];
  userCount: number;
}

export interface PermissionInfo {
  key: string;
  description: string;
}

export interface AdminUser {
  id: string;
  fullName: string;
  email: string | null;
  phone: string | null;
  phoneVerified: boolean;
  accountType: PeopleType | null;
  status: AccountStatus;
  roles: string[];
  onboarded: boolean;
  createdAt: string;
}

const auth = 'required' as const;

export function listStaff(query: {
  q?: string;
  cursor?: string;
  limit?: number;
}): Promise<Page<StaffMember>> {
  return apiRequest<Page<StaffMember>>('/admin/staff', { query, auth });
}

export function getStaffMember(id: string): Promise<StaffMember> {
  return apiRequest<StaffMember>(`/admin/staff/${id}`, { auth });
}

export function inviteStaff(input: {
  email: string;
  fullName: string;
  roles: string[];
}): Promise<InviteResult> {
  return apiRequest<InviteResult>('/admin/staff/invite', { method: 'POST', body: input, auth });
}

export function resendInvite(id: string): Promise<{ setupEmailSent: boolean }> {
  return apiRequest(`/admin/staff/${id}/resend-invite`, { method: 'POST', auth });
}

export function setStaffRoles(id: string, roles: string[]): Promise<StaffMember> {
  return apiRequest<StaffMember>(`/admin/staff/${id}/roles`, {
    method: 'PUT',
    body: { roles },
    auth,
  });
}

export function setStaffStatus(
  id: string,
  action: 'disable' | 'enable',
  reason: string,
): Promise<StaffMember> {
  return apiRequest<StaffMember>(`/admin/staff/${id}/${action}`, {
    method: 'POST',
    body: { reason },
    auth,
  });
}

export function listRoles(): Promise<Role[]> {
  return apiRequest<Role[]>('/admin/roles', { auth });
}

export function createRole(input: {
  key: string;
  name: string;
  description?: string;
  permissions: string[];
}): Promise<Role> {
  return apiRequest<Role>('/admin/roles', { method: 'POST', body: input, auth });
}

export function setRolePermissions(key: string, permissions: string[]): Promise<Role> {
  return apiRequest<Role>(`/admin/roles/${key}/permissions`, {
    method: 'PUT',
    body: { permissions },
    auth,
  });
}

export function listPermissions(): Promise<PermissionInfo[]> {
  return apiRequest<PermissionInfo[]>('/admin/permissions', { auth });
}

/** People across the platform: students, parents, applicants, children and staff. */
export function searchUsers(query: {
  q?: string;
  accountType?: PeopleType;
  status?: AccountStatus;
  cursor?: string;
  limit?: number;
}): Promise<Page<AdminUser>> {
  return apiRequest<Page<AdminUser>>('/admin/users', { query, auth });
}
