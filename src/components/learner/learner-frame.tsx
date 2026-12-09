import type { ReactNode } from 'react';
import { LearnerNav } from './learner-nav';

/** Frame for every learner page: the section rail above the page. */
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
    <>
      {nav && <LearnerNav home={home} />}
      {children}
    </>
  );
}
