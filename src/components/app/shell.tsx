import { BellIcon, LogOutIcon, SettingsIcon } from 'lucide-react';
import { getTranslations } from 'next-intl/server';
import { Suspense, type ReactNode } from 'react';
import { signOutAction } from '@/app/actions/sign-out';
import { SessionKeeper } from '@/components/auth/session-keeper';
import { Wordmark } from '@/components/brand/wordmark';
import { LanguageSwitch } from '@/components/site/language-switch';
import { ThemeToggle } from '@/components/theme/theme-toggle';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { Link } from '@/i18n/navigation';
import { getUnreadCount } from '@/lib/api/notifications';

interface ShellProps {
  /** Accessible name of the side navigation. */
  navLabel: string;
  /** Viewer-dependent links; render inside Suspense. */
  sideNav: ReactNode;
  /** Small-screen navigation (bottom bar or menu); render inside Suspense. */
  mobileNav?: ReactNode;
  children: ReactNode;
}

export function NavSkeleton() {
  return (
    <div className="space-y-1.5" aria-hidden="true">
      {[0, 1, 2, 3].map((i) => (
        <Skeleton key={i} className="block h-10 rounded-md" />
      ))}
    </div>
  );
}

/** The inbox link; the unread badge streams in after the frame. */
function BellLink({ count, label }: { count: number; label: string }) {
  return (
    <Link
      href="/app/notifications"
      aria-label={label}
      className="relative inline-flex size-9 items-center justify-center rounded-md text-ink-2 transition-colors duration-[250ms] hover:bg-accent hover:text-ink-1 motion-reduce:transition-none"
    >
      <BellIcon aria-hidden="true" className="size-4" />
      {count > 0 && (
        <span
          aria-hidden="true"
          className="absolute -end-0.5 -top-0.5 grid min-w-4 place-items-center rounded-full bg-green px-1 tabular text-[0.625rem] leading-4 font-medium text-on-green"
        >
          {count > 99 ? '99+' : count}
        </span>
      )}
    </Link>
  );
}

async function BellWithCount() {
  const t = await getTranslations('learner.notifications');
  const count = await getUnreadCount().catch(() => 0);
  return <BellLink count={count} label={count > 0 ? t('bellUnread', { count }) : t('bell')} />;
}

async function NotificationBell() {
  const t = await getTranslations('learner.notifications');
  return (
    <Suspense fallback={<BellLink count={0} label={t('bell')} />}>
      <BellWithCount />
    </Suspense>
  );
}

/** Account settings (profile, security, consents) for every role. */
function SettingsLink({ label }: { label: string }) {
  return (
    <Link
      href="/app/settings"
      aria-label={label}
      title={label}
      className="inline-flex size-9 items-center justify-center rounded-md text-ink-2 transition-colors duration-[250ms] hover:bg-accent hover:text-ink-1 motion-reduce:transition-none"
    >
      <SettingsIcon aria-hidden="true" className="size-4" />
    </Link>
  );
}

/** Signed-in frame shared by the app and admin areas. */
export async function Shell({ navLabel, sideNav, mobileNav, children }: ShellProps) {
  const t = await getTranslations();
  return (
    <SessionKeeper>
      <div className="min-h-svh lg:grid lg:grid-cols-[16rem_1fr]">
        <aside className="sticky top-0 hidden h-svh flex-col gap-lg border-e border-rule bg-paper-raised p-md lg:flex print:hidden">
          <div className="flex items-center justify-between gap-sm">
            <Wordmark />
            <NotificationBell />
          </div>
          <nav aria-label={navLabel} className="flex-1 overflow-y-auto">
            {sideNav}
          </nav>
          <div className="flex items-center gap-1 border-t border-rule pt-sm">
            <SettingsLink label={t('account.nav.settings')} />
            <LanguageSwitch />
            <ThemeToggle
              labels={{
                label: t('theme.label'),
                light: t('theme.light'),
                dark: t('theme.dark'),
                system: t('theme.system'),
              }}
            />
            <form action={signOutAction} className="ms-auto">
              <Button type="submit" variant="ghost" size="icon-sm" aria-label={t('common.signOut')}>
                <LogOutIcon className="rtl:-scale-x-100" />
              </Button>
            </form>
          </div>
        </aside>

        <div className="flex min-w-0 flex-col pb-20 lg:pb-0">
          <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-sm border-b border-rule bg-paper px-md lg:hidden print:hidden">
            <Wordmark />
            <div className="flex items-center gap-1">
              <NotificationBell />
              <SettingsLink label={t('account.nav.settings')} />
              <LanguageSwitch />
              <form action={signOutAction}>
                <Button
                  type="submit"
                  variant="ghost"
                  size="icon-sm"
                  aria-label={t('common.signOut')}
                >
                  <LogOutIcon className="rtl:-scale-x-100" />
                </Button>
              </form>
            </div>
          </header>
          <main id="main" className="flex-1 px-md py-lg sm:px-lg lg:px-xl lg:py-xl">
            {children}
          </main>
        </div>

        {mobileNav && (
          <nav
            aria-label={navLabel}
            className="fixed inset-x-0 bottom-0 z-30 border-t border-rule bg-paper-raised pb-[env(safe-area-inset-bottom)] lg:hidden print:hidden"
          >
            {mobileNav}
          </nav>
        )}
      </div>
    </SessionKeeper>
  );
}
