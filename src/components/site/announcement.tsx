import { getTranslations } from 'next-intl/server';
import { SITE_SLOTS } from '@/lib/site-content';
import { CmsSlot } from './cms-slot';

/**
 * The home page banner: the published "home-announcement" CMS page (title
 * and a line or two), for admissions windows, Ramadan programs and the like.
 * Nothing renders while it is unpublished.
 */
export async function Announcement() {
  const t = await getTranslations('site.announcement');
  return (
    <CmsSlot slug={SITE_SLOTS.homeAnnouncement}>
      {(page, body) => (
        <aside aria-label={t('label')} className="page-container pt-sm">
          <div className="flex flex-col gap-xs rounded-lg border border-gold/40 bg-gold-tint px-md py-sm sm:flex-row sm:items-baseline sm:gap-md">
            <p className="shrink-0 label-caps text-gold-ink">{t('label')}</p>
            <div className="min-w-0 text-body-sm text-ink-1 [&_p]:m-0">
              <p className="font-medium" dir="auto">
                {page.title}
              </p>
              {body}
            </div>
          </div>
        </aside>
      )}
    </CmsSlot>
  );
}
