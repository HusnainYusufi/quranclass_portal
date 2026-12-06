import type { ReactNode } from 'react';
import { LearnerFrame } from '@/components/learner/learner-frame';

/** Inbox, notification settings and support: for every signed-in role, without the learner rail. */
export default function AccountLayout({ children }: { children: ReactNode }) {
  return <LearnerFrame nav={false}>{children}</LearnerFrame>;
}
