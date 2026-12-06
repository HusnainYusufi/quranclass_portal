import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { Suspense } from 'react';
import { Forbidden } from '@/components/admin/forbidden';
import { FlagSwitch } from '@/components/admin/settings/flag-switch';
import {
  groupOf,
  isKnownFlag,
  isKnownSetting,
  SETTING_GROUPS,
  SETTING_META,
  type SettingGroup,
} from '@/components/admin/settings/meta';
import { SettingEditor } from '@/components/admin/settings/setting-editor';
import { PageHeader } from '@/components/app/page-header';
import { Skeleton } from '@/components/ui/skeleton';
import { listFeatureFlags, listSettings } from '@/lib/api/admin';
import type { SystemSetting } from '@/lib/api/types';
import { requireArea } from '@/lib/auth/viewer';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('admin');
  return { title: t('settings') };
}

/** Platform policies and feature flags (PRD §40). Every change is audited by the API. */
async function Settings() {
  const viewer = await requireArea('admin');
  const tAdmin = await getTranslations('admin');
  if (!viewer.can('settings.manage')) return <Forbidden title={tAdmin('settings')} />;
  const t = await getTranslations('settings');
  const [settings, flags] = await Promise.all([listSettings(), listFeatureFlags()]);

  const groups = new Map<SettingGroup | 'other', SystemSetting[]>();
  for (const setting of settings) {
    const group = groupOf(setting.key);
    groups.set(group, [...(groups.get(group) ?? []), setting]);
  }
  const ordered = [...SETTING_GROUPS, 'other' as const].filter((group) => groups.has(group));
  const label = (key: string) => (isKnownSetting(key) ? t(`key.${key}.label`) : key);
  const description = (setting: SystemSetting) =>
    isKnownSetting(setting.key) ? t(`key.${setting.key}.description`) : setting.description;

  return (
    <>
      <PageHeader eyebrow={tAdmin('eyebrow')} title={tAdmin('settings')} />
      <p className="-mt-md mb-xl max-w-[64ch] text-body text-ink-2">{t('intro')}</p>
      <div className="grid gap-xl lg:grid-cols-[12rem_minmax(0,1fr)]">
        <nav
          aria-label={t('sectionsLabel')}
          className="hidden lg:sticky lg:top-lg lg:block lg:self-start"
        >
          <ul className="space-y-0.5 border-s border-rule">
            {[...ordered, 'flags' as const].map((group) => (
              <li key={group}>
                <a
                  href={`#group-${group}`}
                  className="-ms-px flex min-h-9 items-center border-s-2 border-transparent ps-md text-body-sm text-ink-3 transition-colors hover:border-ink-3 hover:text-ink-1"
                >
                  {t(`group.${group}`)}
                </a>
              </li>
            ))}
          </ul>
        </nav>
        <div className="min-w-0 space-y-lg">
          {ordered.map((group) => (
            <section
              key={group}
              id={`group-${group}`}
              aria-labelledby={`group-${group}-title`}
              className="scroll-mt-lg rounded-2xl border border-rule bg-paper-raised px-md sm:px-lg"
            >
              <h2
                id={`group-${group}-title`}
                className="border-b border-rule py-md headline text-h3"
              >
                {t(`group.${group}`)}
              </h2>
              <div className="divide-y divide-rule">
                {(groups.get(group) ?? []).map((setting) => (
                  <SettingEditor
                    key={setting.key}
                    setting={setting}
                    kind={isKnownSetting(setting.key) ? SETTING_META[setting.key] : null}
                    label={label(setting.key)}
                    description={description(setting)}
                  />
                ))}
              </div>
            </section>
          ))}
          <section
            id="group-flags"
            aria-labelledby="group-flags-title"
            className="scroll-mt-lg rounded-2xl border border-rule bg-paper-raised px-md sm:px-lg"
          >
            <h2 id="group-flags-title" className="border-b border-rule py-md headline text-h3">
              {t('group.flags')}
            </h2>
            <div className="divide-y divide-rule">
              {flags.map((flag) => (
                <FlagSwitch
                  key={flag.key}
                  flagKey={flag.key}
                  enabled={flag.enabled}
                  isDefault={flag.isDefault}
                  label={isKnownFlag(flag.key) ? t(`flag.${flag.key}.label`) : flag.key}
                  description={
                    isKnownFlag(flag.key) ? t(`flag.${flag.key}.description`) : flag.description
                  }
                />
              ))}
            </div>
          </section>
        </div>
      </div>
    </>
  );
}

export default function SettingsPage() {
  return (
    <Suspense
      fallback={
        <div className="space-y-lg">
          <Skeleton className="h-12 w-60" />
          <Skeleton className="h-96 rounded-2xl" />
        </div>
      }
    >
      <Settings />
    </Suspense>
  );
}
