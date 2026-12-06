'use client';

import { PencilIcon, PlusIcon } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { savePackageAction } from '@/app/[locale]/admin/catalog/actions';
import { Field } from '@/components/onboarding/field';
import { Checkbox } from '@/components/ui/checkbox';
import { Label } from '@/components/ui/label';
import { NativeSelect } from '@/components/ui/native-select';
import type { BookingType } from '@/lib/api/admin-bookings';
import type { Package } from '@/lib/api/admin-catalog';
import { toMajorInput, toMinor } from '@/lib/format';
import { ActionDialog } from './action-dialog';
import { MoneyField, TextAreaField, TextField, toInt } from './fields';

const TYPES: BookingType[] = ['HOURLY', 'MONTHLY', 'TRIAL', 'CUSTOM', 'REVISION'];

type Errors = Partial<
  Record<'key' | 'name' | 'perWeek' | 'duration' | 'sessionCount' | 'price' | 'sortOrder', string>
>;

/** Create a package, or edit one (its key and type are fixed once created). */
export function PackageDialog({ pkg }: { pkg?: Package }) {
  const t = useTranslations('adminOps.packages.form');
  const tType = useTranslations('adminOps.bookingType');
  const tCommon = useTranslations('adminOps.common');
  const optional = useTranslations('common')('optional');
  const editing = Boolean(pkg);
  const prefix = pkg ? `pkg-${pkg.id}` : 'pkg-new';
  const [key, setKey] = useState('');
  const [type, setType] = useState<BookingType>(pkg?.type ?? 'HOURLY');
  const [name, setName] = useState(pkg?.name ?? '');
  const [nameUr, setNameUr] = useState(pkg?.nameUr ?? '');
  const [description, setDescription] = useState(pkg?.description ?? '');
  const [descriptionUr, setDescriptionUr] = useState(pkg?.descriptionUr ?? '');
  const [perWeek, setPerWeek] = useState(String(pkg?.sessionsPerWeek ?? 0));
  const [duration, setDuration] = useState(String(pkg?.durationMinutes ?? 30));
  const [sessionCount, setSessionCount] = useState(String(pkg?.sessionCount ?? 1));
  const [price, setPrice] = useState(toMajorInput(pkg?.fixedPriceMinor));
  const [sortOrder, setSortOrder] = useState(String(pkg?.sortOrder ?? 0));
  const [active, setActive] = useState(pkg?.active ?? true);
  const [errors, setErrors] = useState<Errors>({});

  const reset = () => {
    if (editing) return;
    setKey('');
    setName('');
    setNameUr('');
    setDescription('');
    setDescriptionUr('');
    setPrice('');
  };

  return (
    <ActionDialog
      wide
      trigger={
        editing ? (
          <>
            <PencilIcon aria-hidden="true" />
            {tCommon('edit')}
          </>
        ) : (
          <>
            <PlusIcon aria-hidden="true" />
            {t('createTrigger')}
          </>
        )
      }
      triggerVariant={editing ? 'ghost' : 'default'}
      triggerLabel={pkg ? t('editTitle', { name: pkg.name }) : undefined}
      title={pkg ? t('editTitle', { name: pkg.name }) : t('createTitle')}
      description={t('description')}
      confirm={tCommon('save')}
      done={t('done')}
      onDone={reset}
      onSubmit={() => {
        const found: Errors = {};
        const nWeek = toInt(perWeek);
        const nDuration = toInt(duration);
        const nCount = toInt(sessionCount);
        const nOrder = toInt(sortOrder);
        const priceMinor = toMinor(price);
        if (!editing && !/^[a-z0-9][a-z0-9-]{1,60}$/.test(key.trim())) found.key = t('errorKey');
        if (!name.trim()) found.name = tCommon('errorRequired');
        if (nWeek === null || Number.isNaN(nWeek) || nWeek > 7)
          found.perWeek = tCommon('errorWholeNumber');
        if (nDuration === null || Number.isNaN(nDuration) || nDuration < 10 || nDuration > 180) {
          found.duration = tCommon('errorWholeNumber');
        }
        if (nCount === null || Number.isNaN(nCount) || nCount < 1 || nCount > 60) {
          found.sessionCount = tCommon('errorWholeNumber');
        }
        if (Number.isNaN(priceMinor)) found.price = tCommon('errorAmount');
        if (nOrder === null || Number.isNaN(nOrder) || nOrder > 1000)
          found.sortOrder = tCommon('errorWholeNumber');
        setErrors(found);
        if (Object.keys(found).length > 0) return null;
        const fields = {
          name: name.trim(),
          nameUr: nameUr.trim() || null,
          description: description.trim() || null,
          descriptionUr: descriptionUr.trim() || null,
          sessionsPerWeek: nWeek ?? 0,
          durationMinutes: nDuration ?? 30,
          sessionCount: nCount ?? 1,
          fixedPriceMinor: priceMinor,
          active,
          sortOrder: nOrder ?? 0,
        };
        return pkg
          ? savePackageAction({ mode: 'update', packageId: pkg.id, ...fields })
          : savePackageAction({ mode: 'create', key: key.trim(), type, ...fields });
      }}
    >
      <div className="grid gap-md sm:grid-cols-2">
        {editing ? (
          <div className="space-y-1.5 sm:col-span-2">
            <p className="text-body-sm text-ink-3">
              {t('key')}:{' '}
              <span className="font-mono text-ink-1" dir="ltr">
                {pkg?.key}
              </span>{' '}
              · {t('type')}: <span className="text-ink-1">{tType(type)}</span>
            </p>
          </div>
        ) : (
          <>
            <TextField
              id={`${prefix}-key`}
              label={t('key')}
              hint={t('keyHint')}
              dir="ltr"
              autoComplete="off"
              maxLength={61}
              value={key}
              onChange={(e) => setKey(e.target.value.toLowerCase())}
              error={errors.key}
            />
            <Field id={`${prefix}-type`} label={t('type')} hint={t('typeHint')}>
              <NativeSelect
                id={`${prefix}-type`}
                value={type}
                onChange={(e) => {
                  const next = e.target.value as BookingType;
                  setType(next);
                  if (next !== 'MONTHLY') setPerWeek('0');
                  else if (perWeek === '0') setPerWeek('3');
                }}
              >
                {TYPES.map((value) => (
                  <option key={value} value={value}>
                    {tType(value)}
                  </option>
                ))}
              </NativeSelect>
            </Field>
          </>
        )}
        <TextField
          id={`${prefix}-name`}
          label={t('name')}
          dir="auto"
          maxLength={120}
          value={name}
          onChange={(e) => setName(e.target.value)}
          error={errors.name}
        />
        <TextField
          id={`${prefix}-name-ur`}
          label={t('nameUr')}
          optionalLabel={optional}
          dir="rtl"
          lang="ur"
          maxLength={120}
          value={nameUr}
          onChange={(e) => setNameUr(e.target.value)}
        />
        <TextAreaField
          id={`${prefix}-desc`}
          label={t('descriptionEn')}
          optionalLabel={optional}
          rows={2}
          maxLength={1000}
          value={description}
          onChange={(e) => setDescription(e.target.value)}
        />
        <TextAreaField
          id={`${prefix}-desc-ur`}
          label={t('descriptionUr')}
          optionalLabel={optional}
          rows={2}
          maxLength={1000}
          dir="rtl"
          lang="ur"
          value={descriptionUr}
          onChange={(e) => setDescriptionUr(e.target.value)}
        />
        <TextField
          id={`${prefix}-week`}
          label={t('perWeek')}
          hint={t('perWeekHint')}
          inputMode="numeric"
          dir="ltr"
          value={perWeek}
          disabled={type !== 'MONTHLY'}
          onChange={(e) => setPerWeek(e.target.value)}
          error={errors.perWeek}
        />
        <TextField
          id={`${prefix}-duration`}
          label={t('duration')}
          inputMode="numeric"
          dir="ltr"
          value={duration}
          onChange={(e) => setDuration(e.target.value)}
          error={errors.duration}
        />
        <TextField
          id={`${prefix}-count`}
          label={t('sessionCount')}
          inputMode="numeric"
          dir="ltr"
          value={sessionCount}
          onChange={(e) => setSessionCount(e.target.value)}
          error={errors.sessionCount}
        />
        <MoneyField
          id={`${prefix}-price`}
          label={t('fixedPrice')}
          optionalLabel={optional}
          hint={t('fixedPriceHint')}
          value={price}
          onChange={(e) => setPrice(e.target.value)}
          error={errors.price}
        />
        <TextField
          id={`${prefix}-order`}
          label={t('sortOrder')}
          inputMode="numeric"
          dir="ltr"
          value={sortOrder}
          onChange={(e) => setSortOrder(e.target.value)}
          error={errors.sortOrder}
        />
        <div className="flex min-h-11 items-center gap-sm self-end">
          <Checkbox
            id={`${prefix}-active`}
            checked={active}
            onCheckedChange={(value) => setActive(value === true)}
          />
          <Label htmlFor={`${prefix}-active`} className="text-body-sm text-ink-1">
            {t('active')}
          </Label>
        </div>
      </div>
    </ActionDialog>
  );
}
