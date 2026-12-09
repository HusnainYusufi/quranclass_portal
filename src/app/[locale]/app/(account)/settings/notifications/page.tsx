import { BellRingIcon } from 'lucide-react';
import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { Suspense } from 'react';
import { PageHeader } from '@/components/app/page-header';
import { requireMember } from '@/components/learner/access';
import { ChannelSwitch } from '@/components/learner/inbox/channel-switch';
import { PushDeviceToggle } from '@/components/learner/inbox/push-device-toggle';
import { ListSkeleton, LoadError } from '@/components/learner/page-states';
import { ButtonLink } from '@/components/ui/button-link';
import { getNotificationPreferences, type NotificationPreferences } from '@/lib/api/notifications';
import { getPushConfig } from '@/lib/api/push';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('learner.prefs');
  return { title: t('metaTitle') };
}

async function Preferences() {
  await requireMember();
  const t = await getTranslations('learner.prefs');
  const tPush = await getTranslations('adminPlatform.push');
  let prefs: NotificationPreferences;
  try {
    prefs = await getNotificationPreferences();
  } catch {
    return <LoadError />;
  }
  const pushChannel = prefs.channels.find((channel) => channel.channel === 'PUSH');
  const push =
    pushChannel?.available && pushChannel.enabled ? await getPushConfig().catch(() => null) : null;
  return (
    <div className="max-w-2xl space-y-md">
      <ul className="divide-y divide-rule overflow-hidden rounded-xl border border-rule bg-paper-raised">
        {prefs.channels.map((channel) => (
          <li key={channel.channel} className="flex items-center justify-between gap-md p-md">
            <div className="min-w-0 space-y-0.5">
              <p className="text-body font-medium text-ink-1">{t(`channel.${channel.channel}`)}</p>
              <p className="text-body-sm text-ink-3">
                {channel.locked
                  ? t('locked')
                  : !channel.available
                    ? t('unavailable')
                    : t(`hint.${channel.channel}`)}
              </p>
            </div>
            {channel.channel === 'IN_APP' || channel.locked || !channel.available ? (
              <span className="shrink-0 text-body-sm text-ink-3">
                {channel.locked ? t('alwaysOn') : channel.enabled ? t('on') : t('off')}
              </span>
            ) : (
              <ChannelSwitch
                channel={channel.channel}
                enabled={channel.enabled}
                label={t(`channel.${channel.channel}`)}
              />
            )}
          </li>
        ))}
      </ul>
      {push?.available && push.publicKey && (
        <PushDeviceToggle
          publicKey={push.publicKey}
          labels={{
            title: tPush('title'),
            on: tPush('on'),
            off: tPush('off'),
            enable: tPush('enable'),
            disable: tPush('disable'),
            blocked: tPush('blocked'),
            unsupported: tPush('unsupported'),
            enabled: tPush('enabled'),
            disabled: tPush('disabled'),
            failed: tPush('failed'),
          }}
        />
      )}
      <p className="flex gap-xs text-body-sm text-ink-3">
        <BellRingIcon aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
        {t('safety')}
      </p>
    </div>
  );
}

export default async function NotificationSettingsPage() {
  const t = await getTranslations('learner.prefs');
  return (
    <>
      <PageHeader
        eyebrow={t('eyebrow')}
        title={t('title')}
        actions={
          <ButtonLink href="/app/notifications" variant="ghost">
            {t('back')}
          </ButtonLink>
        }
      />
      <Suspense fallback={<ListSkeleton rows={4} />}>
        <Preferences />
      </Suspense>
    </>
  );
}
