'use client';

import type { ComponentProps } from 'react';
import { Input } from '@/components/ui/input';
import { maskCnic } from '@/lib/format';

type CnicInputProps = Omit<ComponentProps<typeof Input>, 'value' | 'onChange'> & {
  value: string;
  onValueChange: (masked: string) => void;
};

/** A CNIC field that formats as 00000-0000000-0 while typing. Digits stay left-to-right in Urdu. */
export function CnicInput({ value, onValueChange, ...props }: CnicInputProps) {
  return (
    <Input
      {...props}
      dir="ltr"
      inputMode="numeric"
      autoComplete="off"
      placeholder="00000-0000000-0"
      maxLength={15}
      className="text-start tabular tracking-wide rtl:text-end"
      value={value}
      onChange={(event) => onValueChange(maskCnic(event.target.value))}
    />
  );
}
