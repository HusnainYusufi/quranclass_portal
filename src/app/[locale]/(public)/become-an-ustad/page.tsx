import type { Metadata } from 'next';
import { useLocale, useTranslations } from 'next-intl';
import { getLocale, getTranslations } from 'next-intl/server';
import { Girih } from '@/components/ornament/girih';
import { ArrowIcon } from '@/components/ui/arrow-icon';
import { ButtonLink } from '@/components/ui/button-link';
import { SectionHeading } from '@/components/marketing/sections/section-heading';
import { alternatesFor } from '@/lib/site';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('becomeUstad');
  return {
    title: t('metaTitle'),
    description: t('metaDescription'),
    alternates: alternatesFor(await getLocale(), '/become-an-ustad'),
  };
}

const BENEFITS = ['b1', 'b2', 'b3', 'b4'] as const;
const REQUIREMENTS = ['r1', 'r2', 'r3', 'r4', 'r5', 'r6'] as const;
const PROCESS = ['p1', 'p2', 'p3', 'p4', 'p5', 'p6'] as const;
/** Proposed interview weights (PRD §6). Configurable in the admin later. */
const SCORING = [
  ['recitation', 25],
  ['tajweed', 25],
  ['teaching', 20],
  ['communication', 10],
  ['experience', 10],
  ['professionalism', 5],
  ['technical', 5],
] as const;

/**
 * Become an Ustad. The CTA creates an account, then onboarding opens with
 * "Ustad applicant" chosen; the application form itself ships later.
 */
export default function BecomeUstadPage() {
  const t = useTranslations('becomeUstad');
  const locale = useLocale();
  const apply = {
    pathname: '/signin',
    query: { register: '1', callbackUrl: `/${locale}/onboarding?as=ustad` },
  } as const;

  return (
    <>
      <section aria-labelledby="become-title" className="page-container pt-md pb-xl">
        <div className="frame relative overflow-hidden rounded-xl bg-paper-raised p-lg sm:p-xl">
          <Girih className="absolute inset-0 size-full [mask-image:radial-gradient(ellipse_at_85%_40%,black,transparent_65%)] text-gold opacity-[0.1] rtl:[mask-image:radial-gradient(ellipse_at_15%_40%,black,transparent_65%)]" />
          <div className="relative max-w-[52ch] space-y-md py-xl">
            <p className="label-caps text-gold-ink">{t('eyebrow')}</p>
            <h1 id="become-title" className="headline text-h1 text-balance">
              {t('title')}
            </h1>
            <p className="text-body-lg text-ink-2">{t('body')}</p>
            <div className="space-y-xs pt-xs">
              <ButtonLink href={apply} size="lg">
                {t('cta')}
                <ArrowIcon />
              </ButtonLink>
              <p className="text-body-sm text-ink-3">{t('ctaNote')}</p>
            </div>
          </div>
        </div>
      </section>

      <section aria-labelledby="benefits-title" className="page-container py-xl">
        <SectionHeading id="benefits-title" title={t('benefitsTitle')} />
        <ul className="mt-lg grid gap-md sm:grid-cols-2 lg:grid-cols-4">
          {BENEFITS.map((b) => (
            <li key={b} className="space-y-xs rounded-xl border border-rule p-md">
              <h3 className="headline text-body-lg">{t(`${b}.title`)}</h3>
              <p className="text-body-sm text-ink-2">{t(`${b}.body`)}</p>
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="process-title" className="bg-paper-sunken py-2xl">
        <div className="page-container grid gap-xl lg:grid-cols-2">
          <div>
            <SectionHeading id="process-title" title={t('processTitle')} />
            <ol className="mt-lg space-y-md">
              {PROCESS.map((p, index) => (
                <li key={p} className="grid grid-cols-[2.5rem_1fr] gap-sm">
                  <span className="grid size-10 place-items-center rounded-full border border-green tabular text-body-sm font-semibold text-green">
                    {index + 1}
                  </span>
                  <span>
                    <span className="block text-body font-medium text-ink-1">
                      {t(`${p}.title`)}
                    </span>
                    <span className="text-body-sm text-ink-2">{t(`${p}.body`)}</span>
                  </span>
                </li>
              ))}
            </ol>
          </div>
          <div className="space-y-xl">
            <div>
              <h2 className="headline text-h3">{t('requirementsTitle')}</h2>
              <ul className="mt-sm list-disc space-y-xs ps-5 text-body text-ink-2 marker:text-gold">
                {REQUIREMENTS.map((r) => (
                  <li key={r}>{t(r)}</li>
                ))}
              </ul>
            </div>
            <div>
              <h2 className="headline text-h3">{t('scoringTitle')}</h2>
              <table className="mt-sm w-full text-body-sm">
                <tbody className="divide-y divide-rule">
                  {SCORING.map(([key, weight]) => (
                    <tr key={key}>
                      <th scope="row" className="py-2 text-start font-normal text-ink-2">
                        {t(key)}
                      </th>
                      <td className="w-2/5 py-2 ps-sm">
                        <span className="block h-1.5 rounded-full bg-rule">
                          <span
                            className="block h-full rounded-full bg-green"
                            style={{ inlineSize: `${weight * 4}%` }}
                          />
                        </span>
                      </td>
                      <td className="w-12 py-2 text-end tabular font-medium text-ink-1">
                        {t('weight', { weight })}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <p className="mt-sm text-body-sm text-ink-3">{t('ranksNote')}</p>
            </div>
          </div>
        </div>
      </section>

      <section className="page-container py-2xl text-center">
        <ButtonLink href={apply} size="lg">
          {t('cta')}
          <ArrowIcon />
        </ButtonLink>
      </section>
    </>
  );
}
