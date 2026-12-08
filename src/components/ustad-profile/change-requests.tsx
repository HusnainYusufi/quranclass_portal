'use client';

import { useFormatter, useTranslations } from 'next-intl';
import { useState, useTransition, type FormEvent } from 'react';
import { toast } from 'sonner';
import {
  createChangeRequestAction,
  withdrawChangeRequestAction,
} from '@/app/[locale]/app/ustad/profile/change-actions';
import { ProposalStatusBadge } from '@/components/admin/ustads/proposal-status';
import { useProblemMessage } from '@/components/forms/use-problem-message';
import { describedBy, Field } from '@/components/onboarding/field';
import { TEACHING_LANGUAGES } from '@/components/ustad/language-list';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { NativeSelect } from '@/components/ui/native-select';
import { Textarea } from '@/components/ui/textarea';
import {
  AGE_GROUPS,
  QUALIFICATION_TYPES,
  SPECIALIZATIONS,
  type AgeGroup,
  type QualificationType,
  type Specialization,
} from '@/lib/api/types';
import {
  CHANGE_KINDS,
  IDENTITY_DOCUMENT_TYPES,
  type ChangeKind,
  type ChangeRequest,
  type CreateChangeRequestInput,
  type IdentityDocumentType,
} from '@/lib/api/ustad-lifecycle-shared';
import { cn } from '@/lib/utils';
import { FilePick } from './file-pick';

function newKey(): string {
  return crypto.randomUUID();
}

function Pills<T extends string>({
  name,
  legend,
  options,
  selected,
  onToggle,
  label,
  multiple,
}: {
  name: string;
  legend: string;
  options: readonly T[];
  selected: readonly T[];
  onToggle: (value: T) => void;
  label: (value: T) => string;
  multiple?: boolean;
}) {
  return (
    <fieldset className="space-y-1.5">
      <legend className="mb-1.5 text-body-sm font-medium text-ink-2">{legend}</legend>
      <div className="flex flex-wrap gap-xs">
        {options.map((option) => {
          const checked = selected.includes(option);
          return (
            <label
              key={option}
              className={cn(
                'inline-flex min-h-11 cursor-pointer items-center rounded-full border px-4 text-body-sm transition-colors',
                'has-[:focus-visible]:ring-[3px] has-[:focus-visible]:ring-ring/50',
                checked
                  ? 'border-green bg-green-tint text-green-strong'
                  : 'border-rule-strong text-ink-2',
              )}
            >
              <input
                type={multiple ? 'checkbox' : 'radio'}
                name={name}
                value={option}
                checked={checked}
                onChange={() => onToggle(option)}
                className="sr-only"
              />
              {label(option)}
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}

/**
 * Changes an approved Ustad cannot make alone (PRD §6, §17): display name and
 * teaching details, a new qualification or certificate, photo, introduction
 * video and identity documents. Staff review each request; the profile
 * changes only once it is approved.
 */
export function ChangeRequests({
  requests,
  canRequest,
  displayName,
  timeZone,
}: {
  requests: ChangeRequest[];
  canRequest: boolean;
  displayName: string;
  timeZone: string;
}) {
  const t = useTranslations('lifecycle.ustadChanges');
  const tKind = useTranslations('lifecycle.changeKind');
  const tDoc = useTranslations('lifecycle.identityDocument');
  const tEnums = useTranslations('enums');
  const tLanguage = useTranslations('languages');
  const format = useFormatter();
  const problem = useProblemMessage();
  const [pending, startTransition] = useTransition();
  // Remounts the file pickers after a request is sent.
  const [formKey, setFormKey] = useState(newKey);
  // One Idempotency-Key per attempt: a double submit or network retry reuses it.
  const [attemptKey, setAttemptKey] = useState(newKey);
  const [kind, setKind] = useState<ChangeKind>('PROFILE_DETAILS');
  const [error, setError] = useState<string>();
  const [fieldError, setFieldError] = useState<string>();

  // Profile details: only what is filled in changes.
  const [name, setName] = useState('');
  const [years, setYears] = useState('');
  const [languages, setLanguages] = useState<string[]>([]);
  const [specializations, setSpecializations] = useState<Specialization[]>([]);
  const [ageGroups, setAgeGroups] = useState<AgeGroup[]>([]);
  // Qualification.
  const [qualType, setQualType] = useState<QualificationType>('HAFIZ');
  const [qualTitle, setQualTitle] = useState('');
  const [qualInstitution, setQualInstitution] = useState('');
  const [qualYear, setQualYear] = useState('');
  // Files.
  const [fileId, setFileId] = useState<string>();
  const [documents, setDocuments] = useState<
    { type: IdentityDocumentType; fileId: string | undefined }[]
  >([{ type: 'CNIC_FRONT', fileId: undefined }]);
  const [note, setNote] = useState('');

  const pendingKinds = new Set(
    requests.filter((r) => r.status === 'PENDING' && r.kind !== 'QUALIFICATION').map((r) => r.kind),
  );
  const toggle = <T,>(list: T[], value: T) =>
    list.includes(value) ? list.filter((item) => item !== value) : [...list, value];

  const reset = () => {
    setName('');
    setYears('');
    setLanguages([]);
    setSpecializations([]);
    setAgeGroups([]);
    setQualTitle('');
    setQualInstitution('');
    setQualYear('');
    setFileId(undefined);
    setDocuments([{ type: 'CNIC_FRONT', fileId: undefined }]);
    setNote('');
    setFormKey(newKey());
    setAttemptKey(newKey());
  };

  /** The request body, or an error message for what is missing. */
  function build(): CreateChangeRequestInput | string {
    const extra = note.trim() ? { note: note.trim() } : {};
    switch (kind) {
      case 'PROFILE_DETAILS': {
        const details: Extract<CreateChangeRequestInput, { kind: 'PROFILE_DETAILS' }>['details'] =
          {};
        const trimmed = name.trim();
        if (trimmed && trimmed !== displayName) {
          if (trimmed.length < 2) return t('errorName');
          details.displayName = trimmed;
        }
        if (years.trim()) {
          const value = Number(years);
          if (!Number.isInteger(value) || value < 0 || value > 80) return t('errorYears');
          details.yearsExperience = value;
        }
        if (languages.length > 0) details.languages = languages;
        if (specializations.length > 0) details.specializations = specializations;
        if (ageGroups.length > 0) details.ageGroups = ageGroups;
        if (Object.keys(details).length === 0) return t('errorNothing');
        return { kind, details, ...extra };
      }
      case 'QUALIFICATION': {
        if (qualTitle.trim().length < 2) return t('errorTitle');
        const year = qualYear.trim() ? Number(qualYear) : undefined;
        if (year !== undefined && (!Number.isInteger(year) || year < 1950 || year > 2100)) {
          return t('errorYear');
        }
        return {
          kind,
          qualification: {
            type: qualType,
            title: qualTitle.trim(),
            ...(qualInstitution.trim().length >= 2 ? { institution: qualInstitution.trim() } : {}),
            ...(year === undefined ? {} : { year }),
          },
          ...(fileId ? { fileId } : {}),
          ...extra,
        };
      }
      case 'PHOTO':
      case 'INTRO_VIDEO':
        if (!fileId) return t('errorFile');
        return { kind, fileId, ...extra };
      case 'IDENTITY_DOCUMENTS': {
        const ready = documents.filter((d): d is { type: IdentityDocumentType; fileId: string } =>
          Boolean(d.fileId),
        );
        if (ready.length === 0 || ready.length !== documents.length) return t('errorFile');
        return { kind, documents: ready, ...extra };
      }
    }
  }

  const onSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const request = build();
    if (typeof request === 'string') {
      setFieldError(request);
      return;
    }
    setFieldError(undefined);
    setError(undefined);
    startTransition(async () => {
      const result = await createChangeRequestAction({ idempotencyKey: attemptKey, request });
      if (!result.ok) {
        // The API answered, so the next attempt is a new request.
        if (result.error.code !== 'api-unavailable') setAttemptKey(newKey());
        setError(problem(result.error));
        return;
      }
      toast.success(t('sent', { kind: tKind(kind) }));
      reset();
    });
  };

  const withdraw = (id: string) =>
    startTransition(async () => {
      const result = await withdrawChangeRequestAction({ id });
      if (!result.ok) {
        toast.error(problem(result.error));
        return;
      }
      toast.success(t('withdrawn'));
    });

  const describe = (request: ChangeRequest): string => {
    const { details, qualification, documents: docs } = request.payload;
    if (details) {
      const parts = [
        details.displayName && t('summary.name', { name: details.displayName }),
        details.yearsExperience !== undefined &&
          t('summary.years', { count: details.yearsExperience }),
        details.languages &&
          details.languages
            .map((code) =>
              (TEACHING_LANGUAGES as readonly string[]).includes(code)
                ? tLanguage(code as (typeof TEACHING_LANGUAGES)[number])
                : code,
            )
            .join(', '),
        details.specializations?.map((s) => tEnums(`specialization.${s}`)).join(', '),
        details.ageGroups?.map((a) => tEnums(`ageGroup.${a}`)).join(', '),
      ].filter(Boolean);
      return parts.join(' · ');
    }
    if (qualification) {
      return `${tEnums(`qualificationType.${qualification.type}`)} · ${qualification.title}`;
    }
    if (docs) return docs.map((d) => tDoc(d.type)).join(', ');
    return t('summary.file');
  };

  const kindBlocked = pendingKinds.has(kind);

  return (
    <section
      aria-labelledby="changes-title"
      className="space-y-md rounded-2xl border border-rule bg-paper-raised p-md sm:p-lg"
    >
      <header className="space-y-xs">
        <h2 id="changes-title" className="text-body font-medium text-ink-1">
          {t('title')}
        </h2>
        <p className="max-w-[65ch] text-body-sm text-ink-3">{t('intro')}</p>
      </header>

      {canRequest ? (
        <form onSubmit={onSubmit} noValidate className="space-y-md">
          <Pills
            name="change-kind"
            legend={t('kind')}
            options={CHANGE_KINDS}
            selected={[kind]}
            onToggle={(value) => {
              setKind(value);
              setFileId(undefined);
              setFieldError(undefined);
              setError(undefined);
            }}
            label={(value) => tKind(value)}
          />
          <p className="text-body-sm text-ink-3">{t(`kindHint.${kind}`)}</p>

          {kindBlocked ? (
            <p className="rounded-xl border border-gold/50 bg-gold-tint px-md py-sm text-body-sm text-ink-1">
              {t('alreadyPending')}
            </p>
          ) : (
            <>
              {kind === 'PROFILE_DETAILS' && (
                <div className="space-y-md">
                  <div className="grid gap-md sm:grid-cols-2">
                    <Field
                      id="change-name"
                      label={t('displayName')}
                      hint={t('displayNameHint', { name: displayName })}
                    >
                      <Input
                        id="change-name"
                        dir="auto"
                        maxLength={120}
                        autoComplete="off"
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        aria-describedby={describedBy('change-name', { hint: 'hint' })}
                      />
                    </Field>
                    <Field id="change-years" label={t('yearsExperience')} hint={t('keepHint')}>
                      <Input
                        id="change-years"
                        type="number"
                        inputMode="numeric"
                        min={0}
                        max={80}
                        dir="ltr"
                        value={years}
                        onChange={(e) => setYears(e.target.value)}
                        aria-describedby={describedBy('change-years', { hint: 'hint' })}
                      />
                    </Field>
                  </div>
                  <Pills
                    name="change-languages"
                    legend={t('languages')}
                    options={TEACHING_LANGUAGES}
                    selected={languages as (typeof TEACHING_LANGUAGES)[number][]}
                    onToggle={(value) => setLanguages((list) => toggle(list, value))}
                    label={(value) => tLanguage(value)}
                    multiple
                  />
                  <Pills
                    name="change-specializations"
                    legend={t('specializations')}
                    options={SPECIALIZATIONS}
                    selected={specializations}
                    onToggle={(value) => setSpecializations((list) => toggle(list, value))}
                    label={(value) => tEnums(`specialization.${value}`)}
                    multiple
                  />
                  <Pills
                    name="change-age-groups"
                    legend={t('ageGroups')}
                    options={AGE_GROUPS}
                    selected={ageGroups}
                    onToggle={(value) => setAgeGroups((list) => toggle(list, value))}
                    label={(value) => tEnums(`ageGroup.${value}`)}
                    multiple
                  />
                  <p className="text-body-sm text-ink-3">{t('listsHint')}</p>
                </div>
              )}

              {kind === 'QUALIFICATION' && (
                <div className="space-y-md">
                  <div className="grid gap-md sm:grid-cols-2">
                    <Field id="change-qual-type" label={t('qualificationType')}>
                      <NativeSelect
                        id="change-qual-type"
                        value={qualType}
                        onChange={(e) => setQualType(e.target.value as QualificationType)}
                      >
                        {QUALIFICATION_TYPES.map((option) => (
                          <option key={option} value={option}>
                            {tEnums(`qualificationType.${option}`)}
                          </option>
                        ))}
                      </NativeSelect>
                    </Field>
                    <Field id="change-qual-title" label={t('qualificationTitle')}>
                      <Input
                        id="change-qual-title"
                        dir="auto"
                        maxLength={200}
                        value={qualTitle}
                        onChange={(e) => setQualTitle(e.target.value)}
                      />
                    </Field>
                    <Field
                      id="change-qual-institution"
                      label={t('institution')}
                      optionalLabel={t('optional')}
                    >
                      <Input
                        id="change-qual-institution"
                        dir="auto"
                        maxLength={200}
                        value={qualInstitution}
                        onChange={(e) => setQualInstitution(e.target.value)}
                      />
                    </Field>
                    <Field id="change-qual-year" label={t('year')} optionalLabel={t('optional')}>
                      <Input
                        id="change-qual-year"
                        type="number"
                        inputMode="numeric"
                        min={1950}
                        max={2100}
                        dir="ltr"
                        value={qualYear}
                        onChange={(e) => setQualYear(e.target.value)}
                      />
                    </Field>
                  </div>
                  <FilePick
                    key={`${formKey}-certificate`}
                    label={t('certificate')}
                    fileKind="document"
                    onChange={setFileId}
                    disabled={pending}
                  />
                </div>
              )}

              {(kind === 'PHOTO' || kind === 'INTRO_VIDEO') && (
                <FilePick
                  key={`${formKey}-${kind}`}
                  label={kind === 'PHOTO' ? t('photo') : t('video')}
                  fileKind={kind === 'PHOTO' ? 'image' : 'video'}
                  onChange={setFileId}
                  disabled={pending}
                />
              )}

              {kind === 'IDENTITY_DOCUMENTS' && (
                <div className="space-y-md">
                  {documents.map((document, index) => (
                    <div
                      key={`${formKey}-${index}`}
                      className="grid gap-sm rounded-xl border border-rule p-sm sm:grid-cols-[12rem_minmax(0,1fr)] sm:items-end"
                    >
                      <Field id={`change-doc-type-${index}`} label={t('documentType')}>
                        <NativeSelect
                          id={`change-doc-type-${index}`}
                          value={document.type}
                          onChange={(e) =>
                            setDocuments((list) =>
                              list.map((item, i) =>
                                i === index
                                  ? { ...item, type: e.target.value as IdentityDocumentType }
                                  : item,
                              ),
                            )
                          }
                        >
                          {IDENTITY_DOCUMENT_TYPES.map((option) => (
                            <option key={option} value={option}>
                              {tDoc(option)}
                            </option>
                          ))}
                        </NativeSelect>
                      </Field>
                      <FilePick
                        label={t('documentFile')}
                        fileKind="document"
                        disabled={pending}
                        onChange={(id) =>
                          setDocuments((list) =>
                            list.map((item, i) => (i === index ? { ...item, fileId: id } : item)),
                          )
                        }
                      />
                    </div>
                  ))}
                  <div className="flex flex-wrap gap-xs">
                    {documents.length < 3 && (
                      <Button
                        type="button"
                        variant="outline"
                        onClick={() =>
                          setDocuments((list) => [
                            ...list,
                            {
                              type: list.some((d) => d.type === 'CNIC_BACK')
                                ? 'OTHER'
                                : 'CNIC_BACK',
                              fileId: undefined,
                            },
                          ])
                        }
                      >
                        {t('addDocument')}
                      </Button>
                    )}
                    {documents.length > 1 && (
                      <Button
                        type="button"
                        variant="ghost"
                        onClick={() => setDocuments((list) => list.slice(0, -1))}
                      >
                        {t('removeDocument')}
                      </Button>
                    )}
                  </div>
                </div>
              )}

              <Field id="change-note" label={t('note')} optionalLabel={t('optional')}>
                <Textarea
                  id="change-note"
                  dir="auto"
                  rows={3}
                  maxLength={1000}
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                />
              </Field>
              {(fieldError ?? error) && (
                <p role="alert" className="text-body-sm text-danger">
                  {fieldError ?? error}
                </p>
              )}
              <div className="flex justify-end">
                <Button type="submit" disabled={pending}>
                  {pending ? t('sending') : t('submit')}
                </Button>
              </div>
            </>
          )}
        </form>
      ) : (
        <p className="text-body-sm text-ink-3">{t('cannotRequest')}</p>
      )}

      <div className="space-y-sm">
        <h3 className="text-body-sm font-medium text-ink-2">{t('history')}</h3>
        {requests.length === 0 ? (
          <p className="flex gap-sm text-body-sm text-ink-3">
            <span aria-hidden="true" className="mt-2 block size-1.5 shrink-0 rotate-45 bg-gold" />
            {t('historyEmpty')}
          </p>
        ) : (
          <ul className="divide-y divide-rule rounded-xl border border-rule">
            {requests.map((request) => (
              <li
                key={request.id}
                className="flex flex-wrap items-start justify-between gap-sm px-md py-sm"
              >
                <div className="min-w-0 space-y-0.5">
                  <p className="text-body-sm font-medium text-ink-1">{tKind(request.kind)}</p>
                  <p dir="auto" className="text-body-sm text-ink-2">
                    {describe(request)}
                  </p>
                  <p className="text-body-sm text-ink-3">
                    {t('sentOn', {
                      date: format.dateTime(new Date(request.createdAt), {
                        dateStyle: 'medium',
                        timeZone,
                      }),
                    })}
                  </p>
                  {request.status === 'REJECTED' && request.decisionNote && (
                    <p dir="auto" className="text-body-sm text-ink-2">
                      {t('rejectedReason', { reason: request.decisionNote })}
                    </p>
                  )}
                </div>
                <div className="flex items-center gap-sm">
                  <ProposalStatusBadge status={request.status} />
                  {request.status === 'PENDING' && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => withdraw(request.id)}
                      disabled={pending}
                    >
                      {t('withdraw')}
                    </Button>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
