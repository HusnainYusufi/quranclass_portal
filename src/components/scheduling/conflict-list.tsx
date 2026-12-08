'use client';

import { useFormatter, useTranslations } from 'next-intl';
import { Link } from '@/i18n/navigation';
import type { SessionConflict } from '@/lib/api/scheduling-shared';
import { cn } from '@/lib/utils';

/**
 * Booked classes that fall in time off or a holiday, in the viewer's zone.
 * `classesPath` (e.g. `/app/classes`) links each to its class page, where it
 * can be moved. A path, not a function, so Server Components can pass it.
 */
export function ConflictList({
  conflicts,
  timeZone,
  classesPath,
  showStudent = true,
  className,
}: {
  conflicts: SessionConflict[];
  timeZone: string;
  classesPath?: string;
  showStudent?: boolean;
  className?: string;
}) {
  const t = useTranslations('scheduling.conflicts');
  const format = useFormatter();
  if (conflicts.length === 0) return null;
  return (
    <ul className={cn('divide-y divide-rule rounded-lg border border-rule', className)}>
      {conflicts.map((conflict) => {
        const when = format.dateTimeRange(new Date(conflict.startsAt), new Date(conflict.endsAt), {
          weekday: 'short',
          day: 'numeric',
          month: 'short',
          hour: 'numeric',
          minute: '2-digit',
          timeZone,
        });
        const body = (
          <>
            <span className="block tabular text-body-sm text-ink-1">{when}</span>
            <span className="block text-label text-ink-3">
              {showStudent && (
                <span dir="auto" className="me-1 text-ink-2">
                  {conflict.studentName} ·
                </span>
              )}
              {t(`source.${conflict.source}`)}
              {conflict.status === 'TENTATIVE' && ` · ${t('tentative')}`}
            </span>
          </>
        );
        return (
          <li key={`${conflict.sessionId}-${conflict.source}`} className="px-sm py-xs">
            {classesPath ? (
              <Link
                href={`${classesPath}/${conflict.sessionId}`}
                className="block rounded-sm hover:text-green focus-visible:ring-[3px] focus-visible:ring-ring/40 focus-visible:outline-none"
              >
                {body}
              </Link>
            ) : (
              body
            )}
          </li>
        );
      })}
    </ul>
  );
}
