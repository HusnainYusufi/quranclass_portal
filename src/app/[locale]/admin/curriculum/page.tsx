import type { Metadata } from 'next';
import { getFormatter, getLocale, getTranslations } from 'next-intl/server';
import { Suspense } from 'react';
import { Forbidden } from '@/components/admin/forbidden';
import { CurriculumDialog } from '@/components/admin-trust/curriculum/curriculum-dialog';
import { LearningNav } from '@/components/admin-trust/curriculum/learning-nav';
import { TrustIntl } from '@/components/admin-trust/intl';
import {
  DataTable,
  FilterChips,
  Pager,
  RowChevron,
  RowLink,
  THead,
  Th,
  compact,
  pick,
  uuidParam,
  type Chip,
  type SearchParams,
} from '@/components/admin-trust/listing';
import { CurriculumStatusPill } from '@/components/admin-trust/status';
import { PageHeader } from '@/components/app/page-header';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { NativeSelect } from '@/components/ui/native-select';
import { Notice } from '@/components/ui/notice';
import { Skeleton } from '@/components/ui/skeleton';
import { redirect } from '@/i18n/navigation';
import { CURRICULUM_STATUSES, listCurricula } from '@/lib/api/admin-learning';
import { LEARNER_LEVELS, SPECIALIZATIONS } from '@/lib/api/types';
import { requireArea } from '@/lib/auth/viewer';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('admin');
  return { title: t('curriculum') };
}

/** Curricula (PRD §13): drafted, reviewed by a second person, then published to Ustads. */
async function Curricula({ searchParams }: { searchParams: SearchParams }) {
  const viewer = await requireArea('admin');
  const tAdmin = await getTranslations('admin');
  const canReview = viewer.can('assessments.review');
  if (!viewer.can('curriculum.manage')) {
    if (canReview) redirect({ href: '/admin/curriculum/assessments', locale: await getLocale() });
    return <Forbidden title={tAdmin('curriculum')} />;
  }
  const t = await getTranslations('adminTrust.curriculum');
  const tCommon = await getTranslations('adminTrust.common');
  const tStatus = await getTranslations('adminTrust.enums.curriculumStatus');
  const tSpec = await getTranslations('enums.specialization');
  const tLevel = await getTranslations('enums.level');
  const format = await getFormatter();

  const params = await searchParams;
  const status = pick(params.status, CURRICULUM_STATUSES);
  const specialization = pick(params.specialization, SPECIALIZATIONS);
  const level = pick(params.level, LEARNER_LEVELS);
  const cursor = uuidParam(params.cursor);
  const page = await listCurricula({ status, specialization, level, cursor, limit: 25 });
  const base = '/admin/curriculum';
  const keep = compact({ status, specialization, level });

  const chips: Chip[] = [undefined, ...CURRICULUM_STATUSES].map((value) => ({
    key: value ?? 'all',
    label: value ? tStatus(value) : tCommon('any'),
    href: { pathname: base, query: compact({ specialization, level, status: value }) },
    current: value === status,
  }));

  return (
    <TrustIntl sections={['curriculum']}>
      <PageHeader
        eyebrow={tAdmin('eyebrow')}
        title={tAdmin('curriculum')}
        actions={<CurriculumDialog />}
      />
      <LearningNav current="curricula" curricula assessments={canReview} />
      <FilterChips label={t('statusFilter')} chips={chips} />
      <form
        method="get"
        action=""
        className="mb-md grid gap-sm rounded-xl border border-rule bg-paper-raised p-md sm:grid-cols-[1fr_1fr_auto]"
      >
        {status && <input type="hidden" name="status" value={status} />}
        <div className="space-y-1.5">
          <Label htmlFor="c-spec" className="text-body-sm text-ink-2">
            {t('specialization')}
          </Label>
          <NativeSelect id="c-spec" name="specialization" defaultValue={specialization ?? ''}>
            <option value="">{tCommon('any')}</option>
            {SPECIALIZATIONS.map((value) => (
              <option key={value} value={value}>
                {tSpec(value)}
              </option>
            ))}
          </NativeSelect>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="c-level" className="text-body-sm text-ink-2">
            {t('level')}
          </Label>
          <NativeSelect id="c-level" name="level" defaultValue={level ?? ''}>
            <option value="">{tCommon('any')}</option>
            {LEARNER_LEVELS.map((value) => (
              <option key={value} value={value}>
                {tLevel(value)}
              </option>
            ))}
          </NativeSelect>
        </div>
        <div className="flex items-end">
          <Button type="submit" variant="outline" className="w-full">
            {tCommon('apply')}
          </Button>
        </div>
      </form>

      {page.items.length === 0 ? (
        <Notice title={t('emptyTitle')}>
          <p>{t(status || specialization || level ? 'noMatchBody' : 'emptyBody')}</p>
        </Notice>
      ) : (
        <DataTable caption={t('caption')}>
          <THead>
            <Th>{t('curriculum')}</Th>
            <Th className="hidden md:table-cell">{t('specialization')}</Th>
            <Th className="hidden md:table-cell">{t('level')}</Th>
            <Th className="hidden sm:table-cell">{t('lessons')}</Th>
            <Th>{t('status')}</Th>
            <Th className="hidden lg:table-cell">{t('updated')}</Th>
            <Th className="w-10">
              <span className="sr-only">{tCommon('open')}</span>
            </Th>
          </THead>
          <tbody className="divide-y divide-rule">
            {page.items.map((item) => (
              <tr key={item.id} className="relative transition-colors hover:bg-paper-sunken/40">
                <td className="px-md py-sm">
                  <RowLink href={`${base}/${item.id}`}>
                    <span dir="auto">{item.title}</span>
                  </RowLink>
                  {item.titleUr && (
                    <span dir="rtl" lang="ur" className="block text-body-sm text-ink-3">
                      {item.titleUr}
                    </span>
                  )}
                </td>
                <td className="hidden px-md py-sm text-ink-2 md:table-cell">
                  {tSpec(item.specialization)}
                </td>
                <td className="hidden px-md py-sm text-ink-2 md:table-cell">
                  {tLevel(item.level)}
                </td>
                <td className="hidden px-md py-sm tabular text-ink-2 sm:table-cell">
                  {item.lessonCount}
                </td>
                <td className="px-md py-sm">
                  <CurriculumStatusPill status={item.status} />
                </td>
                <td className="hidden px-md py-sm text-ink-3 lg:table-cell">
                  {format.dateTime(new Date(item.updatedAt), {
                    dateStyle: 'medium',
                    timeZone: viewer.me.timezone,
                  })}
                </td>
                <RowChevron />
              </tr>
            ))}
          </tbody>
        </DataTable>
      )}
      <Pager
        first={cursor ? { pathname: base, query: keep } : undefined}
        next={
          page.nextCursor
            ? { pathname: base, query: { ...keep, cursor: page.nextCursor } }
            : undefined
        }
        firstLabel={tCommon('first')}
        nextLabel={tCommon('next')}
      />
    </TrustIntl>
  );
}

export default function CurriculumPage({ searchParams }: { searchParams: SearchParams }) {
  return (
    <Suspense
      fallback={
        <div className="space-y-md">
          <Skeleton className="h-12 w-72" />
          <Skeleton className="h-11 w-full" />
          <Skeleton className="h-80 w-full rounded-2xl" />
        </div>
      }
    >
      <Curricula searchParams={searchParams} />
    </Suspense>
  );
}
