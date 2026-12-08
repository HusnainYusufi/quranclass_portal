import { useTranslations } from 'next-intl';
import { ArrowIcon } from '@/components/ui/arrow-icon';
import { Link } from '@/i18n/navigation';
import type { TeacherCard } from '@/lib/api/types';
import { isTeachingLanguage } from './language-list';
import { RankBadge } from './rank-badge';
import { UstadPhoto } from './ustad-photo';
import { UstadRates } from './ustad-rates';
import { UstadRating } from './ustad-rating';
import { VerifiedMark } from './verified-mark';

/**
 * One entry of the Find an Ustad list. The whole row opens the profile.
 * `showRating` is false while reviews are switched off.
 */
export function UstadRow({
  teacher,
  showRating = true,
}: {
  teacher: TeacherCard;
  showRating?: boolean;
}) {
  const t = useTranslations();
  const languages = teacher.languages
    .map((code) => (isTeachingLanguage(code) ? t(`languages.${code}`) : code.toUpperCase()))
    .join(' · ');

  return (
    <article className="group relative grid gap-md border-b border-rule py-lg transition-colors duration-[250ms] first:border-t hover:bg-paper-raised sm:grid-cols-[auto_1fr_auto] sm:px-sm">
      <UstadPhoto name={teacher.displayName} photoUrl={teacher.photoUrl} className="size-20" />
      <div className="min-w-0 space-y-xs">
        <div className="flex flex-wrap items-center gap-x-sm gap-y-1">
          <h3 className="headline text-h3">
            <Link
              href={`/ustads/${teacher.id}`}
              className="rounded-sm after:absolute after:inset-0 after:content-['']"
            >
              {teacher.displayName}
            </Link>
          </h3>
          <RankBadge rank={teacher.rank} />
          <VerifiedMark />
        </div>
        {teacher.headline && (
          <p className="max-w-[60ch] text-body text-ink-2" dir="auto">
            {teacher.headline}
          </p>
        )}
        <ul className="flex flex-wrap gap-1.5" aria-label={t('ustads.filters.specialization')}>
          {teacher.specializations.map((s) => (
            <li
              key={s}
              className="rounded-full bg-paper-sunken px-2.5 py-0.5 text-body-sm text-ink-2"
            >
              {t(`enums.specialization.${s}`)}
            </li>
          ))}
        </ul>
        <p className="flex flex-wrap items-center gap-x-md gap-y-1 text-body-sm text-ink-3">
          <span>{t('ustad.experience', { count: teacher.yearsExperience })}</span>
          {showRating && <UstadRating rating={teacher.rating} />}
          <span className="tabular">{t('ustad.students', { count: teacher.activeStudents })}</span>
          {languages && <span>{languages}</span>}
        </p>
      </div>
      <div className="flex items-end justify-between gap-sm sm:flex-col sm:items-end sm:text-end">
        <UstadRates rates={teacher.rates} />
        <div className="flex flex-col items-end gap-1">
          {teacher.offersTrial && (
            <span className="rounded-full bg-gold-tint px-2.5 py-0.5 text-body-sm text-gold-ink">
              {t('ustad.trial')}
            </span>
          )}
          {!teacher.acceptingBookings && (
            <span className="text-body-sm text-ink-3">{t('ustad.paused')}</span>
          )}
          <ArrowIcon className="size-5 text-ink-3 transition-transform duration-[250ms] group-hover:translate-x-1 rtl:group-hover:-translate-x-1" />
        </div>
      </div>
    </article>
  );
}
