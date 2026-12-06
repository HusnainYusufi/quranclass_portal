'use client';

import { ChevronRightIcon } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useTransition } from 'react';
import { markReadAction } from '@/app/[locale]/app/(account)/notifications/actions';
import { useRouter } from '@/i18n/navigation';
import { cn } from '@/lib/utils';

interface NotificationItemProps {
  id: string;
  title: string;
  body: string;
  /** A portal path from the API; anything else is ignored. */
  link: string | null;
  unread: boolean;
  time: string;
}

/** Only same-site paths: a notification never sends anyone off the portal. */
function safePath(link: string | null): string | null {
  if (!link || !link.startsWith('/') || link.startsWith('//') || link.includes('\\')) return null;
  return link;
}

/**
 * One notification. Opening it marks it read, then follows its link (the
 * API's paths carry no locale; the router adds it).
 */
export function NotificationItem({ id, title, body, link, unread, time }: NotificationItemProps) {
  const t = useTranslations('learner.notifications');
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const path = safePath(link);

  const open = () => {
    startTransition(async () => {
      if (unread) await markReadAction(id);
      if (path) router.push(path);
    });
  };

  const interactive = Boolean(path) || unread;
  const content = (
    <>
      <span
        aria-hidden="true"
        className={cn('mt-2 size-2 shrink-0 rounded-full', unread ? 'bg-green' : 'bg-transparent')}
      />
      <span className="min-w-0 flex-1 space-y-0.5 text-start">
        <span
          className={cn('block text-body', unread ? 'font-medium text-ink-1' : 'text-ink-2')}
          dir="auto"
        >
          {unread && <span className="sr-only">{t('unreadPrefix')} </span>}
          {title}
        </span>
        <span className="block text-body-sm text-ink-3" dir="auto">
          {body}
        </span>
        <span className="block text-label text-ink-4">{time}</span>
        {!path && unread && <span className="sr-only">{t('markRead')}</span>}
      </span>
      {path && (
        <ChevronRightIcon
          aria-hidden="true"
          className="mt-1.5 size-4 shrink-0 text-ink-4 transition-transform duration-[250ms] group-hover:translate-x-0.5 motion-reduce:transition-none rtl:-scale-x-100 rtl:group-hover:-translate-x-0.5"
        />
      )}
    </>
  );

  if (!interactive) {
    return <div className="flex gap-sm px-sm py-sm sm:px-md">{content}</div>;
  }
  return (
    <button
      type="button"
      onClick={open}
      disabled={pending}
      className={cn(
        'group flex w-full gap-sm px-sm py-sm transition-colors duration-[250ms] hover:bg-green-tint focus-visible:bg-green-tint focus-visible:outline-none motion-reduce:transition-none sm:px-md',
        pending && 'opacity-60',
        unread && 'bg-green-tint/40',
      )}
    >
      {content}
    </button>
  );
}
