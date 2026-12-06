'use client';

import { useTranslations } from 'next-intl';
import { useId, useState, useTransition, type FormEvent } from 'react';
import { toast } from 'sonner';
import { createTicketAction } from '@/app/[locale]/app/(account)/support/actions';
import { useProblemMessage } from '@/components/forms/use-problem-message';
import { describedBy, Field } from '@/components/onboarding/field';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { NativeSelect } from '@/components/ui/native-select';
import { Textarea } from '@/components/ui/textarea';
import { useRouter } from '@/i18n/navigation';
import type { TicketCategory } from '@/lib/api/support';
import { FileDrop, type DroppedFile } from '../file-drop';

type Errors = Partial<Record<'category' | 'subject' | 'body', string>>;

interface TicketFormProps {
  categories: readonly TicketCategory[];
  initialCategory?: TicketCategory;
  bookingId?: string;
  sessionId?: string;
}

/** A new support request: category, subject, what happened, and up to five files. */
export function TicketForm({ categories, initialCategory, bookingId, sessionId }: TicketFormProps) {
  const t = useTranslations('learner.support');
  const problem = useProblemMessage();
  const router = useRouter();
  const id = useId();
  const [category, setCategory] = useState<TicketCategory | ''>(initialCategory ?? '');
  const [subject, setSubject] = useState('');
  const [body, setBody] = useState('');
  const [files, setFiles] = useState<DroppedFile[]>([]);
  const [errors, setErrors] = useState<Errors>({});
  const [failure, setFailure] = useState<string>();
  const [pending, startTransition] = useTransition();

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setFailure(undefined);
    const next: Errors = {};
    if (!category) next.category = t('categoryRequired');
    if (subject.trim().length < 3) next.subject = t('subjectRequired');
    if (body.trim().length < 1) next.body = t('bodyRequired');
    setErrors(next);
    if (Object.keys(next).length > 0 || !category) return;
    startTransition(async () => {
      const result = await createTicketAction({
        category,
        subject: subject.trim(),
        body: body.trim(),
        bookingId,
        sessionId,
        attachmentIds: files.map((file) => file.id),
      });
      if (!result.ok) {
        setFailure(problem(result.error));
        return;
      }
      toast.success(t('created'));
      router.push(`/app/support/${result.data}`);
    });
  };

  return (
    <form onSubmit={submit} noValidate className="space-y-md">
      <Field id={`${id}-category`} label={t('category')} error={errors.category}>
        <NativeSelect
          id={`${id}-category`}
          value={category}
          aria-invalid={Boolean(errors.category)}
          aria-describedby={describedBy(`${id}-category`, { error: errors.category })}
          onChange={(event) => setCategory(event.target.value as TicketCategory | '')}
        >
          <option value="">{t('categoryChoose')}</option>
          {categories.map((option) => (
            <option key={option} value={option}>
              {t(`categories.${option}`)}
            </option>
          ))}
        </NativeSelect>
      </Field>
      {category === 'CHILD_SAFETY' && (
        <p className="rounded-md bg-danger/8 p-sm text-body-sm text-ink-1">{t('safety')}</p>
      )}
      <Field id={`${id}-subject`} label={t('subject')} error={errors.subject}>
        <Input
          id={`${id}-subject`}
          value={subject}
          maxLength={200}
          dir="auto"
          aria-invalid={Boolean(errors.subject)}
          aria-describedby={describedBy(`${id}-subject`, { error: errors.subject })}
          onChange={(event) => setSubject(event.target.value)}
        />
      </Field>
      <Field id={`${id}-body`} label={t('body')} hint={t('bodyHint')} error={errors.body}>
        <Textarea
          id={`${id}-body`}
          rows={6}
          maxLength={5000}
          dir="auto"
          value={body}
          aria-invalid={Boolean(errors.body)}
          aria-describedby={describedBy(`${id}-body`, { error: errors.body, hint: t('bodyHint') })}
          onChange={(event) => setBody(event.target.value)}
        />
      </Field>
      <fieldset className="space-y-1.5">
        <legend className="text-body-sm text-ink-2">
          {t('attachments')} <span className="text-ink-3">({t('optional')})</span>
        </legend>
        <FileDrop
          purpose="TICKET_ATTACHMENT"
          files={files}
          onChange={setFiles}
          max={5}
          label={t('attach')}
          disabled={pending}
        />
      </fieldset>
      {failure && (
        <p role="alert" className="rounded-md bg-danger/8 p-sm text-body-sm text-ink-1">
          {failure}
        </p>
      )}
      <Button type="submit" disabled={pending}>
        {pending ? t('sending') : t('send')}
      </Button>
    </form>
  );
}
