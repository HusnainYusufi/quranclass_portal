import type { ReactNode } from 'react';
import { LearnerNav } from './learner-nav';
import { LearnerProvider } from './learner-provider';

/** Frame for every learner page: the client messages and the section rail. */
export function LearnerFrame({
  children,
  home,
  nav = true,
}: {
  children: ReactNode;
  home?: '/app/student' | '/app/parent';
  nav?: boolean;
}) {
  return (
    <LearnerProvider>
      {nav && <LearnerNav home={home} />}
      {children}
    </LearnerProvider>
  );
}
