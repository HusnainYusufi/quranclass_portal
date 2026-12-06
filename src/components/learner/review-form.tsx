'use client';

import { StarIcon } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useId, useState, useTransition, type FormEvent } from 'react';
import { toast } from 'sonner';
import { reviewAction } from '@/app/[locale]/app/(learner)/bookings/actions';
import { useProblemMessage } from '@/components/forms/use-problem-message';
import { Field } from '@/components/onboarding/field';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { cn } from '@/lib/utils';

interface ReviewFormProps {
  bookingId: string;
  teacherName: string;
  existing: { rating: number; comment: string | null; hidden: boolean } | null;
}

/** One honest review per booking, after real classes (PRD §16). */
export function ReviewForm({ bookingId, teacherName, existing }: ReviewFormProps) {
  const t = useTranslations('learner.review');
  const problem = useProblemMessage();
  const id = useId();
  const [rating, setRating] = useState(existing?.rating ?? 0);
  const [hover, setHover] = useState(0);
  const [comment, setComment] = useState(existing?.comment ?? '');
  const [error, setError] = useState<string>();
  const [pending, startTransition] = useTransition();
  const shown = hover || rating;

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (rating < 1) {
      setError(t('ratingRequired'));
      return;
    }
    startTransition(async () => {
      const result = await reviewAction({
        bookingId,
        rating,
        comment: comment.trim(),
        existing: existing !== null,
      });
      if (!result.ok) {
        setError(problem(result.error));
        return;
      }
      setError(undefined);
      toast.success(existing ? t('updated') : t('thanks'));
    });
  };

  return (
    <form onSubmit={submit} noValidate className="space-y-md">
      <fieldset>
        <legend className="mb-xs text-body-sm text-ink-2">
          {t('ratingLabel', { name: teacherName })}
        </legend>
        <div className="flex gap-0.5" onMouseLeave={() => setHover(0)}>
          {[1, 2, 3, 4, 5].map((value) => (
            <label
              key={value}
              className="grid size-11 cursor-pointer place-items-center rounded-md has-[:focus-visible]:ring-[3px] has-[:focus-visible]:ring-ring/40"
              onMouseEnter={() => setHover(value)}
            >
              <input
                type="radio"
                name={`${id}-rating`}
                value={value}
                checked={rating === value}
                onChange={() => {
                  setRating(value);
                  setError(undefined);
                }}
                className="sr-only"
              />
              <span className="sr-only">{t('stars', { count: value })}</span>
              <StarIcon
                aria-hidden="true"
                className={cn(
                  'size-7 transition-colors duration-150',
                  value <= shown ? 'fill-gold text-gold' : 'text-ink-4',
                )}
              />
            </label>
          ))}
        </div>
      </fieldset>
      <Field id={`${id}-comment`} label={t('comment')} hint={t('commentHint')}>
        <Textarea
          id={`${id}-comment`}
          rows={4}
          maxLength={2000}
          dir="auto"
          value={comment}
          onChange={(event) => setComment(event.target.value)}
        />
      </Field>
      {existing?.hidden && <p className="text-body-sm text-ink-3">{t('hidden')}</p>}
      {error && (
        <p role="alert" className="text-body-sm text-danger">
          {error}
        </p>
      )}
      <Button type="submit" disabled={pending}>
        {pending ? t('saving') : existing ? t('update') : t('submit')}
      </Button>
    </form>
  );
}
