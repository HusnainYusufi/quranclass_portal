import { getLocale } from 'next-intl/server';
import { connection } from 'next/server';
import type { ReactNode } from 'react';
import { Markdown } from '@/components/learner/markdown';
import { getCmsPage, type CmsPage } from '@/lib/api/public-content';

interface CmsSlotProps {
  slug: string;
  /** Wraps the content, for example a section with a heading; given the page's title. */
  children?: (page: CmsPage, body: ReactNode) => ReactNode;
}

/**
 * The published CMS page for a fixed slot (see SITE_SLOTS), or nothing:
 * the surrounding page reads complete either way, so an unpublished slot
 * never shows placeholder text.
 */
export async function CmsSlot({ slug, children }: CmsSlotProps) {
  const locale = (await getLocale()) === 'ur' ? 'ur' : 'en';
  let page: CmsPage | null;
  try {
    page = await getCmsPage(slug, locale);
  } catch {
    // Try again at request time rather than baking the gap into the static page.
    await connection();
    return null;
  }
  if (!page) return null;
  const body = (
    <div lang={page.locale !== locale ? page.locale : undefined}>
      <Markdown source={page.body} />
    </div>
  );
  return children ? children(page, body) : body;
}
