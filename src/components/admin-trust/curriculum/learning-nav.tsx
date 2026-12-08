import { useTranslations } from 'next-intl';
import { SubNav } from '@/components/admin-trust/sub-nav';

/**
 * Curricula, Assessments, Hifz exams and Mushaf tabs, each shown only with its
 * permission. Hifz exams default to the assessments permission and Mushaf to
 * either; pages pass `hifz` or `mushaf` when another permission grants them.
 */
export function LearningNav({
  current,
  curricula,
  assessments,
  hifz = assessments,
  mushaf = curricula || assessments,
}: {
  current: 'curricula' | 'assessments' | 'hifz' | 'mushaf';
  curricula: boolean;
  assessments: boolean;
  hifz?: boolean;
  mushaf?: boolean;
}) {
  const t = useTranslations('adminTrust.curriculum');
  const tLms = useTranslations('lms.admin');
  const tabs = [
    ...(curricula
      ? [{ key: 'curricula', label: t('tabCurricula'), href: '/admin/curriculum' }]
      : []),
    ...(assessments
      ? [{ key: 'assessments', label: t('tabAssessments'), href: '/admin/curriculum/assessments' }]
      : []),
    ...(hifz
      ? [{ key: 'hifz', label: tLms('tabHifz'), href: '/admin/curriculum/hifz-exams' }]
      : []),
    ...(mushaf
      ? [{ key: 'mushaf', label: tLms('tabMushaf'), href: '/admin/curriculum/mushaf' }]
      : []),
  ];
  if (tabs.length < 2) return null;
  return <SubNav label={t('sections')} current={current} tabs={tabs} />;
}
