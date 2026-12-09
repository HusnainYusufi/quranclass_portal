import 'server-only';
import { getFormatter, getTranslations } from 'next-intl/server';
import type { ComplaintFinding } from '@/lib/api/admin-support';
import type { ComplaintOutcomeLabels } from './complaint-outcome-form';

/** Translated labels for the complaint finding form, with the current finding spelled out. */
export async function complaintLabels(
  finding: ComplaintFinding | null,
  timeZone: string,
): Promise<ComplaintOutcomeLabels> {
  const t = await getTranslations('reports.complaint');
  const format = await getFormatter();
  return {
    intro: t('intro'),
    verified: t('verified'),
    notVerified: t('notVerified'),
    note: t('note'),
    noteHint: t('noteHint'),
    save: t('save'),
    clear: t('clear'),
    saved: t('saved'),
    current: finding
      ? t('current', {
          outcome: finding.outcome === 'VERIFIED' ? t('verified') : t('notVerified'),
          date: finding.decidedAt
            ? format.dateTime(new Date(finding.decidedAt), { dateStyle: 'medium', timeZone })
            : '—',
        })
      : null,
  };
}
