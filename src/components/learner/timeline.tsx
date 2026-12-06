import { CheckIcon, XIcon } from 'lucide-react';
import { cn } from '@/lib/utils';

export interface TimelineStep {
  label: string;
  state: 'done' | 'current' | 'todo' | 'stopped';
  detail?: string | null;
}

/**
 * A status journey: request, acceptance, agreement, payment, confirmation.
 * Horizontal from medium screens, a vertical list on phones.
 */
export function Timeline({ steps, label }: { steps: TimelineStep[]; label: string }) {
  return (
    <ol aria-label={label} className="grid gap-0 md:auto-cols-fr md:grid-flow-col">
      {steps.map((step, index) => (
        <li
          key={step.label}
          aria-current={step.state === 'current' ? 'step' : undefined}
          className="relative flex gap-sm pb-md last:pb-0 md:flex-col md:gap-xs md:pe-sm md:pb-0"
        >
          {index < steps.length - 1 && (
            <span
              aria-hidden="true"
              className={cn(
                'absolute start-[0.6875rem] top-6 bottom-0 w-px md:start-6 md:end-0 md:top-[0.6875rem] md:bottom-auto md:h-px md:w-auto',
                step.state === 'done' ? 'bg-green' : 'bg-rule-strong',
              )}
            />
          )}
          <span
            aria-hidden="true"
            className={cn(
              'relative z-10 grid size-6 shrink-0 place-items-center rounded-full border text-on-green',
              step.state === 'done' && 'border-green bg-green',
              step.state === 'current' && 'border-gold bg-paper-raised',
              step.state === 'todo' && 'border-rule-strong bg-paper-raised',
              step.state === 'stopped' && 'border-danger bg-danger',
            )}
          >
            {step.state === 'done' && <CheckIcon className="size-3.5" />}
            {step.state === 'stopped' && <XIcon className="size-3.5" />}
            {step.state === 'current' && <span className="size-2 rotate-45 bg-gold" />}
          </span>
          <span className="min-w-0 space-y-0.5">
            <span
              className={cn(
                'block text-body-sm',
                step.state === 'todo' ? 'text-ink-3' : 'font-medium text-ink-1',
              )}
            >
              {step.label}
            </span>
            {step.detail && <span className="block text-body-sm text-ink-3">{step.detail}</span>}
          </span>
        </li>
      ))}
    </ol>
  );
}
