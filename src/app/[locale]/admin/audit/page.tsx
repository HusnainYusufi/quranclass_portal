import type { Metadata } from 'next';
import { ChevronDownIcon, FilterIcon, XIcon } from 'lucide-react';
import { getFormatter, getTranslations } from 'next-intl/server';
import { Suspense } from 'react';
import { Forbidden } from '@/components/admin/forbidden';
import { AuditTabs } from '@/components/admin-trust/audit-tabs';
import { JsonView } from '@/components/admin-trust/json-view';
import {
  Fact,
  Pager,
  compact,
  one,
  uuidParam,
  type SearchParams,
} from '@/components/admin-trust/listing';
import { PageHeader } from '@/components/app/page-header';
import { Button } from '@/components/ui/button';
import { ButtonLink } from '@/components/ui/button-link';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Notice } from '@/components/ui/notice';
import { Skeleton } from '@/components/ui/skeleton';
import { Link } from '@/i18n/navigation';
import { listAuditLogs, type AuditLog } from '@/lib/api/audit';
import { requireArea } from '@/lib/auth/viewer';
import { zonedLocalToIso } from '@/lib/time';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('admin');
  return { title: t('audit') };
}

/** Entity types the API writes today, offered as suggestions. Any value can be typed. */
const ENTITY_TYPES = [
  'assessment',
  'booking',
  'booking_request',
  'certificate',
  'class_session',
  'commission_rule',
  'coupon',
  'curriculum',
  'feature_flag',
  'holiday',
  'invoice',
  'lesson_assignment',
  'package',
  'payment',
  'payment_account',
  'payout',
  'refund',
  'review',
  'role',
  'setting',
  'teacher',
  'teacher_application',
  'teacher_earning',
  'ticket',
  'user',
] as const;

const DATE = /^\d{4}-\d{2}-\d{2}$/;

function text(value: string | string[] | undefined, max: number): string | undefined {
  const raw = one(value)?.trim();
  return raw ? raw.slice(0, max) : undefined;
}

function dateValue(value: string | string[] | undefined): string | undefined {
  const raw = one(value);
  return raw && DATE.test(raw) ? raw : undefined;
}

/** The audit trail (PRD §28): every consequential change, who made it and what it touched. */
async function Audit({ searchParams }: { searchParams: SearchParams }) {
  const viewer = await requireArea('admin');
  const tAdmin = await getTranslations('admin');
  if (!viewer.can('audit.read')) return <Forbidden title={tAdmin('audit')} />;
  const t = await getTranslations('adminTrust.audit');
  const tCommon = await getTranslations('adminTrust.common');
  const format = await getFormatter();
  const tz = viewer.me.timezone;

  const params = await searchParams;
  const entityType = text(params.entityType, 60);
  const entityId = text(params.entityId, 100);
  const actorId = uuidParam(params.actorId);
  const actionRaw = text(params.action, 100);
  const action = actionRaw && actionRaw.length >= 2 ? actionRaw : undefined;
  const fromDate = dateValue(params.from);
  const toDate = dateValue(params.to);
  const cursor = uuidParam(params.cursor);
  const from = fromDate ? (zonedLocalToIso(`${fromDate}T00:00`, tz) ?? undefined) : undefined;
  const to = toDate ? (zonedLocalToIso(`${toDate}T23:59`, tz) ?? undefined) : undefined;

  const page = await listAuditLogs({
    entityType,
    entityId,
    actorId,
    action,
    from,
    to,
    cursor,
    limit: 50,
  });
  const base = '/admin/audit';
  const keep = compact({ entityType, entityId, actorId, action, from: fromDate, to: toDate });
  const filtered = Object.keys(keep).length > 0;
  const when = (iso: string) =>
    format.dateTime(new Date(iso), {
      dateStyle: 'medium',
      timeStyle: 'medium',
      timeZone: tz,
    });

  return (
    <>
      <PageHeader eyebrow={tAdmin('eyebrow')} title={tAdmin('audit')} />
      <AuditTabs current="log" />
      <form
        method="get"
        action=""
        className="mb-md grid gap-sm rounded-xl border border-rule bg-paper-raised p-md sm:grid-cols-2 lg:grid-cols-3"
      >
        <div className="space-y-1.5">
          <Label htmlFor="a-type" className="text-body-sm text-ink-2">
            {t('entityType')}
          </Label>
          <Input
            id="a-type"
            name="entityType"
            list="a-types"
            dir="ltr"
            maxLength={60}
            defaultValue={entityType}
            className="font-mono"
          />
          <datalist id="a-types">
            {ENTITY_TYPES.map((value) => (
              <option key={value} value={value} />
            ))}
          </datalist>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="a-id" className="text-body-sm text-ink-2">
            {t('entityId')}
          </Label>
          <Input
            id="a-id"
            name="entityId"
            dir="ltr"
            maxLength={100}
            defaultValue={entityId}
            className="font-mono"
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="a-actor" className="text-body-sm text-ink-2">
            {t('actorId')}
          </Label>
          <Input
            id="a-actor"
            name="actorId"
            dir="ltr"
            maxLength={36}
            defaultValue={actorId}
            className="font-mono"
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="a-action" className="text-body-sm text-ink-2">
            {t('action')}
          </Label>
          <Input
            id="a-action"
            name="action"
            list="a-actions"
            dir="ltr"
            maxLength={100}
            defaultValue={action}
            aria-describedby="a-action-hint"
            className="font-mono"
          />
          <datalist id="a-actions">
            {ENTITY_TYPES.map((value) => (
              <option key={value} value={`${value}.`} />
            ))}
          </datalist>
          <p id="a-action-hint" className="text-body-sm text-ink-3">
            {t('actionHint')}
          </p>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="a-from" className="text-body-sm text-ink-2">
            {t('from')}
          </Label>
          <Input id="a-from" name="from" type="date" defaultValue={fromDate} />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="a-to" className="text-body-sm text-ink-2">
            {t('to')}
          </Label>
          <Input id="a-to" name="to" type="date" defaultValue={toDate} />
        </div>
        <div className="flex flex-wrap items-center justify-end gap-sm sm:col-span-2 lg:col-span-3">
          <p className="me-auto text-body-sm text-ink-3">{t('timezoneNote', { tz })}</p>
          {filtered && (
            <ButtonLink href={base} variant="ghost">
              <XIcon aria-hidden="true" />
              {tCommon('clear')}
            </ButtonLink>
          )}
          <Button type="submit" variant="outline">
            <FilterIcon aria-hidden="true" />
            {tCommon('apply')}
          </Button>
        </div>
      </form>

      {page.items.length === 0 ? (
        <Notice title={t('emptyTitle')}>
          <p>{t(filtered ? 'noMatchBody' : 'emptyBody')}</p>
        </Notice>
      ) : (
        <ol
          aria-label={t('caption')}
          className="divide-y divide-rule overflow-hidden rounded-2xl border border-rule bg-paper-raised"
        >
          {page.items.map((log) => (
            <AuditRow key={log.id} log={log} when={when(log.createdAt)} base={base} />
          ))}
        </ol>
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

async function AuditRow({ log, when, base }: { log: AuditLog; when: string; base: string }) {
  const t = await getTranslations('adminTrust.audit');
  const hasMetadata = log.metadata !== null && Object.keys(log.metadata).length > 0;
  const linkClass = 'text-green underline-offset-4 hover:underline';
  return (
    <li>
      <details className="group">
        <summary className="grid min-h-14 cursor-pointer list-none grid-cols-[minmax(0,1fr)_auto] items-center gap-x-md gap-y-0.5 px-md py-sm transition-colors hover:bg-paper-sunken/40 focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none md:grid-cols-[12rem_minmax(0,1fr)_minmax(0,1fr)_minmax(0,1fr)_auto] [&::-webkit-details-marker]:hidden">
          <time
            dateTime={log.createdAt}
            className="order-2 tabular text-body-sm text-ink-3 md:order-none"
          >
            {when}
          </time>
          <span
            dir="ltr"
            className="font-mono order-1 truncate text-start text-[0.8125rem] font-medium text-ink-1 md:order-none"
          >
            {log.action}
          </span>
          <span className="order-3 truncate text-body-sm text-ink-2 md:order-none">
            {log.actorName ?? (log.actorId ? log.actorId.slice(0, 8) : t('system'))}
          </span>
          <span
            dir="ltr"
            className="font-mono order-4 hidden truncate text-start text-[0.8125rem] text-ink-3 md:order-none md:block"
          >
            {log.entityType}:{log.entityId.slice(0, 8)}
          </span>
          <ChevronDownIcon
            aria-hidden="true"
            className="order-1 size-4 justify-self-end text-ink-3 transition-transform duration-[250ms] group-open:rotate-180 md:order-none"
          />
        </summary>
        <div className="grid gap-md border-t border-rule bg-paper-sunken/30 px-md py-md lg:grid-cols-[18rem_minmax(0,1fr)]">
          <dl className="h-fit rounded-xl border border-rule bg-paper-raised px-md py-xs">
            <Fact term={t('actor')}>
              {log.actorId ? (
                <Link
                  href={{ pathname: base, query: { actorId: log.actorId } }}
                  className={linkClass}
                >
                  {log.actorName ?? log.actorId.slice(0, 8)}
                </Link>
              ) : (
                t('system')
              )}
            </Fact>
            <Fact term={t('entity')}>
              <Link
                href={{
                  pathname: base,
                  query: { entityType: log.entityType, entityId: log.entityId },
                }}
                className={linkClass}
              >
                <span dir="ltr" className="font-mono text-[0.8125rem]">
                  {log.entityType}
                </span>
              </Link>
            </Fact>
            <Fact term={t('entityId')}>
              <span dir="ltr" className="font-mono text-[0.75rem] break-all select-all">
                {log.entityId}
              </span>
            </Fact>
            <Fact term={t('ip')}>
              <span dir="ltr" className="font-mono text-[0.8125rem]">
                {log.ipAddress ?? '—'}
              </span>
            </Fact>
            {log.userAgent && (
              <div className="py-2">
                <dt className="text-body-sm text-ink-3">{t('userAgent')}</dt>
                <dd dir="ltr" className="text-start text-[0.75rem] break-all text-ink-2">
                  {log.userAgent}
                </dd>
              </div>
            )}
          </dl>
          <div className="min-w-0 space-y-xs">
            <h3 className="label-caps text-ink-3">{t('metadata')}</h3>
            {hasMetadata ? (
              <JsonView value={log.metadata} label={t('metadata')} />
            ) : (
              <p className="text-body-sm text-ink-3">{t('noMetadata')}</p>
            )}
          </div>
        </div>
      </details>
    </li>
  );
}

export default function AuditPage({ searchParams }: { searchParams: SearchParams }) {
  return (
    <Suspense
      fallback={
        <div className="space-y-md">
          <Skeleton className="h-12 w-72" />
          <Skeleton className="h-44 w-full rounded-xl" />
          <Skeleton className="h-96 w-full rounded-2xl" />
        </div>
      }
    >
      <Audit searchParams={searchParams} />
    </Suspense>
  );
}
