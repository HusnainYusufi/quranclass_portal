import type { Metadata } from 'next';
import { CheckCircle2Icon, ClockIcon } from 'lucide-react';
import { getFormatter, getTranslations } from 'next-intl/server';
import { Suspense } from 'react';
import { Forbidden } from '@/components/admin/forbidden';
import { SearchBox } from '@/components/admin/search-box';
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
  type SearchParams,
} from '@/components/admin-trust/listing';
import { PageHeader } from '@/components/app/page-header';
import { Notice } from '@/components/ui/notice';
import { Skeleton } from '@/components/ui/skeleton';
import { listBookingAgreements, listUstadAgreements } from '@/lib/api/admin-platform';
import { searchTerm } from '@/lib/api/admin-platform-shared';
import { requireArea, type Viewer } from '@/lib/auth/viewer';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('admin');
  return { title: t('agreements') };
}

const TABS = ['bookings', 'ustads'] as const;
type Tab = (typeof TABS)[number];

function allowedTabs(viewer: Viewer): Tab[] {
  const audit = viewer.can('audit.read');
  return TABS.filter((tab) =>
    tab === 'bookings'
      ? audit || viewer.can('bookings.manage')
      : audit || viewer.can('teachers.manage'),
  );
}

/** The agreements register (PRD §18): booking agreements and Ustad agreement acceptances. */
async function Register({ searchParams }: { searchParams: SearchParams }) {
  const viewer = await requireArea('admin');
  const tAdmin = await getTranslations('admin');
  const tabs = allowedTabs(viewer);
  if (tabs.length === 0) return <Forbidden title={tAdmin('agreements')} />;
  const t = await getTranslations('adminPlatform.agreements');
  const tSearch = await getTranslations('adminPlatform.search');
  const tPage = await getTranslations('adminPlatform.notifications.deliveries');
  const format = await getFormatter();
  const params = await searchParams;
  const tab: Tab = pick(params.tab, tabs) ?? tabs[0] ?? 'bookings';
  const { raw, q } = searchTerm(params.q);
  const cursor = uuidParam(params.cursor);
  const keep = compact({ tab, q });
  const base = '/admin/agreements';
  const date = (iso: string) =>
    format.dateTime(new Date(iso), { dateStyle: 'medium', timeZone: viewer.me.timezone });

  const header = (
    <>
      <PageHeader eyebrow={tAdmin('eyebrow')} title={tAdmin('agreements')} />
      <FilterChips
        label={tAdmin('agreements')}
        chips={tabs.map((value) => ({
          key: value,
          label: t(`tabs.${value}`),
          href: { pathname: base, query: { tab: value } },
          current: value === tab,
        }))}
      />
      <p className="mb-md max-w-prose text-body-sm text-ink-3">{t('hint')}</p>
      <SearchBox
        id="agreements-q"
        value={raw}
        placeholder={tSearch(tab === 'bookings' ? 'agreements' : 'ustadAgreements')}
        keep={{ tab }}
        pathname={base}
      />
    </>
  );
  const pager = (nextCursor: string | null) => (
    <Pager
      first={cursor ? { pathname: base, query: keep } : undefined}
      next={nextCursor ? { pathname: base, query: { ...keep, cursor: nextCursor } } : undefined}
      firstLabel={tPage('first')}
      nextLabel={tPage('next')}
    />
  );

  if (tab === 'ustads') {
    const page = await listUstadAgreements({ q, cursor, limit: 25 });
    return (
      <>
        {header}
        {page.items.length === 0 ? (
          <Notice title={t('emptyTitle')}>
            <p>{t('ustadEmptyBody')}</p>
          </Notice>
        ) : (
          <DataTable caption={t('ustadCaption')}>
            <THead>
              <Th>{t('name')}</Th>
              <Th>{t('version')}</Th>
              <Th>{t('accepted')}</Th>
              <Th className="hidden md:table-cell">{t('ip')}</Th>
              <Th className="hidden lg:table-cell">{t('device')}</Th>
            </THead>
            <tbody className="divide-y divide-rule">
              {page.items.map((record) => (
                <tr key={record.id}>
                  <td className="px-md py-sm">
                    <span dir="auto" className="font-medium text-ink-1">
                      {record.name ?? '—'}
                    </span>
                    {record.email && (
                      <span dir="ltr" className="block truncate text-body-sm text-ink-3">
                        {record.email}
                      </span>
                    )}
                  </td>
                  <td className="px-md py-sm" dir="ltr">
                    {record.version}
                  </td>
                  <td className="px-md py-sm text-ink-2">
                    {date(record.acceptedAt)}
                    {record.revokedAt && (
                      <span className="block text-body-sm text-danger">
                        {t('withdrawn', { date: date(record.revokedAt) })}
                      </span>
                    )}
                  </td>
                  <td
                    className="font-mono hidden px-md py-sm text-[0.8125rem] text-ink-3 md:table-cell"
                    dir="ltr"
                  >
                    {record.ipAddress ?? t('unknown')}
                  </td>
                  <td
                    className="hidden max-w-64 truncate px-md py-sm text-body-sm text-ink-3 lg:table-cell"
                    dir="ltr"
                    title={record.userAgent ?? undefined}
                  >
                    {record.userAgent ?? t('unknown')}
                  </td>
                </tr>
              ))}
            </tbody>
          </DataTable>
        )}
        {pager(page.nextCursor)}
      </>
    );
  }

  const page = await listBookingAgreements({ q, cursor, limit: 25 });
  return (
    <>
      {header}
      {page.items.length === 0 ? (
        <Notice title={t('emptyTitle')}>
          <p>{t('emptyBody')}</p>
        </Notice>
      ) : (
        <DataTable caption={t('caption')}>
          <THead>
            <Th>{t('payer')}</Th>
            <Th className="hidden md:table-cell">{t('learner')}</Th>
            <Th className="hidden sm:table-cell">{t('ustad')}</Th>
            <Th>{t('acceptance')}</Th>
            <Th className="hidden lg:table-cell">{t('version')}</Th>
            <Th className="hidden lg:table-cell">{t('created')}</Th>
            <Th className="w-10">
              <span className="sr-only">{t('open')}</span>
            </Th>
          </THead>
          <tbody className="divide-y divide-rule">
            {page.items.map((agreement) => (
              <tr
                key={agreement.id}
                className="relative transition-colors hover:bg-paper-sunken/40"
              >
                <td className="px-md py-sm">
                  <RowLink href={`${base}/${agreement.id}`}>
                    <span dir="auto">{agreement.payer.name ?? '—'}</span>
                  </RowLink>
                </td>
                <td className="hidden px-md py-sm text-ink-2 md:table-cell">
                  <span dir="auto">{agreement.learner.name ?? '—'}</span>
                </td>
                <td className="hidden px-md py-sm text-ink-2 sm:table-cell">
                  <span dir="auto">{agreement.ustad.name ?? '—'}</span>
                </td>
                <td className="px-md py-sm">
                  {agreement.complete ? (
                    <span className="inline-flex items-center gap-1 text-body-sm text-green">
                      <CheckCircle2Icon aria-hidden="true" className="size-4" />
                      {t('complete')}
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 text-body-sm text-gold-ink">
                      <ClockIcon aria-hidden="true" className="size-4" />
                      {t('waiting')}
                    </span>
                  )}
                </td>
                <td className="hidden px-md py-sm text-ink-3 lg:table-cell" dir="ltr">
                  {agreement.version}
                </td>
                <td className="hidden px-md py-sm text-ink-3 lg:table-cell">
                  {date(agreement.createdAt)}
                </td>
                <RowChevron />
              </tr>
            ))}
          </tbody>
        </DataTable>
      )}
      {pager(page.nextCursor)}
    </>
  );
}

export default function AgreementsPage({ searchParams }: { searchParams: SearchParams }) {
  return (
    <Suspense
      fallback={
        <div className="space-y-md">
          <Skeleton className="h-12 w-72" />
          <Skeleton className="h-80 w-full rounded-2xl" />
        </div>
      }
    >
      <Register searchParams={searchParams} />
    </Suspense>
  );
}
