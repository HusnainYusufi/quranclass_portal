import { getTranslations } from 'next-intl/server';
import { SubNav } from '@/components/admin-trust/sub-nav';

/** Switches between the audit trail and security events. */
export async function AuditTabs({ current }: { current: 'log' | 'security' }) {
  const t = await getTranslations('adminTrust.security');
  return (
    <SubNav
      label={t('tabsLabel')}
      current={current}
      tabs={[
        { key: 'log', label: t('tabLog'), href: '/admin/audit' },
        { key: 'security', label: t('tabSecurity'), href: '/admin/audit/security' },
      ]}
    />
  );
}
