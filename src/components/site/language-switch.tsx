'use client';

import { useLocale, useTranslations } from 'next-intl';
import { Suspense, type MouseEvent } from 'react';
import { Link, usePathname, useRouter } from '@/i18n/navigation';
import { LOCALE_NAME, routing, type Locale } from '@/i18n/routing';
import { cn } from '@/lib/utils';

interface SwitchLinkProps {
  className?: string;
  /** Locale-less path of the current page; unknown while prerendering. */
  pathname: string;
  onClick?: (event: MouseEvent<HTMLAnchorElement>, target: Locale) => void;
}

function SwitchLink({ className, pathname, onClick }: SwitchLinkProps) {
  const t = useTranslations('language');
  const locale = useLocale();
  const target: Locale = routing.locales.find((l) => l !== locale) ?? routing.defaultLocale;
  return (
    <Link
      href={pathname}
      locale={target}
      hrefLang={target}
      lang={target}
      onClick={onClick ? (event) => onClick(event, target) : undefined}
      aria-label={t('switchTo', { language: LOCALE_NAME[target] })}
      className={cn(
        'inline-flex min-h-9 items-center rounded-md px-2.5 text-body-sm text-ink-2 transition-colors duration-[250ms] hover:bg-accent hover:text-ink-1',
        target === 'ur' ? 'font-urdu leading-none' : 'font-sans',
        className,
      )}
    >
      {LOCALE_NAME[target]}
    </Link>
  );
}

function CurrentPageSwitch({ className }: { className?: string }) {
  const pathname = usePathname();
  const router = useRouter();
  const switchWithQuery = (event: MouseEvent<HTMLAnchorElement>, target: Locale) => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.button !== 0) return;
    event.preventDefault();
    router.replace(`${pathname}${window.location.search}`, { locale: target, scroll: false });
  };
  return <SwitchLink className={className} pathname={pathname} onClick={switchWithQuery} />;
}

/**
 * Links to the same page in the other language. A real link, so it works
 * without JavaScript; with JavaScript it also keeps the query string. On
 * routes whose path is only known at request time, the prerendered shell
 * links to the other language's home until the real path streams in.
 */
export function LanguageSwitch({ className }: { className?: string }) {
  return (
    <Suspense fallback={<SwitchLink className={className} pathname="/" />}>
      <CurrentPageSwitch className={className} />
    </Suspense>
  );
}
