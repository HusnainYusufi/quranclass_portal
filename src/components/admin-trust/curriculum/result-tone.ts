import type { Tone } from '@/components/admin-trust/tone-pill';
import type { AssessmentResult } from '@/lib/api/admin-learning';

/** How each assessment result reads at a glance. */
export const RESULT_TONE: Record<AssessmentResult, Tone> = {
  PASSED: 'good',
  REPEAT_PARTIAL: 'waiting',
  REPEAT_COMPLETE: 'bad',
  ADDITIONAL_ASSESSMENT: 'progress',
};
