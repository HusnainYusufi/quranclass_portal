import { getTranslations } from 'next-intl/server';
import { FilterChips } from '@/components/admin-trust/listing';
import type { DeliveryStatus } from '@/lib/api/admin-platform-shared';
import { cn } from '@/lib/utils';

/** Delivery history and Templates, the two views of the Notifications module. */
export async function NotificationsNav({ current }: { current: 'deliveries' | 'templates' }) {
  const t = await getTranslations('adminPlatform.notifications.tabs');
  return (
    <FilterChips
      label={t('deliveries')}
      chips={[
        {
          key: 'deliveries',
          label: t('deliveries'),
          href: '/admin/notifications',
          current: current === 'deliveries',
        },
        {
          key: 'templates',
          label: t('templates'),
          href: '/admin/notifications/templates',
          current: current === 'templates',
        },
      ]}
    />
  );
}

const TONE: Record<DeliveryStatus, string> = {
  QUEUED: 'border-rule text-ink-2',
  SENT: 'border-green/30 bg-green/10 text-green',
  FAILED: 'border-danger/30 bg-danger/10 text-danger',
  SKIPPED: 'border-gold/40 bg-gold/10 text-gold-ink',
};

export async function DeliveryStatusPill({ status }: { status: DeliveryStatus }) {
  const t = await getTranslations('adminPlatform.deliveryStatus');
  return (
    <span
      className={cn(
        'inline-flex items-center rounded-full border px-2 py-0.5 text-[0.75rem] whitespace-nowrap',
        TONE[status],
      )}
    >
      {t(status)}
    </span>
  );
}
