import { CheckIcon, EyeIcon } from 'lucide-react';
import { useFormatter, useTranslations } from 'next-intl';
import { SectionHeading } from './section-heading';

const ITEMS = ['item1', 'item2', 'item3', 'item4'] as const;

export function ForParents() {
  const t = useTranslations('home.parents');
  const format = useFormatter();
  const mistakes = [
    { label: t('recitation'), count: 2 },
    { label: t('tajweed'), count: 1 },
    { label: t('hesitations'), count: 3 },
  ];

  return (
    <section
      id="parents"
      aria-labelledby="parents-title"
      className="page-container scroll-mt-24 py-2xl"
    >
      <div className="grid items-center gap-xl lg:grid-cols-2">
        <div className="space-y-lg">
          <SectionHeading id="parents-title" eyebrow={t('eyebrow')} title={t('title')} />
          <ul className="space-y-sm">
            {ITEMS.map((item) => (
              <li key={item} data-reveal className="flex gap-sm text-body text-ink-2">
                <CheckIcon aria-hidden="true" className="mt-1 size-5 shrink-0 text-green" />
                {t(item)}
              </li>
            ))}
          </ul>
          <p
            data-reveal
            className="flex gap-sm rounded-lg border border-rule bg-paper-sunken p-md text-body-sm text-ink-2"
          >
            <EyeIcon aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-ink-3" />
            {t('disclosure')}
          </p>
        </div>

        <figure data-reveal className="frame rounded-xl bg-paper-raised p-lg shadow-md">
          <figcaption className="flex items-center justify-between gap-sm border-b border-rule pb-sm">
            <span className="label-caps text-gold-ink">{t('caption')}</span>
            <span className="tabular text-body-sm text-ink-3" dir="ltr">
              {t('time')}
            </span>
          </figcaption>
          <dl className="divide-y divide-rule">
            <div className="grid gap-1 py-sm sm:grid-cols-[8rem_1fr]">
              <dt className="text-body-sm text-ink-3">{t('covered')}</dt>
              <dd className="text-body text-ink-1">{t('coveredValue')}</dd>
            </div>
            <div className="grid gap-1 py-sm sm:grid-cols-[8rem_1fr]">
              <dt className="text-body-sm text-ink-3">{t('mistakes')}</dt>
              <dd className="flex flex-wrap gap-sm">
                {mistakes.map((m) => (
                  <span
                    key={m.label}
                    className="rounded-md bg-paper-sunken px-2 py-0.5 tabular text-body-sm text-ink-2"
                  >
                    {m.label} · {format.number(m.count)}
                  </span>
                ))}
              </dd>
            </div>
            <div className="grid gap-1 py-sm sm:grid-cols-[8rem_1fr]">
              <dt className="text-body-sm text-ink-3">{t('result')}</dt>
              <dd>
                <span className="rounded-full bg-gold-tint px-2.5 py-0.5 text-body-sm text-gold-ink">
                  {t('resultValue')}
                </span>
              </dd>
            </div>
            <div className="grid gap-1 py-sm sm:grid-cols-[8rem_1fr]">
              <dt className="text-body-sm text-ink-3">{t('homework')}</dt>
              <dd className="text-body text-ink-1">{t('homeworkValue')}</dd>
            </div>
          </dl>
        </figure>
      </div>
    </section>
  );
}
