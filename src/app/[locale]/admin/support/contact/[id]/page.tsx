import type { Metadata } from 'next';
import { ArrowLeftIcon, MailIcon, PhoneIcon, ShieldAlertIcon } from 'lucide-react';
import { getFormatter, getTranslations } from 'next-intl/server';
import { notFound } from 'next/navigation';
import { Suspense } from 'react';
import { Forbidden } from '@/components/admin/forbidden';
import { ContactControls } from '@/components/admin-trust/contact/contact-controls';
import { Fact } from '@/components/admin-trust/listing';
import { Button } from '@/components/ui/button';
import { ButtonLink } from '@/components/ui/button-link';
import { Skeleton } from '@/components/ui/skeleton';
import { getContactMessage, type ContactMessageView } from '@/lib/api/contact';
import { isNotFound } from '@/lib/api/errors';
import { LOCALE_NAME } from '@/i18n/routing';
import { requireArea } from '@/lib/auth/viewer';

type Params = Promise<{ id: string }>;

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('adminTrust.contact');
  return { title: t('title') };
}

/** One website message: what was written, who to reply to, and its status (PRD §4). */
async function Message({ params }: { params: Params }) {
  const viewer = await requireArea('admin');
  const t = await getTranslations('adminTrust.contact');
  if (!viewer.can('support.handle')) return <Forbidden title={t('title')} />;
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();

  let message: ContactMessageView;
  try {
    message = await getContactMessage(id);
  } catch (error) {
    // Safeguarding messages answer 404 without support.safeguarding.
    if (isNotFound(error)) notFound();
    throw error;
  }
  const format = await getFormatter();
  const when = (iso: string) =>
    format.dateTime(new Date(iso), {
      dateStyle: 'medium',
      timeStyle: 'short',
      timeZone: viewer.me.timezone,
    });
  const safeguarding = message.topic === 'SAFEGUARDING';
  const reply = `mailto:${message.email}?subject=${encodeURIComponent(`Re: ${message.number}`)}`;

  return (
    <>
      <ButtonLink href="/admin/support/contact" variant="ghost" className="-ms-sm mb-sm">
        <ArrowLeftIcon aria-hidden="true" className="rtl:-scale-x-100" />
        {t('backToList')}
      </ButtonLink>
      <header className="mb-lg space-y-xs">
        <p dir="ltr" className="font-mono text-body-sm text-gold-ink">
          {message.number}
        </p>
        <h1 dir="auto" className="headline text-h2">
          {message.name}
        </h1>
        <p className="flex flex-wrap items-center gap-sm text-body-sm text-ink-2">
          <span
            className={
              safeguarding ? 'inline-flex items-center gap-1 font-medium text-danger' : undefined
            }
          >
            {safeguarding && <ShieldAlertIcon aria-hidden="true" className="size-4" />}
            {t(`topics.${message.topic}`)}
          </span>
          <span aria-hidden="true">·</span>
          <span>{t(`statuses.${message.status}`)}</span>
          <span aria-hidden="true">·</span>
          <span>{when(message.createdAt)}</span>
        </p>
      </header>

      <div className="grid gap-md lg:grid-cols-[1fr_20rem]">
        <section
          aria-labelledby="contact-message"
          className="rounded-xl border border-rule bg-paper-raised p-md"
        >
          <h2 id="contact-message" className="mb-sm text-body font-medium text-ink-1">
            {t('message')}
          </h2>
          <p
            dir="auto"
            lang={message.locale}
            className="max-w-[72ch] text-body whitespace-pre-line text-ink-1"
          >
            {message.message}
          </p>
        </section>

        <aside className="space-y-md">
          <section className="space-y-sm rounded-xl border border-rule bg-paper-raised p-md">
            <dl>
              <Fact term={t('from')}>
                <a
                  href={reply}
                  dir="ltr"
                  className="inline-flex items-center gap-1 text-green underline-offset-4 hover:underline"
                >
                  <MailIcon aria-hidden="true" className="size-4" />
                  {message.email}
                </a>
              </Fact>
              {message.phone && (
                <Fact term={t('phone')}>
                  <a
                    href={`tel:${message.phone.replace(/[^+0-9]/g, '')}`}
                    dir="ltr"
                    className="inline-flex items-center gap-1 text-green underline-offset-4 hover:underline"
                  >
                    <PhoneIcon aria-hidden="true" className="size-4" />
                    {message.phone}
                  </a>
                </Fact>
              )}
              <Fact term={t('language')}>{LOCALE_NAME[message.locale]}</Fact>
            </dl>
            <Button asChild className="w-full">
              <a href={reply}>{t('reply')}</a>
            </Button>
            {message.handledBy && message.handledAt && (
              <p className="text-body-sm text-ink-3">
                {t('handledBy', {
                  name: message.handledBy.name,
                  date: when(message.handledAt),
                })}
              </p>
            )}
          </section>
          <section className="rounded-xl border border-rule bg-paper-raised p-md">
            <ContactControls
              messageId={message.id}
              status={message.status}
              staffNote={message.staffNote}
            />
          </section>
        </aside>
      </div>
    </>
  );
}

export default function ContactMessagePage({ params }: { params: Params }) {
  return (
    <Suspense
      fallback={
        <div className="space-y-md">
          <Skeleton className="h-12 w-72" />
          <Skeleton className="h-64 w-full rounded-2xl" />
        </div>
      }
    >
      <Message params={params} />
    </Suspense>
  );
}
