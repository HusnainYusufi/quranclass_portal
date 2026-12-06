import type { Metadata } from 'next';
import { SearchIcon } from 'lucide-react';
import { getFormatter, getTranslations } from 'next-intl/server';
import { Suspense } from 'react';
import { Forbidden } from '@/components/admin/forbidden';
import { TrustIntl } from '@/components/admin-trust/intl';
import {
  DataTable,
  Pager,
  RowChevron,
  RowLink,
  THead,
  Th,
  compact,
  one,
  uuidParam,
  type SearchParams,
} from '@/components/admin-trust/listing';
import { InviteDialog } from '@/components/admin-trust/staff/invite-dialog';
import { heldPermissions, toRoleOptions } from '@/components/admin-trust/staff/role-options';
import { StaffNav } from '@/components/admin-trust/staff/staff-nav';
import { AccountStatusPill } from '@/components/admin-trust/status';
import { TonePill } from '@/components/admin-trust/tone-pill';
import { PageHeader } from '@/components/app/page-header';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Notice } from '@/components/ui/notice';
import { Skeleton } from '@/components/ui/skeleton';
import { listRoles, listStaff } from '@/lib/api/admin-staff';
import { requireArea } from '@/lib/auth/viewer';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('admin');
  return { title: t('staff') };
}

/** Staff accounts (PRD §26, §28): who works here, what they can do, and whether they have signed in. */
async function Team({ searchParams }: { searchParams: SearchParams }) {
  const viewer = await requireArea('admin');
  const tAdmin = await getTranslations('admin');
  if (!viewer.can('staff.manage')) return <Forbidden title={tAdmin('staff')} />;
  const t = await getTranslations('adminTrust.staff');
  const tCommon = await getTranslations('adminTrust.common');
  const format = await getFormatter();

  const params = await searchParams;
  const raw = one(params.q)?.trim() ?? '';
  const q = raw.length >= 2 ? raw.slice(0, 100) : undefined;
  const cursor = uuidParam(params.cursor);
  const [page, roles] = await Promise.all([listStaff({ q, cursor, limit: 25 }), listRoles()]);
  const options = toRoleOptions(roles, heldPermissions(viewer));
  const base = '/admin/staff';
  const keep = compact({ q });

  return (
    <TrustIntl sections={['staff']}>
      <PageHeader
        eyebrow={tAdmin('eyebrow')}
        title={tAdmin('staff')}
        actions={<InviteDialog roles={options} />}
      />
      <StaffNav current="team" />
      <form method="get" action="" role="search" className="mb-md flex gap-sm">
        <label htmlFor="staff-q" className="sr-only">
          {tCommon('search')}
        </label>
        <div className="relative flex-1">
          <SearchIcon
            aria-hidden="true"
            className="pointer-events-none absolute inset-y-0 start-3 my-auto size-4 text-ink-3"
          />
          <Input
            id="staff-q"
            name="q"
            type="search"
            defaultValue={raw}
            minLength={2}
            maxLength={100}
            placeholder={t('searchPlaceholder')}
            className="ps-9"
          />
        </div>
        <Button type="submit" variant="outline">
          {tCommon('search')}
        </Button>
      </form>

      {page.items.length === 0 ? (
        <Notice title={t(q ? 'noMatchTitle' : 'emptyTitle')}>
          <p>{t(q ? 'noMatchBody' : 'emptyBody')}</p>
        </Notice>
      ) : (
        <DataTable caption={t('caption')}>
          <THead>
            <Th>{t('member')}</Th>
            <Th className="hidden md:table-cell">{t('roles')}</Th>
            <Th>{t('status')}</Th>
            <Th className="hidden sm:table-cell">{t('signIn')}</Th>
            <Th className="hidden lg:table-cell">{t('added')}</Th>
            <Th className="w-10">
              <span className="sr-only">{tCommon('open')}</span>
            </Th>
          </THead>
          <tbody className="divide-y divide-rule">
            {page.items.map((member) => (
              <tr key={member.id} className="relative transition-colors hover:bg-paper-sunken/40">
                <td className="px-md py-sm">
                  <RowLink href={`${base}/${member.id}`}>
                    <span dir="auto">{member.fullName}</span>
                  </RowLink>
                  {member.id === viewer.me.id && (
                    <span className="ms-1 text-ink-3">({tCommon('you')})</span>
                  )}
                  {member.email && (
                    <span dir="ltr" className="block truncate text-body-sm text-ink-3">
                      {member.email}
                    </span>
                  )}
                </td>
                <td className="hidden px-md py-sm md:table-cell">
                  {member.roles.length === 0 ? (
                    <span className="text-ink-3">{t('noRoles')}</span>
                  ) : (
                    <ul className="flex flex-wrap gap-1">
                      {member.roles.map((role) => (
                        <li
                          key={role.key}
                          className="rounded-full border border-rule px-2 py-0.5 text-[0.75rem] whitespace-nowrap text-ink-2"
                        >
                          {role.name}
                        </li>
                      ))}
                    </ul>
                  )}
                </td>
                <td className="px-md py-sm">
                  <AccountStatusPill status={member.status} />
                </td>
                <td className="hidden px-md py-sm sm:table-cell">
                  {member.hasLogin ? (
                    <TonePill tone="good">{t('loginReady')}</TonePill>
                  ) : (
                    <TonePill tone="waiting">{t('invitePending')}</TonePill>
                  )}
                </td>
                <td className="hidden px-md py-sm text-ink-3 lg:table-cell">
                  {format.dateTime(new Date(member.createdAt), {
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

export default function StaffPage({ searchParams }: { searchParams: SearchParams }) {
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
      <Team searchParams={searchParams} />
    </Suspense>
  );
}
