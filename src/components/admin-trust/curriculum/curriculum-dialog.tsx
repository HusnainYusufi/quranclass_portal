'use client';

import { PencilIcon, PlusIcon } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useId, useState, useTransition, type FormEvent } from 'react';
import { toast } from 'sonner';
import { saveCurriculumAction } from '@/app/[locale]/admin/curriculum/actions';
import { FormDialog } from '@/components/admin-trust/form-dialog';
import { useProblemMessage } from '@/components/forms/use-problem-message';
import { describedBy, Field } from '@/components/onboarding/field';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { NativeSelect } from '@/components/ui/native-select';
import { Textarea } from '@/components/ui/textarea';
import { useRouter } from '@/i18n/navigation';
import {
  LEARNER_LEVELS,
  SPECIALIZATIONS,
  type LearnerLevel,
  type Specialization,
} from '@/lib/api/types';

export interface CurriculumValues {
  id: string;
  specialization: Specialization;
  level: LearnerLevel;
  title: string;
  titleUr: string | null;
  description: string | null;
}

/** Create a curriculum, or edit a draft's title, track and level. */
export function CurriculumDialog({ curriculum }: { curriculum?: CurriculumValues }) {
  const t = useTranslations('adminTrust.curriculum');
  const tSpec = useTranslations('enums.specialization');
  const tLevel = useTranslations('enums.level');
  const problem = useProblemMessage();
  const router = useRouter();
  const uid = useId();
  const [open, setOpen] = useState(false);
  const [specialization, setSpecialization] = useState<Specialization>(
    curriculum?.specialization ?? 'QAIDA',
  );
  const [level, setLevel] = useState<LearnerLevel>(curriculum?.level ?? 'BEGINNER');
  const [title, setTitle] = useState(curriculum?.title ?? '');
  const [titleUr, setTitleUr] = useState(curriculum?.titleUr ?? '');
  const [description, setDescription] = useState(curriculum?.description ?? '');
  const [titleError, setTitleError] = useState<string>();
  const [error, setError] = useState<string>();
  const [pending, startTransition] = useTransition();

  const onSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (title.trim().length === 0) {
      setTitleError(t('required'));
      return;
    }
    setTitleError(undefined);
    setError(undefined);
    startTransition(async () => {
      const result = await saveCurriculumAction({
        ...(curriculum ? { id: curriculum.id } : {}),
        specialization,
        level,
        title: title.trim(),
        titleUr: titleUr.trim() || null,
        description: description.trim() || null,
      });
      if (!result.ok) {
        setError(problem(result.error));
        return;
      }
      toast.success(t(curriculum ? 'saved' : 'created'));
      setOpen(false);
      if (!curriculum) router.push(`/admin/curriculum/${result.data.id}`);
    });
  };

  return (
    <FormDialog
      trigger={
        curriculum ? (
          <Button variant="outline" size="sm">
            <PencilIcon aria-hidden="true" />
            {t('editDetails')}
          </Button>
        ) : (
          <Button>
            <PlusIcon aria-hidden="true" />
            {t('new')}
          </Button>
        )
      }
      title={t(curriculum ? 'editDetails' : 'newTitle')}
      description={t(curriculum ? 'editDescription' : 'newDescription')}
      onSubmit={onSubmit}
      pending={pending}
      open={open}
      setOpen={setOpen}
      error={error}
      isNew={!curriculum}
    >
      <div className="grid gap-md sm:grid-cols-2">
        <Field id={`${uid}-spec`} label={t('specialization')}>
          <NativeSelect
            id={`${uid}-spec`}
            value={specialization}
            onChange={(event) => setSpecialization(event.target.value as Specialization)}
          >
            {SPECIALIZATIONS.map((value) => (
              <option key={value} value={value}>
                {tSpec(value)}
              </option>
            ))}
          </NativeSelect>
        </Field>
        <Field id={`${uid}-level`} label={t('level')}>
          <NativeSelect
            id={`${uid}-level`}
            value={level}
            onChange={(event) => setLevel(event.target.value as LearnerLevel)}
          >
            {LEARNER_LEVELS.map((value) => (
              <option key={value} value={value}>
                {tLevel(value)}
              </option>
            ))}
          </NativeSelect>
        </Field>
      </div>
      <Field id={`${uid}-title`} label={t('titleEn')} error={titleError}>
        <Input
          id={`${uid}-title`}
          dir="ltr"
          maxLength={160}
          value={title}
          onChange={(event) => setTitle(event.target.value)}
          aria-invalid={titleError ? true : undefined}
          aria-describedby={describedBy(`${uid}-title`, { error: titleError })}
        />
      </Field>
      <Field id={`${uid}-title-ur`} label={t('titleUr')} optionalLabel={t('optional')}>
        <Input
          id={`${uid}-title-ur`}
          dir="rtl"
          lang="ur"
          maxLength={160}
          value={titleUr}
          onChange={(event) => setTitleUr(event.target.value)}
        />
      </Field>
      <Field id={`${uid}-description`} label={t('description')} optionalLabel={t('optional')}>
        <Textarea
          id={`${uid}-description`}
          dir="auto"
          rows={4}
          maxLength={4000}
          value={description}
          onChange={(event) => setDescription(event.target.value)}
        />
      </Field>
    </FormDialog>
  );
}
