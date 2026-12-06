import type { ReactNode } from 'react';
import { LearnerFrame } from '@/components/learner/learner-frame';

export default function ParentLayout({ children }: { children: ReactNode }) {
  return <LearnerFrame home="/app/parent">{children}</LearnerFrame>;
}
