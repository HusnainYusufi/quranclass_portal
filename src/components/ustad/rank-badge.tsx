import { useTranslations } from 'next-intl';
import type { TeacherRank } from '@/lib/api/types';
import { cn } from '@/lib/utils';

const tone: Record<TeacherRank, string> = {
  CERTIFIED: 'border-rule-strong text-ink-2',
  ADVANCED: 'border-transparent bg-green-tint text-green',
  EXPERT: 'border-transparent bg-gold-tint text-gold-ink',
};

/** Internal interview rank (PRD §6), shown as a quiet label. */
export function RankBadge({ rank, className }: { rank: TeacherRank; className?: string }) {
  const t = useTranslations();
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-label font-medium',
        tone[rank],
        className,
      )}
    >
      <span className="sr-only">{t('ustad.rankLabel')}: </span>
      <span aria-hidden="true" className="size-1.5 rotate-45 bg-current" />
      {t(`enums.rank.${rank}`)}
    </span>
  );
}
