import { useTranslations } from 'next-intl';
import { Link } from '@/i18n/navigation';
import type { CmsLocale } from '@/lib/api/admin-cms';
import { cn } from '@/lib/utils';

export type CmsTab = 'pages' | 'blog' | 'faqs' | 'testimonials' | 'announcements';

const TAB_PATH: Record<CmsTab, string> = {
  pages: '/admin/cms',
  blog: '/admin/cms/blog',
  faqs: '/admin/cms/faqs',
  testimonials: '/admin/cms/testimonials',
  announcements: '/admin/cms/announcements',
};

/** Content types as tabs, then a language filter; both live in the URL. */
export function CmsNav({ tab, locale }: { tab: CmsTab; locale?: CmsLocale }) {
  const t = useTranslations('adminTrust.cms');
  const tLms = useTranslations('lms.admin');
  const tabs: CmsTab[] = ['pages', 'blog', 'faqs', 'testimonials', 'announcements'];
  const locales: (CmsLocale | undefined)[] = [undefined, 'en', 'ur'];
  return (
    <div className="mb-lg flex flex-wrap items-end justify-between gap-md border-b border-rule">
      <nav aria-label={t('types')} className="-mb-px overflow-x-auto">
        <ul className="flex gap-md">
          {tabs.map((value) => (
            <li key={value}>
              <Link
                href={TAB_PATH[value]}
                aria-current={value === tab ? 'page' : undefined}
                className={cn(
                  'inline-flex min-h-11 items-center border-b-2 text-body-sm whitespace-nowrap transition-colors duration-[250ms]',
                  value === tab
                    ? 'border-green font-medium text-ink-1'
                    : 'border-transparent text-ink-3 hover:text-ink-1',
                )}
              >
                {value === 'announcements' ? tLms('tabAnnouncements') : t(`tab.${value}`)}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
      <nav aria-label={t('languageFilter')} className="mb-sm">
        <ul className="flex gap-1 rounded-full bg-paper-sunken p-1">
          {locales.map((value) => (
            <li key={value ?? 'all'}>
              <Link
                href={{ pathname: TAB_PATH[tab], query: value ? { locale: value } : {} }}
                aria-current={value === locale ? 'page' : undefined}
                className={cn(
                  'inline-flex min-h-9 items-center rounded-full px-3.5 text-body-sm transition-colors duration-[250ms]',
                  value === locale
                    ? 'bg-paper-raised text-ink-1 shadow-xs'
                    : 'text-ink-3 hover:text-ink-1',
                )}
              >
                {value ? t(`locale.${value}`) : t('allLanguages')}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
    </div>
  );
}

/** A small EN or اردو tag beside a content title. */
export function LocaleTag({ locale }: { locale: CmsLocale }) {
  return (
    <span
      lang={locale}
      className="inline-flex min-h-5 items-center rounded-sm border border-rule px-1.5 text-label text-ink-3"
    >
      {locale === 'ur' ? 'اردو' : 'EN'}
    </span>
  );
}
