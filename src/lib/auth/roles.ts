/**
 * Roles and the app areas they unlock. Pure functions, safe on the server and
 * in the browser. Roles come from GET /api/v1/me (database-backed, PRD §3,
 * §26), never from the Keycloak token.
 */
import type { AccountType } from '@/lib/api/types';

export const STAFF_ROLES = [
  'super_admin',
  'moderator',
  'finance_manager',
  'teacher_interviewer',
  'support_agent',
  'academic_supervisor',
  'content_manager',
] as const;

export const CUSTOMER_ROLES = ['ustad', 'parent', 'student'] as const;

/** In priority order: the first area a user can open is their home. */
export const ROLES = [...STAFF_ROLES, ...CUSTOMER_ROLES] as const;

export type StaffRole = (typeof STAFF_ROLES)[number];
export type Role = (typeof ROLES)[number];

export type AppArea = 'admin' | 'ustad' | 'parent' | 'student' | 'application';

/** Locale-less paths; the i18n Link and redirect add the locale. */
export const AREA_PATH: Record<AppArea, `/${string}`> = {
  admin: '/admin',
  ustad: '/app/ustad',
  parent: '/app/parent',
  student: '/app/student',
  application: '/app/application',
};

export const ONBOARDING_PATH = '/onboarding';
export const SIGN_IN_PATH = '/signin';

export function isRole(value: string): value is Role {
  return (ROLES as readonly string[]).includes(value);
}

/** Keeps known roles only, in priority order. */
export function toRoles(values: readonly string[]): Role[] {
  return ROLES.filter((role) => values.includes(role));
}

export function isStaff(roles: readonly Role[]): boolean {
  return roles.some((role) => (STAFF_ROLES as readonly string[]).includes(role));
}

export interface AreaSubject {
  roles: readonly Role[];
  accountType: AccountType | null;
}

/** Areas the user may open, in priority order. */
export function areasFor({ roles, accountType }: AreaSubject): AppArea[] {
  const areas: AppArea[] = [];
  if (isStaff(roles)) areas.push('admin');
  if (roles.includes('ustad')) areas.push('ustad');
  else if (accountType === 'USTAD_APPLICANT') areas.push('application');
  if (roles.includes('parent')) areas.push('parent');
  if (roles.includes('student')) areas.push('student');
  return areas;
}

export function canAccessArea(subject: AreaSubject, area: AppArea): boolean {
  return areasFor(subject).includes(area);
}

/** Where a signed-in user lands: their first area, or onboarding. */
export function homePathFor(subject: AreaSubject & { onboarded: boolean }): string {
  if (!subject.onboarded) return ONBOARDING_PATH;
  const [first] = areasFor(subject);
  return first ? AREA_PATH[first] : ONBOARDING_PATH;
}
