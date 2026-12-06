'use client';

import { PencilIcon, PlusIcon } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useId, useState, useTransition, type FormEvent } from 'react';
import { toast } from 'sonner';
import {
  deleteFaqAction,
  deleteTestimonialAction,
  saveFaqAction,
  saveTestimonialAction,
} from '@/app/[locale]/admin/cms/actions';
import { ActionDialog } from '@/components/admin-trust/action-dialog';
import { FormDialog } from '@/components/admin-trust/form-dialog';
import { useProblemMessage } from '@/components/forms/use-problem-message';
import { Field } from '@/components/onboarding/field';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { NativeSelect } from '@/components/ui/native-select';
import { Switch } from '@/components/ui/switch';
import { Textarea } from '@/components/ui/textarea';
import type { Faq, Testimonial } from '@/lib/api/admin-cms';
import { CMS_LOCALES, type CmsLocale } from '@/lib/api/admin-cms-shared';

function LocaleSelect({
  id,
  value,
  onChange,
}: {
  id: string;
  value: CmsLocale;
  onChange: (value: CmsLocale) => void;
}) {
  const t = useTranslations('adminTrust.cms');
  const tCommon = useTranslations('adminTrust.common');
  return (
    <Field id={id} label={tCommon('language')}>
      <NativeSelect
        id={id}
        value={value}
        onChange={(event) => onChange(event.target.value as CmsLocale)}
      >
        {CMS_LOCALES.map((locale) => (
          <option key={locale} value={locale}>
            {t(`locale.${locale}`)}
          </option>
        ))}
      </NativeSelect>
    </Field>
  );
}

/** Add or edit one FAQ. */
export function FaqDialog({ faq, defaultLocale }: { faq?: Faq; defaultLocale?: CmsLocale }) {
  const t = useTranslations('adminTrust.cms');
  const problem = useProblemMessage();
  const uid = useId();
  const [open, setOpen] = useState(false);
  const [locale, setLocale] = useState<CmsLocale>(faq?.locale ?? defaultLocale ?? 'en');
  const [category, setCategory] = useState(faq?.category ?? '');
  const [question, setQuestion] = useState(faq?.question ?? '');
  const [answer, setAnswer] = useState(faq?.answer ?? '');
  const [sortOrder, setSortOrder] = useState(String(faq?.sortOrder ?? 0));
  const [published, setPublished] = useState(faq?.published ?? true);
  const [error, setError] = useState<string>();
  const [pending, startTransition] = useTransition();
  const dir = locale === 'ur' ? 'rtl' : 'ltr';

  const onSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (category.trim().length < 2 || question.trim().length < 5 || answer.trim().length < 5) {
      setError(t('faqIncomplete'));
      return;
    }
    setError(undefined);
    startTransition(async () => {
      const result = await saveFaqAction({
        ...(faq ? { id: faq.id } : {}),
        locale,
        category: category.trim(),
        question: question.trim(),
        answer: answer.trim(),
        sortOrder: Math.max(0, Math.min(10_000, Number.parseInt(sortOrder, 10) || 0)),
        published,
      });
      if (!result.ok) {
        setError(problem(result.error));
        return;
      }
      toast.success(faq ? t('faqSaved') : t('faqCreated'));
      setOpen(false);
      if (!faq) {
        setQuestion('');
        setAnswer('');
      }
    });
  };

  return (
    <FormDialog
      trigger={
        faq ? (
          <Button variant="ghost" size="sm">
            <PencilIcon aria-hidden="true" />
            {t('edit')}
            <span className="sr-only">{faq.question}</span>
          </Button>
        ) : (
          <Button>
            <PlusIcon aria-hidden="true" />
            {t('newFaq')}
          </Button>
        )
      }
      title={faq ? t('editFaq') : t('newFaq')}
      description={t('faqDescription')}
      onSubmit={onSubmit}
      pending={pending}
      open={open}
      setOpen={setOpen}
      error={error}
      isNew={!faq}
    >
      <div className="grid gap-md sm:grid-cols-[1fr_1fr_6rem]">
        <LocaleSelect id={`${uid}-locale`} value={locale} onChange={setLocale} />
        <Field id={`${uid}-category`} label={t('faqCategory')}>
          <Input
            id={`${uid}-category`}
            dir="auto"
            maxLength={60}
            value={category}
            onChange={(e) => setCategory(e.target.value)}
          />
        </Field>
        <Field id={`${uid}-order`} label={t('sortOrder')}>
          <Input
            id={`${uid}-order`}
            type="number"
            min={0}
            max={10000}
            inputMode="numeric"
            value={sortOrder}
            onChange={(e) => setSortOrder(e.target.value)}
          />
        </Field>
      </div>
      <Field id={`${uid}-question`} label={t('faqQuestion')}>
        <Input
          id={`${uid}-question`}
          dir={dir}
          maxLength={300}
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
        />
      </Field>
      <Field id={`${uid}-answer`} label={t('faqAnswer')}>
        <Textarea
          id={`${uid}-answer`}
          dir={dir}
          rows={6}
          maxLength={5000}
          value={answer}
          onChange={(e) => setAnswer(e.target.value)}
        />
      </Field>
      <label className="flex min-h-11 items-center justify-between gap-md text-body-sm text-ink-1">
        {t('publishedToggle')}
        <Switch checked={published} onCheckedChange={setPublished} />
      </label>
    </FormDialog>
  );
}

/**
 * Add or edit a testimonial. Testimonials must come from real people who
 * agreed to be quoted; creating one requires that confirmation.
 */
export function TestimonialDialog({
  testimonial,
  defaultLocale,
}: {
  testimonial?: Testimonial;
  defaultLocale?: CmsLocale;
}) {
  const t = useTranslations('adminTrust.cms');
  const problem = useProblemMessage();
  const uid = useId();
  const [open, setOpen] = useState(false);
  const [locale, setLocale] = useState<CmsLocale>(testimonial?.locale ?? defaultLocale ?? 'en');
  const [authorName, setAuthorName] = useState(testimonial?.authorName ?? '');
  const [authorRole, setAuthorRole] = useState(testimonial?.authorRole ?? '');
  const [quote, setQuote] = useState(testimonial?.quote ?? '');
  const [sortOrder, setSortOrder] = useState(String(testimonial?.sortOrder ?? 0));
  const [published, setPublished] = useState(testimonial?.published ?? false);
  const [consent, setConsent] = useState(false);
  const [error, setError] = useState<string>();
  const [pending, startTransition] = useTransition();
  const dir = locale === 'ur' ? 'rtl' : 'ltr';

  const onSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (authorName.trim().length < 2 || quote.trim().length < 10) {
      setError(t('testimonialIncomplete'));
      return;
    }
    if (!testimonial && !consent) {
      setError(t('consentRequired'));
      return;
    }
    setError(undefined);
    startTransition(async () => {
      const result = await saveTestimonialAction({
        ...(testimonial ? { id: testimonial.id } : {}),
        locale,
        authorName: authorName.trim(),
        authorRole: authorRole.trim(),
        quote: quote.trim(),
        sortOrder: Math.max(0, Math.min(10_000, Number.parseInt(sortOrder, 10) || 0)),
        published,
        consentConfirmed: consent,
      });
      if (!result.ok) {
        setError(problem(result.error));
        return;
      }
      toast.success(testimonial ? t('testimonialSaved') : t('testimonialCreated'));
      setOpen(false);
    });
  };

  return (
    <FormDialog
      trigger={
        testimonial ? (
          <Button variant="ghost" size="sm">
            <PencilIcon aria-hidden="true" />
            {t('edit')}
            <span className="sr-only">{testimonial.authorName}</span>
          </Button>
        ) : (
          <Button>
            <PlusIcon aria-hidden="true" />
            {t('newTestimonial')}
          </Button>
        )
      }
      title={testimonial ? t('editTestimonial') : t('newTestimonial')}
      description={t('testimonialDescription')}
      onSubmit={onSubmit}
      pending={pending}
      open={open}
      setOpen={setOpen}
      error={error}
      isNew={!testimonial}
    >
      <div className="grid gap-md sm:grid-cols-[1fr_6rem]">
        <LocaleSelect id={`${uid}-locale`} value={locale} onChange={setLocale} />
        <Field id={`${uid}-order`} label={t('sortOrder')}>
          <Input
            id={`${uid}-order`}
            type="number"
            min={0}
            max={10000}
            inputMode="numeric"
            value={sortOrder}
            onChange={(e) => setSortOrder(e.target.value)}
          />
        </Field>
      </div>
      <div className="grid gap-md sm:grid-cols-2">
        <Field id={`${uid}-name`} label={t('authorName')}>
          <Input
            id={`${uid}-name`}
            dir="auto"
            maxLength={120}
            value={authorName}
            onChange={(e) => setAuthorName(e.target.value)}
          />
        </Field>
        <Field id={`${uid}-role`} label={t('authorRole')} hint={t('authorRoleHint')}>
          <Input
            id={`${uid}-role`}
            dir="auto"
            maxLength={120}
            value={authorRole}
            onChange={(e) => setAuthorRole(e.target.value)}
          />
        </Field>
      </div>
      <Field id={`${uid}-quote`} label={t('quote')}>
        <Textarea
          id={`${uid}-quote`}
          dir={dir}
          rows={4}
          maxLength={1000}
          value={quote}
          onChange={(e) => setQuote(e.target.value)}
        />
      </Field>
      <label className="flex min-h-11 items-center justify-between gap-md text-body-sm text-ink-1">
        {t('publishedToggle')}
        <Switch checked={published} onCheckedChange={setPublished} />
      </label>
      {!testimonial && (
        <label className="flex gap-sm rounded-lg border border-gold/50 bg-gold-tint/40 p-sm text-body-sm text-ink-1">
          <Checkbox
            checked={consent}
            onCheckedChange={(value) => setConsent(value === true)}
            className="mt-0.5"
          />
          <span>{t('consent')}</span>
        </label>
      )}
    </FormDialog>
  );
}

export function DeleteItem({
  kind,
  id,
  label,
}: {
  kind: 'faq' | 'testimonial';
  id: string;
  label: string;
}) {
  const t = useTranslations('adminTrust.cms');
  return (
    <ActionDialog
      trigger={
        <>
          {t('delete')}
          <span className="sr-only">{label}</span>
        </>
      }
      triggerVariant="ghost"
      triggerSize="sm"
      title={t(kind === 'faq' ? 'deleteFaqTitle' : 'deleteTestimonialTitle')}
      description={t('deleteDescription')}
      confirm={t('delete')}
      done={t('deleted')}
      destructive
      onConfirm={() => (kind === 'faq' ? deleteFaqAction({ id }) : deleteTestimonialAction({ id }))}
    />
  );
}
