import type { Metadata } from 'next';
import { getFormatter, getTranslations } from 'next-intl/server';
import { Suspense } from 'react';
import { Forbidden } from '@/components/admin/forbidden';
import {
  DataTable,
  FilterChips,
  Pager,
  RowChevron,
  RowLink,
  THead,
  Th,
  compact,
  one,
  pick,
  uuidParam,
  type SearchParams,
} from '@/components/admin-trust/listing';
import { SessionStatusPill } from '@/components/admin-trust/status';
import { PageHeader } from '@/components/app/page-header';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { NativeSelect } from '@/components/ui/native-select';
import { Notice } from '@/components/ui/notice';
import { Skeleton } from '@/components/ui/skeleton';
import { listAdminSessions, SESSION_STATUSES } from '@/lib/api/admin-classes';
import { requireArea } from '@/lib/auth/viewer';
import { zonedLocalToIso } from '@/lib/time';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('adminTrust.sessions');
  return { title: t('title') };
}

const DATE = /^\d{4}-\d{2}-\d{2}$/;

function dateParam(value: string | string[] | undefined): string | undefined {
  const raw = one(value);
  return raw && DATE.test(raw) ? raw : undefined;
}

/** Every class, filtered; the queue of classes that need an attendance decision (PRD §12). */
async function Sessions({ searchParams }: { searchParams: SearchParams }) {
  const viewer = await requireArea('admin');
  const t = await getTranslations('adminTrust.sessions');
  if (!viewer.can('bookings.manage')) return <Forbidden title={t('title')} />;
  const tCommon = await getTranslations('adminTrust.common');
  const tStatus = await getTranslations('adminTrust.enums.sessionStatus');
  const tKind = await getTranslations('adminTrust.enums.sessionKind');
  const tAdmin = await getTranslations('admin');
  const format = await getFormatter();
  const tz = viewer.me.timezone;

  const params = await searchParams;
  const status = pick(params.status, SESSION_STATUSES);
  const review = one(params.review) === '1';
  const fromDate = dateParam(params.from);
  const toDate = dateParam(params.to);
  const teacherId = uuidParam(params.teacher);
  const studentId = uuidParam(params.student);
  const cursor = uuidParam(params.cursor);
  const from = fromDate ? (zonedLocalToIso(`${fromDate}T00:00`, tz) ?? undefined) : undefined;
  const to = toDate ? (zonedLocalToIso(`${toDate}T23:59`, tz) ?? undefined) : undefined;

  const page = await listAdminSessions({
    status,
    needsReview: review || undefined,
    from,
    to,
    teacherId,
    studentId,
    cursor,
    limit: 25,
  });

  const keep = compact({
    status,
    review: review ? '1' : undefined,
    from: fromDate,
    to: toDate,
    teacher: teacherId,
    student: studentId,
  });
  const base = '/admin/monitoring/sessions';

  return (
    <>
      <PageHeader eyebrow={tAdmin('monitoring')} title={t('title')} />
      <FilterChips
        label={t('queues')}
        chips={[
          {
            key: 'all',
            label: t('all'),
            href: { pathname: base, query: compact({ ...keep, review: undefined }) },
            current: !review,
          },
          {
            key: 'review',
            label: t('needsDecision'),
            href: { pathname: base, query: { ...keep, review: '1' } },
            current: review,
            alert: true,
          },
        ]}
      />
      <form
        method="get"
        action=""
        className="mb-md grid gap-sm rounded-xl border border-rule bg-paper-raised p-md sm:grid-cols-2 lg:grid-cols-[1fr_1fr_1fr_auto]"
      >
        {review && <input type="hidden" name="review" value="1" />}
        {teacherId && <input type="hidden" name="teacher" value={teacherId} />}
        {studentId && <input type="hidden" name="student" value={studentId} />}
        <div className="space-y-1.5">
          <Label htmlFor="f-status" className="text-body-sm text-ink-2">
            {t('status')}
          </Label>
          <NativeSelect id="f-status" name="status" defaultValue={status ?? ''}>
            <option value="">{tCommon('any')}</option>
            {SESSION_STATUSES.map((value) => (
              <option key={value} value={value}>
                {tStatus(value)}
              </option>
            ))}
          </NativeSelect>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="f-from" className="text-body-sm text-ink-2">
            {t('from')}
          </Label>
          <Input id="f-from" name="from" type="date" defaultValue={fromDate} />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="f-to" className="text-body-sm text-ink-2">
            {t('to')}
          </Label>
          <Input id="f-to" name="to" type="date" defaultValue={toDate} />
        </div>
        <div className="flex items-end">
          <Button type="submit" variant="outline" className="w-full">
            {tCommon('apply')}
          </Button>
        </div>
      </form>
      {(teacherId || studentId) && <p className="mb-md text-body-sm text-ink-3">{t('scoped')}</p>}

      {page.items.length === 0 ? (
        <Notice title={review ? t('emptyReviewTitle') : t('emptyTitle')}>
          <p>{review ? t('emptyReviewBody') : t('emptyBody')}</p>
        </Notice>
      ) : (
        <DataTable caption={t('caption')}>
          <THead>
            <Th>{t('when')}</Th>
            <Th>{t('ustad')}</Th>
            <Th className="hidden sm:table-cell">{t('learner')}</Th>
            <Th className="hidden lg:table-cell">{t('kind')}</Th>
            <Th>{t('status')}</Th>
            <Th className="hidden xl:table-cell">{t('overlap')}</Th>
            <Th className="w-10">
              <span className="sr-only">{tCommon('open')}</span>
            </Th>
          </THead>
          <tbody className="divide-y divide-rule">
            {page.items.map((session) => (
              <tr key={session.id} className="relative transition-colors hover:bg-paper-sunken/40">
                <td className="px-md py-sm whitespace-nowrap">
                  <RowLink href={`${base}/${session.id}`}>
                    {format.dateTime(new Date(session.startsAt), {
                      dateStyle: 'medium',
                      timeStyle: 'short',
                      timeZone: tz,
                    })}
                  </RowLink>
                </td>
                <td dir="auto" className="px-md py-sm text-ink-1">
                  {session.teacher.displayName}
                </td>
                <td dir="auto" className="hidden px-md py-sm text-ink-2 sm:table-cell">
                  {session.student.fullName}
                </td>
                <td className="hidden px-md py-sm text-ink-2 lg:table-cell">
                  {tKind(session.kind)}
                </td>
                <td className="px-md py-sm">
                  <SessionStatusPill status={session.status} />
                </td>
                <td className="hidden px-md py-sm tabular text-ink-2 xl:table-cell">
                  {session.attendance.overlapSeconds === null
                    ? '—'
                    : t('minutes', { count: Math.round(session.attendance.overlapSeconds / 60) })}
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
    </>
  );
}

export default function SessionsPage({ searchParams }: { searchParams: SearchParams }) {
  return (
    <Suspense
      fallback={
        <div className="space-y-md">
          <Skeleton className="h-12 w-72" />
          <Skeleton className="h-24 w-full rounded-xl" />
          <Skeleton className="h-80 w-full rounded-2xl" />
        </div>
      }
    >
      <Sessions searchParams={searchParams} />
    </Suspense>
  );
}
