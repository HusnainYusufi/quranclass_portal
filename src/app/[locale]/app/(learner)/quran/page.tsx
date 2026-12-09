import { ChevronLeftIcon, ChevronRightIcon, ScrollTextIcon } from 'lucide-react';
import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { Suspense } from 'react';
import { PageHeader } from '@/components/app/page-header';
import { learnerOptions, requireLearner } from '@/components/learner/access';
import { DetailSkeleton, Section } from '@/components/learner/page-states';
import { LearnerSwitch } from '@/components/learner/progress/learner-switch';
import { AyahBookmark, BookmarkList } from '@/components/lms/bookmarks';
import { ButtonLink } from '@/components/ui/button-link';
import { Notice } from '@/components/ui/notice';
import { listSurahs } from '@/lib/api/classes';
import { getMushafPage, listBookmarks, listEditions } from '@/lib/api/lms';
import type { Bookmark, MushafEdition, MushafPage } from '@/lib/api/lms-shared';

type SearchParams = Promise<{
  student?: string | string[];
  page?: string | string[];
  edition?: string | string[];
}>;

const one = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value);

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('lms.reader');
  return { title: t('metaTitle') };
}

/**
 * The Quran reader (PRD §13, §16). Text comes only from a licensed edition
 * that an academic supervisor has verified; until one exists the page says
 * so and keeps the learner's bookmarks by reference. The portal never holds
 * or types Quranic text.
 */
async function Reader({ searchParams }: { searchParams: SearchParams }) {
  const viewer = await requireLearner();
  const t = await getTranslations('lms.reader');
  const params = await searchParams;
  const options = await learnerOptions(viewer);
  const selected = options.find((o) => o.id === one(params.student)) ?? options[0];
  const [editions, surahs, bookmarks] = await Promise.all([
    listEditions()
      .then((r) => r.items)
      .catch((): MushafEdition[] => []),
    listSurahs().catch(() => []),
    selected
      ? listBookmarks(selected.id)
          .then((r) => r.items)
          .catch((): Bookmark[] => [])
      : Promise.resolve([] as Bookmark[]),
  ]);
  const edition = editions.find((e) => e.key === one(params.edition)) ?? editions[0];
  const requested = Number(one(params.page) ?? '1');
  const pageNumber =
    edition && Number.isInteger(requested) && requested >= 1 && requested <= edition.pageCount
      ? requested
      : 1;
  let page: MushafPage | null = null;
  if (edition) page = await getMushafPage(edition.key, pageNumber).catch(() => null);

  const name = (n: number) => surahs.find((s) => s.number === n)?.transliteration ?? String(n);
  const marked = new Map(bookmarks.map((b) => [`${b.surahNumber}:${b.ayahNumber}`, b]));
  const query = (p: number) => ({
    pathname: '/app/quran' as const,
    query: {
      ...(selected ? { student: selected.id } : {}),
      ...(edition ? { edition: edition.key } : {}),
      page: p,
    },
  });

  return (
    <>
      <PageHeader eyebrow={t('eyebrow')} title={t('title')} />
      <LearnerSwitch options={options} selected={selected?.id ?? ''} path="/app/quran" />
      <div className="grid gap-md lg:grid-cols-[minmax(0,1fr)_22rem]">
        <div className="min-w-0">
          {!edition ? (
            <Notice title={t('unlicensedTitle')}>
              <p>{t('unlicensedBody')}</p>
            </Notice>
          ) : !page ? (
            <Notice tone="problem" title={t('pageErrorTitle')}>
              <p>{t('pageErrorBody')}</p>
            </Notice>
          ) : (
            <section
              aria-labelledby="mushaf-title"
              className="rounded-xl border border-rule bg-paper-raised p-md sm:p-lg"
            >
              <div className="mb-md flex flex-wrap items-center justify-between gap-sm">
                <h2 id="mushaf-title" className="text-body font-medium text-ink-1">
                  {t('pageOf', { page: page.page, total: page.pageCount })}
                  <span className="ms-xs font-normal text-ink-3">
                    · {edition.name} · {t('source', { source: edition.sourceName })}
                  </span>
                </h2>
                <nav aria-label={t('pagesNav')} className="flex gap-1">
                  <ButtonLink
                    href={query(Math.max(1, page.page - 1))}
                    variant="outline"
                    size="sm"
                    aria-disabled={page.page <= 1}
                    className={page.page <= 1 ? 'pointer-events-none opacity-50' : undefined}
                  >
                    <ChevronLeftIcon aria-hidden="true" className="rtl:rotate-180" />
                    {t('previous')}
                  </ButtonLink>
                  <ButtonLink
                    href={query(Math.min(page.pageCount, page.page + 1))}
                    variant="outline"
                    size="sm"
                    aria-disabled={page.page >= page.pageCount}
                    className={
                      page.page >= page.pageCount ? 'pointer-events-none opacity-50' : undefined
                    }
                  >
                    {t('next')}
                    <ChevronRightIcon aria-hidden="true" className="rtl:rotate-180" />
                  </ButtonLink>
                </nav>
              </div>
              <ol className="space-y-sm">
                {page.ayahs.map((a) => {
                  const ref = t('ref', { surah: name(a.surah), ayah: a.ayah });
                  return (
                    <li key={`${a.surah}:${a.ayah}`} className="flex items-start gap-sm">
                      <p
                        lang="ar"
                        dir="rtl"
                        data-quran=""
                        className="min-w-0 flex-1 font-quran text-quran leading-[2.1] text-ink-1"
                      >
                        {a.text}{' '}
                        <span className="tabular text-body-sm text-gold-ink" aria-label={ref}>
                          ﴿{a.ayah}﴾
                        </span>
                      </p>
                      {selected && (
                        <AyahBookmark
                          studentId={selected.id}
                          surahNumber={a.surah}
                          ayahNumber={a.ayah}
                          bookmark={marked.get(`${a.surah}:${a.ayah}`) ?? null}
                          label={ref}
                        />
                      )}
                    </li>
                  );
                })}
              </ol>
              <form method="get" className="mt-md flex items-end gap-xs border-t border-rule pt-sm">
                {selected && <input type="hidden" name="student" value={selected.id} />}
                <input type="hidden" name="edition" value={edition.key} />
                <label className="space-y-1 text-body-sm text-ink-2">
                  <span className="block">{t('goTo')}</span>
                  <input
                    name="page"
                    inputMode="numeric"
                    dir="ltr"
                    defaultValue={page.page}
                    className="h-10 w-24 rounded-md border border-input bg-paper-raised px-sm tabular"
                  />
                </label>
                <button
                  type="submit"
                  className="h-10 rounded-md border border-rule-strong px-md text-body-sm text-ink-1 hover:bg-accent"
                >
                  {t('go')}
                </button>
              </form>
            </section>
          )}
        </div>
        <aside className="space-y-md">
          {selected ? (
            <Section title={t('bookmarksTitle')}>
              <BookmarkList
                studentId={selected.id}
                bookmarks={bookmarks}
                surahs={surahs}
                readerHref={null}
              />
            </Section>
          ) : (
            <Section title={t('bookmarksTitle')}>
              <p className="flex gap-xs text-body-sm text-ink-3">
                <ScrollTextIcon aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
                {t('noLearner')}
              </p>
            </Section>
          )}
        </aside>
      </div>
    </>
  );
}

export default function QuranPage({ searchParams }: { searchParams: SearchParams }) {
  return (
    <Suspense fallback={<DetailSkeleton />}>
      <Reader searchParams={searchParams} />
    </Suspense>
  );
}
