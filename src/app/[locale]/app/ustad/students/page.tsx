import type { Metadata } from 'next';
import { ArrowRightIcon } from 'lucide-react';
import { getTranslations } from 'next-intl/server';
import { Suspense } from 'react';
import { PageHeader } from '@/components/app/page-header';
import { EmptyNote } from '@/components/teaching/filters';
import { optional } from '@/components/teaching/load';
import { Link } from '@/i18n/navigation';
import { taughtStudents } from '@/components/teaching/students';
import { getStudentProgress } from '@/lib/api/teaching';
import { requireArea } from '@/lib/auth/viewer';
import { AreaSkeleton } from '../../area-skeleton';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('teaching.students');
  return { title: t('title') };
}

async function Students() {
  await requireArea('ustad');
  const t = await getTranslations('teaching.students');
  const tSpec = await getTranslations('enums.specialization');
  const tLevel = await getTranslations('enums.level');
  const tBooking = await getTranslations('teaching.bookingStatus');
  const students = await taughtStudents();
  const progress = await Promise.all(
    students.map((b) => optional(() => getStudentProgress(b.student.id))),
  );

  return (
    <>
      <PageHeader eyebrow={t('eyebrow')} title={t('title')} />
      {students.length === 0 ? (
        <EmptyNote title={t('empty')}>{t('emptyBody')}</EmptyNote>
      ) : (
        <ul className="grid gap-md md:grid-cols-2 xl:grid-cols-3">
          {students.map((booking, index) => {
            const p = progress[index];
            const percent = p
              ? Math.round(Math.max(p.memorization.percent, p.nazra.percent))
              : null;
            return (
              <li key={booking.student.id}>
                <Link
                  href={`/app/ustad/students/${booking.student.id}`}
                  className="group flex h-full flex-col gap-sm rounded-2xl border border-rule bg-paper-raised p-lg transition-colors duration-[250ms] hover:border-green"
                >
                  <div className="flex items-start justify-between gap-sm">
                    <div className="min-w-0">
                      <h2 className="truncate headline text-h3" dir="auto">
                        {booking.student.name}
                      </h2>
                      <p className="text-body-sm text-ink-2">
                        {tSpec(booking.specialization)} · {tLevel(booking.level)}
                      </p>
                    </div>
                    <span className="shrink-0 rounded-full bg-paper-sunken px-2 py-0.5 text-label text-ink-2">
                      {tBooking(booking.status)}
                    </span>
                  </div>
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
