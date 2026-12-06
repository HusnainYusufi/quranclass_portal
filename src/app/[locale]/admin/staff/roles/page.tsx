import type { Metadata } from 'next';
import { ChevronRightIcon, ShieldIcon, UsersIcon } from 'lucide-react';
import { getTranslations } from 'next-intl/server';
import { Suspense } from 'react';
import { Forbidden } from '@/components/admin/forbidden';
import { TrustIntl } from '@/components/admin-trust/intl';
import { CreateRoleDialog } from '@/components/admin-trust/staff/create-role-dialog';
import { heldPermissions } from '@/components/admin-trust/staff/role-options';
import { StaffNav } from '@/components/admin-trust/staff/staff-nav';
import { TonePill } from '@/components/admin-trust/tone-pill';
import { PageHeader } from '@/components/app/page-header';
import { Skeleton } from '@/components/ui/skeleton';
import { Link } from '@/i18n/navigation';
import { listPermissions, listRoles, type Role } from '@/lib/api/admin-staff';
import { requireArea } from '@/lib/auth/viewer';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('adminTrust.staff');
  return { title: t('rolesTab') };
}

async function RoleCard({ role }: { role: Role }) {
  const t = await getTranslations('adminTrust.staff');
  const superAdmin = role.key === 'super_admin';
  return (
    <li className="relative flex flex-col gap-sm rounded-xl border border-rule bg-paper-raised p-md transition-colors hover:border-ink-3">
      <div className="flex items-start justify-between gap-sm">
        <div className="min-w-0">
          <h3 className="font-medium text-ink-1">
            <Link
              href={`/admin/staff/roles/${role.key}`}
              className="after:absolute after:inset-0 after:rounded-xl focus-visible:outline-none after:focus-visible:ring-[3px] after:focus-visible:ring-ring/50"
            >
              {role.name}
            </Link>
          </h3>
          <p dir="ltr" className="font-mono text-[0.75rem] text-ink-3">
            {role.key}
          </p>
        </div>
        <ChevronRightIcon
          aria-hidden="true"
          className="size-4 shrink-0 text-ink-3 rtl:rotate-180"
        />
      </div>
      {role.description && (
        <p className="line-clamp-2 text-body-sm text-ink-2">{role.description}</p>
      )}
      <div className="mt-auto flex flex-wrap items-center gap-x-md gap-y-1 text-body-sm text-ink-3">
        <span className="inline-flex items-center gap-1">
          <ShieldIcon aria-hidden="true" className="size-3.5" />
          {superAdmin
            ? t('allPermissions')
            : t('permissionCount', { count: role.permissions.length })}
        </span>
        <span className="inline-flex items-center gap-1">
          <UsersIcon aria-hidden="true" className="size-3.5" />
          {t('userCount', { count: role.userCount })}
        </span>
        {role.isSystem && <TonePill tone="muted">{t('system')}</TonePill>}
      </div>
    </li>
  );
}

/** Roles bundle permissions. Staff roles are edited here; customer roles come from workflows. */
async function Roles() {
  const viewer = await requireArea('admin');
  const tAdmin = await getTranslations('admin');
  if (!viewer.can('staff.manage')) return <Forbidden title={tAdmin('staff')} />;
  const t = await getTranslations('adminTrust.staff');
  const [roles, permissions] = await Promise.all([listRoles(), listPermissions()]);
  const staff = roles.filter((role) => role.kind === 'STAFF');
  const customer = roles.filter((role) => role.kind === 'CUSTOMER');

  return (
    <TrustIntl sections={['staff']}>
      <PageHeader
        eyebrow={tAdmin('staff')}
        title={t('rolesTab')}
        actions={<CreateRoleDialog permissions={permissions} held={heldPermissions(viewer)} />}
      />
      <StaffNav current="roles" />
      <section aria-labelledby="staff-roles" className="mb-xl">
        <h2 id="staff-roles" className="mb-sm text-body font-medium text-ink-1">
          {t('staffRoles')}
        </h2>
        <ul className="grid gap-md sm:grid-cols-2 xl:grid-cols-3">
          {staff.map((role) => (
            <RoleCard key={role.key} role={role} />
          ))}
        </ul>
      </section>
      {customer.length > 0 && (
        <section aria-labelledby="customer-roles">
          <h2 id="customer-roles" className="text-body font-medium text-ink-1">
            {t('customerRolesTitle')}
          </h2>
          <p className="mb-sm text-body-sm text-ink-3">{t('customerRolesHint')}</p>
          <ul className="grid gap-md sm:grid-cols-2 xl:grid-cols-3">
            {customer.map((role) => (
              <RoleCard key={role.key} role={role} />
            ))}
          </ul>
        </section>
      )}
    </TrustIntl>
  );
}

export default function RolesPage() {
  return (
    <Suspense
      fallback={
        <div className="space-y-md">
          <Skeleton className="h-12 w-72" />
          <Skeleton className="h-64 w-full rounded-xl" />
        </div>
      }
    >
      <Roles />
    </Suspense>
  );
}
