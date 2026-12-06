import { BellOffIcon, Settings2Icon } from 'lucide-react';
import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { Suspense } from 'react';
import { PageHeader } from '@/components/app/page-header';
import { requireMember } from '@/components/learner/access';
import { ActionButton } from '@/components/learner/action-button';
import { zonedFormatter } from '@/components/learner/format-server';
import { NotificationItem } from '@/components/learner/inbox/notification-item';
import { ListSkeleton, LoadError } from '@/components/learner/page-states';
import { dateInZone } from '@/components/learner/zoned-format';
import { ButtonLink } from '@/components/ui/button-link';
import { Link } from '@/i18n/navigation';
import { listNotifications, type NotificationView } from '@/lib/api/notifications';
import { cn } from '@/lib/utils';
import { markAllReadAction } from './actions';

type SearchParams = Promise<{ filter?: string; cursor?: string }>;

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('learner.notifications');
  return { title: t('metaTitle') };
}

async function Inbox({ searchParams }: { searchParams: SearchParams }) {
  const viewer = await requireMember();
  const t = await getTranslations('learner.notifications');
  const zone = viewer.me.timezone;
  const z = await zonedFormatter(zone);
  const { filter, cursor } = await searchParams;
  const unreadOnly = filter === 'unread';
  const safeCursor = cursor && /^[\w-]{1,200}$/.test(cursor) ? cursor : undefined;

  let items: NotificationView[];
  let nextCursor: string | null;
  try {
    const page = await listNotifications({
      unread: unreadOnly ? true : undefined,
      cursor: safeCursor,
      limit: 30,
    });
    items = page.items;
    nextCursor = page.nextCursor;
  } catch {
    return <LoadError />;
  }

  const now = new Date();
  const today = dateInZone(now, zone);
  const yesterday = dateInZone(new Date(now.getTime() - 24 * 60 * 60 * 1000), zone);
  const groups = new Map<string, NotificationView[]>();
  for (const item of items) {
    const day = dateInZone(item.createdAt, zone);
    groups.set(day, [...(groups.get(day) ?? []), item]);
  }
  const dayLabel = (day: string) =>
    day === today
      ? t('today')
      : day === yesterday
        ? t('yesterday')
        : z.calendar(day, { dateStyle: 'long' });
  const hasUnread = items.some((item) => !item.readAt);

  return (
    <>
      <div className="mb-lg flex flex-wrap items-center justify-between gap-sm">
        <nav aria-label={t('filter')} className="flex gap-xs">
          {(['all', 'unread'] as const).map((value) => {
            const active = (value === 'unread') === unreadOnly;
            return (
              <Link
                key={value}
                href={
                  value === 'unread' ? '/app/notifications?filter=unread' : '/app/notifications'
                }
                aria-current={active ? 'page' : undefined}
                className={cn(
                  'inline-flex min-h-11 items-center rounded-full border px-md text-body-sm transition-colors duration-[250ms] motion-reduce:transition-none',
                  active
                    ? 'border-green bg-green text-on-green'
                    : 'border-rule-strong text-ink-2 hover:border-green',
                )}
              >
                {t(`filters.${value}`)}
              </Link>
            );
          })}
        </nav>
        {hasUnread && (
          <ActionButton action={markAllReadAction} done={t('allRead')} variant="ghost" size="sm">
            {t('markAll')}
          </ActionButton>
        )}
      </div>

      {items.length === 0 ? (
        <div className="flex flex-col items-center gap-sm rounded-xl border border-dashed border-rule-strong px-md py-2xl text-center">
          <BellOffIcon aria-hidden="true" className="size-6 text-ink-4" />
          <p className="text-body font-medium text-ink-1">
            {unreadOnly ? t('emptyUnread') : t('emptyTitle')}
          </p>
          <p className="max-w-[44ch] text-body-sm text-ink-3">{t('emptyBody')}</p>
        </div>
      ) : (
        <div className="space-y-lg">
          {[...groups.entries()].map(([day, list]) => (
            <section key={day} className="space-y-xs">
              <h2 className="label-caps text-ink-3">{dayLabel(day)}</h2>
              <ul className="divide-y divide-rule overflow-hidden rounded-xl border border-rule bg-paper-raised">
                {list.map((item) => (
                  <li key={item.id}>
                    <NotificationItem
                      id={item.id}
                      title={item.title}
                      body={item.body}
                      link={item.link}
                      unread={!item.readAt}
                      time={z.time(item.createdAt)}
                    />
                  </li>
                ))}
              </ul>
            </section>
          ))}
          {nextCursor && (
            <div className="flex justify-center">
              <ButtonLink
                href={{
                  pathname: '/app/notifications',
                  query: unreadOnly
                    ? { filter: 'unread', cursor: nextCursor }
                    : { cursor: nextCursor },
                }}
                variant="outline"
              >
                {t('older')}
              </ButtonLink>
            </div>
          )}
        </div>
      )}
    </>
  );
}

export default async function NotificationsPage({ searchParams }: { searchParams: SearchParams }) {
  const t = await getTranslations('learner.notifications');
  return (
    <>
      <PageHeader
        eyebrow={t('eyebrow')}
        title={t('title')}
        actions={
          <ButtonLink href="/app/settings/notifications" variant="outline">
            <Settings2Icon aria-hidden="true" />
            {t('settings')}
          </ButtonLink>
        }
      />
      <Suspense fallback={<ListSkeleton rows={6} />}>
        <Inbox searchParams={searchParams} />
      </Suspense>
    </>
  );
}
