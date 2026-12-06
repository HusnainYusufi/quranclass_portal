'use client';

import { useTranslations } from 'next-intl';
import {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
  useTransition,
  type ReactNode,
} from 'react';
import { useProblemMessage } from '@/components/forms/use-problem-message';
import { Button } from '@/components/ui/button';
import type { ActionError, ActionResult } from '@/lib/api/errors';
import type { Application } from '@/lib/api/types';
import { STEPS, type StepKey } from './rules';

interface WizardState {
  app: Application;
  setApp: (app: Application) => void;
  step: StepKey;
  goTo: (step: StepKey) => void;
  goNext: () => void;
  phoneVerified: boolean;
  /** True once the applicant has moved between steps, so headings take focus. */
  navigated: boolean;
}

const WizardContext = createContext<WizardState | null>(null);

export function WizardProvider({ value, children }: { value: WizardState; children: ReactNode }) {
  return <WizardContext value={value}>{children}</WizardContext>;
}

export function useWizard(): WizardState {
  const state = useContext(WizardContext);
  if (!state) throw new Error('useWizard must be used inside WizardProvider');
  return state;
}

/**
 * Runs a Server Action that returns the updated application, keeps the
 * wizard's copy in step with the API and exposes a translated error.
 */
export function useStepAction() {
  const { setApp } = useWizard();
  const problem = useProblemMessage();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string>();
  const [problemError, setProblemError] = useState<ActionError>();

  const run = (
    action: () => Promise<ActionResult<Application>>,
    onDone?: (app: Application) => void,
  ) => {
    setError(undefined);
    setProblemError(undefined);
    startTransition(async () => {
      const result = await action();
      if (!result.ok) {
        setError(problem(result.error));
        setProblemError(result.error);
        return;
      }
      setApp(result.data);
      onDone?.(result.data);
    });
  };

  return { pending, error, setError, problemError, run };
}

interface StepFrameProps {
  title: string;
  description: string;
  children: ReactNode;
  footer?: ReactNode;
}

/** The card around one step: its number, title, purpose, fields and actions. */
export function StepFrame({ title, description, children, footer }: StepFrameProps) {
  const t = useTranslations('application');
  const { step, navigated } = useWizard();
  const heading = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    if (navigated) heading.current?.focus();
  }, [navigated]);

  return (
    <section
      aria-labelledby="step-title"
      className="overflow-hidden rounded-2xl border border-rule bg-paper-raised"
    >
      <header className="space-y-xs border-b border-rule px-md py-md sm:px-lg">
        <p className="label-caps text-gold-ink">
          {t('stepOf', { step: STEPS.indexOf(step) + 1, total: STEPS.length })}
        </p>
        <h2
          id="step-title"
          ref={heading}
          tabIndex={-1}
          className="headline text-h3 outline-none focus-visible:underline"
        >
          {title}
        </h2>
        <p className="max-w-[60ch] text-body-sm text-ink-3">{description}</p>
      </header>
      <div className="space-y-lg px-md py-lg sm:px-lg">{children}</div>
      {footer && (
        <footer className="flex flex-col gap-sm border-t border-rule bg-paper-sunken/40 px-md py-md sm:px-lg">
          {footer}
        </footer>
      )}
    </section>
  );
}

interface StepFooterProps {
  pending: boolean;
  error?: string;
  /** The step is a form whose submit saves it; steps that save item by item omit this. */
  saves?: boolean;
}

/** Save, or save and go on. Steps that save per item just offer Continue. */
export function StepFooter({ pending, error, saves }: StepFooterProps) {
  const t = useTranslations('application');
  const { goNext } = useWizard();
  return (
    <>
      {error && (
        <p role="alert" className="text-body-sm text-danger">
          {error}
        </p>
      )}
      <div className="flex flex-wrap items-center justify-end gap-sm">
        {saves ? (
          <Button type="submit" disabled={pending}>
            {pending ? t('saving') : t('saveContinue')}
          </Button>
        ) : (
          <Button type="button" onClick={goNext}>
            {t('continue')}
          </Button>
        )}
      </div>
    </>
  );
}
