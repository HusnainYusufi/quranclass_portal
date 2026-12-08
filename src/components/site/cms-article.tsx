import { getFormatter, getTranslations } from 'next-intl/server';
import { Markdown } from '@/components/learner/markdown';
import type { CmsLocale, CmsPage } from '@/lib/api/public-content';

interface CmsArticleProps {
  page: CmsPage;
  /** The language the visitor asked for; the API may have fallen back to English. */
  locale: CmsLocale;
  eyebrow?: string;
}

/**
 * A published CMS page as a reading column: eyebrow, title, last change and
 * the Markdown body. Content written in another language is marked with its
 * own `lang`, and the visitor is told why they see English.
 */
export async function CmsArticle({ page, locale, eyebrow }: CmsArticleProps) {
  const t = await getTranslations('site.cms');
  const format = await getFormatter();
  const changed = page.updatedAt ?? page.publishedAt;
  const foreign = page.locale !== locale;
  return (
    <article lang={foreign ? page.locale : undefined} className="space-y-lg">
      <header className="space-y-sm border-b border-rule pb-lg">
        {eyebrow && <p className="label-caps text-gold-ink">{eyebrow}</p>}
        <h1 className="headline text-h1 text-balance" dir="auto">
          {page.title}
        </h1>
        {changed && (
          <p className="text-body-sm text-ink-3">
            {t('updated', {
              date: format.dateTime(new Date(changed), { dateStyle: 'long' }),
            })}
          </p>
        )}
        {foreign && (
          <p lang={locale} className="text-body-sm text-ink-2">
            {t('englishOnly')}
          </p>
        )}
      </header>
      <Markdown source={page.body} />
    </article>
  );
}
