import {
  BellIcon,
  ExternalLinkIcon,
  KeyRoundIcon,
  MonitorSmartphoneIcon,
  UserIcon,
} from 'lucide-react';
import type { Metadata } from 'next';
import { getLocale, getTranslations } from 'next-intl/server';
import { Suspense } from 'react';
import { AvatarForm } from '@/components/account/avatar-form';
import { CloseAccount } from '@/components/account/close-account';
import { ConsentsPanel } from '@/components/account/consents-panel';
import { GuardianPanel } from '@/components/account/guardian-panel';
import { GuardianRequests } from '@/components/account/guardian-requests';
import { PhonePanel } from '@/components/account/phone-panel';
import { ProfileForm } from '@/components/account/profile-form';
import { SettingsSection } from '@/components/account/settings-section';
import { PageHeader } from '@/components/app/page-header';
import { requireMember } from '@/components/learner/access';
import { LoadError } from '@/components/learner/page-states';
import { Skeleton } from '@/components/ui/skeleton';
import { Link } from '@/i18n/navigation';
import {
  getClosureCheck,
  getConsents,
  getMyGuardian,
  listGuardianRequests,
} from '@/lib/api/account';
import { serverEnv } from '@/lib/env';
import type { Viewer } from '@/lib/auth/viewer';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('account.settings');
  return { title: t('metaTitle') };
}

function Pending() {
  return <Skeleton className="block h-24 w-full rounded-xl" />;
}

async function Requests({ viewer }: { viewer: Viewer }) {
  const t = await getTranslations('account.requests');
  const requests = await listGuardianRequests().catch(() => []);
  if (requests.length === 0) return null;
  return (
    <SettingsSection id="guardian-requests" title={t('title')} description={t('description')}>
      <GuardianRequests requests={requests} timeZone={viewer.me.timezone} />
    </SettingsSection>
  );
}

async function Guardian({ viewer }: { viewer: Viewer }) {
  const t = await getTranslations('account.guardian');
  const view = await getMyGuardian().catch(() => null);
  return (
    <SettingsSection id="guardian" title={t('title')} description={t('description')}>
      {view ? <GuardianPanel view={view} timeZone={viewer.me.timezone} /> : <LoadError as="h3" />}
    </SettingsSection>
  );
}

async function Consents({ viewer }: { viewer: Viewer }) {
  const overview = await getConsents().catch(() => null);
  if (!overview) return <LoadError as="h3" />;
  return <ConsentsPanel overview={overview} timeZone={viewer.me.timezone} />;
}

async function Closure() {
  const t = await getTranslations('account.close');
  const check = await getClosureCheck().catch(() => null);
  if (!check) return <p className="text-body-sm text-ink-3">{t('unavailable')}</p>;
  return <CloseAccount check={check} />;
}

/** Keycloak's own account console: password, two-step sign-in and signed-in devices. */
async function Security() {
  const t = await getTranslations('account.security');
  const locale = await getLocale();
  const env = serverEnv();
  const accountConsole = `${env.KEYCLOAK_ISSUER.replace(/\/+$/, '')}/account`;
  const back = `?referrer=${encodeURIComponent(env.KEYCLOAK_CLIENT_ID)}&kc_locale=${locale}`;
  const links = [
    {
      href: `${accountConsole}/account-security/signing-in${back}`,
      label: t('signingIn'),
      hint: t('signingInHint'),
      icon: KeyRoundIcon,
    },
    {
      href: `${accountConsole}/account-security/device-activity${back}`,
      label: t('devices'),
      hint: t('devicesHint'),
      icon: MonitorSmartphoneIcon,
    },
    {
      href: `${accountConsole}/personal-info${back}`,
      label: t('email'),
      hint: t('emailHint'),
      icon: UserIcon,
    },
  ];
  return (
    <ul className="divide-y divide-rule overflow-hidden rounded-xl border border-rule bg-paper-raised">
      {links.map(({ href, label, hint, icon: Icon }) => (
        <li key={href}>
          <a
            href={href}
            target="_blank"
            rel="noopener noreferrer"
            className="flex min-h-14 items-center gap-sm px-md py-sm transition-colors hover:bg-paper-sunken/50 focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none"
          >
            <Icon aria-hidden="true" className="size-5 shrink-0 text-ink-3" />
            <span className="min-w-0 flex-1">
              <span className="block font-medium text-ink-1">{label}</span>
              <span className="block text-body-sm text-ink-3">{hint}</span>
            </span>
            <ExternalLinkIcon
              aria-hidden="true"
              className="size-4 shrink-0 text-ink-3 rtl:-scale-x-100"
            />
            <span className="sr-only">{t('newTab')}</span>
          </a>
        </li>
      ))}
    </ul>
  );
}

async function Settings() {
  const viewer = await requireMember();
  const t = await getTranslations('account.settings');
  const tAvatar = await getTranslations('adminPlatform.avatar');
  const { me } = viewer;
  const minor = me.guardianConsent !== null && me.guardianConsent !== 'NOT_REQUIRED';
  return (
    <div className="max-w-5xl">
      <Suspense fallback={null}>
        <Requests viewer={viewer} />
      </Suspense>
      {minor && (
        <Suspense fallback={<Pending />}>
          <Guardian viewer={viewer} />
        </Suspense>
      )}
      <SettingsSection id="profile" title={t('profile')} description={t('profileHint')}>
        <AvatarForm
          avatarUrl={me.avatarUrl}
          labels={{
            title: tAvatar('title'),
            hint: tAvatar('hint'),
            upload: tAvatar('upload'),
            change: tAvatar('change'),
            remove: tAvatar('remove'),
            uploading: tAvatar('uploading'),
            saved: tAvatar('saved'),
            removed: tAvatar('removed'),
            tooLarge: tAvatar('tooLarge'),
            wrongType: tAvatar('wrongType'),
            failed: tAvatar('failed'),
            alt: tAvatar('alt'),
          }}
        />
        <ProfileForm
          initial={{
            fullName: me.fullName,
            city: me.city ?? '',
            country: me.country ?? '',
            gender: me.gender ?? '',
            preferredLanguage: me.preferredLanguage,
            timezone: me.timezone,
          }}
        />
        {me.dateOfBirth && <p className="mt-md text-body-sm text-ink-3">{t('dateOfBirthNote')}</p>}
      </SettingsSection>
      <SettingsSection id="phone" title={t('phone')} description={t('phoneHint')}>
        <PhonePanel phone={me.phone} verified={me.phoneVerified} />
      </SettingsSection>
      <SettingsSection id="security" title={t('security')} description={t('securityHint')}>
        <Suspense fallback={<Pending />}>
          <Security />
        </Suspense>
        {me.email && (
          <p className="mt-sm text-body-sm text-ink-3">
            {t('signedInAs')} <span dir="ltr">{me.email}</span>
          </p>
        )}
      </SettingsSection>
      <SettingsSection
        id="notifications"
        title={t('notifications')}
        description={t('notificationsHint')}
      >
        <Link
          href="/app/settings/notifications"
          className="inline-flex min-h-11 items-center gap-1.5 text-green underline-offset-4 hover:underline"
        >
          <BellIcon aria-hidden="true" className="size-4" />
          {t('notificationsLink')}
        </Link>
      </SettingsSection>
      {!viewer.isStaff && (
        <SettingsSection id="consents" title={t('consents')} description={t('consentsHint')}>
          <Suspense fallback={<Pending />}>
            <Consents viewer={viewer} />
          </Suspense>
        </SettingsSection>
      )}
      {!viewer.isStaff && (
        <SettingsSection id="close" title={t('close')} tone="danger">
          <Suspense fallback={<Pending />}>
            <Closure />
          </Suspense>
        </SettingsSection>
      )}
    </div>
  );
}

export default async function SettingsPage() {
  const t = await getTranslations('account.settings');
  return (
    <>
      <PageHeader eyebrow={t('eyebrow')} title={t('title')} />
      <Suspense
        fallback={
          <div className="max-w-5xl space-y-lg">
            <Skeleton className="block h-48 w-full rounded-xl" />
            <Skeleton className="block h-24 w-full rounded-xl" />
          </div>
        }
      >
        <Settings />
      </Suspense>
    </>
  );
}
