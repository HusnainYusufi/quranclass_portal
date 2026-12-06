import { useTranslations } from 'next-intl';
import { SubNav } from '@/components/admin-trust/sub-nav';

/** Curricula and Assessments tabs, each shown only with its permission. */
export function LearningNav({
  current,
  curricula,
  assessments,
}: {
  current: 'curricula' | 'assessments';
  curricula: boolean;
  assessments: boolean;
}) {
  const t = useTranslations('adminTrust.curriculum');
  const tabs = [
    ...(curricula
      ? [{ key: 'curricula', label: t('tabCurricula'), href: '/admin/curriculum' }]
      : []),
    ...(assessments
      ? [{ key: 'assessments', label: t('tabAssessments'), href: '/admin/curriculum/assessments' }]
      : []),
  ];
  if (tabs.length < 2) return null;
  return <SubNav label={t('sections')} current={current} tabs={tabs} />;
}
