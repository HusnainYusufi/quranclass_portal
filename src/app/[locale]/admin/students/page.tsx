import type { Metadata } from 'next';
import {
  CheckIcon,
  ChevronDownIcon,
  HistoryIcon,
  SearchIcon,
  UserCogIcon,
  UserRoundPenIcon,
} from 'lucide-react';
import { getFormatter, getTranslations } from 'next-intl/server';
import { Suspense } from 'react';
import { Forbidden } from '@/components/admin/forbidden';
import {
  Fact,
  FilterChips,
  Pager,
  compact,
  one,
  pick,
  uuidParam,
  type Chip,
  type SearchParams,
} from '@/components/admin-trust/listing';
import { AccountStatusPill } from '@/components/admin-trust/status';
import { PageHeader } from '@/components/app/page-header';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { NativeSelect } from '@/components/ui/native-select';
import { Notice } from '@/components/ui/notice';
import { Skeleton } from '@/components/ui/skeleton';
import { Link } from '@/i18n/navigation';
import {
  ACCOUNT_STATUSES,
  PEOPLE_TYPES,
  searchUsers,
  type PeopleType,
} from '@/lib/api/admin-staff';
import { requireArea } from '@/lib/auth/viewer';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('admin');
  return { title: t('students') };
}

const TYPE_CHIPS: (PeopleType | undefined)[] = [
  undefined,
  'STUDENT',
  'PARENT',
  'CHILD',
  'USTAD_APPLICANT',
  'STAFF',
];

/** Everyone with an account: learners, parents, children, applicants and staff (PRD §18). */
async function People({ searchParams }: { searchParams: SearchParams }) {
  const viewer = await requireArea('admin');
  const tAdmin = await getTranslations('admin');
  if (!viewer.can('students.read')) return <Forbidden title={tAdmin('students')} />;
  const t = await getTranslations('adminTrust.people');
  const tCommon = await getTranslations('adminTrust.common');
  const tType = await getTranslations('adminTrust.enums.peopleType');
  const tStatus = await getTranslations('adminTrust.enums.accountStatus');
  const tAccount = await getTranslations('account.admin');
  const format = await getFormatter();

  const params = await searchParams;
  const raw = one(params.q)?.trim() ?? '';
  const q = raw.length >= 2 ? raw.slice(0, 100) : undefined;
  const accountType = pick(params.type, PEOPLE_TYPES);
  const status = pick(params.status, ACCOUNT_STATUSES);
  const cursor = uuidParam(params.cursor);
  const page = await searchUsers({ q, accountType, status, cursor, limit: 25 });
  const base = '/admin/students';
  const keep = compact({ q, type: accountType, status });
  const canAudit = viewer.can('audit.read');
  const canStaff = viewer.can('staff.manage');
  const when = (iso: string) =>
    format.dateTime(new Date(iso), { dateStyle: 'medium', timeZone: viewer.me.timezone });

  const chips: Chip[] = TYPE_CHIPS.map((value) => ({
    key: value ?? 'all',
    label: value ? tType(value) : t('everyone'),
    href: { pathname: base, query: compact({ q, status, type: value }) },
    current: value === accountType,
  }));

  return (
    <>
      <PageHeader eyebrow={tAdmin('eyebrow')} title={tAdmin('students')} />
      <FilterChips label={t('types')} chips={chips} />
      <form
        method="get"
        action=""
        role="search"
        className="mb-md grid gap-sm rounded-xl border border-rule bg-paper-raised p-md sm:grid-cols-[1fr_12rem_auto]"
      >
        {accountType && <input type="hidden" name="type" value={accountType} />}
        <div className="space-y-1.5">
          <Label htmlFor="people-q" className="text-body-sm text-ink-2">
            {tCommon('search')}
          </Label>
          <div className="relative">
            <SearchIcon
              aria-hidden="true"
              className="pointer-events-none absolute inset-y-0 start-3 my-auto size-4 text-ink-3"
            />
            <Input
              id="people-q"
              name="q"
              type="search"
              defaultValue={raw}
              minLength={2}
              maxLength={100}
              placeholder={t('searchPlaceholder')}
              className="ps-9"
            />
          </div>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="people-status" className="text-body-sm text-ink-2">
            {t('status')}
          </Label>
          <NativeSelect id="people-status" name="status" defaultValue={status ?? ''}>
            <option value="">{tCommon('any')}</option>
            {ACCOUNT_STATUSES.map((value) => (
              <option key={value} value={value}>
                {tStatus(value)}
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
          <p>{t(q || accountType || status ? 'noMatchBody' : 'emptyBody')}</p>
        </Notice>
      ) : (
        <ul
          aria-label={t('caption')}
          className="divide-y divide-rule overflow-hidden rounded-2xl border border-rule bg-paper-raised"
        >
          {page.items.map((person) => (
            <li key={person.id}>
              <details className="group">
                <summary className="grid min-h-14 cursor-pointer list-none grid-cols-[minmax(0,1fr)_auto_auto] items-center gap-sm px-md py-sm transition-colors hover:bg-paper-sunken/40 focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none sm:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)_8rem_auto_auto] [&::-webkit-details-marker]:hidden">
                  <span className="min-w-0">
                    <span dir="auto" className="block truncate font-medium text-ink-1">
                      {person.fullName || t('unnamed')}
                    </span>
                    <span dir="ltr" className="block truncate text-body-sm text-ink-3">
                      {person.email ?? person.phone ?? '—'}
                    </span>
                  </span>
                  <span className="hidden text-body-sm text-ink-2 sm:block">
                    {person.accountType ? tType(person.accountType) : t('noType')}
                  </span>
                  <span className="hidden text-body-sm text-ink-3 sm:block">
                    {when(person.createdAt)}
                  </span>
                  <AccountStatusPill status={person.status} />
                  <ChevronDownIcon
                    aria-hidden="true"
                    className="size-4 text-ink-3 transition-transform duration-[250ms] group-open:rotate-180"
                  />
                </summary>
                <div className="grid gap-md border-t border-rule bg-paper-sunken/30 px-md py-md md:grid-cols-[minmax(0,1fr)_16rem]">
                  <dl className="rounded-xl border border-rule bg-paper-raised px-md py-xs">
                    <Fact term={t('accountType')}>
                      {person.accountType ? tType(person.accountType) : t('noType')}
                    </Fact>
                    <Fact term={t('email')}>
                      {person.email ? <span dir="ltr">{person.email}</span> : tCommon('none')}
                    </Fact>
                    <Fact term={t('phone')}>
                      {person.phone ? (
                        <span dir="ltr" className="inline-flex items-center gap-1">
                          {person.phone}
                          {person.phoneVerified && (
                            <span
                              className="inline-flex items-center gap-0.5 text-green"
                              title={t('verified')}
                            >
                              <CheckIcon aria-hidden="true" className="size-3.5" />
                              <span className="sr-only">{t('verified')}</span>
                            </span>
                          )}
                        </span>
                      ) : (
                        tCommon('none')
                      )}
                    </Fact>
                    <Fact term={t('onboarded')}>
                      {person.onboarded ? tCommon('yes') : tCommon('no')}
                    </Fact>
                    <Fact term={t('roles')}>
                      {person.roles.length > 0 ? (
                        <span dir="ltr" className="font-mono text-[0.8125rem]">
                          {person.roles.join(', ')}
                        </span>
                      ) : (
                        tCommon('none')
                      )}
                    </Fact>
                    <Fact term={t('joined')}>{when(person.createdAt)}</Fact>
                    <Fact term={t('id')}>
                      <span
                        dir="ltr"
                        className="font-mono text-[0.8125rem] break-all text-ink-2 select-all"
                      >
                        {person.id}
                      </span>
                    </Fact>
                  </dl>
                  <ul className="space-y-1 text-body-sm">
                    {person.accountType !== 'STAFF' && person.accountType !== 'USTAD_APPLICANT' && (
                      <li>
                        <Link
                          href={`/admin/students/${person.id}`}
                          className="inline-flex min-h-11 items-center gap-1.5 text-green underline-offset-4 hover:underline"
                        >
                          <UserRoundPenIcon aria-hidden="true" className="size-4" />
                          {tAccount('manageLink')}
                        </Link>
                      </li>
                    )}
                    {canAudit && (
                      <>
                        <li>
                          <Link
                            href={{ pathname: '/admin/audit', query: { actorId: person.id } }}
                            className="inline-flex min-h-11 items-center gap-1.5 text-green underline-offset-4 hover:underline"
                          >
                            <HistoryIcon aria-hidden="true" className="size-4" />
                            {t('actionsBy')}
                          </Link>
                        </li>
                        <li>
                          <Link
                            href={{
                              pathname: '/admin/audit',
                              query: { entityType: 'user', entityId: person.id },
                            }}
                            className="inline-flex min-h-11 items-center gap-1.5 text-green underline-offset-4 hover:underline"
                          >
                            <HistoryIcon aria-hidden="true" className="size-4" />
                            {t('changesTo')}
                          </Link>
                        </li>
                      </>
                    )}
                    {canStaff && person.accountType === 'STAFF' && (
                      <li>
                        <Link
                          href={`/admin/staff/${person.id}`}
                          className="inline-flex min-h-11 items-center gap-1.5 text-green underline-offset-4 hover:underline"
                        >
                          <UserCogIcon aria-hidden="true" className="size-4" />
                          {t('staffAccess')}
                        </Link>
                      </li>
                    )}
                    <li className="pt-xs text-ink-3">{t('privacyNote')}</li>
                  </ul>
                </div>
              </details>
            </li>
          ))}
        </ul>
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

export default function StudentsPage({ searchParams }: { searchParams: SearchParams }) {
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
      <People searchParams={searchParams} />
    </Suspense>
  );
}
