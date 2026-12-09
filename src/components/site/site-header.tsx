import { getTranslations } from 'next-intl/server';
import { Suspense } from 'react';
import { Wordmark } from '@/components/brand/wordmark';
import { ThemeToggle } from '@/components/theme/theme-toggle';
import { Link } from '@/i18n/navigation';
import { getAuth } from '@/lib/auth/session';
import { LanguageSwitch } from './language-switch';
import { MobileNav } from './mobile-nav';

const linkClass =
  'rounded-md px-2 py-2 text-body-sm whitespace-nowrap text-ink-2 transition-colors duration-[250ms] hover:text-ink-1';

async function SignInLink() {
  const t = await getTranslations();
  return (
    <>
      <Link href="/signin" className={linkClass}>
        {t('common.signIn')}
      </Link>
      <Link
        href={{ pathname: '/signin', query: { register: '1' } }}
        className="hidden rounded-md bg-primary px-4 py-2 text-body-sm whitespace-nowrap text-primary-foreground transition-colors duration-[250ms] hover:bg-green-strong md:inline-flex"
      >
        {t('site.nav.register')}
      </Link>
    </>
  );
}

/** Reads the session cookie, so it streams in; the static shell shows "Sign in". */
async function AccountLink() {
  const auth = await getAuth();
  if (!auth) return <SignInLink />;
  const t = await getTranslations('common');
  return (
    <Link
      href="/dashboard"
      className="rounded-md border border-rule-strong px-4 py-2 text-body-sm whitespace-nowrap text-ink-1 transition-colors duration-[250ms] hover:border-primary"
    >
      {t('dashboard')}
    </Link>
  );
}

export async function SiteHeader() {
  const t = await getTranslations();
  const links = [
    { href: '/ustads', label: t('nav.findUstad') },
    { href: '/how-it-works', label: t('site.nav.howItWorks') },
    { href: '/pricing', label: t('site.nav.pricing') },
    { href: '/about', label: t('site.nav.about') },
    { href: '/become-an-ustad', label: t('nav.becomeUstad') },
  ];
  // The small-screen menu also carries help, contact and account creation.
  const menuLinks = [
    ...links,
    { href: '/help', label: t('site.nav.help') },
    { href: '/contact', label: t('site.nav.contact') },
    { href: '/signin?register=1', label: t('site.nav.register') },
  ];
  return (
    <header className="sticky top-0 z-40 border-b border-rule bg-paper">
      <div className="page-container flex h-18 items-center justify-between gap-md">
        <Wordmark />
        <nav aria-label={t('nav.main')} className="flex items-center gap-1 sm:gap-sm">
          <ul className="hidden items-center gap-sm lg:flex">
            {links.map((link) => (
              <li key={link.href}>
                <Link href={link.href} className={linkClass}>
                  {link.label}
                </Link>
              </li>
            ))}
          </ul>
          <LanguageSwitch />
          <div className="hidden sm:block">
            <ThemeToggle
              labels={{
                label: t('theme.label'),
                light: t('theme.light'),
                dark: t('theme.dark'),
                system: t('theme.system'),
              }}
            />
          </div>
          <Suspense fallback={<SignInLink />}>
            <AccountLink />
          </Suspense>
          <MobileNav label={t('common.menu')} links={menuLinks} />
        </nav>
      </div>
    </header>
  );
}
