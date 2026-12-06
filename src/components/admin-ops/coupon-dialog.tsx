'use client';

import { PencilIcon, PlusIcon } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { saveCouponAction } from '@/app/[locale]/admin/catalog/actions';
import { Field } from '@/components/onboarding/field';
import { Checkbox } from '@/components/ui/checkbox';
import { Label } from '@/components/ui/label';
import { NativeSelect } from '@/components/ui/native-select';
import type { BookingType } from '@/lib/api/admin-bookings';
import type { Coupon, CouponKind } from '@/lib/api/admin-catalog';
import { toMinor } from '@/lib/format';
import { ActionDialog } from './action-dialog';
import { MoneyField, TextAreaField, TextField, percentToBp, toInt } from './fields';

const TYPES: BookingType[] = ['HOURLY', 'MONTHLY', 'TRIAL', 'CUSTOM', 'REVISION'];

/** ISO instant → value for <input type="datetime-local"> in the browser's zone. */
function toLocalInput(iso: string | null): string {
  if (!iso) return '';
  const date = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

/** <input type="datetime-local"> value → ISO instant with offset, or null. */
function fromLocalInput(value: string): string | null {
  if (!value) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
}

type Errors = Partial<Record<'code' | 'discount' | 'max' | 'perUser' | 'dates', string>>;

/** New coupon, or limits and dates of an existing one (code and discount are fixed). */
export function CouponDialog({ coupon }: { coupon?: Coupon }) {
  const t = useTranslations('adminOps.coupons.form');
  const tKind = useTranslations('adminOps.couponKind');
  const tType = useTranslations('adminOps.bookingType');
  const tCommon = useTranslations('adminOps.common');
  const optional = useTranslations('common')('optional');
  const prefix = coupon ? `coupon-${coupon.id}` : 'coupon-new';
  const [code, setCode] = useState('');
  const [kind, setKind] = useState<CouponKind>('PERCENT');
  const [discount, setDiscount] = useState('');
  const [note, setNote] = useState(coupon?.description ?? '');
  const [types, setTypes] = useState<BookingType[]>([]);
  const [max, setMax] = useState(coupon?.maxRedemptions ? String(coupon.maxRedemptions) : '');
  const [perUser, setPerUser] = useState(String(coupon?.perUserLimit ?? 1));
  const [validFrom, setValidFrom] = useState(toLocalInput(coupon?.validFrom ?? null));
  const [validUntil, setValidUntil] = useState(toLocalInput(coupon?.validUntil ?? null));
  const [active, setActive] = useState(coupon?.active ?? true);
  const [errors, setErrors] = useState<Errors>({});

  return (
    <ActionDialog
      wide
      trigger={
        coupon ? (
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
      triggerVariant={coupon ? 'ghost' : 'default'}
      triggerLabel={coupon ? t('editTitle', { code: coupon.code }) : undefined}
      title={coupon ? t('editTitle', { code: coupon.code }) : t('createTitle')}
      description={coupon ? t('editDescription') : t('description')}
      confirm={tCommon('save')}
      done={t('done')}
      onDone={() => {
        if (coupon) return;
        setCode('');
        setDiscount('');
        setNote('');
        setTypes([]);
      }}
      onSubmit={() => {
        const found: Errors = {};
        const maxN = toInt(max);
        const perUserN = toInt(perUser);
        const from = fromLocalInput(validFrom);
        const until = fromLocalInput(validUntil);
        if (!coupon && !/^[A-Z0-9-]{3,32}$/.test(code.trim())) found.code = t('errorCode');
        let percentBp = Number.NaN;
        let amountMinor: number | null = null;
        if (!coupon) {
          if (kind === 'PERCENT') {
            percentBp = percentToBp(discount);
            if (Number.isNaN(percentBp) || percentBp < 1) found.discount = tCommon('errorPercent');
          } else {
            amountMinor = toMinor(discount);
            if (amountMinor === null || Number.isNaN(amountMinor) || amountMinor < 1) {
              found.discount = tCommon('errorAmount');
            }
          }
        }
        if (Number.isNaN(maxN) || maxN === 0) found.max = tCommon('errorWholeNumber');
        if (perUserN === null || Number.isNaN(perUserN) || perUserN < 1 || perUserN > 100) {
          found.perUser = tCommon('errorWholeNumber');
        }
        if (from && until && from >= until) found.dates = t('errorDates');
        setErrors(found);
        if (Object.keys(found).length > 0) return null;
        const limits = {
          maxRedemptions: maxN,
          perUserLimit: perUserN ?? 1,
          validFrom: from,
          validUntil: until,
          active,
        };
        // On update an empty note clears it; on create it is left out.
        if (coupon) {
          return saveCouponAction({
            mode: 'update',
            couponId: coupon.id,
            description: note.trim(),
            ...limits,
          });
        }
        return kind === 'PERCENT'
          ? saveCouponAction({
              mode: 'create',
              code: code.trim(),
              kind: 'PERCENT',
              percentBasisPoints: percentBp,
              bookingTypes: types,
              ...(note.trim() ? { description: note.trim() } : {}),
              ...limits,
            })
          : saveCouponAction({
              mode: 'create-fixed',
              code: code.trim(),
              amountMinor,
              bookingTypes: types,
              ...(note.trim() ? { description: note.trim() } : {}),
              ...limits,
            });
      }}
    >
      <div className="grid gap-md sm:grid-cols-2">
        {!coupon && (
          <>
            <TextField
              id={`${prefix}-code`}
              label={t('code')}
              hint={t('codeHint')}
              dir="ltr"
              autoComplete="off"
              maxLength={32}
              className="font-mono uppercase"
              value={code}
              onChange={(e) => setCode(e.target.value.toUpperCase())}
              error={errors.code}
            />
            <Field id={`${prefix}-kind`} label={t('kind')}>
              <NativeSelect
                id={`${prefix}-kind`}
                value={kind}
                onChange={(e) => setKind(e.target.value as CouponKind)}
              >
                <option value="PERCENT">{tKind('PERCENT')}</option>
                <option value="FIXED">{tKind('FIXED')}</option>
              </NativeSelect>
            </Field>
            {kind === 'PERCENT' ? (
              <TextField
                id={`${prefix}-discount`}
                label={t('percent')}
                inputMode="decimal"
                dir="ltr"
                value={discount}
                onChange={(e) => setDiscount(e.target.value)}
                error={errors.discount}
              />
            ) : (
              <MoneyField
                id={`${prefix}-discount`}
                label={t('amount')}
                value={discount}
                onChange={(e) => setDiscount(e.target.value)}
                error={errors.discount}
              />
            )}
            <fieldset className="space-y-1.5 sm:col-span-2">
              <legend className="text-body-sm text-ink-2">{t('bookingTypes')}</legend>
              <p className="text-body-sm text-ink-3">{t('bookingTypesHint')}</p>
              <div className="flex flex-wrap gap-x-md">
                {TYPES.map((type) => (
                  <div key={type} className="flex min-h-11 items-center gap-sm">
                    <Checkbox
                      id={`${prefix}-type-${type}`}
                      checked={types.includes(type)}
                      onCheckedChange={(value) =>
                        setTypes((current) =>
                          value === true
                            ? [...current, type]
                            : current.filter((existing) => existing !== type),
                        )
                      }
                    />
                    <Label htmlFor={`${prefix}-type-${type}`} className="text-body-sm text-ink-1">
                      {tType(type)}
                    </Label>
                  </div>
                ))}
              </div>
            </fieldset>
          </>
        )}
        <TextField
          id={`${prefix}-max`}
          label={t('maxRedemptions')}
          hint={t('maxRedemptionsHint')}
          optionalLabel={optional}
          inputMode="numeric"
          dir="ltr"
          value={max}
          onChange={(e) => setMax(e.target.value)}
          error={errors.max}
        />
        <TextField
          id={`${prefix}-per-user`}
          label={t('perUserLimit')}
          inputMode="numeric"
          dir="ltr"
          value={perUser}
          onChange={(e) => setPerUser(e.target.value)}
          error={errors.perUser}
        />
        <TextField
          id={`${prefix}-from`}
          type="datetime-local"
          label={t('validFrom')}
          optionalLabel={optional}
          value={validFrom}
          onChange={(e) => setValidFrom(e.target.value)}
        />
        <TextField
          id={`${prefix}-until`}
          type="datetime-local"
          label={t('validUntil')}
          optionalLabel={optional}
          value={validUntil}
          onChange={(e) => setValidUntil(e.target.value)}
          error={errors.dates}
        />
        <TextAreaField
          id={`${prefix}-note`}
          label={t('note')}
          optionalLabel={optional}
          rows={2}
          maxLength={500}
          value={note}
          onChange={(e) => setNote(e.target.value)}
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
