'use client';

import { PlusIcon, Trash2Icon } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useState, type FormEvent } from 'react';
import { updateApplicationAction } from '@/app/[locale]/app/application/actions';
import { describedBy, Field } from '@/components/onboarding/field';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import type { TeacherReference } from '@/lib/api/types';
import { MAX_REFERENCES } from './rules';
import { StepFooter, StepFrame, useStepAction, useWizard } from './wizard-context';

type Row = { key: number; name: string; relation: string; phone: string; email: string };
type RowErrors = Partial<Record<'name' | 'relation' | 'phone' | 'email', string>>;

const PHONE = /^\+[1-9]\d{7,14}$/;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const clean = (phone: string) => phone.replace(/[\s()-]/g, '');

let nextKey = 0;
const toRow = (reference?: TeacherReference): Row => ({
  key: nextKey++,
  name: reference?.name ?? '',
  relation: reference?.relation ?? '',
  phone: reference?.phone ?? '',
  email: reference?.email ?? '',
});

/** Step 5: people who can vouch for the applicant's teaching and character. */
export function ReferencesStep() {
  const t = useTranslations('application.references');
  const { app, goNext } = useWizard();
  const { pending, error, run } = useStepAction();
  const [rows, setRows] = useState<Row[]>(() =>
    app.references.length > 0 ? app.references.map(toRow) : [toRow()],
  );
  const [errors, setErrors] = useState<Record<number, RowErrors>>({});

  const update = (key: number, field: keyof Omit<Row, 'key'>, value: string) => {
    setRows((current) =>
      current.map((row) => (row.key === key ? { ...row, [field]: value } : row)),
    );
    setErrors((current) => ({ ...current, [key]: { ...current[key], [field]: undefined } }));
  };

  const onSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const filled = rows.filter((row) => row.name || row.relation || row.phone || row.email);
    const found: Record<number, RowErrors> = {};
    for (const row of filled) {
      const rowErrors: RowErrors = {};
      if (row.name.trim().length < 2) rowErrors.name = t('errorName');
      if (row.relation.trim().length < 2) rowErrors.relation = t('errorRelation');
      if (!PHONE.test(clean(row.phone))) rowErrors.phone = t('errorPhone');
      if (row.email && !EMAIL.test(row.email.trim())) rowErrors.email = t('errorEmail');
      if (Object.keys(rowErrors).length > 0) found[row.key] = rowErrors;
    }
    if (filled.length === 0) {
      const first = rows[0];
      if (first) found[first.key] = { name: t('errorAtLeastOne') };
    }
    setErrors(found);
    const firstKey = Object.keys(found)[0];
    if (firstKey !== undefined) {
      const field = Object.keys(found[Number(firstKey)] ?? {})[0];
      document.getElementById(`reference-${firstKey}-${field}`)?.focus();
      return;
    }
    run(
      () =>
        updateApplicationAction({
          id: app.id,
          changes: {
            references: filled.map((row) => ({
              name: row.name.trim(),
              relation: row.relation.trim(),
              phone: clean(row.phone),
              ...(row.email.trim() ? { email: row.email.trim() } : {}),
            })),
          },
        }),
      goNext,
    );
  };

  return (
    <form onSubmit={onSubmit} noValidate>
      <StepFrame
        title={t('title')}
        description={t('description')}
        footer={<StepFooter pending={pending} error={error} saves />}
      >
        <ol className="space-y-md">
          {rows.map((row, index) => {
            const rowErrors = errors[row.key] ?? {};
            const id = (field: string) => `reference-${row.key}-${field}`;
            const aria = (field: keyof RowErrors) => ({
              id: id(field),
              'aria-invalid': rowErrors[field] ? true : undefined,
              'aria-describedby': describedBy(id(field), { error: rowErrors[field] }),
            });
            return (
              <li key={row.key} className="space-y-md rounded-xl border border-rule bg-paper p-md">
                <div className="flex items-center justify-between gap-sm">
                  <h3 className="text-body font-medium text-ink-1">
                    {t('referenceN', { n: index + 1 })}
                  </h3>
                  {rows.length > 1 && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      aria-label={t('remove', { n: index + 1 })}
                      onClick={() => setRows((current) => current.filter((r) => r.key !== row.key))}
                    >
                      <Trash2Icon aria-hidden="true" />
                    </Button>
                  )}
                </div>
                <div className="grid gap-md sm:grid-cols-2">
                  <Field id={id('name')} label={t('name')} error={rowErrors.name}>
                    <Input
                      {...aria('name')}
                      dir="auto"
                      autoComplete="off"
                      value={row.name}
                      onChange={(e) => update(row.key, 'name', e.target.value)}
                    />
                  </Field>
                  <Field id={id('relation')} label={t('relation')} error={rowErrors.relation}>
                    <Input
                      {...aria('relation')}
                      dir="auto"
                      placeholder={t('relationPlaceholder')}
                      value={row.relation}
                      onChange={(e) => update(row.key, 'relation', e.target.value)}
                    />
                  </Field>
                  <Field id={id('phone')} label={t('phone')} error={rowErrors.phone}>
                    <Input
                      {...aria('phone')}
                      type="tel"
                      dir="ltr"
                      inputMode="tel"
                      autoComplete="off"
                      placeholder="+923001234567"
                      className="text-start tabular rtl:text-end"
                      value={row.phone}
                      onChange={(e) => update(row.key, 'phone', e.target.value)}
                    />
                  </Field>
                  <Field id={id('email')} label={t('email')} error={rowErrors.email}>
                    <Input
                      {...aria('email')}
                      type="email"
                      dir="ltr"
                      autoComplete="off"
                      className="text-start rtl:text-end"
                      value={row.email}
                      onChange={(e) => update(row.key, 'email', e.target.value)}
                    />
                  </Field>
                </div>
              </li>
            );
          })}
        </ol>
        {rows.length < MAX_REFERENCES && (
          <Button
            type="button"
            variant="outline"
            onClick={() => setRows((current) => [...current, toRow()])}
          >
            <PlusIcon aria-hidden="true" />
            {t('add')}
          </Button>
        )}
      </StepFrame>
    </form>
  );
}
