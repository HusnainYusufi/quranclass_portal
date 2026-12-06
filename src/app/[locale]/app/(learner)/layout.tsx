import type { ReactNode } from 'react';
import { LearnerFrame } from '@/components/learner/learner-frame';

/** Bookings, classes, payments, progress and certificates for students and parents. */
export default function LearnerLayout({ children }: { children: ReactNode }) {
  return <LearnerFrame>{children}</LearnerFrame>;
}
