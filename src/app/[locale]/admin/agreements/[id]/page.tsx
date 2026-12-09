import type { Metadata } from 'next';
import { getFormatter, getTranslations } from 'next-intl/server';
import { notFound } from 'next/navigation';
import { Suspense } from 'react';
import { Forbidden } from '@/components/admin/forbidden';
import { Fact } from '@/components/admin-trust/listing';
import { PageHeader } from '@/components/app/page-header';
import { ButtonLink } from '@/components/ui/button-link';
import { Skeleton } from '@/components/ui/skeleton';
import { getBookingAgreement } from '@/lib/api/admin-platform';
import { isNotFound } from '@/lib/api/errors';
import { requireArea } from '@/lib/auth/viewer';

type Params = Promise<{ id: string }>;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('admin');
  return { title: t('agreements') };
}

/** "minutesPerClass" → "Minutes per class"; the terms are stored with code keys. */
function humanize(key: string): string {
  const words = key
    .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
    .replace(/[_-]+/g, ' ')
    .toLowerCase();
  return words.charAt(0).toUpperCase() + words.slice(1);
}

function TermValue({ value }: { value: unknown }) {
  if (value === null || value === undefined || value === '') return <>—</>;
  if (typeof value === 'object') {
    return (
      <pre
        dir="ltr"
        className="font-mono max-w-full overflow-x-auto text-start text-[0.75rem] whitespace-pre-wrap text-ink-2"
      >
        {JSON.stringify(value, null, 2)}
      </pre>
    );
  }
  return <span dir="auto">{String(value)}</span>;
}

/** One booking agreement: the stored terms snapshot and who accepted it, when and from where. */
async function Agreement({ params }: { params: Params }) {
  const { id } = await params;
  if (!UUID.test(id)) notFound();
  const viewer = await requireArea('admin');
  const tAdmin = await getTranslations('admin');
  if (!viewer.can('bookings.manage') && !viewer.can('audit.read'))
    return <Forbidden title={tAdmin('agreements')} />;
  const t = await getTranslations('adminPlatform.agreements');
  const format = await getFormatter();
  const agreement = await getBookingAgreement(id).catch((error: unknown) => {
    if (isNotFound(error)) notFound();
    throw error;
  });
  const when = (iso: string) =>
    format.dateTime(new Date(iso), {
      dateStyle: 'medium',
      timeStyle: 'medium',
      timeZone: viewer.me.timezone,
    });
  const terms = Object.entries(agreement.terms);
  const parties = (['PAYER', 'USTAD'] as const).map((party) => ({
    party,
    acceptance: agreement.acceptances.find((item) => item.party === party) ?? null,
  }));

  return (
    <>
      <PageHeader
        eyebrow={tAdmin('agreements')}
        title={t('detail.title', { version: agreement.version })}
        actions={
          <div className="flex flex-wrap gap-xs">
            {viewer.can('bookings.manage') && (
              <ButtonLink href={`/admin/bookings/${agreement.bookingId}`} variant="outline">
                {t('detail.openBooking')}
              </ButtonLink>
            )}
            <ButtonLink href="/admin/agreements" variant="ghost">
              {t('detail.back')}
            </ButtonLink>
          </div>
        }
      />
      <div className="grid gap-lg lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] lg:items-start">
        <div className="space-y-lg">
          <section className="rounded-xl border border-rule bg-paper-raised p-md">
            <dl>
              <Fact term={t('payer')}>
                <span dir="auto">{agreement.payer.name ?? '—'}</span>
              </Fact>
              <Fact term={t('learner')}>
                <span dir="auto">{agreement.learner.name ?? '—'}</span>
              </Fact>
              <Fact term={t('ustad')}>
                <span dir="auto">{agreement.ustad.name ?? '—'}</span>
              </Fact>
              <Fact term={t('bookingStatus')}>{agreement.bookingStatus}</Fact>
              <Fact term={t('version')}>
                <span dir="ltr">{agreement.version}</span>
              </Fact>
              <Fact term={t('created')}>{when(agreement.createdAt)}</Fact>
            </dl>
          </section>
          <section className="rounded-xl border border-rule bg-paper-raised p-md">
            <h2 className="mb-sm text-body font-medium text-ink-1">{t('detail.acceptances')}</h2>
            <ul className="space-y-sm">
              {parties.map(({ party, acceptance }) => (
                <li key={party} className="rounded-lg border border-rule p-sm">
                  <p className="text-body-sm font-medium text-ink-1">
                    {t(`detail.party.${party}`)}
                    {acceptance?.name && (
                      <>
                        {' · '}
                        <span dir="auto">{acceptance.name}</span>
                      </>
                    )}
                  </p>
                  {acceptance ? (
                    <dl className="mt-xs">
                      <Fact term={t('accepted')}>{when(acceptance.acceptedAt)}</Fact>
                      <Fact term={t('version')}>
                        <span dir="ltr">{acceptance.version}</span>
                      </Fact>
                      <Fact term={t('ip')}>
                        <span dir="ltr" className="font-mono text-[0.8125rem]">
                          {acceptance.ipAddress ?? t('unknown')}
                        </span>
                      </Fact>
                      <Fact term={t('device')}>
                        <span dir="ltr" className="text-[0.75rem] break-all">
                          {acceptance.userAgent ?? t('unknown')}
                        </span>
                      </Fact>
                    </dl>
                  ) : (
                    <p className="mt-0.5 text-body-sm text-gold-ink">{t('detail.notAccepted')}</p>
                  )}
                </li>
              ))}
            </ul>
          </section>
        </div>
        <section className="rounded-xl border border-rule bg-paper-raised p-md">
          <h2 className="text-body font-medium text-ink-1">{t('detail.terms')}</h2>
          <p className="mb-sm text-body-sm text-ink-3">{t('detail.termsHint')}</p>
          {terms.length === 0 ? (
            <p className="text-body-sm text-ink-3">{t('detail.noTerms')}</p>
          ) : (
            <dl>
              {terms.map(([key, value]) => (
                <Fact key={key} term={humanize(key)}>
                  <TermValue value={value} />
                </Fact>
              ))}
            </dl>
          )}
        </section>
      </div>
    </>
  );
}

export default function AgreementPage({ params }: { params: Params }) {
  return (
    <Suspense fallback={<Skeleton className="h-96 w-full rounded-2xl" />}>
      <Agreement params={params} />
    </Suspense>
  );
}
