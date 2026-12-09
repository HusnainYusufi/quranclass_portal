import { useTranslations } from 'next-intl';
import { Link } from '@/i18n/navigation';
import type { TeacherCard } from '@/lib/api/types';
import { RankBadge } from './rank-badge';
import { UstadPhoto } from './ustad-photo';
import { UstadRates } from './ustad-rates';
import { UstadRating } from './ustad-rating';
import { VerifiedMark } from './verified-mark';

/** Compact card for the home page's verified Ustads; no rating while reviews are off. */
export function UstadCard({
  teacher,
  showRating = true,
}: {
  teacher: TeacherCard;
  showRating?: boolean;
}) {
  const t = useTranslations();
  return (
    <article className="group relative flex h-full flex-col gap-md rounded-xl border border-rule bg-paper-raised p-md transition-[border-color,box-shadow] duration-[250ms] hover:border-rule-strong hover:shadow-md">
      <div className="flex items-start gap-sm">
        <UstadPhoto name={teacher.displayName} photoUrl={teacher.photoUrl} className="size-16" />
        <div className="min-w-0 space-y-1">
          <h3 className="headline text-h3">
            <Link
              href={`/ustads/${teacher.id}`}
              className="rounded-sm after:absolute after:inset-0 after:rounded-xl after:content-['']"
            >
              {teacher.displayName}
            </Link>
          </h3>
          <div className="flex flex-wrap items-center gap-sm">
            <RankBadge rank={teacher.rank} />
            <VerifiedMark />
          </div>
        </div>
      </div>
      <p className="text-body-sm text-ink-2">
        {teacher.specializations.map((s) => t(`enums.specialization.${s}`)).join(' · ')}
      </p>
      <div className="mt-auto flex items-end justify-between gap-sm border-t border-rule pt-sm">
        <div className="space-y-1 text-body-sm text-ink-3">
          <p>{t('ustad.experience', { count: teacher.yearsExperience })}</p>
          {showRating && <UstadRating rating={teacher.rating} />}
        </div>
        <UstadRates rates={teacher.rates} className="text-end" />
      </div>
    </article>
  );
}
