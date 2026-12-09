import type { Metadata } from 'next';
import { ChevronDownIcon, FilterIcon, XIcon } from 'lucide-react';
import { getFormatter, getTranslations } from 'next-intl/server';
import { Suspense } from 'react';
import { Block, Facts, Stat } from '@/components/admin-ops/facts';
import { Forbidden } from '@/components/admin/forbidden';
import { AuditTabs } from '@/components/admin-trust/audit-tabs';
import { AuditVerifyButton } from '@/components/admin-trust/audit-verify-button';
import { JsonView } from '@/components/admin-trust/json-view';
import {
  Fact,
  Pager,
  compact,
  one,
  pick,
  uuidParam,
  type SearchParams,
} from '@/components/admin-trust/listing';
import { TonePill, type Tone } from '@/components/admin-trust/tone-pill';
import { PageHeader } from '@/components/app/page-header';
import { Button } from '@/components/ui/button';
import { ButtonLink } from '@/components/ui/button-link';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { NativeSelect } from '@/components/ui/native-select';
import { Notice } from '@/components/ui/notice';
import { Skeleton } from '@/components/ui/skeleton';
import { Link } from '@/i18n/navigation';
import {
  getAuditIntegrity,
  getSecuritySummary,
  listSecurityEvents,
} from '@/lib/api/admin-security';
import {
  SECURITY_EVENT_TYPES,
  eventTypeKey,
  isSecurityEventType,
  type AuditIntegrity,
  type SecurityEvent,
  type SecuritySummary,
} from '@/lib/api/admin-security-shared';
import { requireArea } from '@/lib/auth/viewer';
import { zonedLocalToIso } from '@/lib/time';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('adminTrust.security');
  return { title: t('title') };
}

const DATE = /^\d{4}-\d{2}-\d{2}$/;

function dateValue(value: string | string[] | undefined): string | undefined {
  const raw = one(value);
  return raw && DATE.test(raw) ? raw : undefined;
}

/** How loud each event type reads in the list. */
function toneOf(type: string): Tone {
  switch (type) {
    case 'alert.raised':
    case 'audit.chain_broken':
    case 'file.infected':
      return 'alert';
    case 'login.locked':
    case 'otp.locked':
    case 'cnic.duplicate':
    case 'webhook.signature_invalid':
    case 'file.scan_failed':
      return 'bad';
    case 'audit.chain_verified':
      return 'good';
    case 'retention.applied':
      return 'muted';
    default:
      return 'waiting';
  }
}

/**
 * Security monitoring (PRD §28): failed sign-ins and codes, lockouts, refused
 * access, infected uploads, staff alerts, and the audit hash-chain check.
 */
async function Security({ searchParams }: { searchParams: SearchParams }) {
  const viewer = await requireArea('admin');
  const t = await getTranslations('adminTrust.security');
  if (!viewer.can('audit.read')) return <Forbidden title={t('title')} />;
  const tAdmin = await getTranslations('admin');
  const tCommon = await getTranslations('adminTrust.common');
  const format = await getFormatter();
  const tz = viewer.me.timezone;

  const params = await searchParams;
  const type = pick(params.type, SECURITY_EVENT_TYPES);
  const userId = uuidParam(params.userId);
  const fromDate = dateValue(params.from);
  const toDate = dateValue(params.to);
  const cursor = uuidParam(params.cursor);
  const from = fromDate ? (zonedLocalToIso(`${fromDate}T00:00`, tz) ?? undefined) : undefined;
  const to = toDate ? (zonedLocalToIso(`${toDate}T23:59`, tz) ?? undefined) : undefined;

  const [page, summary, integrity] = await Promise.all([
    listSecurityEvents({ type, userId, from, to, cursor, limit: 50 }),
    getSecuritySummary(),
    getAuditIntegrity(),
  ]);
  const base = '/admin/audit/security';
  const keep = compact({ type, userId, from: fromDate, to: toDate });
  const filtered = Object.keys(keep).length > 0;
  const when = (iso: string) =>
    format.dateTime(new Date(iso), { dateStyle: 'medium', timeStyle: 'medium', timeZone: tz });

  return (
    <>
      <PageHeader eyebrow={tAdmin('eyebrow')} title={tAdmin('audit')} />
      <AuditTabs current="security" />

      <div className="mb-lg grid gap-md lg:grid-cols-[minmax(0,1fr)_24rem]">
        <SummaryStrip summary={summary} base={base} />
        <IntegrityCard integrity={integrity} when={when} />
      </div>

      <form
        method="get"
        action=""
        className="mb-md grid gap-sm rounded-xl border border-rule bg-paper-raised p-md sm:grid-cols-2 lg:grid-cols-4"
      >
        <div className="space-y-1.5">
          <Label htmlFor="s-type" className="text-body-sm text-ink-2">
            {t('type')}
          </Label>
          <NativeSelect id="s-type" name="type" defaultValue={type ?? ''}>
            <option value="">{tCommon('any')}</option>
            {SECURITY_EVENT_TYPES.map((value) => (
              <option key={value} value={value}>
                {t(`types.${eventTypeKey(value)}`)}
              </option>
            ))}
          </NativeSelect>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="s-user" className="text-body-sm text-ink-2">
            {t('userId')}
          </Label>
          <Input
            id="s-user"
            name="userId"
            dir="ltr"
            maxLength={36}
            defaultValue={userId}
            className="font-mono"
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="s-from" className="text-body-sm text-ink-2">
            {t('from')}
          </Label>
          <Input id="s-from" name="from" type="date" defaultValue={fromDate} />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="s-to" className="text-body-sm text-ink-2">
            {t('to')}
          </Label>
          <Input id="s-to" name="to" type="date" defaultValue={toDate} />
        </div>
        <div className="flex flex-wrap items-center justify-end gap-sm sm:col-span-2 lg:col-span-4">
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
          {page.items.map((event) => (
            <EventRow key={event.id} event={event} when={when(event.createdAt)} base={base} />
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

/** Last-24-hour counts; each figure filters the list to its type. */
async function SummaryStrip({ summary, base }: { summary: SecuritySummary; base: string }) {
  const t = await getTranslations('adminTrust.security');
  const count = (...types: string[]) =>
    types.reduce((sum, type) => sum + (summary.counts[type] ?? 0), 0);
  const figures = [
    { key: 'alerts', type: 'alert.raised', value: summary.alerts, act: summary.alerts > 0 },
    { key: 'failedSignIns', type: 'login.failed', value: count('login.failed'), act: false },
    {
      key: 'lockouts',
      type: 'login.locked',
      value: count('login.locked', 'otp.locked'),
      act: false,
    },
    {
      key: 'refused',
      type: 'access.denied',
      value: count('access.denied', 'mfa.refused'),
      act: false,
    },
    {
      key: 'infected',
      type: 'file.infected',
      value: count('file.infected'),
      act: count('file.infected') > 0,
    },
  ] as const;
  return (
    <section aria-labelledby="security-summary" className="min-w-0">
      <h2 id="security-summary" className="mb-sm label-caps text-ink-3">
        {t('last24h')}
      </h2>
      <ul className="grid grid-cols-2 gap-sm sm:grid-cols-3 xl:grid-cols-5">
        {figures.map((figure) => (
          <li key={figure.key}>
            <Link
              href={{ pathname: base, query: { type: figure.type } }}
              className="block rounded-xl focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none"
            >
              <Stat
                label={t(`summary.${figure.key}`)}
                value={figure.value}
                tone={figure.act ? 'act' : 'plain'}
              />
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** The latest audit hash-chain check, with a button to run one now. */
async function IntegrityCard({
  integrity,
  when,
}: {
  integrity: AuditIntegrity;
  when: (iso: string) => string;
}) {
  const t = await getTranslations('adminTrust.security');
  const format = await getFormatter();
  const check = integrity.lastCheck;
  return (
    <Block
      title={t('integrityTitle')}
      tone={check && !check.ok ? 'bad' : 'plain'}
      actions={<AuditVerifyButton />}
    >
      {check ? (
        <>
          <p className="mb-sm">
            <TonePill tone={check.ok ? 'good' : 'alert'}>
              {t(check.ok ? 'intact' : 'broken')}
            </TonePill>
          </p>
          {check.reason && (
            <p className="mb-sm text-body-sm text-ink-1">{t(`reasons.${check.reason}`)}</p>
          )}
          <Facts
            items={[
              {
                label: t('checkedAt'),
                value: <time dateTime={check.checkedAt}>{when(check.checkedAt)}</time>,
              },
              { label: t('rowsChecked'), value: format.number(check.rows) },
              {
                label: t('firstBadSeq'),
                value: (
                  <span dir="ltr" className="font-mono">
                    {check.firstBadSeq}
                  </span>
                ),
                hidden: check.firstBadSeq === null,
              },
              {
                label: t('unlinkedRows'),
                value: format.number(check.unlinkedRows),
                hidden: check.unlinkedRows === 0,
              },
              {
                label: t('headHash'),
                value: (
                  <span
                    dir="ltr"
                    title={check.headHash}
                    className="font-mono text-[0.75rem] break-all text-ink-2 select-all"
                  >
                    {check.headHash.slice(0, 16)}
                  </span>
                ),
                hidden: check.headHash === '',
              },
            ]}
          />
        </>
      ) : (
        <p className="text-body-sm text-ink-3">{t('neverChecked')}</p>
      )}
      <p className="mt-sm text-body-sm text-ink-3">{t('integrityNote')}</p>
    </Block>
  );
}

async function EventRow({
  event,
  when,
  base,
}: {
  event: SecurityEvent;
  when: string;
  base: string;
}) {
  const t = await getTranslations('adminTrust.security');
  const tAudit = await getTranslations('adminTrust.audit');
  const label = isSecurityEventType(event.type)
    ? t(`types.${eventTypeKey(event.type)}`)
    : event.type;
  const who = event.userName ?? event.userEmail ?? (event.userId ? event.userId.slice(0, 8) : null);
  const hasMetadata = event.metadata !== null && Object.keys(event.metadata).length > 0;
  const linkClass = 'text-green underline-offset-4 hover:underline';
  return (
    <li>
      <details className="group">
        <summary className="grid min-h-14 cursor-pointer list-none grid-cols-[minmax(0,1fr)_auto] items-center gap-x-md gap-y-0.5 px-md py-sm transition-colors hover:bg-paper-sunken/40 focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none md:grid-cols-[12rem_minmax(0,1fr)_minmax(0,1fr)_9rem_auto] [&::-webkit-details-marker]:hidden">
          <time
            dateTime={event.createdAt}
            className="order-2 tabular text-body-sm text-ink-3 md:order-none"
          >
            {when}
          </time>
          <span className="order-1 min-w-0 md:order-none">
            <TonePill tone={toneOf(event.type)} className="max-w-full truncate">
              {label}
            </TonePill>
          </span>
          <span className="order-3 truncate text-body-sm text-ink-2 md:order-none">
            {who ?? t('noAccount')}
          </span>
          <span
            dir="ltr"
            className="font-mono order-4 hidden truncate text-start text-[0.8125rem] text-ink-3 md:order-none md:block"
          >
            {event.ipAddress ?? '—'}
          </span>
          <ChevronDownIcon
            aria-hidden="true"
            className="order-1 size-4 justify-self-end text-ink-3 transition-transform duration-[250ms] group-open:rotate-180 md:order-none"
          />
        </summary>
        <div className="grid gap-md border-t border-rule bg-paper-sunken/30 px-md py-md lg:grid-cols-[18rem_minmax(0,1fr)]">
          <dl className="h-fit rounded-xl border border-rule bg-paper-raised px-md py-xs">
            <Fact term={t('account')}>
              {event.userId ? (
                <Link
                  href={{ pathname: base, query: { userId: event.userId } }}
                  className={linkClass}
                >
                  {who}
                </Link>
              ) : (
                t('noAccount')
              )}
            </Fact>
            {event.userEmail && event.userName && (
              <Fact term={t('email')}>
                <span dir="ltr">{event.userEmail}</span>
              </Fact>
            )}
            {event.userId && (
              <Fact term={tAudit('actor')}>
                <Link
                  href={{ pathname: '/admin/audit', query: { actorId: event.userId } }}
                  className={linkClass}
                >
                  {t('auditTrail')}
                </Link>
              </Fact>
            )}
            <Fact term={tAudit('ip')}>
              <span dir="ltr" className="font-mono text-[0.8125rem]">
                {event.ipAddress ?? '—'}
              </span>
            </Fact>
            <Fact term={t('type')}>
              <span dir="ltr" className="font-mono text-[0.8125rem]">
                {event.type}
              </span>
            </Fact>
          </dl>
          <div className="min-w-0 space-y-xs">
            <h3 className="label-caps text-ink-3">{tAudit('metadata')}</h3>
            {hasMetadata ? (
              <JsonView value={event.metadata} label={tAudit('metadata')} />
            ) : (
              <p className="text-body-sm text-ink-3">{tAudit('noMetadata')}</p>
            )}
          </div>
        </div>
      </details>
    </li>
  );
}

export default function SecurityPage({ searchParams }: { searchParams: SearchParams }) {
  return (
    <Suspense
      fallback={
        <div className="space-y-md">
          <Skeleton className="h-12 w-72" />
          <Skeleton className="h-10 w-64" />
          <div className="grid gap-md lg:grid-cols-[minmax(0,1fr)_24rem]">
            <Skeleton className="h-36 w-full rounded-xl" />
            <Skeleton className="h-56 w-full rounded-2xl" />
          </div>
          <Skeleton className="h-28 w-full rounded-xl" />
          <Skeleton className="h-96 w-full rounded-2xl" />
        </div>
      }
    >
      <Security searchParams={searchParams} />
    </Suspense>
  );
}
