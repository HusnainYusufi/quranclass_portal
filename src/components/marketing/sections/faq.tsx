import { PlusIcon } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { SectionHeading } from './section-heading';

const QUESTIONS = ['q1', 'q2', 'q3', 'q4', 'q5', 'q6'] as const;

/** Native disclosure widgets: accessible and usable without JavaScript. */
export function Faq() {
  const t = useTranslations('home.faq');
  return (
    <section id="faq" aria-labelledby="faq-title" className="page-container scroll-mt-24 py-2xl">
      <div className="grid gap-xl lg:grid-cols-[1fr_2fr]">
        <SectionHeading id="faq-title" title={t('title')} />
        <div className="border-t border-rule">
          {QUESTIONS.map((q) => (
            <details key={q} className="group border-b border-rule">
              <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-md py-sm text-body-lg font-medium text-ink-1 [&::-webkit-details-marker]:hidden">
                {t(`${q}.q`)}
                <PlusIcon
                  aria-hidden="true"
                  className="size-5 shrink-0 text-ink-3 transition-transform duration-[250ms] group-open:rotate-45"
                />
              </summary>
              <p className="max-w-[64ch] pb-md text-body text-ink-2">{t(`${q}.a`)}</p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}
