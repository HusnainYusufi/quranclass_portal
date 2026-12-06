import type { Metadata } from 'next';
import { getFormatter, getLocale, getTranslations } from 'next-intl/server';
import { Suspense } from 'react';
import { Forbidden } from '@/components/admin/forbidden';
import { AddHolidayDialog, RemoveHolidayDialog } from '@/components/admin-ops/holiday-actions';
import { Hint, ModuleHeader } from '@/components/admin-ops/module-header';
import { OpsTable } from '@/components/admin-ops/ops-table';
import { ListSkeleton } from '@/components/admin-ops/states';
import { Notice } from '@/components/ui/notice';
import { listHolidays } from '@/lib/api/admin-catalog';
import { requireArea } from '@/lib/auth/viewer';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('adminOps.nav');
  return { title: t('holidays') };
}

const DAY_MS = 86_400_000;

/** Platform-wide days off in Pakistan time (PRD §8): no classes can be booked. */
async function Holidays() {
  const viewer = await requireArea('admin');
  if (!viewer.can('catalog.manage')) {
    return <Forbidden title={(await getTranslations('adminOps.nav'))('holidays')} />;
  }
  const t = await getTranslations('adminOps.holidays');
  const tCommon = await getTranslations('adminOps.common');
  const format = await getFormatter();
  const locale = await getLocale();
  const holidays = await listHolidays();
  const day = (iso: string) =>
    format.dateTime(new Date(`${iso}T00:00:00Z`), {
      weekday: 'short',
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      timeZone: 'UTC',
    });
  const length = (from: string, to: string) =>
    Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / DAY_MS) + 1;

  return (
    <>
      <ModuleHeader
        module="catalog"
        current="holidays"
        viewer={viewer}
        actions={<AddHolidayDialog />}
      />
      <Hint>{t('hint')}</Hint>
      {holidays.length === 0 ? (
        <Notice title={t('emptyTitle')}>
          <p>{t('emptyBody')}</p>
        </Notice>
      ) : (
        <OpsTable
          caption={t('caption')}
          rows={holidays}
          rowKey={(h) => h.id}
          columns={[
            {
              key: 'name',
              header: t('name'),
              cell: (h) => (
                <span dir="auto">{locale === 'ur' && h.nameUr ? h.nameUr : h.name}</span>
              ),
            },
            {
              key: 'dates',
              header: t('dates'),
              cell: (h) => (
                <span className="tabular">
                  {h.startsOn === h.endsOn
                    ? day(h.startsOn)
                    : `${day(h.startsOn)} – ${day(h.endsOn)}`}
                </span>
              ),
            },
            {
              key: 'length',
              header: t('length'),
              numeric: true,
              hideBelow: 'sm',
              cell: (h) => tCommon('days', { count: length(h.startsOn, h.endsOn) }),
            },
            {
              key: 'remove',
              header: tCommon('actions'),
              interactive: true,
              cell: (h) => <RemoveHolidayDialog holidayId={h.id} name={h.name} />,
            },
          ]}
        />
      )}
    </>
  );
}

export default function HolidaysPage() {
  return (
    <Suspense fallback={<ListSkeleton />}>
      <Holidays />
    </Suspense>
  );
}
