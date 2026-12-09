import type { Metadata } from 'next';
import { getFormatter, getLocale, getTranslations } from 'next-intl/server';
import { Suspense } from 'react';
import { Notice } from '@/components/ui/notice';
import { Skeleton } from '@/components/ui/skeleton';
import { Link } from '@/i18n/navigation';
import { listBlogPosts, type BlogPostSummary } from '@/lib/api/cms';
import { alternatesFor } from '@/lib/site';

type SearchParams = Promise<{ tag?: string; cursor?: string }>;

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('learner.journal');
  return {
    title: t('metaTitle'),
    description: t('intro'),
    alternates: alternatesFor(await getLocale(), '/blog'),
  };
}

async function Posts({ searchParams }: { searchParams: SearchParams }) {
  const t = await getTranslations('learner.journal');
  const locale = (await getLocale()) === 'ur' ? 'ur' : 'en';
  const { tag, cursor } = await searchParams;
  const safeTag = tag && /^[\p{L}\p{N} _-]{1,40}$/u.test(tag) ? tag : undefined;
  const safeCursor = cursor && /^[\w-]{1,200}$/.test(cursor) ? cursor : undefined;

  let posts: BlogPostSummary[];
  let next: string | null;
  try {
    const page = await listBlogPosts({ locale, tag: safeTag, cursor: safeCursor, limit: 12 });
    posts = page.items;
    next = page.nextCursor;
  } catch {
    return (
      <Notice tone="problem" title={t('errorTitle')}>
        <p>{t('errorBody')}</p>
      </Notice>
    );
  }
  if (posts.length === 0) {
    return (
      <Notice title={safeTag ? t('emptyTag', { tag: safeTag }) : t('emptyTitle')}>
        <p>{t('emptyBody')}</p>
      </Notice>
    );
  }
  const [lead, ...rest] = posts;
  return (
    <div className="space-y-xl">
      {safeTag && (
        <p className="text-body-sm text-ink-3">
          {t('filtered', { tag: safeTag })}{' '}
          <Link href="/blog" className="text-green underline-offset-4 hover:underline">
            {t('clear')}
          </Link>
        </p>
      )}
      {lead && !safeCursor && (
        <Link
          href={`/blog/${lead.slug}`}
          className="group grid gap-lg rounded-2xl border border-rule bg-paper-raised p-md transition-colors duration-[250ms] hover:border-gold/60 motion-reduce:transition-none md:grid-cols-2 md:p-lg"
        >
          {lead.coverUrl ? (
            // eslint-disable-next-line @next/next/no-img-element -- CMS covers come from storage hosts not known at build time.
            <img
              src={lead.coverUrl}
              alt=""
              className="aspect-[4/3] w-full rounded-xl bg-paper-sunken object-cover"
            />
          ) : (
            <span aria-hidden="true" className="aspect-[4/3] w-full rounded-xl bg-green-tint" />
          )}
          <span className="flex flex-col justify-center gap-sm">
            <span className="label-caps text-gold-ink">{t('latest')}</span>
            <span className="headline text-h2 text-ink-1" dir="auto">
              {lead.title}
            </span>
            {lead.excerpt && (
              <span className="text-body-lg text-ink-2" dir="auto">
                {lead.excerpt}
              </span>
            )}
            <PostMeta post={lead} />
          </span>
        </Link>
      )}
      <ul className="grid gap-md sm:grid-cols-2 lg:grid-cols-3">
        {(safeCursor ? posts : rest).map((post) => (
          <li key={post.id}>
            <Link
              href={`/blog/${post.slug}`}
              className="group flex h-full flex-col gap-sm rounded-xl border border-rule bg-paper-raised p-md transition-colors duration-[250ms] hover:border-gold/60 motion-reduce:transition-none"
            >
              {post.coverUrl && (
                // eslint-disable-next-line @next/next/no-img-element -- see above.
                <img
                  src={post.coverUrl}
                  alt=""
                  loading="lazy"
                  className="aspect-[16/9] w-full rounded-lg bg-paper-sunken object-cover"
                />
              )}
              <span className="headline text-h3 text-ink-1" dir="auto">
                {post.title}
              </span>
              {post.excerpt && (
                <span className="line-clamp-3 text-body-sm text-ink-2" dir="auto">
                  {post.excerpt}
                </span>
              )}
              <span className="mt-auto">
                <PostMeta post={post} />
              </span>
            </Link>
          </li>
        ))}
      </ul>
      {next && (
        <div className="flex justify-center">
          <Link
            href={{
              pathname: '/blog',
              query: safeTag ? { tag: safeTag, cursor: next } : { cursor: next },
            }}
            className="inline-flex min-h-11 items-center rounded-full border border-rule-strong px-lg text-body-sm text-ink-1 hover:border-green"
          >
            {t('older')}
          </Link>
        </div>
      )}
    </div>
  );
}

async function PostMeta({ post }: { post: BlogPostSummary }) {
  const t = await getTranslations('learner.journal');
  const format = await getFormatter();
  const date = post.publishedAt ?? post.updatedAt;
  return (
    <span className="block text-body-sm text-ink-3">
      {t('byline', { author: post.authorName })} ·{' '}
      <time dateTime={date}>{format.dateTime(new Date(date), { dateStyle: 'medium' })}</time>
    </span>
  );
}

export default async function BlogPage({ searchParams }: { searchParams: SearchParams }) {
  const t = await getTranslations('learner.journal');
  return (
    <div className="page-container py-2xl">
      <header className="mb-xl max-w-3xl space-y-sm">
        <p className="label-caps text-gold-ink">{t('eyebrow')}</p>
        <h1 className="headline text-h1">{t('title')}</h1>
        <p className="text-body-lg text-ink-2">{t('intro')}</p>
      </header>
      <Suspense fallback={<Skeleton className="block h-96 rounded-2xl" />}>
        <Posts searchParams={searchParams} />
      </Suspense>
    </div>
  );
}
