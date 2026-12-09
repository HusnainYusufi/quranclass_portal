import { PlusIcon } from 'lucide-react';
import { getLocale, getTranslations } from 'next-intl/server';
import { connection } from 'next/server';
import { Markdown } from '@/components/learner/markdown';
import { JsonLd } from '@/components/site/json-ld';
import { Link } from '@/i18n/navigation';
import type { Faq as FaqItem } from '@/lib/api/cms';
import { listPublishedFaqs } from '@/lib/api/public-content';
import { SectionHeading } from './section-heading';

const QUESTIONS = ['q1', 'q2', 'q3', 'q4', 'q5', 'q6'] as const;
const SHOWN = 6;

/** Strips Markdown syntax for the plain-text answer in structured data. */
function plain(markdown: string): string {
  return markdown
    .replace(/!?\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/[*_`#>]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * The first published FAQs from the CMS (PRD §4), or the built-in answers
 * while none are published. Native disclosure widgets: accessible and usable
 * without JavaScript.
 */
export async function Faq() {
  const t = await getTranslations('home.faq');
  const help = await getTranslations('site.help');
  const locale = (await getLocale()) === 'ur' ? 'ur' : 'en';
  let faqs: FaqItem[];
  try {
    faqs = await listPublishedFaqs(locale);
  } catch {
    await connection();
    faqs = [];
  }
  const items =
    faqs.length > 0
      ? faqs.slice(0, SHOWN).map((faq) => ({
          key: faq.id,
          question: faq.question,
          answer: <Markdown source={faq.answer} />,
          text: plain(faq.answer),
        }))
      : QUESTIONS.map((q) => ({
          key: q,
          question: t(`${q}.q`),
          answer: <p className="max-w-[64ch] text-body text-ink-2">{t(`${q}.a`)}</p>,
          text: t(`${q}.a`),
        }));

  return (
    <section id="faq" aria-labelledby="faq-title" className="page-container scroll-mt-24 py-2xl">
      <JsonLd
        data={{
          '@context': 'https://schema.org',
          '@type': 'FAQPage',
          inLanguage: locale,
          mainEntity: items.map((item) => ({
            '@type': 'Question',
            name: item.question,
            acceptedAnswer: { '@type': 'Answer', text: item.text },
          })),
        }}
      />
      <div className="grid gap-xl lg:grid-cols-[1fr_2fr]">
        <div className="space-y-md">
          <SectionHeading id="faq-title" title={t('title')} />
          {faqs.length > SHOWN && (
            <Link
              href="/faq"
              className="inline-block text-body-sm font-medium text-green underline-offset-4 hover:underline"
            >
              {help('allQuestions')}
            </Link>
          )}
        </div>
        <div className="border-t border-rule">
          {items.map((item) => (
            <details key={item.key} className="group border-b border-rule">
              <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-md py-sm text-body-lg font-medium text-ink-1 [&::-webkit-details-marker]:hidden">
                <span dir="auto">{item.question}</span>
                <PlusIcon
                  aria-hidden="true"
                  className="size-5 shrink-0 text-ink-3 transition-transform duration-[250ms] group-open:rotate-45"
                />
              </summary>
              <div className="max-w-[64ch] pb-md">{item.answer}</div>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}
