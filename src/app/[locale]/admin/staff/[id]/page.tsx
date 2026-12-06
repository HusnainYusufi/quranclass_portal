import type { Metadata } from 'next';
import { ArrowLeftIcon, HistoryIcon } from 'lucide-react';
import { notFound } from 'next/navigation';
import { getFormatter, getTranslations } from 'next-intl/server';
import { Suspense } from 'react';
import { Forbidden } from '@/components/admin/forbidden';
import { TrustIntl } from '@/components/admin-trust/intl';
import { Fact } from '@/components/admin-trust/listing';
import { MemberRoles } from '@/components/admin-trust/staff/member-roles';
import { MemberStatus } from '@/components/admin-trust/staff/member-status';
import { heldPermissions, toRoleOptions } from '@/components/admin-trust/staff/role-options';
import { AccountStatusPill } from '@/components/admin-trust/status';
import { TonePill } from '@/components/admin-trust/tone-pill';
import { Skeleton } from '@/components/ui/skeleton';
import { Link } from '@/i18n/navigation';
import { getStaffMember, listRoles } from '@/lib/api/admin-staff';
import { isNotFound } from '@/lib/api/errors';
import { requireArea } from '@/lib/auth/viewer';

type Params = Promise<{ id: string }>;

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('admin');
  return { title: t('staff') };
}

async function Member({ params }: { params: Params }) {
  const viewer = await requireArea('admin');
  const tAdmin = await getTranslations('admin');
  if (!viewer.can('staff.manage')) return <Forbidden title={tAdmin('staff')} />;
  const { id } = await params;
  const t = await getTranslations('adminTrust.staff');
  const tCommon = await getTranslations('adminTrust.common');
  const format = await getFormatter();

  const [member, roles] = await Promise.all([
    getStaffMember(id).catch((error: unknown) => {
      if (isNotFound(error)) notFound();
      throw error;
    }),
    listRoles(),
  ]);
  const self = member.id === viewer.me.id;
  const options = toRoleOptions(roles, heldPermissions(viewer));
  const customerRoles = member.roles.filter((role) => role.kind === 'CUSTOMER');

  return (
    <TrustIntl sections={['staff']}>
      <Link
        href="/admin/staff"
        className="mb-sm inline-flex min-h-11 items-center gap-1 text-body-sm text-ink-3 hover:text-ink-1"
      >
        <ArrowLeftIcon aria-hidden="true" className="size-4 rtl:rotate-180" />
        {t('backToTeam')}
      </Link>
      <header className="mb-xl flex flex-wrap items-end justify-between gap-md">
        <div className="space-y-xs">
          <p className="label-caps text-gold-ink">{tAdmin('staff')}</p>
          <h1 dir="auto" className="headline text-h2">
            {member.fullName}
            {self && <span className="ms-sm text-body text-ink-3">({tCommon('you')})</span>}
          </h1>
          <div className="flex flex-wrap items-center gap-xs">
            <AccountStatusPill status={member.status} />
            {member.hasLogin ? (
              <TonePill tone="good">{t('loginReady')}</TonePill>
            ) : (
              <TonePill tone="waiting">{t('invitePending')}</TonePill>
            )}
          </div>
        </div>
      </header>

      <div className="grid gap-lg lg:grid-cols-[minmax(0,1fr)_20rem]">
        <section aria-labelledby="roles-heading" className="space-y-sm">
          <div>
            <h2 id="roles-heading" className="text-body font-medium text-ink-1">
              {t('roles')}
            </h2>
            <p className="text-body-sm text-ink-3">{t(self ? 'rolesSelfHint' : 'rolesHint')}</p>
          </div>
          <MemberRoles
            memberId={member.id}
            roles={options}
            initial={member.roles.filter((role) => role.kind === 'STAFF').map((role) => role.key)}
            disabled={member.status !== 'ACTIVE'}
          />
          {customerRoles.length > 0 && (
            <p className="text-body-sm text-ink-3">
              {t('customerRoles', { roles: customerRoles.map((role) => role.name).join(', ') })}
            </p>
          )}
        </section>

        <aside className="space-y-md">
          <section
            aria-labelledby="facts-heading"
            className="rounded-xl border border-rule bg-paper-raised p-md"
          >
            <h2 id="facts-heading" className="mb-xs label-caps text-ink-3">
              {t('account')}
            </h2>
            <dl>
              <Fact term={t('email')}>
                {member.email ? (
                  <a
                    dir="ltr"
                    href={`mailto:${member.email}`}
                    className="text-green underline-offset-4 hover:underline"
                  >
                    {member.email}
                  </a>
                ) : (
                  tCommon('none')
                )}
              </Fact>
              <Fact term={t('added')}>
                {format.dateTime(new Date(member.createdAt), {
                  dateStyle: 'medium',
                  timeZone: viewer.me.timezone,
                })}
              </Fact>
            </dl>
          </section>
          <section
            aria-labelledby="access-heading"
            className="rounded-xl border border-rule bg-paper-raised p-md"
          >
            <h2 id="access-heading" className="mb-sm label-caps text-ink-3">
              {t('access')}
            </h2>
            <MemberStatus
              memberId={member.id}
              name={member.fullName}
              status={member.status}
              hasLogin={member.hasLogin}
              self={self}
            />
            {member.status === 'DEACTIVATED' && (
              <p className="text-body-sm text-ink-3">{t('deactivatedHint')}</p>
            )}
          </section>
          {viewer.can('audit.read') && (
            <nav
              aria-label={t('history')}
              className="rounded-xl border border-rule bg-paper-raised p-md"
            >
              <h2 className="mb-xs label-caps text-ink-3">{t('history')}</h2>
              <ul className="space-y-1 text-body-sm">
                <li>
                  <Link
                    href={{ pathname: '/admin/audit', query: { actorId: member.id } }}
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
                      query: { entityType: 'user', entityId: member.id },
                    }}
                    className="inline-flex min-h-11 items-center gap-1.5 text-green underline-offset-4 hover:underline"
                  >
                    <HistoryIcon aria-hidden="true" className="size-4" />
                    {t('changesTo')}
                  </Link>
                </li>
              </ul>
            </nav>
          )}
        </aside>
      </div>
    </TrustIntl>
  );
}

export default function StaffMemberPage({ params }: { params: Params }) {
  return (
    <Suspense
      fallback={
        <div className="space-y-md">
          <Skeleton className="h-16 w-80" />
          <Skeleton className="h-96 w-full rounded-xl" />
        </div>
      }
    >
      <Member params={params} />
    </Suspense>
  );
}
