import { ArrowLeftIcon } from 'lucide-react';
import { getFormatter, getTranslations } from 'next-intl/server';
import { notFound } from 'next/navigation';
import { Forbidden } from '@/components/admin/forbidden';
import { TrustIntl } from '@/components/admin-trust/intl';
import { ContentStatusPill } from '@/components/admin-trust/status';
import { ButtonLink } from '@/components/ui/button-link';
import { getBlogPost, getCmsPage, type BlogPost, type CmsPage } from '@/lib/api/admin-cms';
import { isNotFound } from '@/lib/api/errors';
import { requireArea } from '@/lib/auth/viewer';
import { LocaleTag } from './cms-nav';
import { ContentEditor, type EditorValues } from './content-editor';
import { StatusActions } from './status-actions';

const EMPTY: EditorValues = { slug: '', title: '', body: '', seoTitle: '', seoDescription: '' };

async function load<T>(work: () => Promise<T>): Promise<T> {
  try {
    return await work();
  } catch (error) {
    if (isNotFound(error)) notFound();
    throw error;
  }
}

/** Shared frame for creating and editing a page or a blog post. */
export async function EditorPage({ kind, id }: { kind: 'page' | 'post'; id?: string }) {
  const viewer = await requireArea('admin');
  const tAdmin = await getTranslations('admin');
  if (!viewer.can('cms.manage')) return <Forbidden title={tAdmin('cms')} />;
  const t = await getTranslations('adminTrust.cms');
  const format = await getFormatter();
  if (id && !/^[0-9a-f-]{36}$/i.test(id)) notFound();

  let item: CmsPage | BlogPost | null = null;
  if (id) item = await load(() => (kind === 'page' ? getCmsPage(id) : getBlogPost(id)));
  const post = kind === 'post' ? (item as BlogPost | null) : null;

  const initial: EditorValues = item
    ? {
        slug: item.slug,
        title: item.title,
        body: item.body,
        seoTitle: item.seoTitle ?? '',
        seoDescription: item.seoDescription ?? '',
        ...(post
          ? {
              excerpt: post.excerpt ?? '',
              authorName: post.authorName,
              tags: post.tags,
              coverUrl: post.coverUrl,
            }
          : {}),
      }
    : kind === 'post'
      ? { ...EMPTY, excerpt: '', authorName: viewer.me.fullName, tags: [], coverUrl: null }
      : EMPTY;

  const backHref = kind === 'page' ? '/admin/cms' : '/admin/cms/blog';

  return (
    <>
      <ButtonLink href={backHref} variant="ghost" className="-ms-sm mb-sm">
        <ArrowLeftIcon aria-hidden="true" className="rtl:-scale-x-100" />
        {t(kind === 'page' ? 'backToPages' : 'backToBlog')}
      </ButtonLink>
      <header className="mb-xl flex flex-wrap items-end justify-between gap-md">
        <div className="space-y-xs">
          <p className="label-caps text-gold-ink">{tAdmin('cms')}</p>
          <h1 className="headline text-h2">
            {item ? (
              <span dir={item.locale === 'ur' ? 'rtl' : 'ltr'}>{item.title}</span>
            ) : (
              t(kind === 'page' ? 'newPage' : 'newPost')
            )}
          </h1>
          {item && (
            <div className="flex flex-wrap items-center gap-sm text-body-sm text-ink-3">
              <LocaleTag locale={item.locale} />
              <ContentStatusPill status={item.status} />
              {item.publishedAt && (
                <span>
                  {t('publishedOn', {
                    date: format.dateTime(new Date(item.publishedAt), {
                      dateStyle: 'medium',
                      timeZone: viewer.me.timezone,
                    }),
                  })}
                </span>
              )}
            </div>
          )}
        </div>
        {item && (
          <TrustIntl sections={['cms']}>
            <StatusActions kind={kind} id={item.id} status={item.status} />
          </TrustIntl>
        )}
      </header>
      <TrustIntl sections={['cms']}>
        <ContentEditor
          key={item?.id ?? 'new'}
          kind={kind}
          id={item?.id}
          locale={item?.locale}
          initial={initial}
        />
      </TrustIntl>
    </>
  );
}
