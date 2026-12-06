import {
  CRITERIA,
  VERIFICATION_TYPES,
  type AdminApplication,
  type Criterion,
  type InternalRank,
  type InterviewAssessment,
  type InterviewScoring,
} from '@/lib/api/types';

/** Mirrors the API's scoreInterview (backend interview-scoring.ts): weights sum to 100. */
export function weightedScore(
  scores: Record<Criterion, number>,
  scoring: InterviewScoring,
): { score: number; rank: InternalRank } {
  const hundredths = CRITERIA.reduce(
    (sum, criterion) => sum + scores[criterion] * scoring.weights[criterion],
    0,
  );
  const { thresholds } = scoring;
  const rank: InternalRank =
    hundredths >= thresholds.expert * 100
      ? 'EXPERT'
      : hundredths >= thresholds.advanced * 100
        ? 'ADVANCED'
        : hundredths >= thresholds.certified * 100
          ? 'CERTIFIED'
          : 'NOT_QUALIFIED';
  return { score: hundredths / 100, rank };
}

/** Codes the API reports in `blockers` on approval-blocked (backend application-policies.ts). */
export const BLOCKERS = [
  'interview-not-completed',
  'assessment-missing',
  'not-qualified',
  'critical-failure',
  'safeguarding-failed',
  'safeguarding-check-failed',
  'check-identity-not-passed',
  'check-documents-not-passed',
  'check-qualifications-not-passed',
  'check-references-not-passed',
  'check-safeguarding-not-passed',
] as const;
export type Blocker = (typeof BLOCKERS)[number];

export function isBlocker(value: string): value is Blocker {
  return (BLOCKERS as readonly string[]).includes(value);
}

/** The latest completed interview's assessment: the one approval uses. */
export function latestAssessment(app: AdminApplication): InterviewAssessment | null {
  return (
    [...app.interviews]
      .filter((interview) => interview.status === 'COMPLETED' && interview.assessment)
      .sort((a, b) => b.scheduledAt.localeCompare(a.scheduledAt))[0]?.assessment ?? null
  );
}

/** The same checks the API runs before approval, so the form can say what is left. */
export function approvalBlockers(app: AdminApplication): Blocker[] {
  const blockers: Blocker[] = [];
  const assessment = latestAssessment(app);
  if (app.status !== 'INTERVIEW_COMPLETED') blockers.push('interview-not-completed');
  if (!assessment) blockers.push('assessment-missing');
  else {
    if (assessment.rank === 'NOT_QUALIFIED') blockers.push('not-qualified');
    if (assessment.criticalFailure) blockers.push('critical-failure');
    if (!assessment.safeguardingPassed) blockers.push('safeguarding-failed');
  }
  for (const type of VERIFICATION_TYPES) {
    const result = app.verificationChecks.find((check) => check.type === type)?.result;
    if (result !== 'PASSED') {
      blockers.push(
        type === 'SAFEGUARDING' && result === 'FAILED'
          ? 'safeguarding-check-failed'
          : (`check-${type.toLowerCase()}-not-passed` as Blocker),
      );
    }
  }
  return blockers;
}
