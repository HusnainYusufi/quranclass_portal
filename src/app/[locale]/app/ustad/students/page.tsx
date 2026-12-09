import type { Metadata } from 'next';
import { ArrowRightIcon } from 'lucide-react';
import { getFormatter, getTranslations } from 'next-intl/server';
import { Suspense } from 'react';
import { PageHeader } from '@/components/app/page-header';
import { EmptyNote } from '@/components/teaching/filters';
import { optional } from '@/components/teaching/load';
import { Link } from '@/i18n/navigation';
import { getStudentProgress } from '@/lib/api/teaching';
import { listTaughtLearners } from '@/lib/api/ustad-lifecycle';
import { requireArea } from '@/lib/auth/viewer';
import { cn } from '@/lib/utils';
import { AreaSkeleton } from '../../area-skeleton';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('teaching.students');
  return { title: t('title') };
}

/**
 * Learners the Ustad teaches now, then former ones (GET /me/students).
 * Progress of a former learner stays readable for a limited time after the
 * last class (setting `teachers.formerStudentAccessDays`).
 */
async function Students() {
  const viewer = await requireArea('ustad');
  const t = await getTranslations('teaching.students');
  const tLearner = await getTranslations('lifecycle.learners');
  const tSpec = await getTranslations('enums.specialization');
  const format = await getFormatter();
  const students = await listTaughtLearners();
  const progress = await Promise.all(
    students.map((learner) => optional(() => getStudentProgress(learner.studentId))),
  );

  return (
    <>
      <PageHeader eyebrow={t('eyebrow')} title={t('title')} />
      {students.length === 0 ? (
        <EmptyNote title={t('empty')}>{t('emptyBody')}</EmptyNote>
      ) : (
        <ul className="grid gap-md md:grid-cols-2 xl:grid-cols-3">
          {students.map((learner, index) => {
            const p = progress[index];
            const percent = p
              ? Math.round(Math.max(p.memorization.percent, p.nazra.percent))
              : null;
            return (
              <li key={learner.studentId}>
                <Link
                  href={`/app/ustad/students/${learner.studentId}`}
                  className="group flex h-full flex-col gap-sm rounded-2xl border border-rule bg-paper-raised p-lg transition-colors duration-[250ms] hover:border-green"
                >
                  <div className="flex items-start justify-between gap-sm">
                    <div className="min-w-0">
                      <h2 className="truncate headline text-h3" dir="auto">
                        {learner.fullName}
                      </h2>
                      <p className="text-body-sm text-ink-2">
                        {learner.learningObjective
                          ? tSpec(learner.learningObjective)
                          : tLearner('noObjective')}
                        {learner.nextClass &&
                          ` · ${tLearner('nextClass', {
                            date: format.dateTime(new Date(learner.nextClass.startsAt), {
                              weekday: 'short',
                              hour: 'numeric',
                              minute: '2-digit',
                              timeZone: viewer.me.timezone,
                            }),
                          })}`}
                      </p>
                    </div>
                    <span
                      className={cn(
                        'shrink-0 rounded-full px-2 py-0.5 text-label',
                        learner.status === 'ACTIVE'
                          ? 'bg-green-tint text-green-strong'
                          : 'bg-paper-sunken text-ink-3',
                      )}
                    >
                      {tLearner(`status.${learner.status}`)}
                    </span>
                  </div>
                  {!p && learner.status === 'PAST' && (
                    <p className="text-body-sm text-ink-3">{tLearner('accessEnded')}</p>
                  )}
                  {p && percent !== null && (
                    <div className="space-y-1">
                      <div className="flex justify-between text-label text-ink-3">
                        <span>{t('progress')}</span>
                        <span className="tabular">{t('percent', { value: percent })}</span>
                      </div>
                      <div
                        className="h-1.5 overflow-hidden rounded-full bg-paper-sunken"
                        role="progressbar"
                        aria-valuenow={percent}
                        aria-valuemin={0}
                        aria-valuemax={100}
                        aria-label={t('progress')}
                      >
                        <div
                          className="h-full rounded-full bg-green"
                          style={{ width: `${percent}%` }}
                        />
                      </div>
                      <p className="text-label text-ink-3">
                        {t('assessed', { count: p.assessmentsSubmitted })}
                      </p>
                    </div>
                  )}
                  <span className="mt-auto inline-flex items-center gap-1 text-body-sm text-green">
                    {t('open')}
                    <ArrowRightIcon
                      aria-hidden="true"
                      className="size-3.5 transition-transform duration-[250ms] group-hover:translate-x-0.5 motion-reduce:transition-none rtl:rotate-180 rtl:group-hover:-translate-x-0.5"
                    />
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}

export default function StudentsPage() {
  return (
    <Suspense fallback={<AreaSkeleton />}>
      <Students />
    </Suspense>
  );
}
