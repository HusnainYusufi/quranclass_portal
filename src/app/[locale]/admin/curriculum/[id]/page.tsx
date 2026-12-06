import type { Metadata } from 'next';
import { ArrowLeftIcon, HistoryIcon } from 'lucide-react';
import { notFound } from 'next/navigation';
import { getFormatter, getTranslations } from 'next-intl/server';
import { Suspense } from 'react';
import { Forbidden } from '@/components/admin/forbidden';
import { CurriculumDialog } from '@/components/admin-trust/curriculum/curriculum-dialog';
import { LessonDialog, type SurahOption } from '@/components/admin-trust/curriculum/lesson-dialog';
import { LessonList } from '@/components/admin-trust/curriculum/lesson-list';
import { CurriculumTransitions } from '@/components/admin-trust/curriculum/transitions';
import { TrustIntl } from '@/components/admin-trust/intl';
import { Fact } from '@/components/admin-trust/listing';
import { CurriculumStatusPill } from '@/components/admin-trust/status';
import { Skeleton } from '@/components/ui/skeleton';
import { Link } from '@/i18n/navigation';
import { getCurriculum, listSurahs, type CurriculumStatus } from '@/lib/api/admin-learning';
import { isNotFound } from '@/lib/api/errors';
import { requireArea } from '@/lib/auth/viewer';
import { cn } from '@/lib/utils';

type Params = Promise<{ id: string }>;

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('admin');
  return { title: t('curriculum') };
}

const STEPS: CurriculumStatus[] = ['DRAFT', 'IN_REVIEW', 'PUBLISHED'];

async function Workflow({ status }: { status: CurriculumStatus }) {
  const t = await getTranslations('adminTrust.enums.curriculumStatus');
  const tCurriculum = await getTranslations('adminTrust.curriculum');
  const reached = STEPS.indexOf(status);
  return (
    <ol
      aria-label={tCurriculum('workflow')}
      className="flex flex-wrap items-center gap-xs text-body-sm"
    >
      {STEPS.map((step, index) => (
        <li key={step} className="flex items-center gap-xs">
          <span
            aria-current={step === status ? 'step' : undefined}
            className={cn(
              'rounded-full px-2.5 py-0.5',
              step === status
                ? 'bg-green text-on-green'
                : index < reached
                  ? 'text-green'
                  : 'text-ink-3',
            )}
          >
            {t(step)}
          </span>
          {index < STEPS.length - 1 && <span aria-hidden="true" className="h-px w-4 bg-rule" />}
        </li>
      ))}
      {status === 'ARCHIVED' && (
        <li
          className="ms-sm rounded-full bg-paper-sunken px-2.5 py-0.5 text-ink-2"
          aria-current="step"
        >
          {t('ARCHIVED')}
        </li>
      )}
    </ol>
  );
}

/** One curriculum: details, lessons, and the review workflow. Only drafts can change. */
async function CurriculumDetail({ params }: { params: Params }) {
  const viewer = await requireArea('admin');
  const tAdmin = await getTranslations('admin');
  if (!viewer.can('curriculum.manage')) return <Forbidden title={tAdmin('curriculum')} />;
  const { id } = await params;
  const t = await getTranslations('adminTrust.curriculum');
  const tSpec = await getTranslations('enums.specialization');
  const tLevel = await getTranslations('enums.level');
  const format = await getFormatter();

  const [curriculum, surahList] = await Promise.all([
    getCurriculum(id).catch((error: unknown) => {
      if (isNotFound(error)) notFound();
      throw error;
    }),
    listSurahs().catch(() => []),
  ]);
  const surahs: SurahOption[] = surahList.map(
    ({ number, nameEnglish, transliteration, ayahCount }) => ({
      number,
      nameEnglish,
      transliteration,
      ayahCount,
    }),
  );
  const draft = curriculum.status === 'DRAFT';
  const when = (iso: string) =>
    format.dateTime(new Date(iso), { dateStyle: 'medium', timeZone: viewer.me.timezone });

  return (
    <TrustIntl sections={['curriculum']}>
      <Link
        href="/admin/curriculum"
        className="mb-sm inline-flex min-h-11 items-center gap-1 text-body-sm text-ink-3 hover:text-ink-1"
      >
        <ArrowLeftIcon aria-hidden="true" className="size-4 rtl:rotate-180" />
        {t('backToList')}
      </Link>
      <header className="mb-lg flex flex-wrap items-end justify-between gap-md">
        <div className="min-w-0 space-y-xs">
          <p className="label-caps text-gold-ink">
            {tSpec(curriculum.specialization)} · {tLevel(curriculum.level)}
          </p>
          <h1 dir="auto" className="headline text-h2">
            {curriculum.title}
          </h1>
          {curriculum.titleUr && (
            <p dir="rtl" lang="ur" className="text-body-lg text-ink-2">
              {curriculum.titleUr}
            </p>
          )}
          <Workflow status={curriculum.status} />
        </div>
        <CurriculumTransitions
          id={curriculum.id}
          status={curriculum.status}
          lessonCount={curriculum.lessons.length}
        />
      </header>
      {curriculum.status === 'IN_REVIEW' && (
        <p className="mb-md rounded-xl border border-gold/50 bg-gold/5 p-sm ps-md text-body-sm text-ink-2">
          {t('reviewHint')}
        </p>
      )}

      <div className="grid gap-lg lg:grid-cols-[minmax(0,1fr)_20rem]">
        <section aria-labelledby="lessons-heading" className="space-y-sm">
          <div className="flex flex-wrap items-end justify-between gap-sm">
            <div>
              <h2 id="lessons-heading" className="text-body font-medium text-ink-1">
                {t('lessonsTitle', { count: curriculum.lessons.length })}
              </h2>
              <p className="text-body-sm text-ink-3">
                {t(draft ? 'lessonsDraftHint' : 'lessonsLockedHint')}
              </p>
            </div>
            {draft && <LessonDialog curriculumId={curriculum.id} surahs={surahs} />}
          </div>
          <LessonList
            curriculumId={curriculum.id}
            lessons={[...curriculum.lessons].sort((a, b) => a.sequence - b.sequence)}
            surahs={surahs}
            editable={draft}
          />
        </section>

        <aside className="space-y-md">
          <section
            aria-labelledby="details-heading"
            className="rounded-xl border border-rule bg-paper-raised p-md"
          >
            <div className="mb-xs flex items-center justify-between gap-sm">
              <h2 id="details-heading" className="label-caps text-ink-3">
                {t('details')}
              </h2>
              {draft && (
                <CurriculumDialog
                  curriculum={{
                    id: curriculum.id,
                    specialization: curriculum.specialization,
                    level: curriculum.level,
                    title: curriculum.title,
                    titleUr: curriculum.titleUr,
                    description: curriculum.description,
                  }}
                />
              )}
            </div>
            <dl>
              <Fact term={t('specialization')}>{tSpec(curriculum.specialization)}</Fact>
              <Fact term={t('level')}>{tLevel(curriculum.level)}</Fact>
              <Fact term={t('status')}>
                <CurriculumStatusPill status={curriculum.status} />
              </Fact>
              {curriculum.publishedAt && (
                <Fact term={t('publishedAt')}>{when(curriculum.publishedAt)}</Fact>
              )}
              <Fact term={t('updated')}>{when(curriculum.updatedAt)}</Fact>
            </dl>
            {curriculum.description && (
              <p dir="auto" className="mt-sm text-body-sm whitespace-pre-line text-ink-2">
                {curriculum.description}
              </p>
            )}
          </section>
          <p className="text-body-sm text-ink-3">{t('quranPolicy')}</p>
          {viewer.can('audit.read') && (
            <Link
              href={{
                pathname: '/admin/audit',
                query: { entityType: 'curriculum', entityId: curriculum.id },
              }}
              className="inline-flex min-h-11 items-center gap-1.5 text-body-sm text-green underline-offset-4 hover:underline"
            >
              <HistoryIcon aria-hidden="true" className="size-4" />
              {t('history')}
            </Link>
          )}
        </aside>
      </div>
    </TrustIntl>
  );
}

export default function CurriculumDetailPage({ params }: { params: Params }) {
  return (
    <Suspense
      fallback={
        <div className="space-y-md">
          <Skeleton className="h-16 w-80" />
          <Skeleton className="h-96 w-full rounded-xl" />
        </div>
      }
    >
      <CurriculumDetail params={params} />
    </Suspense>
  );
}
