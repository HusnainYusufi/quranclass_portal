import type { Metadata } from 'next';
import { getFormatter, getTranslations } from 'next-intl/server';
import { notFound } from 'next/navigation';
import { Suspense } from 'react';
import { Forbidden } from '@/components/admin/forbidden';
import { DeliveryStatusPill } from '@/components/admin-platform/notifications-nav';
import { ResendButton } from '@/components/admin-platform/resend-button';
import { Fact } from '@/components/admin-trust/listing';
import { PageHeader } from '@/components/app/page-header';
import { ButtonLink } from '@/components/ui/button-link';
import { Skeleton } from '@/components/ui/skeleton';
import { getDelivery } from '@/lib/api/admin-platform';
import { isResendable } from '@/lib/api/admin-platform-shared';
import { isNotFound } from '@/lib/api/errors';
import { requireArea } from '@/lib/auth/viewer';

type Params = Promise<{ id: string }>;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('admin');
  return { title: t('notifications') };
}

/** One message: who, which channel, what happened, and its text (PRD §19). */
async function Detail({ params }: { params: Params }) {
  const { id } = await params;
  if (!UUID.test(id)) notFound();
  const viewer = await requireArea('admin');
  const tAdmin = await getTranslations('admin');
  if (!viewer.can('settings.manage') && !viewer.can('audit.read') && !viewer.can('support.handle'))
    return <Forbidden title={tAdmin('notifications')} />;
  const t = await getTranslations('adminPlatform.notifications.delivery');
  const tChannel = await getTranslations('adminPlatform.channel');
  const tLanguage = await getTranslations('adminPlatform.language');
  const format = await getFormatter();
  const delivery = await getDelivery(id).catch((error: unknown) => {
    if (isNotFound(error)) notFound();
    throw error;
  });
  const when = (iso: string | null) =>
    iso
      ? format.dateTime(new Date(iso), {
          dateStyle: 'medium',
          timeStyle: 'medium',
          timeZone: viewer.me.timezone,
        })
      : '—';
  const canResend = viewer.can('settings.manage') || viewer.can('support.handle');

  return (
    <>
      <PageHeader
        eyebrow={tAdmin('notifications')}
        title={delivery.templateKey}
        actions={
          <ButtonLink href="/admin/notifications" variant="ghost">
            {t('back')}
          </ButtonLink>
        }
      />
      <div className="grid gap-lg lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:items-start">
        <section className="rounded-xl border border-rule bg-paper-raised p-md">
          <dl>
            <Fact term={t('recipient')}>
              <span dir="auto">{delivery.user.name}</span>
              {delivery.user.email && (
                <span dir="ltr" className="block text-ink-3">
                  {delivery.user.email}
                </span>
              )}
            </Fact>
            <Fact term={t('channel')}>{tChannel(delivery.channel)}</Fact>
            <Fact term={t('template')}>
              <span dir="ltr" className="font-mono text-[0.8125rem]">
                {delivery.templateKey}
              </span>
            </Fact>
            <Fact term={t('language')}>{tLanguage(delivery.locale)}</Fact>
            <Fact term={t('status')}>
              <DeliveryStatusPill status={delivery.status} />
            </Fact>
            <Fact term={t('attempts')}>{delivery.attempts}</Fact>
            <Fact term={t('created')}>{when(delivery.createdAt)}</Fact>
            <Fact term={t('sent')}>{when(delivery.sentAt)}</Fact>
            <Fact term={t('delivered')}>{when(delivery.deliveredAt)}</Fact>
            {delivery.status === 'QUEUED' && (
              <Fact term={t('nextAttempt')}>{when(delivery.nextAttemptAt)}</Fact>
            )}
            {delivery.providerStatus && (
              <Fact term={t('providerStatus')}>{delivery.providerStatus}</Fact>
            )}
          </dl>
          {delivery.lastError && (
            <div className="mt-md rounded-lg border border-danger/30 bg-danger/5 p-sm">
              <p className="text-body-sm font-medium text-danger">{t('lastError')}</p>
              <p dir="ltr" className="font-mono mt-0.5 text-[0.8125rem] break-words text-ink-2">
                {delivery.lastError}
              </p>
            </div>
          )}
          <div className="mt-md">
            {!isResendable(delivery) ? (
              <p className="text-body-sm text-ink-3">{t('notResendable')}</p>
            ) : canResend ? (
              <ResendButton id={delivery.id} />
            ) : (
              <p className="text-body-sm text-ink-3">{t('readOnly')}</p>
            )}
          </div>
        </section>
        <section className="rounded-xl border border-rule bg-paper-raised p-md">
          <h2 className="mb-sm text-body font-medium text-ink-1">{t('content')}</h2>
          {delivery.title || delivery.body ? (
            <div dir={delivery.locale === 'ur' ? 'rtl' : 'ltr'} lang={delivery.locale}>
              {delivery.title && <p className="font-medium text-ink-1">{delivery.title}</p>}
              {delivery.body && (
                <p className="mt-xs text-body-sm whitespace-pre-line text-ink-2">{delivery.body}</p>
              )}
            </div>
          ) : (
            <p className="text-body-sm text-ink-3">{t('noContent')}</p>
          )}
          {delivery.url && (
            <p className="mt-sm text-body-sm text-ink-3">
              {t('link')}:{' '}
              <span dir="ltr" className="font-mono text-[0.8125rem] break-all">
                {delivery.url}
              </span>
            </p>
          )}
        </section>
      </div>
    </>
  );
}

export default function DeliveryPage({ params }: { params: Params }) {
  return (
    <Suspense fallback={<Skeleton className="h-96 w-full rounded-2xl" />}>
      <Detail params={params} />
    </Suspense>
  );
}
