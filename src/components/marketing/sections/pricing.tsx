import { useTranslations } from 'next-intl';
import { ArrowIcon } from '@/components/ui/arrow-icon';
import { ButtonLink } from '@/components/ui/button-link';
import { SectionHeading } from './section-heading';

const PLANS = ['hourly', 'monthly', 'custom'] as const;

export function Pricing() {
  const t = useTranslations('home.pricing');
  return (
    <section
      id="pricing"
      aria-labelledby="pricing-title"
      className="page-container scroll-mt-24 py-2xl"
    >
      <SectionHeading
        id="pricing-title"
        eyebrow={t('eyebrow')}
        title={t('title')}
        body={t('body')}
      />
      <ul className="mt-xl grid gap-md md:grid-cols-3">
        {PLANS.map((plan) => (
          <li
            key={plan}
            data-reveal
            className="flex flex-col gap-sm rounded-xl border border-rule bg-paper-raised p-lg"
          >
            <h3 className="headline text-h3">{t(`${plan}.name`)}</h3>
            <p className="text-body text-ink-2">{t(`${plan}.body`)}</p>
            <p className="mt-auto border-t border-rule pt-sm tabular text-body-sm text-ink-3">
              {t(`${plan}.example`)}
            </p>
          </li>
        ))}
      </ul>
      <div
        data-reveal
        className="mt-md flex flex-col gap-md rounded-xl bg-green p-lg text-on-green md:flex-row md:items-center md:justify-between"
      >
        <div className="max-w-[52ch] space-y-1">
          <h3 className="headline text-h3">{t('trial.name')}</h3>
          <p className="text-body opacity-90">{t('trial.body')}</p>
        </div>
        <ButtonLink
          href={{ pathname: '/ustads', query: { trial: 'true' } }}
          variant="secondary"
          className="bg-paper text-ink-1 hover:bg-paper-raised"
        >
          {t('trial.cta')}
          <ArrowIcon />
        </ButtonLink>
      </div>
      <div className="mt-md flex flex-wrap items-center justify-between gap-sm text-body-sm text-ink-3">
        <p>{t('exampleNote')}</p>
        <p>
          <span className="font-medium text-ink-2">{t('methods')}: </span>
          {[t('jazzcash'), t('easypaisa'), t('bank')].join(' · ')}
        </p>
      </div>
    </section>
  );
}
