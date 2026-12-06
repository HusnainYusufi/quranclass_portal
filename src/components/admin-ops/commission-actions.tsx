'use client';

import { PencilIcon, PlusIcon } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import {
  createRuleAction,
  setDefaultCommissionAction,
  updateRuleAction,
  type TeacherOption,
} from '@/app/[locale]/admin/catalog/actions';
import { Field } from '@/components/onboarding/field';
import { NativeSelect } from '@/components/ui/native-select';
import type { CommissionScope } from '@/lib/api/admin-catalog';
import type { TeacherRank } from '@/lib/api/types';
import { ActionDialog } from './action-dialog';
import { TextAreaField, TextField, percentToBp } from './fields';
import { TeacherPicker } from './teacher-picker';

const SCOPES: CommissionScope[] = ['TEACHER_PACKAGE', 'TEACHER', 'PACKAGE', 'RANK'];
const RANKS: TeacherRank[] = ['CERTIFIED', 'ADVANCED', 'EXPERT'];

const bpToPercent = (bp: number) => String(bp / 100);

export function DefaultCommissionDialog({ basisPoints }: { basisPoints: number }) {
  const t = useTranslations('adminOps.commission');
  const tCommon = useTranslations('adminOps.common');
  const [value, setValue] = useState(bpToPercent(basisPoints));
  const [error, setError] = useState<string>();
  return (
    <ActionDialog
      trigger={
        <>
          <PencilIcon aria-hidden="true" />
          {t('defaultEdit')}
        </>
      }
      title={t('defaultTitle')}
      description={t('defaultBody')}
      confirm={tCommon('save')}
      done={t('defaultDone')}
      onSubmit={() => {
        const bp = percentToBp(value);
        if (Number.isNaN(bp)) {
          setError(tCommon('errorPercent'));
          return null;
        }
        setError(undefined);
        return setDefaultCommissionAction({ basisPoints: bp });
      }}
    >
      <TextField
        id="commission-default"
        label={t('defaultLabel')}
        inputMode="decimal"
        dir="ltr"
        value={value}
        onChange={(e) => setValue(e.target.value)}
        error={error}
      />
    </ActionDialog>
  );
}

interface Option {
  id: string;
  label: string;
}

/** A new override. The fields shown follow the scope; the API checks them again. */
export function CreateRuleDialog({
  teachers,
  packages,
}: {
  /** The first page of the Ustad directory; the picker searches the rest. */
  teachers: TeacherOption[];
  packages: Option[];
}) {
  const t = useTranslations('adminOps.commission.form');
  const tScope = useTranslations('adminOps.commissionScope');
  const tRank = useTranslations('enums.rank');
  const tCommon = useTranslations('adminOps.common');
  const optional = useTranslations('common')('optional');
  const [scope, setScope] = useState<CommissionScope>('TEACHER');
  const [teacherId, setTeacherId] = useState('');
  const [packageId, setPackageId] = useState('');
  const [rank, setRank] = useState<TeacherRank | ''>('');
  const [rate, setRate] = useState('');
  const [note, setNote] = useState('');
  const [errors, setErrors] = useState<{ target?: string; rate?: string }>({});
  const needsTeacher = scope === 'TEACHER' || scope === 'TEACHER_PACKAGE';
  const needsPackage = scope === 'PACKAGE' || scope === 'TEACHER_PACKAGE';
  const needsRank = scope === 'RANK';

  return (
    <ActionDialog
      trigger={
        <>
          <PlusIcon aria-hidden="true" />
          {t('trigger')}
        </>
      }
      triggerVariant="default"
      title={t('title')}
      description={t('description')}
      confirm={t('confirm')}
      done={t('done')}
      onDone={() => {
        setRate('');
        setNote('');
      }}
      onSubmit={() => {
        const found: typeof errors = {};
        const bp = percentToBp(rate);
        if ((needsTeacher && !teacherId) || (needsPackage && !packageId) || (needsRank && !rank)) {
          found.target = t('errorTarget');
        }
        if (Number.isNaN(bp)) found.rate = tCommon('errorPercent');
        setErrors(found);
        if (Object.keys(found).length > 0) return null;
        return createRuleAction({
          scope,
          ...(needsTeacher ? { teacherId } : {}),
          ...(needsPackage ? { packageId } : {}),
          ...(needsRank && rank ? { rank } : {}),
          basisPoints: bp,
          ...(note.trim() ? { note: note.trim() } : {}),
        });
      }}
    >
      <Field id="rule-scope" label={t('scope')}>
        <NativeSelect
          id="rule-scope"
          value={scope}
          onChange={(e) => setScope(e.target.value as CommissionScope)}
        >
          {SCOPES.map((value) => (
            <option key={value} value={value}>
              {tScope(value)}
            </option>
          ))}
        </NativeSelect>
      </Field>
      {needsTeacher && (
        <TeacherPicker
          id="rule-teacher"
          label={t('teacher')}
          initial={teachers}
          value={teacherId}
          onChange={setTeacherId}
          error={errors.target && !teacherId ? errors.target : undefined}
        />
      )}
      {needsPackage && (
        <Field
          id="rule-package"
          label={t('package')}
          error={needsTeacher ? undefined : errors.target}
        >
          <NativeSelect
            id="rule-package"
            value={packageId}
            onChange={(e) => setPackageId(e.target.value)}
            aria-invalid={errors.target && !packageId ? true : undefined}
          >
            <option value="">{tCommon('choose')}</option>
            {packages.map((option) => (
              <option key={option.id} value={option.id}>
                {option.label}
              </option>
            ))}
          </NativeSelect>
        </Field>
      )}
      {needsRank && (
        <Field id="rule-rank" label={t('rank')} error={errors.target}>
          <NativeSelect
            id="rule-rank"
            value={rank}
            onChange={(e) => setRank(e.target.value as TeacherRank)}
            aria-invalid={errors.target && !rank ? true : undefined}
          >
            <option value="">{tCommon('choose')}</option>
            {RANKS.map((value) => (
              <option key={value} value={value}>
                {tRank(value)}
              </option>
            ))}
          </NativeSelect>
        </Field>
      )}
      <TextField
        id="rule-rate"
        label={t('rate')}
        inputMode="decimal"
        dir="ltr"
        value={rate}
        onChange={(e) => setRate(e.target.value)}
        error={errors.rate}
      />
      <TextAreaField
        id="rule-note"
        label={t('note')}
        optionalLabel={optional}
        rows={2}
        maxLength={500}
        value={note}
        onChange={(e) => setNote(e.target.value)}
      />
    </ActionDialog>
  );
}

export function EditRuleDialog({
  ruleId,
  basisPoints,
  note: initialNote,
  label,
}: {
  ruleId: string;
  basisPoints: number;
  note: string | null;
  label: string;
}) {
  const t = useTranslations('adminOps.commission');
  const tCommon = useTranslations('adminOps.common');
  const optional = useTranslations('common')('optional');
  const [rate, setRate] = useState(bpToPercent(basisPoints));
  const [note, setNote] = useState(initialNote ?? '');
  const [error, setError] = useState<string>();
  return (
    <ActionDialog
      trigger={
        <>
          <PencilIcon aria-hidden="true" />
          {t('edit.trigger')}
        </>
      }
      triggerVariant="ghost"
      triggerLabel={`${t('edit.title')}: ${label}`}
      title={t('edit.title')}
      description={label}
      confirm={tCommon('save')}
      done={t('edit.done')}
      onSubmit={() => {
        const bp = percentToBp(rate);
        if (Number.isNaN(bp)) {
          setError(tCommon('errorPercent'));
          return null;
        }
        setError(undefined);
        // An empty note clears it.
        return updateRuleAction({ ruleId, basisPoints: bp, note: note.trim() });
      }}
    >
      <TextField
        id={`rule-${ruleId}-rate`}
        label={t('form.rate')}
        inputMode="decimal"
        dir="ltr"
        value={rate}
        onChange={(e) => setRate(e.target.value)}
        error={error}
      />
      <TextAreaField
        id={`rule-${ruleId}-note`}
        label={t('form.note')}
        optionalLabel={optional}
        rows={2}
        maxLength={500}
        value={note}
        onChange={(e) => setNote(e.target.value)}
      />
    </ActionDialog>
  );
}
