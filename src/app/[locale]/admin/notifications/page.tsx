import type { Metadata } from 'next';
import { DownloadIcon } from 'lucide-react';
import { getFormatter, getTranslations } from 'next-intl/server';
import { Suspense } from 'react';
import { Forbidden } from '@/components/admin/forbidden';
import { SearchBox } from '@/components/admin/search-box';
import { BulkBar, BulkCheckbox } from '@/components/admin-platform/bulk-bar';
import {
  DeliveryStatusPill,
  NotificationsNav,
} from '@/components/admin-platform/notifications-nav';
import {
  DataTable,
  Pager,
  RowChevron,
  RowLink,
  THead,
  Th,
  compact,
  pick,
  uuidParam,
  type SearchParams,
} from '@/components/admin-trust/listing';
import { PageHeader } from '@/components/app/page-header';
import { Button } from '@/components/ui/button';
import { ButtonLink } from '@/components/ui/button-link';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { NativeSelect } from '@/components/ui/native-select';
import { Notice } from '@/components/ui/notice';
import { Skeleton } from '@/components/ui/skeleton';
import { listDeliveries } from '@/lib/api/admin-platform';
import {
  DELIVERY_STATUSES,
  NOTIFICATION_CHANNELS,
  isResendable,
  searchTerm,
} from '@/lib/api/admin-platform-shared';
import { requireArea } from '@/lib/auth/viewer';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('admin');
  return { title: t('notifications') };
}

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;
const TEMPLATE = /^[a-z0-9_.-]{2,100}$/;

function one(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

/** Delivery history of every email, SMS, push and WhatsApp message (PRD §18, §19). */
async function Deliveries({ searchParams }: { searchParams: SearchParams }) {
  const viewer = await requireArea('admin');
  const tAdmin = await getTranslations('admin');
  if (!viewer.can('settings.manage') && !viewer.can('audit.read') && !viewer.can('support.handle'))
    return <Forbidden title={tAdmin('notifications')} />;
  const t = await getTranslations('adminPlatform.notifications.deliveries');
  const tSearch = await getTranslations('adminPlatform.search');
  const tChannel = await getTranslations('adminPlatform.channel');
  const tStatus = await getTranslations('adminPlatform.deliveryStatus');
  const tBulk = await getTranslations('adminPlatform.bulk');
  const format = await getFormatter();
  const canResend = viewer.can('settings.manage') || viewer.can('support.handle');

  const params = await searchParams;
  const { raw, q } = searchTerm(params.q);
  const channel = pick(params.channel, NOTIFICATION_CHANNELS);
  const status = pick(params.status, DELIVERY_STATUSES);
  const rawTemplate = one(params.template)?.trim();
  const template = rawTemplate && TEMPLATE.test(rawTemplate) ? rawTemplate : undefined;
  const from = ISO_DATE.test(one(params.from) ?? '') ? one(params.from) : undefined;
  const to = ISO_DATE.test(one(params.to) ?? '') ? one(params.to) : undefined;
  const userId = uuidParam(params.userId);
  const cursor = uuidParam(params.cursor);
  const filters = compact({ q, channel, status, template, from, to, userId });
  const page = await listDeliveries({ ...filters, cursor, limit: 25 });
  const base = '/admin/notifications';
  const csv = `/api/export/csv?${new URLSearchParams(
    Object.entries({ kind: 'notifications.deliveries', ...filters }).filter(
      (entry): entry is [string, string] => typeof entry[1] === 'string',
    ),
  ).toString()}`;
  const when = (iso: string) =>
    format.dateTime(new Date(iso), {
      dateStyle: 'medium',
      timeStyle: 'short',
      timeZone: viewer.me.timezone,
    });

  return (
    <>
      <PageHeader
        eyebrow={tAdmin('eyebrow')}
        title={tAdmin('notifications')}
        actions={
          <ButtonLink href={csv} variant="outline" prefetch={false}>
            <DownloadIcon aria-hidden="true" />
            {t('export')}
          </ButtonLink>
        }
      />
      <NotificationsNav current="deliveries" />
      <p className="mb-md max-w-prose text-body-sm text-ink-3">{t('hint')}</p>
      <SearchBox
        id="deliveries-q"
        value={raw}
        placeholder={tSearch('deliveries')}
        keep={{ channel, status, template, from, to, userId }}
        pathname={base}
      />
      <form
        method="get"
        action=""
        aria-label={t('filters')}
        className="mb-md grid gap-sm rounded-xl border border-rule bg-paper-raised p-md sm:grid-cols-2 lg:grid-cols-[repeat(5,minmax(0,1fr))_auto]"
      >
        {q && <input type="hidden" name="q" value={q} />}
        {userId && <input type="hidden" name="userId" value={userId} />}
        <div className="space-y-1.5">
          <Label htmlFor="f-channel" className="text-body-sm text-ink-2">
            {t('channel')}
          </Label>
          <NativeSelect id="f-channel" name="channel" defaultValue={channel ?? ''}>
            <option value="">{t('any')}</option>
            {NOTIFICATION_CHANNELS.map((value) => (
              <option key={value} value={value}>
                {tChannel(value)}
              </option>
            ))}
          </NativeSelect>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="f-status" className="text-body-sm text-ink-2">
            {t('status')}
          </Label>
          <NativeSelect id="f-status" name="status" defaultValue={status ?? ''}>
            <option value="">{t('any')}</option>
            {DELIVERY_STATUSES.map((value) => (
              <option key={value} value={value}>
                {tStatus(value)}
              </option>
            ))}
          </NativeSelect>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="f-template" className="text-body-sm text-ink-2">
            {t('template')}
          </Label>
          <Input
            id="f-template"
            name="template"
            dir="ltr"
            defaultValue={template ?? ''}
            placeholder={t('templatePlaceholder')}
            pattern="[a-z0-9_.\-]{2,100}"
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="f-from" className="text-body-sm text-ink-2">
            {t('from')}
          </Label>
          <Input id="f-from" name="from" type="date" defaultValue={from ?? ''} />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="f-to" className="text-body-sm text-ink-2">
            {t('to')}
          </Label>
          <Input id="f-to" name="to" type="date" defaultValue={to ?? ''} />
        </div>
        <div className="flex items-end gap-xs">
          <Button type="submit" variant="outline" className="flex-1">
            {t('apply')}
          </Button>
        </div>
      </form>
      {Object.keys(filters).length > 0 && (
        <p className="-mt-xs mb-md">
          <ButtonLink href={base} variant="ghost" size="sm">
            {t('reset')}
          </ButtonLink>
        </p>
      )}

      {page.items.length === 0 ? (
        <Notice title={t('emptyTitle')}>
          <p>{t('emptyBody')}</p>
        </Notice>
      ) : (
        <>
          {canResend && (
            <BulkBar
              formId="deliveries-bulk"
              kind="deliveries"
              labels={Object.fromEntries(
                page.items.map((item) => [item.id, `${item.templateKey} · ${item.user.name}`]),
              )}
            />
          )}
          <DataTable caption={t('caption')}>
            <THead>
              {canResend && (
                <Th className="w-10">
                  <span className="sr-only">{tBulk('select')}</span>
                </Th>
              )}
              <Th>{t('recipient')}</Th>
              <Th className="hidden md:table-cell">{t('template')}</Th>
              <Th>{t('channel')}</Th>
              <Th>{t('status')}</Th>
              <Th className="hidden lg:table-cell">{t('attempts')}</Th>
              <Th className="hidden sm:table-cell">{t('created')}</Th>
              <Th className="w-10">
                <span className="sr-only">{t('open')}</span>
              </Th>
            </THead>
            <tbody className="divide-y divide-rule">
              {page.items.map((item) => (
                <tr key={item.id} className="relative transition-colors hover:bg-paper-sunken/40">
                  {canResend && (
                    <td className="py-sm ps-md">
                      {isResendable(item) && (
                        <BulkCheckbox
                          formId="deliveries-bulk"
                          id={item.id}
                          label={tBulk('selectItem', {
                            item: `${item.templateKey}, ${item.user.name}`,
                          })}
                        />
                      )}
                    </td>
                  )}
                  <td className="px-md py-sm">
                    <RowLink href={`${base}/${item.id}`}>
                      <span dir="auto">{item.user.name}</span>
                    </RowLink>
                    {item.user.email && (
                      <span dir="ltr" className="block truncate text-body-sm text-ink-3">
                        {item.user.email}
                      </span>
                    )}
                  </td>
                  <td className="hidden px-md py-sm md:table-cell">
                    <span dir="ltr" className="font-mono text-[0.8125rem] text-ink-2">
                      {item.templateKey}
                    </span>
                  </td>
                  <td className="px-md py-sm text-ink-2">{tChannel(item.channel)}</td>
                  <td className="px-md py-sm">
                    <DeliveryStatusPill status={item.status} />
                    {item.lastError && item.status !== 'SENT' && (
                      <span
                        className="mt-0.5 block max-w-56 truncate text-[0.75rem] text-ink-3"
                        title={item.lastError}
                      >
                        {item.lastError}
                      </span>
                    )}
                  </td>
                  <td className="hidden px-md py-sm tabular text-ink-2 lg:table-cell">
                    {item.attempts}
                  </td>
                  <td className="hidden px-md py-sm text-ink-3 sm:table-cell">
                    {when(item.createdAt)}
                  </td>
                  <RowChevron />
                </tr>
              ))}
            </tbody>
          </DataTable>
        </>
      )}
      <Pager
        first={cursor ? { pathname: base, query: filters } : undefined}
        next={
          page.nextCursor
            ? { pathname: base, query: { ...filters, cursor: page.nextCursor } }
            : undefined
        }
        firstLabel={t('first')}
        nextLabel={t('next')}
      />
    </>
  );
}

export default function NotificationsPage({ searchParams }: { searchParams: SearchParams }) {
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
      <Deliveries searchParams={searchParams} />
    </Suspense>
  );
}
