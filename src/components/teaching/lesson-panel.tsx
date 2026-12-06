'use client';

import { useTranslations } from 'next-intl';
import { useRouter } from '@/i18n/navigation';
import type { Assignment } from '@/lib/api/classes';
import { LessonForm, type SurahOption } from './lesson-form';

/** The lesson form on the class page; a save re-reads the page so every panel agrees. */
export function LessonPanel({
  sessionId,
  initial,
  surahs,
}: {
  sessionId: string;
  initial: Assignment | null;
  surahs: SurahOption[];
}) {
  const t = useTranslations('teaching.classPage');
  const router = useRouter();
  return (
    <section
      aria-labelledby="lesson-title"
      className="rounded-2xl border border-rule bg-paper-raised p-md sm:p-lg"
    >
      <h2 id="lesson-title" className="headline text-h3">
        {t('lessonTitle')}
      </h2>
      <p className="mb-md text-body-sm text-ink-3">{t('lessonBody')}</p>
      <LessonForm
        sessionId={sessionId}
        initial={initial}
        surahs={surahs}
        onSaved={() => router.refresh()}
      />
    </section>
  );
}
