'use client';

import { BadgeCheckIcon, PlusIcon, Trash2Icon } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useState, useTransition, type FormEvent } from 'react';
import { toast } from 'sonner';
import {
  addQualificationAction,
  removeQualificationAction,
} from '@/app/[locale]/app/application/actions';
import { useProblemMessage } from '@/components/forms/use-problem-message';
import { describedBy, Field } from '@/components/onboarding/field';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { NativeSelect } from '@/components/ui/native-select';
import {
  QUALIFICATION_TYPES,
  type ApplicationQualification,
  type QualificationType,
} from '@/lib/api/types';
import { DocumentUploader } from './document-uploader';
import { MAX_QUALIFICATIONS } from './rules';
import { StepFooter, StepFrame, useStepAction, useWizard } from './wizard-context';

type Draft = {
  type: QualificationType;
  title: string;
  institution: string;
  year: string;
  documentId: string;
};

const EMPTY: Draft = { type: 'HAFIZ', title: '', institution: '', year: '', documentId: '' };

/** Step 3: Hifz, Qirat, Tajweed, Ijazah and other credentials, each with an optional certificate. */
export function QualificationsStep() {
  const t = useTranslations('application.qualifications');
  const tTypes = useTranslations('enums.qualificationType');
  const { app } = useWizard();
  const { pending, error, run } = useStepAction();
  const [draft, setDraft] = useState<Draft>(EMPTY);
  const [errors, setErrors] = useState<Partial<Record<keyof Draft, string>>>({});
  const certificates = app.documents.filter((document) => document.type === 'CERTIFICATE');
  const full = app.qualifications.length >= MAX_QUALIFICATIONS;
  const thisYear = new Date().getFullYear();

  const set = <K extends keyof Draft>(key: K, value: Draft[K]) => {
    setDraft((current) => ({ ...current, [key]: value }));
    setErrors((current) => ({ ...current, [key]: undefined }));
  };

  const onSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const found: typeof errors = {};
    const year = draft.year ? Number(draft.year) : undefined;
    if (draft.title.trim().length < 2) found.title = t('errorTitle');
    if (year !== undefined && (!Number.isInteger(year) || year < 1900 || year > thisYear)) {
      found.year = t('errorYear');
    }
    setErrors(found);
    const first = Object.keys(found)[0];
    if (first) {
      document.getElementById(`qualification-${first}`)?.focus();
      return;
    }
    run(
      () =>
        addQualificationAction({
          id: app.id,
          qualification: {
            type: draft.type,
            title: draft.title.trim(),
            ...(draft.institution.trim() ? { institution: draft.institution.trim() } : {}),
            ...(year !== undefined ? { year } : {}),
            ...(draft.documentId ? { documentId: draft.documentId } : {}),
          },
        }),
      () => {
        toast.success(t('added', { title: draft.title.trim() }));
        setDraft(EMPTY);
        document.getElementById('qualification-type')?.focus();
      },
    );
  };

  return (
    <StepFrame
      title={t('title')}
      description={t('description')}
      footer={<StepFooter pending={false} />}
    >
      {app.qualifications.length === 0 ? (
        <p className="flex gap-sm rounded-lg border border-dashed border-rule-strong px-md py-md text-body-sm text-ink-3">
          <span aria-hidden="true" className="mt-2 block size-1.5 shrink-0 rotate-45 bg-gold" />
          {t('empty')}
        </p>
      ) : (
        <ul className="space-y-xs">
          {app.qualifications.map((qualification) => (
            <QualificationRow key={qualification.id} qualification={qualification} />
          ))}
        </ul>
      )}

      {full ? (
        <p className="text-body-sm text-warn">{t('full', { max: MAX_QUALIFICATIONS })}</p>
      ) : (
        <form
          onSubmit={onSubmit}
          noValidate
          aria-labelledby="qualification-add"
          className="space-y-md rounded-xl border border-rule bg-paper p-md"
        >
          <h3 id="qualification-add" className="text-body font-medium text-ink-1">
            {t('addTitle')}
          </h3>
          <div className="grid gap-md sm:grid-cols-2">
            <Field id="qualification-type" label={t('type')}>
              <NativeSelect
                id="qualification-type"
                value={draft.type}
                onChange={(e) => set('type', e.target.value as QualificationType)}
              >
                {QUALIFICATION_TYPES.map((type) => (
                  <option key={type} value={type}>
                    {tTypes(type)}
                  </option>
                ))}
              </NativeSelect>
            </Field>
            <Field
              id="qualification-title"
              label={t('titleField')}
              hint={t('titleHint')}
              error={errors.title}
            >
              <Input
                id="qualification-title"
                dir="auto"
                value={draft.title}
                maxLength={200}
                onChange={(e) => set('title', e.target.value)}
                aria-invalid={errors.title ? true : undefined}
                aria-describedby={describedBy('qualification-title', {
                  error: errors.title,
                  hint: 'hint',
                })}
              />
            </Field>
            <Field id="qualification-institution" label={t('institution')}>
              <Input
                id="qualification-institution"
                dir="auto"
                value={draft.institution}
                maxLength={200}
                onChange={(e) => set('institution', e.target.value)}
              />
            </Field>
            <Field id="qualification-year" label={t('year')} error={errors.year}>
              <Input
                id="qualification-year"
                inputMode="numeric"
                dir="ltr"
                className="tabular"
                placeholder={String(thisYear)}
                maxLength={4}
                value={draft.year}
                onChange={(e) => set('year', e.target.value.replace(/\D/g, ''))}
                aria-invalid={errors.year ? true : undefined}
                aria-describedby={describedBy('qualification-year', { error: errors.year })}
              />
            </Field>
          </div>
          <div className="space-y-xs">
            <Field
              id="qualification-documentId"
              label={t('certificate')}
              hint={t('certificateHint')}
            >
              <NativeSelect
                id="qualification-documentId"
                value={draft.documentId}
                onChange={(e) => set('documentId', e.target.value)}
                aria-describedby="qualification-documentId-hint"
              >
                <option value="">{t('noCertificate')}</option>
                {certificates.map((certificate) => (
                  <option key={certificate.id} value={certificate.id}>
                    {certificate.file.originalName ?? certificate.id.slice(0, 8)}
                  </option>
                ))}
              </NativeSelect>
            </Field>
            <DocumentUploader
              type="CERTIFICATE"
              label={t('uploadCertificate')}
              onAttached={(documentId) => documentId && set('documentId', documentId)}
            />
          </div>
          {error && (
            <p role="alert" className="text-body-sm text-danger">
              {error}
            </p>
          )}
          <div className="flex justify-end">
            <Button type="submit" variant="outline" disabled={pending}>
              <PlusIcon aria-hidden="true" />
              {pending ? t('adding') : t('add')}
            </Button>
          </div>
        </form>
      )}
    </StepFrame>
  );
}

function QualificationRow({ qualification }: { qualification: ApplicationQualification }) {
  const t = useTranslations('application.qualifications');
  const tTypes = useTranslations('enums.qualificationType');
  const { app, setApp } = useWizard();
  const problem = useProblemMessage();
  const [pending, startTransition] = useTransition();
  const certificate = app.documents.find((document) => document.id === qualification.documentId);

  const remove = () =>
    startTransition(async () => {
      const result = await removeQualificationAction({ id: app.id, itemId: qualification.id });
      if (!result.ok) {
        toast.error(problem(result.error));
        return;
      }
      setApp(result.data);
      toast.success(t('removed', { title: qualification.title }));
    });

  return (
    <li className="flex items-start gap-sm rounded-lg border border-rule bg-paper px-md py-sm">
      <span className="mt-0.5 rounded-full bg-gold-tint px-2 py-0.5 text-body-sm text-gold-ink">
        {tTypes(qualification.type)}
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-body-sm font-medium text-ink-1">{qualification.title}</p>
        <p className="text-body-sm text-ink-3">
          {[qualification.institution, qualification.year].filter(Boolean).join(' · ') ||
            t('noDetails')}
        </p>
        <p className="text-body-sm text-ink-3">
          {certificate
            ? t('linkedCertificate', { name: certificate.file.originalName ?? '' })
            : t('noCertificateLinked')}
          {qualification.verified && (
            <span className="ms-sm inline-flex items-center gap-1 text-ok">
              <BadgeCheckIcon aria-hidden="true" className="size-3.5" />
              {t('verified')}
            </span>
          )}
        </p>
      </div>
      <Button
        type="button"
        variant="ghost"
        size="icon"
        onClick={remove}
        disabled={pending}
        aria-label={t('remove', { title: qualification.title })}
      >
        <Trash2Icon aria-hidden="true" />
      </Button>
    </li>
  );
}
