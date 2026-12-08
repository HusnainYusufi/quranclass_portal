import { CalendarCheckIcon, NotebookPenIcon } from 'lucide-react';
import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { Suspense } from 'react';
import { PageHeader } from '@/components/app/page-header';
import { learnerOptions, requireLearner } from '@/components/learner/access';
import { zonedFormatter } from '@/components/learner/format-server';
import { ListSkeleton, LoadError, Section } from '@/components/learner/page-states';
import { LearnerSwitch } from '@/components/learner/progress/learner-switch';
import { LessonCard } from '@/components/lms/lesson-card';
import { ButtonLink } from '@/components/ui/button-link';
import { Notice } from '@/components/ui/notice';
import { Link } from '@/i18n/navigation';
import type { Assignment } from '@/lib/api/classes';
import { getStudentOverview, listLearnerAssignments } from '@/lib/api/lms';
import type { StudentOverview } from '@/lib/api/lms-shared';
import type { Page } from '@/lib/api/types';

type SearchParams = Promise<{ student?: string | string[]; cursor?: string | string[] }>;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('lms.lessons');
  return { title: t('metaTitle') };
}

const one = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value);

/**
 * The learner's lessons (PRD §13, §16): today's Sabaq, what is set next,
 * open homework, and the lessons already done. Parents switch between
 * their children.
 */
async function Lessons({ searchParams }: { searchParams: SearchParams }) {
  const viewer = await requireLearner();
  const t = await getTranslations('lms.lessons');
  const tCommon = await getTranslations('learner.common');
  const z = await zonedFormatter(viewer.me.timezone);
  const header = <PageHeader eyebrow={t('eyebrow')} title={t('title')} />;
  const options = await learnerOptions(viewer);
  const params = await searchParams;
  const wanted = one(params.student);
  const cursor = one(params.cursor);
  const selected = options.find((o) => o.id === wanted) ?? options[0];

  if (!selected) {
    return (
      <>
        {header}
        <Notice
          title={t('noneTitle')}
          actions={<ButtonLink href="/ustads">{t('findUstad')}</ButtonLink>}
        >
          <p>{t('noneBody')}</p>
        </Notice>
      </>
    );
  }

  let overview: StudentOverview;
  let open: Page<Assignment>;
  let done: Page<Assignment>;
  try {
    [overview, open, done] = await Promise.all([
      getStudentOverview(selected.id, viewer.me.timezone),
      listLearnerAssignments(selected.id, { status: 'ASSIGNED', limit: 30 }),
      listLearnerAssignments(selected.id, {
        status: 'COMPLETED',
        limit: 15,
        cursor: cursor && UUID.test(cursor) ? cursor : undefined,
      }),
    ]);
  } catch {
    return (
      <>
        {header}
        <LearnerSwitch options={options} selected={selected.id} path="/app/lessons" />
        <LoadError />
      </>
    );
  }
  const name = selected.self ? tCommon('you') : selected.name;
  const today = overview.todayLesson;
  const upcoming = open.items.filter((item) => item.id !== today?.id);

  return (
    <>
      {header}
      <LearnerSwitch options={options} selected={selected.id} path="/app/lessons" />
      <div className="grid gap-md lg:grid-cols-[minmax(0,1fr)_22rem]">
        <div className="min-w-0 space-y-md">
          <section
            aria-labelledby="today-title"
            className="rounded-xl border border-rule bg-paper-raised p-md sm:p-lg"
          >
            <p className="label-caps text-gold-ink">{t('todayEyebrow')}</p>
            <h2 id="today-title" className="mt-xs headline text-h3">
              {today ? t('todayTitle') : t('noTodayTitle')}
            </h2>
            {today ? (
              <div className="mt-sm">
                <LessonCard item={today} z={z} emphasis />
              </div>
            ) : (
              <p className="mt-xs text-body-sm text-ink-3">
                {overview.nextLesson
                  ? t('nextOn', { date: z.calendar(overview.nextLesson.assignedFor.slice(0, 10)) })
                  : t('noTodayBody', { name })}
              </p>
            )}
          </section>

          <Section title={t('openTitle')}>
            {upcoming.length === 0 ? (
              <p className="flex gap-xs text-body-sm text-ink-3">
                <NotebookPenIcon aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
                {t('openEmpty')}
              </p>
            ) : (
              <ul className="divide-y divide-rule">
                {upcoming.map((item) => (
                  <li key={item.id} className="py-sm first:pt-0 last:pb-0">
                    <LessonCard item={item} z={z} />
                  </li>
                ))}
              </ul>
            )}
          </Section>

          <Section title={t('doneTitle')}>
            {done.items.length === 0 ? (
              <p className="flex gap-xs text-body-sm text-ink-3">
                <CalendarCheckIcon aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
                {t('doneEmpty')}
              </p>
            ) : (
              <>
                <ul className="divide-y divide-rule">
                  {done.items.map((item) => (
                    <li key={item.id} className="py-sm first:pt-0 last:pb-0">
                      <LessonCard item={item} z={z} />
                    </li>
                  ))}
                </ul>
                {done.nextCursor && (
                  <Link
                    href={{
                      pathname: '/app/lessons',
                      query: { student: selected.id, cursor: done.nextCursor },
                    }}
                    className="mt-sm inline-flex min-h-11 items-center text-body-sm text-green underline decoration-rule-strong underline-offset-4 hover:decoration-green"
                  >
                    {t('older')}
                  </Link>
                )}
              </>
            )}
          </Section>
        </div>

        <aside className="space-y-md">
          <Section title={t('summaryTitle')}>
            <dl className="grid grid-cols-2 gap-sm text-body-sm">
              <div>
                <dt className="text-ink-3">{t('openHomework')}</dt>
                <dd className="tabular text-h3 font-medium text-ink-1">{overview.openHomework}</dd>
              </div>
              <div>
                <dt className="text-ink-3">{t('revisionDue')}</dt>
                <dd className="tabular text-h3 font-medium text-ink-1">
                  {overview.revision.overdue + overview.revision.dueToday}
                </dd>
              </div>
            </dl>
            {overview.nextClass && (
              <p className="mt-sm text-body-sm text-ink-2">
                {t('nextClass', { when: z.dateTime(overview.nextClass.startsAt) })}{' '}
                <Link
                  href={`/app/classes/${overview.nextClass.id}`}
                  className="text-green underline decoration-rule-strong underline-offset-4 hover:decoration-green"
                >
                  {t('openClass')}
                </Link>
              </p>
            )}
          </Section>
          <Section title={t('progressTitle')}>
            <p className="text-body-sm text-ink-3">{t('progressBody')}</p>
            <ButtonLink
              href={{ pathname: '/app/progress', query: { student: selected.id } }}
              variant="outline"
              size="sm"
              className="mt-sm"
            >
              {t('seeProgress')}
            </ButtonLink>
          </Section>
        </aside>
      </div>
    </>
  );
}

export default function LessonsPage({ searchParams }: { searchParams: SearchParams }) {
  return (
    <Suspense fallback={<ListSkeleton />}>
      <Lessons searchParams={searchParams} />
    </Suspense>
  );
}
