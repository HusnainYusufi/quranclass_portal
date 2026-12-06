import { useTranslations } from 'next-intl';
import { SectionHeading } from './section-heading';

const STEPS = ['s1', 's2', 's3', 's4', 's5'] as const;

/** PRD §8: request, Ustad accepts, pay, admin verifies, classes begin. */
export function HowItWorks() {
  const t = useTranslations('home.how');
  return (
    <section
      id="how-it-works"
      aria-labelledby="how-title"
      className="scroll-mt-24 bg-paper-sunken py-2xl"
    >
      <div className="page-container">
        <SectionHeading id="how-title" title={t('title')} body={t('subtitle')} />
        <ol className="mt-xl grid gap-lg md:grid-cols-5 md:gap-md">
          {STEPS.map((step, index) => (
            <li
              key={step}
              data-reveal
              className="relative space-y-xs border-t-2 border-green pt-md"
            >
              <span className="block tabular text-h3 font-semibold text-green">{index + 1}</span>
              <h3 className="headline text-body-lg">{t(`${step}.title`)}</h3>
              <p className="text-body-sm text-ink-2">{t(`${step}.body`)}</p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
