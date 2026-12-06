import type { ReactNode } from 'react';
import { LearnerFrame } from '@/components/learner/learner-frame';

export default function StudentLayout({ children }: { children: ReactNode }) {
  return <LearnerFrame home="/app/student">{children}</LearnerFrame>;
}
