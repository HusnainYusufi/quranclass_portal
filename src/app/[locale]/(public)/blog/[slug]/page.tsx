import type { Metadata } from 'next';
import { getFormatter, getLocale, getTranslations } from 'next-intl/server';
import { notFound } from 'next/navigation';
import { Suspense } from 'react';
import { Markdown } from '@/components/learner/markdown';
import { ArrowIcon } from '@/components/ui/arrow-icon';
import { Notice } from '@/components/ui/notice';
import { Skeleton } from '@/components/ui/skeleton';
import { Link } from '@/i18n/navigation';
import { getBlogPost, type BlogPost } from '@/lib/api/cms';
import { isNotFound } from '@/lib/api/errors';
import { localizedPath } from '@/lib/site';

type Params = Promise<{ slug: string }>;
const SLUG = /^[a-z0-9][a-z0-9-]{0,120}$/;

async function load(slug: string): Promise<BlogPost | null> {
  const locale = (await getLocale()) === 'ur' ? 'ur' : 'en';
  try {
    return await getBlogPost(slug, locale);
  } catch (error) {
    if (isNotFound(error)) return null;
    throw error;
  }
}

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const t = await getTranslations('learner.journal');
  const { slug } = await params;
  if (!SLUG.test(slug)) return { title: t('metaTitle') };
  const post = await load(slug).catch(() => null);
  if (!post) return { title: t('metaTitle') };
  return {
    title: post.seoTitle ?? post.title,
    description: post.seoDescription ?? post.excerpt ?? undefined,
    // A post may exist in one language only, so no hreflang pair.
    alternates: { canonical: localizedPath(await getLocale(), `/blog/${slug}`) },
    openGraph: post.coverUrl ? { images: [post.coverUrl] } : undefined,
  };
}

async function Article({ params }: { params: Params }) {
  const { slug } = await params;
  if (!SLUG.test(slug)) notFound();
  const t = await getTranslations('learner.journal');
  const format = await getFormatter();
  let post: BlogPost | null;
  try {
    post = await load(slug);
  } catch {
    return (
      <Notice as="h1" tone="problem" title={t('errorTitle')}>
        <p>{t('errorBody')}</p>
      </Notice>
    );
  }
  if (!post) notFound();
  const date = post.publishedAt ?? post.updatedAt;
  return (
    <article className="space-y-lg">
      <header className="space-y-sm">
        {post.tags.length > 0 && (
          <ul className="flex flex-wrap gap-xs">
            {post.tags.map((tag) => (
              <li key={tag}>
                <Link
                  href={{ pathname: '/blog', query: { tag } }}
                  className="rounded-full bg-green-tint px-2.5 py-0.5 text-body-sm text-green"
                >
                  {tag}
                </Link>
              </li>
            ))}
          </ul>
        )}
        <h1 className="headline text-h1" dir="auto">
          {post.title}
        </h1>
        {post.excerpt && (
          <p className="text-body-lg text-ink-2" dir="auto">
            {post.excerpt}
          </p>
        )}
        <p className="text-body-sm text-ink-3">
          {t('byline', { author: post.authorName })} ·{' '}
          <time dateTime={date}>{format.dateTime(new Date(date), { dateStyle: 'long' })}</time>
        </p>
      </header>
      {post.coverUrl && (
        // eslint-disable-next-line @next/next/no-img-element -- CMS covers come from storage hosts not known at build time.
        <img
          src={post.coverUrl}
          alt=""
          className="aspect-[16/9] w-full rounded-2xl bg-paper-sunken object-cover"
        />
      )}
      <Markdown source={post.body} />
    </article>
  );
}

export default async function BlogPostPage({ params }: { params: Params }) {
  const t = await getTranslations('learner.journal');
  return (
    <div className="page-container max-w-3xl py-2xl">
      <Link
        href="/blog"
        className="mb-lg inline-flex items-center gap-1.5 rounded-sm text-body-sm text-ink-2 hover:text-ink-1"
      >
        <ArrowIcon className="size-4 rotate-180" />
        {t('all')}
      </Link>
      <Suspense fallback={<Skeleton className="block h-[60vh] rounded-2xl" />}>
        <Article params={params} />
      </Suspense>
    </div>
  );
}
