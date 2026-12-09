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

export const REVIEW_DIMENSIONS = [
  'teachingQuality',
  'quranKnowledge',
  'communication',
  'punctuality',
  'professionalism',
] as const;
export type ReviewDimension = (typeof REVIEW_DIMENSIONS)[number];
type Dimensions = Record<ReviewDimension, number>;

interface ReviewFormProps {
  bookingId: string;
  teacherName: string;
  existing: {
    rating: number;
    comment: string | null;
    hidden: boolean;
    dimensions?: Partial<Record<ReviewDimension, number | null>>;
  } | null;
  /** Labels for the five sub-ratings (PRD §21), from the server page. */
  dimensionLabels: Record<ReviewDimension, string>;
}

/** Five stars as radio buttons; arrow keys move between them. */
function Stars({
  name,
  value,
  onChange,
  starLabel,
  size = 'lg',
}: {
  name: string;
  value: number;
  onChange: (value: number) => void;
  starLabel: (count: number) => string;
  size?: 'lg' | 'sm';
}) {
  const [hover, setHover] = useState(0);
  const shown = hover || value;
  return (
    <div className="flex gap-0.5" onMouseLeave={() => setHover(0)}>
      {[1, 2, 3, 4, 5].map((star) => (
        <label
          key={star}
          className={cn(
            'grid cursor-pointer place-items-center rounded-md has-[:focus-visible]:ring-[3px] has-[:focus-visible]:ring-ring/40',
            size === 'lg' ? 'size-11' : 'size-9',
          )}
          onMouseEnter={() => setHover(star)}
        >
          <input
            type="radio"
            name={name}
            value={star}
            checked={value === star}
            onChange={() => onChange(star)}
            className="sr-only"
          />
          <span className="sr-only">{starLabel(star)}</span>
          <StarIcon
            aria-hidden="true"
            className={cn(
              'transition-colors duration-150',
              size === 'lg' ? 'size-7' : 'size-5',
              star <= shown ? 'fill-gold text-gold' : 'text-ink-4',
            )}
          />
        </label>
      ))}
    </div>
  );
}

/** One honest review per booking, after real classes (PRD §16). */
export function ReviewForm({ bookingId, teacherName, existing, dimensionLabels }: ReviewFormProps) {
  const t = useTranslations('learner.review');
  const problem = useProblemMessage();
  const id = useId();
  const [rating, setRating] = useState(existing?.rating ?? 0);
  const [dimensions, setDimensions] = useState<Partial<Dimensions>>(() =>
    Object.fromEntries(
      REVIEW_DIMENSIONS.flatMap((key) => {
        const value = existing?.dimensions?.[key];
        return value ? [[key, value]] : [];
      }),
    ),
  );
  const [comment, setComment] = useState(existing?.comment ?? '');
  const [error, setError] = useState<string>();
  const [pending, startTransition] = useTransition();

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (rating < 1 || REVIEW_DIMENSIONS.some((key) => !dimensions[key])) {
      setError(t('ratingRequired'));
      return;
    }
    startTransition(async () => {
      const result = await reviewAction({
        bookingId,
        rating,
        dimensions,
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
        <Stars
          name={`${id}-rating`}
          value={rating}
          onChange={(value) => {
            setRating(value);
            setError(undefined);
          }}
          starLabel={(count) => t('stars', { count })}
        />
      </fieldset>
      <div className="grid gap-x-lg gap-y-sm sm:grid-cols-2">
        {REVIEW_DIMENSIONS.map((key) => (
          <fieldset key={key}>
            <legend className="text-body-sm text-ink-2">{dimensionLabels[key]}</legend>
            <Stars
              name={`${id}-${key}`}
              size="sm"
              value={dimensions[key] ?? 0}
              onChange={(value) => {
                setDimensions((current) => ({ ...current, [key]: value }));
                setError(undefined);
              }}
              starLabel={(count) => `${dimensionLabels[key]}: ${t('stars', { count })}`}
            />
          </fieldset>
        ))}
      </div>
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
