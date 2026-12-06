import type { Metadata } from 'next';
import { TriangleAlertIcon } from 'lucide-react';
import { getTranslations } from 'next-intl/server';
import { Suspense } from 'react';
import { Forbidden } from '@/components/admin/forbidden';
import { AccountDialog } from '@/components/admin-ops/account-dialog';
import { ActiveToggle } from '@/components/admin-ops/active-toggle';
import { Hint, ModuleHeader } from '@/components/admin-ops/module-header';
import { OpsTable } from '@/components/admin-ops/ops-table';
import { ListSkeleton } from '@/components/admin-ops/states';
import { Notice } from '@/components/ui/notice';
import { listAdminPaymentAccounts } from '@/lib/api/admin-catalog';
import { requireArea } from '@/lib/auth/viewer';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('adminOps.nav');
  return { title: t('accounts') };
}

/** The bank and wallet accounts payers send money to (PRD §9). */
async function Accounts() {
  const viewer = await requireArea('admin');
  if (!viewer.can('catalog.manage')) {
    return <Forbidden title={(await getTranslations('adminOps.nav'))('accounts')} />;
  }
  const t = await getTranslations('adminOps.accounts');
  const tMethod = await getTranslations('adminOps.method');
  const tCommon = await getTranslations('adminOps.common');
  const accounts = await listAdminPaymentAccounts();
  const sorted = [...accounts].sort((a, b) => a.sortOrder - b.sortOrder);
  const anyActive = accounts.some((a) => a.active);

  return (
    <>
      <ModuleHeader
        module="catalog"
        current="accounts"
        viewer={viewer}
        actions={<AccountDialog />}
      />
      <Hint>{t('hint')}</Hint>
      {accounts.length > 0 && !anyActive && (
        <p
          role="alert"
          className="mb-md flex items-start gap-sm rounded-2xl border border-danger/40 bg-danger/5 p-md text-body-sm text-ink-1"
        >
          <TriangleAlertIcon aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-danger" />
          {t('noneActive')}
        </p>
      )}
      {sorted.length === 0 ? (
        <Notice title={t('emptyTitle')} tone="problem">
          <p>{t('emptyBody')}</p>
        </Notice>
      ) : (
        <OpsTable
          caption={t('caption')}
          rows={sorted}
          rowKey={(a) => a.id}
          columns={[
            {
              key: 'account',
              header: t('account'),
              cell: (a) => (
                <span className="block">
                  <span dir="auto">{a.title}</span>
                  <span className="block text-body-sm font-normal text-ink-3" dir="auto">
                    {a.accountName}
                    {a.bankName ? ` · ${a.bankName}` : ''}
                  </span>
                </span>
              ),
            },
            { key: 'method', header: t('method'), cell: (a) => tMethod(a.method) },
            {
              key: 'number',
              header: t('number'),
              hideBelow: 'sm',
              cell: (a) => (
                <span className="font-mono block" dir="ltr">
                  {a.accountNumber}
                  {a.iban && <span className="block text-body-sm text-ink-3">{a.iban}</span>}
                </span>
              ),
            },
            {
              key: 'order',
              header: t('order'),
              numeric: true,
              hideBelow: 'lg',
              cell: (a) => a.sortOrder,
            },
            {
              key: 'active',
              header: tCommon('status'),
              interactive: true,
              cell: (a) => (
                <ActiveToggle kind="account" id={a.id} active={a.active} name={a.title} />
              ),
            },
            {
              key: 'edit',
              header: tCommon('edit'),
              interactive: true,
              cell: (a) => <AccountDialog account={a} />,
            },
          ]}
        />
      )}
    </>
  );
}

export default function PaymentAccountsPage() {
  return (
    <Suspense fallback={<ListSkeleton />}>
      <Accounts />
    </Suspense>
  );
}
