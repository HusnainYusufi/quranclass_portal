import 'server-only';
import { getLocale } from 'next-intl/server';
import { cache } from 'react';
import { redirect } from '@/i18n/navigation';
import { listChildren } from '@/lib/api/me';
import { homeFor, requireViewer, type Viewer } from '@/lib/auth/viewer';
import { ONBOARDING_PATH } from '@/lib/auth/roles';

/** Signed in and onboarded; any customer or staff role. */
export async function requireMember(): Promise<Viewer> {
  const viewer = await requireViewer();
  if (!viewer.me.onboarded) {
    return redirect({ href: ONBOARDING_PATH, locale: await getLocale() });
  }
  return viewer;
}

export function isLearner(viewer: Viewer): boolean {
  return viewer.roles.includes('student') || viewer.roles.includes('parent');
}

/** Students and parents only: everyone else goes to their own home. */
export async function requireLearner(): Promise<Viewer> {
  const viewer = await requireMember();
  if (!isLearner(viewer)) return redirect({ href: homeFor(viewer), locale: await getLocale() });
  return viewer;
}

/** Where the learner's "Overview" link goes. */
export function learnerHome(viewer: Viewer): '/app/student' | '/app/parent' {
  return viewer.roles.includes('student') ? '/app/student' : '/app/parent';
}

export interface LearnerOption {
  id: string;
  name: string;
  /** The signed-in student's own learner profile. */
  self: boolean;
}

/**
 * The learners this viewer may see progress for: a parent's children, and a
 * student's own learner profile (`/me.studentProfileId`).
 */
export const learnerOptions = cache(async (viewer: Viewer): Promise<LearnerOption[]> => {
  const options: LearnerOption[] = [];
  if (viewer.roles.includes('parent')) {
    const children = await listChildren().catch(() => []);
    for (const child of children) {
      options.push({ id: child.studentId, name: child.fullName, self: false });
    }
  }
  if (viewer.me.studentProfileId) {
    options.unshift({ id: viewer.me.studentProfileId, name: viewer.me.fullName, self: true });
  }
  return options;
});
