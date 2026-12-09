import { useTranslations } from 'next-intl';
import { Link } from '@/i18n/navigation';
import { cn } from '@/lib/utils';

export type UstadsTab = 'ustads' | 'proposals' | 'changes';

const HREF: Record<UstadsTab, string> = {
  ustads: '/admin/ustads',
  proposals: '/admin/ustads/rate-proposals',
  changes: '/admin/ustads/changes',
};

/**
 * Sections of Ustad administration. Rate proposals and profile changes need
 * teachers.approve; the list of Ustads needs teachers.manage.
 */
export function UstadsTabs({
  current,
  canManage,
  canApprove,
}: {
  current: UstadsTab;
  canManage: boolean;
  canApprove: boolean;
}) {
  const t = useTranslations('lifecycle.tabs');
  const tabs = (['ustads', 'proposals', 'changes'] as const).filter((tab) =>
    tab === 'ustads' ? canManage : canApprove,
  );
  if (tabs.length < 2) return null;
  return (
    <nav aria-label={t('label')} className="mb-lg border-b border-rule">
      <ul className="-mb-px flex gap-md overflow-x-auto">
        {tabs.map((tab) => (
          <li key={tab}>
            <Link
              href={HREF[tab]}
              aria-current={tab === current ? 'page' : undefined}
              className={cn(
                'inline-flex min-h-11 items-center border-b-2 text-body-sm whitespace-nowrap transition-colors',
                tab === current
                  ? 'border-green font-medium text-ink-1'
                  : 'border-transparent text-ink-3 hover:text-ink-1',
              )}
            >
              {t(tab)}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
