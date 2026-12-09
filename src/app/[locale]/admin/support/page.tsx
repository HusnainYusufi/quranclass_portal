import type { Metadata } from 'next';
import { InboxIcon, ShieldAlertIcon } from 'lucide-react';
import { getFormatter, getNow, getTranslations } from 'next-intl/server';
import { Suspense } from 'react';
import { Forbidden } from '@/components/admin/forbidden';
import { SearchBox } from '@/components/admin/search-box';
import { BulkBar, BulkCheckbox } from '@/components/admin-platform/bulk-bar';
import {
  DataTable,
  FilterChips,
  Pager,
  RowChevron,
  RowLink,
  ShortId,
  THead,
  Th,
  compact,
  pick,
  uuidParam,
  type Chip,
  type SearchParams,
} from '@/components/admin-trust/listing';
import { PriorityPill, TicketStatusPill } from '@/components/admin-trust/status';
import { PageHeader } from '@/components/app/page-header';
import { ButtonLink } from '@/components/ui/button-link';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { NativeSelect } from '@/components/ui/native-select';
import { Notice } from '@/components/ui/notice';
import { Skeleton } from '@/components/ui/skeleton';
import {
  listStaffTickets,
  SAFEGUARDING_CATEGORY,
  TICKET_CATEGORIES,
  TICKET_PRIORITIES,
  type TicketFilters,
} from '@/lib/api/admin-support';
import { searchTerm } from '@/lib/api/admin-platform-shared';
import { requireArea } from '@/lib/auth/viewer';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('admin');
  return { title: t('support') };
}

const QUEUES = [
  'open',
  'mine',
  'unassigned',
  'inProgress',
  'waiting',
  'resolved',
  'all',
  'safeguarding',
] as const;
type Queue = (typeof QUEUES)[number];

const PRESET: Record<Queue, TicketFilters> = {
  open: { status: 'OPEN' },
  mine: { assignee: 'me' },
  unassigned: { assignee: 'none' },
  inProgress: { status: 'IN_PROGRESS' },
  waiting: { status: 'WAITING_ON_REQUESTER' },
  resolved: { status: 'RESOLVED' },
  all: {},
  safeguarding: { category: SAFEGUARDING_CATEGORY },
};

/** The support desk queue (PRD §22). Child-safety reports need support.safeguarding. */
async function Desk({ searchParams }: { searchParams: SearchParams }) {
  const viewer = await requireArea('admin');
  const tAdmin = await getTranslations('admin');
  if (!viewer.can('support.handle')) return <Forbidden title={tAdmin('support')} />;
  const t = await getTranslations('adminTrust.support');
  const tContact = await getTranslations('adminTrust.contact');
  const tCommon = await getTranslations('adminTrust.common');
  const tCategory = await getTranslations('adminTrust.enums.ticketCategory');
  const tPriority = await getTranslations('adminTrust.enums.ticketPriority');
  const format = await getFormatter();
  const now = await getNow();
  const safeguarding = viewer.can('support.safeguarding');

  const params = await searchParams;
  const allowedQueues = QUEUES.filter((queue) => queue !== 'safeguarding' || safeguarding);
  const queue = pick(params.queue, allowedQueues) ?? 'open';
  const category = queue === 'safeguarding' ? undefined : pick(params.category, TICKET_CATEGORIES);
  const priority = pick(params.priority, TICKET_PRIORITIES);
  const cursor = uuidParam(params.cursor);
  const { raw, q } = searchTerm(params.q);
  const tSearch = await getTranslations('adminPlatform.search');
  const tBulk = await getTranslations('adminPlatform.bulk');

  const filters: TicketFilters = {
    ...PRESET[queue],
    ...(category && (category !== SAFEGUARDING_CATEGORY || safeguarding) ? { category } : {}),
    ...(priority ? { priority } : {}),
    ...(q ? { q } : {}),
  };
  const page = await listStaffTickets({ ...filters, cursor, limit: 25 });
  const keep = compact({ queue, category, priority, q });
  const base = '/admin/support';

  const chips: Chip[] = allowedQueues.map((value) => ({
    key: value,
    label: t(`queue.${value}`),
    href: { pathname: base, query: compact({ ...keep, queue: value, cursor: undefined }) },
    current: value === queue,
    alert: value === 'safeguarding',
  }));
  const categories = TICKET_CATEGORIES.filter(
    (value) => value !== SAFEGUARDING_CATEGORY || safeguarding,
  );

  return (
    <>
      <PageHeader
        eyebrow={tAdmin('eyebrow')}
        title={tAdmin('support')}
        actions={
          <ButtonLink href="/admin/support/contact" variant="outline">
            <InboxIcon aria-hidden="true" />
            {tContact('linkFromSupport')}
          </ButtonLink>
        }
      />
      <FilterChips label={t('queues')} chips={chips} />
      <SearchBox
        id="tickets-q"
        value={raw}
        placeholder={tSearch('tickets')}
        keep={{ queue, category, priority }}
        pathname={base}
      />
      <form
        method="get"
        action=""
        className="mb-md grid gap-sm rounded-xl border border-rule bg-paper-raised p-md sm:grid-cols-[1fr_1fr_auto]"
      >
        <input type="hidden" name="queue" value={queue} />
        {q && <input type="hidden" name="q" value={q} />}
        {queue !== 'safeguarding' && (
          <div className="space-y-1.5">
            <Label htmlFor="f-category" className="text-body-sm text-ink-2">
              {t('category')}
            </Label>
            <NativeSelect id="f-category" name="category" defaultValue={category ?? ''}>
              <option value="">{tCommon('any')}</option>
              {categories.map((value) => (
                <option key={value} value={value}>
                  {tCategory(value)}
                </option>
              ))}
            </NativeSelect>
          </div>
        )}
        <div className="space-y-1.5">
          <Label htmlFor="f-priority" className="text-body-sm text-ink-2">
            {t('priority')}
          </Label>
          <NativeSelect id="f-priority" name="priority" defaultValue={priority ?? ''}>
            <option value="">{tCommon('any')}</option>
            {TICKET_PRIORITIES.map((value) => (
              <option key={value} value={value}>
                {tPriority(value)}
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
        <Notice title={t('emptyTitle')}>
          <p>{t(queue === 'mine' ? 'emptyMine' : 'emptyBody')}</p>
        </Notice>
      ) : (
        <>
          <BulkBar
            formId="tickets-bulk"
            kind="tickets"
            labels={Object.fromEntries(page.items.map((ticket) => [ticket.id, ticket.number]))}
          />
          <DataTable caption={t('caption')}>
            <THead>
              <Th className="w-10">
                <span className="sr-only">{tBulk('select')}</span>
              </Th>
              <Th>{t('subject')}</Th>
              <Th className="hidden md:table-cell">{t('category')}</Th>
              <Th>{t('priority')}</Th>
              <Th className="hidden sm:table-cell">{t('status')}</Th>
              <Th className="hidden lg:table-cell">{t('assignee')}</Th>
              <Th className="hidden xl:table-cell">{t('updated')}</Th>
              <Th className="w-10">
                <span className="sr-only">{tCommon('open')}</span>
              </Th>
            </THead>
            <tbody className="divide-y divide-rule">
              {page.items.map((ticket) => {
                const isSafeguarding = ticket.category === SAFEGUARDING_CATEGORY;
                return (
                  <tr
                    key={ticket.id}
                    className="relative transition-colors hover:bg-paper-sunken/40"
                  >
                    <td className="py-sm ps-md">
                      <BulkCheckbox
                        formId="tickets-bulk"
                        id={ticket.id}
                        label={tBulk('selectItem', { item: ticket.number })}
                      />
                    </td>
                    <td className="px-md py-sm">
                      <span dir="ltr" className="font-mono block text-[0.8125rem] text-ink-3">
                        {ticket.number}
                      </span>
                      <RowLink href={`${base}/${ticket.id}`}>
                        <span dir="auto">{ticket.subject}</span>
                      </RowLink>
                    </td>
                    <td className="hidden px-md py-sm md:table-cell">
                      <span
                        className={
                          isSafeguarding
                            ? 'inline-flex items-center gap-1 font-medium text-danger'
                            : 'text-ink-2'
                        }
                      >
                        {isSafeguarding && (
                          <ShieldAlertIcon aria-hidden="true" className="size-4" />
                        )}
                        {tCategory(ticket.category)}
                      </span>
                    </td>
                    <td className="px-md py-sm">
                      <PriorityPill priority={ticket.priority} />
                    </td>
                    <td className="hidden px-md py-sm sm:table-cell">
                      <TicketStatusPill status={ticket.status} />
                    </td>
                    <td className="hidden px-md py-sm text-ink-2 lg:table-cell">
                      {ticket.assigneeId === null ? (
                        <span className="text-ink-3">{t('unassigned')}</span>
                      ) : ticket.assigneeId === viewer.me.id ? (
                        t('you')
                      ) : (
                        <ShortId id={ticket.assigneeId} />
                      )}
                    </td>
                    <td className="hidden px-md py-sm text-ink-3 xl:table-cell">
                      {format.relativeTime(new Date(ticket.updatedAt), now)}
                    </td>
                    <RowChevron />
                  </tr>
                );
              })}
            </tbody>
          </DataTable>
        </>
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

export default function SupportPage({ searchParams }: { searchParams: SearchParams }) {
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
      <Desk searchParams={searchParams} />
    </Suspense>
  );
}
