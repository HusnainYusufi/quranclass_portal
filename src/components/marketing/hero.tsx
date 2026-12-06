import { CheckIcon } from 'lucide-react';
import { useTranslations } from 'next-intl';
import type { CSSProperties } from 'react';
import { Girih } from '@/components/ornament/girih';
import { ArrowIcon } from '@/components/ui/arrow-icon';
import { ButtonLink } from '@/components/ui/button-link';
import { HeroWord } from './hero-word';

export function Hero() {
  const t = useTranslations('home.hero');
  const lines = [t('line1'), t('line2'), t('line3')];
  const trust = [t('trust1'), t('trust2'), t('trust3')];

  return (
    <section aria-labelledby="hero-title" className="page-container pt-md pb-xl">
      <div className="frame relative grid min-h-[calc(100svh-7rem)] overflow-hidden rounded-xl bg-paper-raised lg:grid-cols-[1.3fr_1fr]">
        <Girih className="absolute inset-0 size-full [mask-image:radial-gradient(ellipse_at_72%_45%,black_10%,transparent_70%)] text-gold opacity-[0.1] rtl:[mask-image:radial-gradient(ellipse_at_28%_45%,black_10%,transparent_70%)]" />

        <div className="relative flex flex-col justify-end gap-lg p-lg pt-md sm:p-xl lg:pe-md">
          <p className="fade-in-late label-caps text-gold-ink">{t('eyebrow')}</p>
          <h1 id="hero-title" className="headline text-hero">
            {lines.map((line, index) => (
              <span key={line} className="rise-line">
                <span style={{ '--line': index } as CSSProperties}>{line}</span>
              </span>
            ))}
          </h1>
          <p className="fade-in-late max-w-[44ch] text-body-lg text-ink-2">{t('body')}</p>
          <div className="fade-in-late flex flex-wrap items-center gap-sm">
            <ButtonLink href="/ustads" size="lg">
              {t('ctaPrimary')}
              <ArrowIcon />
            </ButtonLink>
            <ButtonLink
              href={{ pathname: '/ustads', query: { trial: 'true' } }}
              variant="outline"
              size="lg"
            >
              {t('ctaSecondary')}
            </ButtonLink>
          </div>
          <ul className="fade-in-late flex flex-wrap gap-x-md gap-y-xs border-t border-rule pt-md text-body-sm text-ink-2">
            {trust.map((item) => (
              <li key={item} className="inline-flex items-center gap-1.5">
                <CheckIcon aria-hidden="true" className="size-4 text-green" />
                {item}
              </li>
            ))}
          </ul>
        </div>

        <figure className="relative order-first flex flex-col items-center justify-center gap-sm px-lg pt-xl pb-md lg:order-none lg:p-xl">
          <HeroWord className="w-[min(52vw,24rem)] text-green lg:w-[min(32vw,28rem)]" />
          <figcaption className="fade-in-late label-caps text-ink-3">{t('figcaption')}</figcaption>
        </figure>
      </div>
    </section>
  );
}
