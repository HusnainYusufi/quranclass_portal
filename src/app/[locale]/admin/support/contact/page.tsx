import type { Metadata } from 'next';
import { ArrowLeftIcon, ShieldAlertIcon } from 'lucide-react';
import { getFormatter, getNow, getTranslations } from 'next-intl/server';
import { Suspense } from 'react';
import { Forbidden } from '@/components/admin/forbidden';
import {
  DataTable,
  FilterChips,
  Pager,
  RowChevron,
  RowLink,
  THead,
  Th,
  compact,
  one,
  pick,
  uuidParam,
  type Chip,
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
import { listContactMessages } from '@/lib/api/contact';
import { CONTACT_STATUSES, CONTACT_TOPICS } from '@/lib/contact-shared';
import { requireArea } from '@/lib/auth/viewer';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('adminTrust.contact');
  return { title: t('title') };
}

const QUEUES = [...CONTACT_STATUSES, 'all'] as const;

/**
 * Messages from the public contact form (PRD §4). Safeguarding messages are
 * listed only for staff with support.safeguarding; the API enforces it.
 */
async function Inbox({ searchParams }: { searchParams: SearchParams }) {
  const viewer = await requireArea('admin');
  const t = await getTranslations('adminTrust.contact');
  if (!viewer.can('support.handle')) return <Forbidden title={t('title')} />;
  const tAdmin = await getTranslations('admin');
  const tCommon = await getTranslations('adminTrust.common');
  const format = await getFormatter();
  const now = await getNow();
  const safeguarding = viewer.can('support.safeguarding');

  const params = await searchParams;
  const queue = pick(params.queue, QUEUES) ?? 'NEW';
  const topics = CONTACT_TOPICS.filter((topic) => topic !== 'SAFEGUARDING' || safeguarding);
  const topic = pick(params.topic, topics);
  const q = one(params.q)?.trim().slice(0, 120) || undefined;
  const cursor = uuidParam(params.cursor);

  const page = await listContactMessages({
    status: queue === 'all' ? undefined : queue,
    topic,
    q,
    cursor,
    limit: 25,
  });
  const keep = compact({ queue, topic, q });
  const base = '/admin/support/contact';
  const chips: Chip[] = QUEUES.map((value) => ({
    key: value,
    label: t(`queue.${value}`),
    href: { pathname: base, query: compact({ ...keep, queue: value }) },
    current: value === queue,
  }));

  return (
    <>
      <ButtonLink href="/admin/support" variant="ghost" className="-ms-sm mb-sm">
        <ArrowLeftIcon aria-hidden="true" className="rtl:-scale-x-100" />
        {tAdmin('support')}
      </ButtonLink>
      <PageHeader eyebrow={tAdmin('eyebrow')} title={t('title')} />
      <FilterChips label={t('queues')} chips={chips} />
      <form
        method="get"
        action=""
        role="search"
        className="mb-md grid gap-sm rounded-xl border border-rule bg-paper-raised p-md sm:grid-cols-[2fr_1fr_auto]"
      >
        <input type="hidden" name="queue" value={queue} />
        <div className="space-y-1.5">
          <Label htmlFor="c-q" className="text-body-sm text-ink-2">
            {t('search')}
          </Label>
          <Input
            id="c-q"
            name="q"
            type="search"
            defaultValue={q}
            maxLength={120}
            placeholder={t('searchPlaceholder')}
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="c-topic" className="text-body-sm text-ink-2">
            {t('topic')}
          </Label>
          <NativeSelect id="c-topic" name="topic" defaultValue={topic ?? ''}>
            <option value="">{tCommon('any')}</option>
            {topics.map((value) => (
              <option key={value} value={value}>
                {t(`topics.${value}`)}
              </option>
            ))}
          </NativeSelect>
        </div>
        <div className="flex items-end">
          <Button type="submit" variant="outline" className="w-full">
            {tCommon('apply')}
          </Button>
        </div>
      </form>

      {page.items.length === 0 ? (
        <Notice title={t('empty')} />
      ) : (
        <DataTable caption={t('title')}>
          <THead>
            <Th>{t('from')}</Th>
            <Th className="hidden md:table-cell">{t('topic')}</Th>
            <Th className="hidden sm:table-cell">{t('status')}</Th>
            <Th className="hidden lg:table-cell">{t('received')}</Th>
            <Th className="w-10">
              <span className="sr-only">{tCommon('open')}</span>
            </Th>
          </THead>
          <tbody className="divide-y divide-rule">
            {page.items.map((message) => {
              const isSafeguarding = message.topic === 'SAFEGUARDING';
              return (
                <tr
                  key={message.id}
                  className="relative transition-colors hover:bg-paper-sunken/40"
                >
                  <td className="px-md py-sm">
                    <span dir="ltr" className="font-mono block text-[0.8125rem] text-ink-3">
                      {message.number}
                    </span>
                    <RowLink href={`${base}/${message.id}`}>
                      <span dir="auto">{message.name}</span>
                    </RowLink>
                    <span dir="ltr" className="block text-body-sm text-ink-3">
                      {message.email}
                    </span>
                  </td>
                  <td className="hidden px-md py-sm md:table-cell">
                    <span
                      className={
                        isSafeguarding
                          ? 'inline-flex items-center gap-1 font-medium text-danger'
                          : 'text-ink-2'
                      }
                    >
                      {isSafeguarding && <ShieldAlertIcon aria-hidden="true" className="size-4" />}
                      {t(`topics.${message.topic}`)}
                    </span>
                  </td>
                  <td className="hidden px-md py-sm text-ink-2 sm:table-cell">
                    {t(`statuses.${message.status}`)}
                  </td>
                  <td className="hidden px-md py-sm text-ink-3 lg:table-cell">
                    {format.relativeTime(new Date(message.createdAt), now)}
                  </td>
                  <RowChevron />
                </tr>
              );
            })}
          </tbody>
        </DataTable>
      )}
      <Pager
        first={cursor ? { pathname: base, query: keep } : undefined}
        next={
          page.nextCursor
            ? { pathname: base, query: { ...keep, cursor: page.nextCursor } }
            : undefined
        }
        firstLabel={tCommon('first')}
        nextLabel={tCommon('next')}
      />
    </>
  );
}

export default function ContactInboxPage({ searchParams }: { searchParams: SearchParams }) {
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
      <Inbox searchParams={searchParams} />
    </Suspense>
  );
}
