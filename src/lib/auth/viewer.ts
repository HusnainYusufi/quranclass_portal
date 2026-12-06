import 'server-only';
import { getLocale } from 'next-intl/server';
import { cache } from 'react';
import { redirect } from '@/i18n/navigation';
import { ApiProblemError } from '@/lib/api/errors';
import { getMe } from '@/lib/api/me';
import type { Me } from '@/lib/api/types';
import { hasPermission, type Permission } from './permissions';
import {
  canAccessArea,
  homePathFor,
  isStaff,
  ONBOARDING_PATH,
  SIGN_IN_PATH,
  toRoles,
  type AppArea,
  type Role,
} from './roles';
import { getAuth } from './session';

/** The signed-in user as the API knows them: profile, roles and permissions. */
export interface Viewer {
  me: Me;
  roles: Role[];
  isStaff: boolean;
  can(permission: Permission): boolean;
}

function toViewer(me: Me): Viewer {
  const roles = toRoles(me.roles);
  return {
    me,
    roles,
    isStaff: isStaff(roles),
    can: (permission) => hasPermission({ roles, permissions: me.permissions }, permission),
  };
}

type ViewerResult = { kind: 'signed-out' } | { kind: 'rejected' } | { kind: 'ok'; viewer: Viewer };

/**
 * Loads the viewer once per request. `rejected` means there is a session but
 * the API refused its token (401): the user must sign in again. Network and
 * server failures throw, so the nearest error boundary shows them.
 */
const loadViewer = cache(async (): Promise<ViewerResult> => {
  const auth = await getAuth();
  if (!auth) return { kind: 'signed-out' };
  try {
    return { kind: 'ok', viewer: toViewer(await getMe()) };
  } catch (error) {
    if (error instanceof ApiProblemError && error.status === 401) return { kind: 'rejected' };
    throw error;
  }
});

/** The viewer, or null when signed out or the session was rejected. */
export async function getViewer(): Promise<Viewer | null> {
  const result = await loadViewer();
  return result.kind === 'ok' ? result.viewer : null;
}

async function goTo(href: string): Promise<never> {
  return redirect({ href, locale: await getLocale() });
}

/**
 * Requires a signed-in user known to the API. A rejected session goes to
 * sign-in with an error, which stops the automatic Keycloak redirect, so a
 * misconfigured API cannot cause a redirect loop.
 */
export async function requireViewer(): Promise<Viewer> {
  const result = await loadViewer();
  if (result.kind === 'ok') return result.viewer;
  if (result.kind === 'rejected') return goTo(`${SIGN_IN_PATH}?error=SessionRejected`);
  return goTo(SIGN_IN_PATH);
}

/** Server-side guard for an app area. The proxy only checks for a session; this is the real check. */
export async function requireArea(area: AppArea): Promise<Viewer> {
  const viewer = await requireViewer();
  const subject = { roles: viewer.roles, accountType: viewer.me.accountType };
  if (!viewer.me.onboarded) return goTo(ONBOARDING_PATH);
  if (!canAccessArea(subject, area)) {
    return goTo(homePathFor({ ...subject, onboarded: viewer.me.onboarded }));
  }
  return viewer;
}

export function homeFor(viewer: Viewer): string {
  return homePathFor({
    roles: viewer.roles,
    accountType: viewer.me.accountType,
    onboarded: viewer.me.onboarded,
  });
}
