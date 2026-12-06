import type { ReactNode } from 'react';
import { Label } from '@/components/ui/label';

interface FieldProps {
  id: string;
  label: string;
  error?: string;
  hint?: string;
  optionalLabel?: string;
  children: ReactNode;
}

/** Ids for a control's description, to wire into aria-describedby. */
export function describedBy(id: string, { error, hint }: { error?: string; hint?: string }) {
  return [error && `${id}-error`, hint && `${id}-hint`].filter(Boolean).join(' ') || undefined;
}

/** Label, control, hint and error, laid out the same way everywhere. */
export function Field({ id, label, error, hint, optionalLabel, children }: FieldProps) {
  return (
    <div className="space-y-1.5">
      <Label htmlFor={id} className="text-body-sm text-ink-2">
        {label}
        {optionalLabel && <span className="font-normal text-ink-3">({optionalLabel})</span>}
      </Label>
      {children}
      {hint && (
        <p id={`${id}-hint`} className="text-body-sm text-ink-3">
          {hint}
        </p>
      )}
      {error && (
        <p id={`${id}-error`} className="text-body-sm text-danger">
          {error}
        </p>
      )}
    </div>
  );
}
