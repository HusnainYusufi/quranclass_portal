'use client';

import { CheckIcon } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useRef, useState, type ReactNode } from 'react';
import type { Application } from '@/lib/api/types';
import { cn } from '@/lib/utils';
import { missingFor, STEPS, stepComplete, type StepKey } from './rules';
import { DocumentsStep } from './step-documents';
import { PayoutStep } from './step-payout';
import { ProfileStep } from './step-profile';
import { QualificationsStep } from './step-qualifications';
import { ReferencesStep } from './step-references';
import { ReviewStep } from './step-review';
import { TeachingStep } from './step-teaching';
import { WizardProvider } from './wizard-context';

const STEP_VIEW: Record<StepKey, () => ReactNode> = {
  profile: ProfileStep,
  teaching: TeachingStep,
  qualifications: QualificationsStep,
  documents: DocumentsStep,
  references: ReferencesStep,
  payout: PayoutStep,
  review: ReviewStep,
};

function firstStep(app: Application, phoneVerified: boolean): StepKey {
  if (app.status === 'DOCUMENTS_REQUIRED') return 'documents';
  const missing = missingFor(app, phoneVerified);
  return STEPS.find((step) => !stepComplete(step, missing)) ?? 'review';
}

/**
 * The Ustad application form (PRD §6): seven steps, each saved to the API on
 * its own, with a live checklist of what the API will require on submit.
 */
export function ApplicationWizard({
  initial,
  phoneVerified,
}: {
  initial: Application;
  phoneVerified: boolean;
}) {
  const t = useTranslations('application');
  const [app, setApp] = useState(initial);
  const [step, setStep] = useState<StepKey>(() => firstStep(initial, phoneVerified));
  const [navigated, setNavigated] = useState(false);
  const top = useRef<HTMLDivElement>(null);
  const missing = missingFor(app, phoneVerified);
  const sections = STEPS.filter((key) => key !== 'review');
  const done = sections.filter((key) => stepComplete(key, missing)).length;

  const goTo = (next: StepKey) => {
    setStep(next);
    setNavigated(true);
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    top.current?.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });
  };
  const goNext = () => goTo(STEPS[STEPS.indexOf(step) + 1] ?? 'review');
  const View = STEP_VIEW[step];

  return (
    <WizardProvider value={{ app, setApp, step, goTo, goNext, phoneVerified, navigated }}>
      <div ref={top} className="grid scroll-mt-24 gap-lg lg:grid-cols-[15rem_minmax(0,1fr)]">
        <nav aria-label={t('stepsLabel')} className="lg:sticky lg:top-lg lg:self-start">
          <div className="mb-sm space-y-1.5">
            <p className="text-body-sm text-ink-3">
              {t('progress', { done, total: sections.length })}
            </p>
            <div aria-hidden="true" className="h-1 overflow-hidden rounded-full bg-paper-sunken">
              <div
                className="h-full rounded-full bg-gold transition-[width] duration-500 motion-reduce:transition-none"
                style={{ width: `${(done / sections.length) * 100}%` }}
              />
            </div>
          </div>
          <ol className="-mx-md flex snap-x gap-xs overflow-x-auto px-md pb-xs lg:mx-0 lg:flex-col lg:gap-0.5 lg:overflow-visible lg:px-0">
            {STEPS.map((key, index) => {
              const current = key === step;
              const complete = stepComplete(key, missing);
              return (
                <li key={key} className="shrink-0 snap-start">
                  <button
                    type="button"
                    onClick={() => goTo(key)}
                    aria-current={current ? 'step' : undefined}
                    className={cn(
                      'flex min-h-11 w-full items-center gap-sm rounded-lg px-sm text-start text-body-sm transition-colors',
                      'focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none',
                      current
                        ? 'bg-paper-raised font-medium text-ink-1 shadow-xs ring-1 ring-rule'
                        : 'text-ink-2 hover:bg-paper-raised/60',
                    )}
                  >
                    <span
                      aria-hidden="true"
                      className={cn(
                        'grid size-6 shrink-0 place-items-center rounded-full tabular text-xs',
                        complete && key !== 'review'
                          ? 'bg-green text-on-green'
                          : current
                            ? 'bg-gold text-ink-1'
                            : 'border border-rule-strong text-ink-3',
                      )}
                    >
                      {complete && key !== 'review' ? (
                        <CheckIcon className="size-3.5" />
                      ) : (
                        index + 1
                      )}
                    </span>
                    <span className="whitespace-nowrap">{t(`steps.${key}`)}</span>
                    {complete && key !== 'review' && (
                      <span className="sr-only">{t('stepDone')}</span>
                    )}
                  </button>
                </li>
              );
            })}
          </ol>
        </nav>
        <div key={step} className="min-w-0">
          <View />
        </div>
      </div>
    </WizardProvider>
  );
}
