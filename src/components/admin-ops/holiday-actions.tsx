'use client';

import { PlusIcon, Trash2Icon } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { createHolidayAction, deleteHolidayAction } from '@/app/[locale]/admin/catalog/actions';
import { ActionDialog } from './action-dialog';
import { TextField } from './fields';

export function AddHolidayDialog() {
  const t = useTranslations('adminOps.holidays.form');
  const tCommon = useTranslations('adminOps.common');
  const optional = useTranslations('common')('optional');
  const [name, setName] = useState('');
  const [nameUr, setNameUr] = useState('');
  const [startsOn, setStartsOn] = useState('');
  const [endsOn, setEndsOn] = useState('');
  const [errors, setErrors] = useState<{ name?: string; startsOn?: string; endsOn?: string }>({});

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
        setName('');
        setNameUr('');
        setStartsOn('');
        setEndsOn('');
      }}
      onSubmit={() => {
        const found: typeof errors = {};
        if (name.trim().length < 2) found.name = tCommon('errorRequired');
        if (!startsOn) found.startsOn = tCommon('errorRequired');
        if (!endsOn) found.endsOn = tCommon('errorRequired');
        else if (startsOn && endsOn < startsOn) found.endsOn = t('errorDates');
        setErrors(found);
        if (Object.keys(found).length > 0) return null;
        return createHolidayAction({
          name: name.trim(),
          ...(nameUr.trim() ? { nameUr: nameUr.trim() } : {}),
          startsOn,
          endsOn,
        });
      }}
    >
      <TextField
        id="holiday-name"
        label={t('name')}
        dir="auto"
        maxLength={120}
        value={name}
        onChange={(e) => setName(e.target.value)}
        error={errors.name}
      />
      <TextField
        id="holiday-name-ur"
        label={t('nameUr')}
        optionalLabel={optional}
        dir="rtl"
        lang="ur"
        maxLength={120}
        value={nameUr}
        onChange={(e) => setNameUr(e.target.value)}
      />
      <div className="grid gap-md sm:grid-cols-2">
        <TextField
          id="holiday-start"
          type="date"
          label={t('startsOn')}
          value={startsOn}
          onChange={(e) => {
            setStartsOn(e.target.value);
            if (!endsOn) setEndsOn(e.target.value);
          }}
          error={errors.startsOn}
        />
        <TextField
          id="holiday-end"
          type="date"
          label={t('endsOn')}
          min={startsOn || undefined}
          value={endsOn}
          onChange={(e) => setEndsOn(e.target.value)}
          error={errors.endsOn}
        />
      </div>
    </ActionDialog>
  );
}

export function RemoveHolidayDialog({ holidayId, name }: { holidayId: string; name: string }) {
  const t = useTranslations('adminOps.holidays.remove');
  return (
    <ActionDialog
      trigger={
        <>
          <Trash2Icon aria-hidden="true" />
          {t('trigger')}
        </>
      }
      triggerVariant="ghost"
      triggerLabel={t('title', { name })}
      title={t('title', { name })}
      description={t('description')}
      confirm={t('confirm')}
      done={t('done')}
      destructive
      onSubmit={() => deleteHolidayAction({ holidayId })}
    />
  );
}
