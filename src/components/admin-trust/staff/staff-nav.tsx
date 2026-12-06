import { useTranslations } from 'next-intl';
import { SubNav } from '@/components/admin-trust/sub-nav';

/** Team and Roles tabs of the staff section. */
export function StaffNav({ current }: { current: 'team' | 'roles' }) {
  const t = useTranslations('adminTrust.staff');
  return (
    <SubNav
      label={t('sections')}
      current={current}
      tabs={[
        { key: 'team', label: t('team'), href: '/admin/staff' },
        { key: 'roles', label: t('rolesTab'), href: '/admin/staff/roles' },
      ]}
    />
  );
}
