import { useTranslations } from 'next-intl';
import { ArrowIcon } from '@/components/ui/arrow-icon';
import { Link } from '@/i18n/navigation';
import { SectionHeading } from './section-heading';

const PROGRAMS = ['QAIDA', 'NAZRA', 'TAJWEED', 'HIFZ'] as const;

export function Programs() {
  const t = useTranslations('home.programs');
  return (
    <section
      id="programs"
      aria-labelledby="programs-title"
      className="page-container scroll-mt-24 py-2xl"
    >
      <SectionHeading
        id="programs-title"
        eyebrow={t('eyebrow')}
        title={t('title')}
        body={t('body')}
      />
      <ol className="mt-xl grid gap-px overflow-hidden rounded-xl border border-rule bg-rule sm:grid-cols-2 lg:grid-cols-4">
        {PROGRAMS.map((program, index) => (
          <li
            key={program}
            data-reveal
            className="group relative flex flex-col gap-sm bg-paper p-lg transition-colors duration-[250ms] hover:bg-paper-raised"
          >
            <span className="tabular label-caps text-gold-ink">
              {String(index + 1).padStart(2, '0')}
            </span>
            <h3 className="headline text-h3">
              <Link
                href={{ pathname: '/ustads', query: { specialization: program } }}
                aria-label={t('browse', { program: t(`${program}.name`) })}
                className="rounded-sm after:absolute after:inset-0 after:content-['']"
              >
                {t(`${program}.name`)}
              </Link>
            </h3>
            <p className="text-body-sm text-ink-2">{t(`${program}.body`)}</p>
            <ArrowIcon className="mt-auto size-5 text-ink-3 transition-[color,translate] duration-[250ms] group-hover:translate-x-1 group-hover:text-green rtl:group-hover:-translate-x-1" />
          </li>
        ))}
      </ol>
    </section>
  );
}
