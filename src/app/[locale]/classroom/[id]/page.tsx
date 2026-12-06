import type { Metadata } from 'next';
import { getLocale, getTranslations } from 'next-intl/server';
import { notFound, unstable_rethrow } from 'next/navigation';
import { Suspense } from 'react';
import { Classroom } from '@/components/classroom/classroom';
import { redirect } from '@/i18n/navigation';
import {
  getAssessment,
  getClass,
  getClassLesson,
  listSurahs,
  type Assessment,
  type ClassLesson,
  type ClassSession,
} from '@/lib/api/classes';
import { isNotFound } from '@/lib/api/errors';
import { AREA_PATH, SIGN_IN_PATH } from '@/lib/auth/roles';
import { getViewer, requireViewer } from '@/lib/auth/viewer';

type Params = Promise<{ id: string }>;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('classroom');
  return { title: t('metaTitle'), robots: { index: false } };
}

async function optional<T>(work: () => Promise<T>): Promise<T | null> {
  try {
    return await work();
  } catch (error) {
    unstable_rethrow(error);
    return null;
  }
}

async function loadSession(id: string): Promise<ClassSession> {
  try {
    return await getClass(id);
  } catch (error) {
    unstable_rethrow(error);
    if (isNotFound(error)) notFound();
    throw error;
  }
}

async function Room({ params }: { params: Params }) {
  const { id } = await params;
  if (!UUID.test(id)) notFound();
  const locale = await getLocale();
  // Signed-out visitors come back here after signing in.
  if (!(await getViewer())) {
    redirect({ href: `${SIGN_IN_PATH}?callbackUrl=/${locale}/classroom/${id}`, locale });
  }
  const viewer = await requireViewer();
  const session = await loadSession(id);
  const isUstad = session.role === 'USTAD';
  const [lesson, assessment, surahs] = await Promise.all([
    optional<ClassLesson>(() => getClassLesson(id)),
    isUstad ? optional<Assessment>(() => getAssessment(id)) : Promise.resolve(null),
    isUstad ? optional(listSurahs) : Promise.resolve(null),
  ]);
  const homeHref =
    session.role === 'USTAD'
      ? AREA_PATH.ustad
      : session.role === 'GUARDIAN'
        ? AREA_PATH.parent
        : AREA_PATH.student;
  const selfName = isUstad ? session.teacher.displayName : viewer.me.fullName;

  return (
    <Classroom
      session={session}
      lesson={lesson}
      assessment={assessment}
      surahs={(surahs ?? []).map(({ number, transliteration, nameEnglish, ayahCount }) => ({
        number,
        transliteration,
        nameEnglish,
        ayahCount,
      }))}
      selfName={selfName}
      homeHref={homeHref}
      timeZone={viewer.me.timezone}
    />
  );
}

/** The live classroom for one class (PRD §10, ARCHITECTURE §5.7). */
export default function ClassroomPage({ params }: { params: Params }) {
  return (
    <Suspense fallback={<div data-theme="dark" className="min-h-dvh bg-paper" aria-busy="true" />}>
      <Room params={params} />
    </Suspense>
  );
}
