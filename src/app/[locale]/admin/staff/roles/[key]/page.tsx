import type { Metadata } from 'next';
import { ArrowLeftIcon, HistoryIcon } from 'lucide-react';
import { notFound } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { Suspense } from 'react';
import { Forbidden } from '@/components/admin/forbidden';
import { TrustIntl } from '@/components/admin-trust/intl';
import {
  PermissionChecklist,
  PermissionEditor,
} from '@/components/admin-trust/staff/permission-editor';
import { heldPermissions } from '@/components/admin-trust/staff/role-options';
import { TonePill } from '@/components/admin-trust/tone-pill';
import { Notice } from '@/components/ui/notice';
import { Skeleton } from '@/components/ui/skeleton';
import { Link } from '@/i18n/navigation';
import { listPermissions, listRoles } from '@/lib/api/admin-staff';
import { requireArea } from '@/lib/auth/viewer';

type Params = Promise<{ key: string }>;

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('adminTrust.staff');
  return { title: t('rolesTab') };
}

/** One role's permissions. super_admin holds everything; customer roles are fixed by workflows. */
async function RoleDetail({ params }: { params: Params }) {
  const viewer = await requireArea('admin');
  const tAdmin = await getTranslations('admin');
  if (!viewer.can('staff.manage')) return <Forbidden title={tAdmin('staff')} />;
  const { key } = await params;
  const t = await getTranslations('adminTrust.staff');
  const [roles, permissions] = await Promise.all([listRoles(), listPermissions()]);
  const role = roles.find((item) => item.key === key);
  if (!role) notFound();
  const superAdmin = role.key === 'super_admin';
  const fixed = superAdmin || role.kind === 'CUSTOMER';
  const held = heldPermissions(viewer);

  return (
    <TrustIntl sections={['staff']}>
      <Link
        href="/admin/staff/roles"
        className="mb-sm inline-flex min-h-11 items-center gap-1 text-body-sm text-ink-3 hover:text-ink-1"
      >
        <ArrowLeftIcon aria-hidden="true" className="size-4 rtl:rotate-180" />
        {t('backToRoles')}
      </Link>
      <header className="mb-lg space-y-xs">
        <p className="label-caps text-gold-ink">{t('rolesTab')}</p>
        <h1 className="headline text-h2">{role.name}</h1>
        <div className="flex flex-wrap items-center gap-x-md gap-y-1 text-body-sm text-ink-3">
          <span dir="ltr" className="font-mono">
            {role.key}
          </span>
          <TonePill tone={role.kind === 'STAFF' ? 'progress' : 'muted'}>
            {t(`kind.${role.kind}`)}
          </TonePill>
          {role.isSystem && <TonePill tone="muted">{t('system')}</TonePill>}
          <span>{t('userCount', { count: role.userCount })}</span>
          {viewer.can('audit.read') && (
            <Link
              href={{ pathname: '/admin/audit', query: { action: 'role.' } }}
              className="inline-flex min-h-11 items-center gap-1 text-green underline-offset-4 hover:underline"
            >
              <HistoryIcon aria-hidden="true" className="size-4" />
              {t('roleHistory')}
            </Link>
          )}
        </div>
        {role.description && (
          <p className="max-w-[64ch] text-body text-ink-2">{role.description}</p>
        )}
      </header>

      {fixed ? (
        <div className="space-y-md">
          <Notice title={t(superAdmin ? 'superAdminFixedTitle' : 'customerFixedTitle')}>
            <p>{t(superAdmin ? 'superAdminFixedBody' : 'customerFixedBody')}</p>
          </Notice>
          {!superAdmin && (
            <PermissionChecklist
              idPrefix="role-perm"
              permissions={permissions}
              value={role.permissions}
              held={held}
              readOnly
            />
          )}
        </div>
      ) : (
        <>
          {held !== null && (
            <p className="mb-md max-w-[64ch] text-body-sm text-ink-3">{t('escalationHint')}</p>
          )}
          <PermissionEditor
            roleKey={role.key}
            permissions={permissions}
            initial={role.permissions}
            held={held}
            userCount={role.userCount}
          />
        </>
      )}
    </TrustIntl>
  );
}

export default function RolePage({ params }: { params: Params }) {
  return (
    <Suspense
      fallback={
        <div className="space-y-md">
          <Skeleton className="h-16 w-80" />
          <Skeleton className="h-96 w-full rounded-xl" />
        </div>
      }
    >
      <RoleDetail params={params} />
    </Suspense>
  );
}
