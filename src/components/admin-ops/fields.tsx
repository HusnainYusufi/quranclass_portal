'use client';

import type { ComponentProps } from 'react';
import { describedBy, Field } from '@/components/onboarding/field';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';

interface BaseProps {
  id: string;
  label: string;
  error?: string;
  hint?: string;
  optionalLabel?: string;
}

/** A labelled text input wired for errors and hints. */
export function TextField({
  id,
  label,
  error,
  hint,
  optionalLabel,
  ...input
}: BaseProps & Omit<ComponentProps<typeof Input>, 'id'>) {
  return (
    <Field id={id} label={label} error={error} hint={hint} optionalLabel={optionalLabel}>
      <Input
        id={id}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy(id, { error, hint })}
        {...input}
      />
    </Field>
  );
}

/** Rupees typed as major units; the caller converts with toMinor(). */
export function MoneyField(props: BaseProps & Omit<ComponentProps<typeof Input>, 'id'>) {
  return <TextField inputMode="decimal" dir="ltr" autoComplete="off" {...props} />;
}

export function TextAreaField({
  id,
  label,
  error,
  hint,
  optionalLabel,
  ...textarea
}: BaseProps & Omit<ComponentProps<typeof Textarea>, 'id'>) {
  return (
    <Field id={id} label={label} error={error} hint={hint} optionalLabel={optionalLabel}>
      <Textarea
        id={id}
        dir="auto"
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy(id, { error, hint })}
        {...textarea}
      />
    </Field>
  );
}

/** Parses a whole number; returns NaN for anything else and null for empty. */
export function toInt(value: string): number | null {
  const trimmed = value.trim();
  if (!trimmed) return null;
  return /^\d+$/.test(trimmed) ? Number(trimmed) : Number.NaN;
}

/** "20" or "12.5" percent → basis points; NaN when out of range. */
export function percentToBp(value: string): number {
  const trimmed = value.trim().replace(',', '.');
  if (!/^\d+(\.\d{1,2})?$/.test(trimmed)) return Number.NaN;
  const bp = Math.round(Number(trimmed) * 100);
  return bp >= 0 && bp <= 10_000 ? bp : Number.NaN;
}
