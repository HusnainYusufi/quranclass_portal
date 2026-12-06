'use client';

import { CheckIcon } from 'lucide-react';
import { cn } from '@/lib/utils';

interface ChoiceChipsProps<T extends string> {
  name: string;
  legend: string;
  options: readonly T[];
  value: readonly T[];
  label: (option: T) => string;
  onChange: (next: T[]) => void;
  error?: string;
}

/** Multi-select as a group of real checkboxes styled as chips; each is a 44px target. */
export function ChoiceChips<T extends string>({
  name,
  legend,
  options,
  value,
  label,
  onChange,
  error,
}: ChoiceChipsProps<T>) {
  const toggle = (option: T) =>
    onChange(
      value.includes(option)
        ? value.filter((item) => item !== option)
        : options.filter((item) => item === option || value.includes(item)),
    );
  return (
    <fieldset
      aria-describedby={error ? `${name}-error` : undefined}
      aria-invalid={error ? true : undefined}
      className="space-y-1.5"
    >
      <legend className="mb-1.5 text-body-sm font-medium text-ink-2">{legend}</legend>
      <div className="flex flex-wrap gap-xs">
        {options.map((option) => {
          const checked = value.includes(option);
          const id = `${name}-${option}`;
          return (
            <label
              key={option}
              htmlFor={id}
              className={cn(
                'inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-full border px-4 text-body-sm transition-colors select-none',
                'has-[:focus-visible]:ring-[3px] has-[:focus-visible]:ring-ring/50',
                checked
                  ? 'border-green bg-green-tint text-green-strong'
                  : 'border-rule-strong text-ink-2 hover:border-ink-3',
              )}
            >
              <input
                id={id}
                type="checkbox"
                className="sr-only"
                checked={checked}
                onChange={() => toggle(option)}
              />
              <CheckIcon
                aria-hidden="true"
                className={cn('size-4 transition-opacity', checked ? 'opacity-100' : 'opacity-0')}
              />
              {label(option)}
            </label>
          );
        })}
      </div>
      {error && (
        <p id={`${name}-error`} className="text-body-sm text-danger">
          {error}
        </p>
      )}
    </fieldset>
  );
}
