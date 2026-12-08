import type { Metadata } from 'next';
import { RefreshCwIcon } from 'lucide-react';
import { getFormatter, getTranslations } from 'next-intl/server';
import { Suspense } from 'react';
import { Forbidden } from '@/components/admin/forbidden';
import { IntegrationTest } from '@/components/admin-platform/integration-test';
import { PageHeader } from '@/components/app/page-header';
import { ButtonLink } from '@/components/ui/button-link';
import { Notice } from '@/components/ui/notice';
import { Skeleton } from '@/components/ui/skeleton';
import { listIntegrations } from '@/lib/api/admin-platform';
import type {
  Integration,
  IntegrationList,
  IntegrationState,
  TestChannel,
} from '@/lib/api/admin-platform-shared';
import { requireArea } from '@/lib/auth/viewer';
import { cn } from '@/lib/utils';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('admin');
  return { title: t('integrations') };
}

const DOT: Record<IntegrationState, string> = {
  ok: 'bg-green',
  down: 'bg-danger',
  off: 'bg-ink-3',
  unknown: 'bg-gold',
};

const TESTABLE = new Set<string>(['email', 'sms', 'push', 'whatsapp']);

function isTestChannel(key: Integration['key']): key is TestChannel {
  return TESTABLE.has(key);
}

type Counts = NonNullable<Integration['last24h']>;

function Stats({ stats, labels }: { stats: Counts; labels: Record<keyof Counts, string> }) {
  return (
    <dl className="mt-sm grid grid-cols-4 gap-xs text-center">
      {(['sent', 'failed', 'skipped', 'queued'] as const).map((key) => (
        <div key={key} className="rounded-lg bg-paper-sunken/50 px-1 py-xs">
          <dt className="text-[0.75rem] text-ink-3">{labels[key]}</dt>
          <dd
            className={cn(
              'tabular text-body font-medium',
              key === 'failed' && stats[key] > 0 ? 'text-danger' : 'text-ink-1',
            )}
          >
            {stats[key]}
          </dd>
        </div>
      ))}
    </dl>
  );
}

/** Provider status and test messages (PRD §18 integrations). */
async function Integrations() {
  const viewer = await requireArea('admin');
  const tAdmin = await getTranslations('admin');
  if (!viewer.can('settings.manage')) return <Forbidden title={tAdmin('integrations')} />;
  const t = await getTranslations('adminPlatform.integrations');
  const format = await getFormatter();
  let list: IntegrationList;
  try {
    list = await listIntegrations();
  } catch {
    return (
      <>
        <PageHeader eyebrow={tAdmin('eyebrow')} title={tAdmin('integrations')} />
        <Notice title={t('loadError')} />
      </>
    );
  }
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
        title={tAdmin('integrations')}
        actions={
          <ButtonLink href="/admin/integrations" variant="outline" prefetch={false}>
            <RefreshCwIcon aria-hidden="true" />
            {t('refresh')}
          </ButtonLink>
        }
      />
      <p className="mb-md max-w-prose text-body-sm text-ink-3">
        {t('hint')} {t('checkedAt', { time: when(list.checkedAt) })}
      </p>
      <ul className="grid gap-md md:grid-cols-2" aria-label={t('caption')}>
        {list.items.map((item) => (
          <li key={item.key} className="rounded-xl border border-rule bg-paper-raised p-md">
            <div className="flex items-start justify-between gap-sm">
              <h2 className="text-body font-medium text-ink-1">{t(`names.${item.key}`)}</h2>
              <span className="inline-flex shrink-0 items-center gap-1.5 text-body-sm text-ink-2">
                <span aria-hidden="true" className={cn('size-2 rounded-full', DOT[item.state])} />
                {t(`state.${item.state}`)}
              </span>
            </div>
            <p className="mt-0.5 text-body-sm text-ink-3">
              {t('mode')}: <span dir="ltr">{item.mode}</span>
              {item.detail && (
                <>
                  {' · '}
                  <span dir="auto">{item.detail}</span>
                </>
              )}
            </p>
            {item.last24h && (
              <Stats
                stats={item.last24h}
                labels={{
                  sent: t('sent'),
                  failed: t('failed'),
                  skipped: t('skipped'),
                  queued: t('queued'),
                }}
              />
            )}
            {item.last24h && <p className="mt-0.5 text-[0.75rem] text-ink-3">{t('last24h')}</p>}
            {item.lastError && (
              <div className="mt-sm rounded-lg border border-danger/30 bg-danger/5 p-sm">
                <p className="text-body-sm font-medium text-danger">
                  {t('lastError')} · {when(item.lastError.at)}
                </p>
                <p dir="ltr" className="font-mono mt-0.5 text-[0.75rem] break-words text-ink-2">
                  {item.lastError.message}
                </p>
              </div>
            )}
            {item.testable &&
              isTestChannel(item.key) &&
              // Email and SMS in log mode still "send" to the API log, which is a useful check.
              (item.state !== 'off' || item.key === 'email' || item.key === 'sms') && (
                <div className="mt-sm">
                  <IntegrationTest channel={item.key} />
                </div>
              )}
          </li>
        ))}
      </ul>
    </>
  );
}

export default function IntegrationsPage() {
  return (
    <Suspense
      fallback={
        <div className="grid gap-md md:grid-cols-2">
          {Array.from({ length: 6 }, (_, index) => (
            <Skeleton key={index} className="h-40 w-full rounded-xl" />
          ))}
        </div>
      }
    >
      <Integrations />
    </Suspense>
  );
}
