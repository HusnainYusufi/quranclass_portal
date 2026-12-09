import 'server-only';
import { apiRequest } from './client';
import type {
  AdminAccountAction,
  AdminUserDetail,
  AdminUserUpdate,
  ClosureCheck,
  ConsentOverview,
  FamilyView,
} from './account-shared';

/** Support actions on student, parent and child accounts (backend `accounts` module, PRD §20). */

const auth = 'required' as const;
const path = (id: string) => `/admin/users/${encodeURIComponent(id)}`;

export function getAdminUser(id: string): Promise<AdminUserDetail> {
  return apiRequest<AdminUserDetail>(path(id), { auth });
}

export function updateAdminUser(id: string, input: AdminUserUpdate): Promise<AdminUserDetail> {
  return apiRequest<AdminUserDetail>(path(id), { method: 'PATCH', body: input, auth });
}

export function changeAccountStatus(
  id: string,
  action: AdminAccountAction,
  reason: string,
): Promise<AdminUserDetail> {
  return apiRequest<AdminUserDetail>(`${path(id)}/${action}`, {
    method: 'POST',
    body: { reason },
    auth,
  });
}

export function getUserFamily(id: string): Promise<FamilyView> {
  return apiRequest<FamilyView>(`${path(id)}/family`, { auth });
}

export function getUserConsents(id: string): Promise<ConsentOverview> {
  return apiRequest<ConsentOverview>(`${path(id)}/consents`, { auth });
}

export function getUserClosureCheck(id: string): Promise<ClosureCheck> {
  return apiRequest<ClosureCheck>(`${path(id)}/closure`, { auth });
}
