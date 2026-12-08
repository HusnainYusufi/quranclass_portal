import type { Metadata } from 'next';
import { getFormatter, getTranslations } from 'next-intl/server';
import { notFound } from 'next/navigation';
import { Suspense } from 'react';
import { Forbidden } from '@/components/admin/forbidden';
import { Fact } from '@/components/admin-trust/listing';
import { PageHeader } from '@/components/app/page-header';
import { CancelHifzExam, HifzResultsForm } from '@/components/lms/admin/hifz-actions';
import { CertificateRequest } from '@/components/lms/certificate-request';
import { HifzExamStatusChip } from '@/components/lms/learner-report';
import { ButtonLink } from '@/components/ui/button-link';
import { Notice } from '@/components/ui/notice';
import { Skeleton } from '@/components/ui/skeleton';
import { isNotFound } from '@/lib/api/errors';
import { getHifzExam } from '@/lib/api/lms';
import type { HifzExam } from '@/lib/api/lms-shared';
import { requireArea } from '@/lib/auth/viewer';

type Params = Promise<{ id: string }>;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('lms.admin.hifz');
  return { title: t('detailMetaTitle') };
}

/**
 * One Hifz exam (PRD §15): the examiner records per-Juz results, which pass
 * or fail it; a passed exam backs a Hifz certificate request.
 */
async function Exam({ params }: { params: Params }) {
  const { id } = await params;
  if (!UUID.test(id)) notFound();
  const viewer = await requireArea('admin');
  const tAdmin = await getTranslations('admin');
  if (!viewer.can('assessments.review') && !viewer.can('certificates.approve')) {
    return <Forbidden title={tAdmin('curriculum')} />;
  }
  const t = await getTranslations('lms.admin.hifz');
  const format = await getFormatter();
  let exam: HifzExam;
  try {
    exam = await getHifzExam(id);
  } catch (error) {
    if (isNotFound(error)) notFound();
    return <Notice as="h1" tone="problem" title={t('loadError')} />;
  }
  const when = (iso: string) =>
    format.dateTime(new Date(iso), {
      dateStyle: 'medium',
      timeStyle: 'short',
      timeZone: viewer.me.timezone,
    });
  const isExaminer = viewer.me.id === exam.examinerId;
  const scheduled = exam.status === 'SCHEDULED';

  return (
    <>
      <PageHeader
        eyebrow={t('detailEyebrow')}
        title={exam.studentName ?? t('unnamed')}
        actions={
          <ButtonLink href={`/admin/curriculum/learners/${exam.studentId}`} variant="ghost">
            {t('learnerReport')}
          </ButtonLink>
        }
      />
      <div className="grid gap-xl lg:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="space-y-lg">
          {scheduled && isExaminer && (
            <section aria-labelledby="results-title" className="space-y-sm">
              <h2 id="results-title" className="headline text-h3">
                {t('resultsTitle')}
              </h2>
              <p className="text-body-sm text-ink-3">{t('resultsBody')}</p>
              <HifzResultsForm exam={exam} />
            </section>
          )}
          {scheduled && !isExaminer && (
            <Notice title={t('notExaminerTitle')}>
              <p>{t('notExaminerBody', { name: exam.examinerName ?? '—' })}</p>
            </Notice>
          )}
          {exam.results.length > 0 && (
            <section aria-labelledby="recorded-title" className="space-y-sm">
              <h2 id="recorded-title" className="headline text-h3">
                {t('recordedTitle')}
              </h2>
              <div className="overflow-x-auto rounded-xl border border-rule bg-paper-raised">
                <table className="w-full text-body-sm">
                  <caption className="sr-only">{t('resultsCaption')}</caption>
                  <thead className="bg-paper-sunken text-label text-ink-3">
                    <tr>
                      <th scope="col" className="px-sm py-xs text-start">
                        {t('juz')}
                      </th>
                      <th scope="col" className="px-sm py-xs text-start">
                        {t('score')}
                      </th>
                      <th scope="col" className="px-sm py-xs text-start">
                        {t('mistakes')}
                      </th>
                      <th scope="col" className="px-sm py-xs text-start">
                        {t('passed')}
                      </th>
                      <th scope="col" className="px-sm py-xs text-start">
                        {t('note')}
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-rule">
                    {exam.results.map((r) => (
                      <tr key={r.juz}>
                        <th scope="row" className="px-sm py-xs text-start tabular">
                          {r.juz}
                        </th>
                        <td className="px-sm py-xs tabular">{r.score}</td>
                        <td className="px-sm py-xs tabular">{r.mistakes}</td>
                        <td className="px-sm py-xs">{r.passed ? t('yes') : t('no')}</td>
                        <td className="px-sm py-xs text-ink-2" dir="auto">
                          {r.note ?? ''}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          )}
        </div>
        <aside className="space-y-md">
          <dl className="rounded-xl border border-rule bg-paper-raised px-md py-xs">
            <Fact term={t('status')}>
              <HifzExamStatusChip status={exam.status} />
            </Fact>
            <Fact term={t('exam')}>
              {exam.kind === 'COMPLETE'
                ? t('kindName.COMPLETE')
                : t('juzList', { juz: exam.juz.join(', ') })}
            </Fact>
            <Fact term={t('when')}>{when(exam.scheduledFor)}</Fact>
            <Fact term={t('examiner')}>
              <span dir="auto">{exam.examinerName ?? '—'}</span>
            </Fact>
            {exam.decidedAt && (
              <Fact term={t('decided')}>
                {when(exam.decidedAt)}
                {exam.decidedByName && ` · ${exam.decidedByName}`}
              </Fact>
            )}
            {exam.notes && (
              <Fact term={t('notes')}>
                <span dir="auto" className="whitespace-pre-line">
                  {exam.notes}
                </span>
              </Fact>
            )}
          </dl>
          <div className="flex flex-wrap gap-xs">
            {scheduled && <CancelHifzExam examId={exam.id} />}
            {exam.status === 'PASSED' && (
              <CertificateRequest studentId={exam.studentId} exams={[exam]} />
            )}
          </div>
          {exam.certificateIds.length > 0 && (
            <ButtonLink
              href={{
                pathname: '/admin/certificates',
                query: { studentId: exam.studentId, view: 'all' },
              }}
              variant="link"
              size="sm"
            >
              {t('certificates', { count: exam.certificateIds.length })}
            </ButtonLink>
          )}
        </aside>
      </div>
    </>
  );
}

export default function HifzExamPage({ params }: { params: Params }) {
  return (
    <Suspense fallback={<Skeleton className="block h-96 w-full rounded-xl" />}>
      <Exam params={params} />
    </Suspense>
  );
}
