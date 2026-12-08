import { ArrowUpRightIcon } from 'lucide-react';
import type { Metadata } from 'next';
import { getFormatter, getTranslations } from 'next-intl/server';
import { notFound } from 'next/navigation';
import { Suspense } from 'react';
import { PageHeader } from '@/components/app/page-header';
import { zonedFormatter } from '@/components/learner/format-server';
import { DetailSkeleton, Section } from '@/components/learner/page-states';
import {
  CurriculumProgressList,
  HifzExamList,
  LearnerReport,
} from '@/components/lms/learner-report';
import { LessonCard } from '@/components/lms/lesson-card';
import { optional } from '@/components/teaching/load';
import { ButtonLink } from '@/components/ui/button-link';
import { Link } from '@/i18n/navigation';
import { listSurahs } from '@/lib/api/classes';
import {
  getCurriculumProgress,
  getRevision,
  getStudentOverview,
  listStudentHifzExams,
} from '@/lib/api/lms';
import { listChildren } from '@/lib/api/me';
import { getProgress } from '@/lib/api/progress';
import { requireArea } from '@/lib/auth/viewer';

type Params = Promise<{ id: string }>;

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('lms.child');
  return { title: t('metaTitle') };
}

/**
 * One child's learning at a glance for the parent (PRD §16): today's Sabaq,
 * attendance, revision, programs, Hifz exams and the way into each detailed
 * page. `id` is the child's learner profile id.
 */
async function ChildRecord({ params }: { params: Params }) {
  const { id } = await params;
  const viewer = await requireArea('parent');
  const t = await getTranslations('lms.child');
  const tEnums = await getTranslations('enums');
  const format = await getFormatter();
  const children = await listChildren().catch(() => []);
  const child = children.find((c) => c.studentId === id || c.id === id);
  if (!child) notFound();
  const studentId = child.studentId;
  const zone = viewer.me.timezone;
  const z = await zonedFormatter(zone);
  const [overview, progress, revision, programs, exams, surahList] = await Promise.all([
    optional(() => getStudentOverview(studentId, zone)),
    optional(() => getProgress(studentId)),
    optional(() => getRevision(studentId, zone)),
    optional(() => getCurriculumProgress(studentId)),
    optional(() => listStudentHifzExams(studentId)),
    optional(() => listSurahs()),
  ]);
  const surahNames = Object.fromEntries(
    (surahList ?? []).map((s) => [s.number, s.transliteration]),
  );
  const query = { student: studentId };
  const links = [
    { href: { pathname: '/app/lessons', query }, label: t('linkLessons') },
    { href: { pathname: '/app/progress', query }, label: t('linkProgress') },
    { href: { pathname: '/app/quran', query }, label: t('linkQuran') },
    { href: { pathname: '/app/certificates', query }, label: t('linkCertificates') },
    { href: { pathname: '/app/classes' }, label: t('linkClasses') },
  ] as const;
  const due = overview ? overview.revision.overdue + overview.revision.dueToday : 0;

  return (
    <>
      <PageHeader
        eyebrow={t('eyebrow')}
        title={child.fullName}
        actions={
          <ButtonLink href="/app/parent" variant="ghost">
            {t('back')}
          </ButtonLink>
        }
      />
      <p className="-mt-sm mb-lg text-body-sm text-ink-2">
        {tEnums(`specialization.${child.learningObjective}`)} ·{' '}
        {tEnums(`level.${child.currentLevel}`)}
      </p>
      <div className="grid gap-md lg:grid-cols-[minmax(0,1fr)_20rem]">
        <Section title={t('todayTitle')}>
          {!overview ? (
            <p className="text-body-sm text-ink-3">{t('loadError')}</p>
          ) : (
            <div className="space-y-sm">
              {overview.todayLesson ? (
                <LessonCard item={overview.todayLesson} z={z} emphasis />
              ) : overview.nextLesson ? (
                <>
                  <p className="text-body-sm text-ink-3">{t('noToday')}</p>
                  <LessonCard item={overview.nextLesson} z={z} />
                </>
              ) : (
                <p className="text-body-sm text-ink-3">{t('noLesson')}</p>
              )}
              <ul className="flex flex-wrap gap-x-md gap-y-1 text-body-sm text-ink-2">
                {overview.nextClass && (
                  <li>{t('nextClass', { when: z.dateTime(overview.nextClass.startsAt) })}</li>
                )}
                {overview.attendance.attendanceRateBp !== null && (
                  <li>
                    {t('attendance', {
                      rate: format.number(overview.attendance.attendanceRateBp / 10000, {
                        style: 'percent',
                        maximumFractionDigits: 0,
                      }),
                    })}
                  </li>
                )}
                {due > 0 && <li className="text-gold-ink">{t('revisionDue', { count: due })}</li>}
                {overview.openHomework > 0 && (
                  <li>{t('homework', { count: overview.openHomework })}</li>
                )}
              </ul>
            </div>
          )}
        </Section>
        <nav aria-label={t('linksLabel')}>
          <ul className="divide-y divide-rule rounded-xl border border-rule bg-paper-raised">
            {links.map((link) => (
              <li key={link.label}>
                <Link
                  href={link.href}
                  className="flex min-h-11 items-center justify-between gap-sm px-md text-body-sm text-ink-1 transition-colors duration-[250ms] hover:bg-green-tint motion-reduce:transition-none"
                >
                  {link.label}
                  <ArrowUpRightIcon
                    aria-hidden="true"
                    className="size-4 text-ink-4 rtl:-scale-x-100"
                  />
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      </div>

      {progress && (
        <section aria-labelledby="child-report" className="mt-lg space-y-sm">
          <h2 id="child-report" className="headline text-h3">
            {t('reportTitle')}
          </h2>
          <LearnerReport
            insights={progress}
            surahNames={surahNames}
            timeZone={zone}
            revision={revision?.tracks ?? []}
          />
        </section>
      )}
      <div className="mt-lg grid gap-md lg:grid-cols-2 lg:items-start">
        <Section title={t('programsTitle')}>
          <CurriculumProgressList items={programs?.items ?? []} />
        </Section>
        <Section title={t('hifzTitle')}>
          <HifzExamList exams={exams?.items ?? []} timeZone={zone} />
        </Section>
      </div>
    </>
  );
}

export default function ChildPage({ params }: { params: Params }) {
  return (
    <Suspense fallback={<DetailSkeleton />}>
      <ChildRecord params={params} />
    </Suspense>
  );
}
