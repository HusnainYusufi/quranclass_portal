'use client';

import { ImageIcon, XIcon } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useId, useRef, useState, useTransition, type FormEvent } from 'react';
import { toast } from 'sonner';
import {
  createCoverUploadAction,
  savePageAction,
  savePostAction,
} from '@/app/[locale]/admin/cms/actions';
import { putFile } from '@/components/application/upload';
import { useProblemMessage } from '@/components/forms/use-problem-message';
import { describedBy, Field } from '@/components/onboarding/field';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { useRouter } from '@/i18n/navigation';
import {
  CMS_IMAGE_MAX_BYTES,
  CMS_IMAGE_TYPES,
  CMS_LOCALES,
  type CmsImageType,
  type CmsLocale,
} from '@/lib/api/admin-cms-shared';
import { cn } from '@/lib/utils';

export interface EditorValues {
  slug: string;
  title: string;
  body: string;
  seoTitle: string;
  seoDescription: string;
  /** Blog only. */
  excerpt?: string;
  authorName?: string;
  tags?: string[];
  coverUrl?: string | null;
}

interface ContentEditorProps {
  kind: 'page' | 'post';
  /** Absent for a new item. */
  id?: string;
  /** Fixed once created. */
  locale?: CmsLocale;
  initial: EditorValues;
}

const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

function slugify(value: string): string {
  return value
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[^\w\s-]/g, '')
    .trim()
    .replace(/[\s_]+/g, '-')
    .replace(/-+/g, '-')
    .slice(0, 120);
}

function isImage(type: string): type is CmsImageType {
  return (CMS_IMAGE_TYPES as readonly string[]).includes(type);
}

/**
 * Edits a CMS page or blog post. Body is Markdown. A search preview shows how
 * the title and description will read in results, with live counters.
 */
export function ContentEditor({ kind, id, locale: fixedLocale, initial }: ContentEditorProps) {
  const t = useTranslations('adminTrust.cms');
  const tCommon = useTranslations('adminTrust.common');
  const problem = useProblemMessage();
  const router = useRouter();
  const uid = useId();
  const fileInput = useRef<HTMLInputElement>(null);
  const [locale, setLocale] = useState<CmsLocale>(fixedLocale ?? 'en');
  const [values, setValues] = useState(initial);
  const [slugTouched, setSlugTouched] = useState(Boolean(id));
  const [tagsText, setTagsText] = useState((initial.tags ?? []).join(', '));
  const [cover, setCover] = useState<{ file: File; preview: string } | null>(null);
  const [coverRemoved, setCoverRemoved] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string>();
  const [pending, startTransition] = useTransition();
  const dir = locale === 'ur' ? 'rtl' : 'ltr';

  const set = (key: keyof EditorValues, value: string) => {
    setValues((current) => ({ ...current, [key]: value }));
    setErrors((current) => ({ ...current, [key]: '' }));
  };

  const pickCover = (file: File | undefined) => {
    if (!file) return;
    if (!isImage(file.type)) {
      setErrors((current) => ({ ...current, cover: t('coverType') }));
      return;
    }
    if (file.size > CMS_IMAGE_MAX_BYTES) {
      setErrors((current) => ({ ...current, cover: t('coverSize') }));
      return;
    }
    if (cover) URL.revokeObjectURL(cover.preview);
    setCover({ file, preview: URL.createObjectURL(file) });
    setCoverRemoved(false);
    setErrors((current) => ({ ...current, cover: '' }));
  };

  const validate = (): boolean => {
    const next: Record<string, string> = {};
    if (!SLUG.test(values.slug) || values.slug.length < 2) next.slug = t('slugInvalid');
    if (!values.title.trim()) next.title = t('required');
    if (!values.body.trim()) next.body = t('required');
    if (kind === 'post' && (values.authorName ?? '').trim().length < 2)
      next.authorName = t('required');
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const onSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setFormError(undefined);
    if (!validate()) return;
    startTransition(async () => {
      const common = {
        ...(id ? { id } : { locale }),
        slug: values.slug,
        title: values.title,
        body: values.body,
        seoTitle: values.seoTitle,
        seoDescription: values.seoDescription,
      };
      let result;
      if (kind === 'page') {
        result = await savePageAction(common);
      } else {
        let coverFileId: string | null | undefined = coverRemoved ? null : undefined;
        if (cover) {
          const contentType = cover.file.type;
          if (!isImage(contentType)) return;
          const ticket = await createCoverUploadAction({
            contentType,
            sizeBytes: cover.file.size,
            fileName: cover.file.name.slice(0, 200),
          });
          if (!ticket.ok) {
            setFormError(problem(ticket.error));
            return;
          }
          try {
            await putFile(ticket.data, cover.file, () => {});
          } catch {
            setFormError(t('coverFailed'));
            return;
          }
          coverFileId = ticket.data.fileId;
        }
        const tags = tagsText
          .split(',')
          .map((tag) => tag.trim().toLowerCase())
          .filter(Boolean)
          .slice(0, 10);
        result = await savePostAction({
          ...common,
          excerpt: values.excerpt ?? '',
          authorName: values.authorName ?? '',
          tags,
          newCover: Boolean(cover),
          ...(coverFileId !== undefined ? { coverFileId } : {}),
        });
      }
      if (!result.ok) {
        if (result.error.code === 'slug-in-use') {
          setErrors((current) => ({ ...current, slug: problem(result.error) }));
        } else {
          setFormError(problem(result.error));
        }
        return;
      }
      toast.success(id ? tCommon('saved') : t('created'));
      if (!id) {
        router.replace(
          kind === 'page'
            ? `/admin/cms/pages/${result.data.id}`
            : `/admin/cms/blog/${result.data.id}`,
        );
      }
    });
  };

  const coverShown = cover?.preview ?? (coverRemoved ? null : values.coverUrl);
  const seoTitle = values.seoTitle || values.title;
  const seoDescription = values.seoDescription || values.excerpt || '';

  return (
    <form onSubmit={onSubmit} noValidate className="grid gap-lg xl:grid-cols-[1fr_22rem]">
      <div className="space-y-md">
        {!fixedLocale && (
          <fieldset>
            <legend className="mb-1.5 text-body-sm text-ink-2">{tCommon('language')}</legend>
            <div className="inline-flex rounded-full bg-paper-sunken p-1">
              {CMS_LOCALES.map((value) => (
                <label
                  key={value}
                  className={cn(
                    'inline-flex min-h-9 cursor-pointer items-center rounded-full px-4 text-body-sm transition-colors duration-[250ms] has-[:focus-visible]:ring-[3px] has-[:focus-visible]:ring-ring/40',
                    locale === value ? 'bg-paper-raised text-ink-1 shadow-xs' : 'text-ink-3',
                  )}
                >
                  <input
                    type="radio"
                    name="locale"
                    value={value}
                    checked={locale === value}
                    onChange={() => setLocale(value)}
                    className="sr-only"
                  />
                  {t(`locale.${value}`)}
                </label>
              ))}
            </div>
          </fieldset>
        )}

        <Field id={`${uid}-title`} label={t('fieldTitle')} error={errors.title}>
          <Input
            id={`${uid}-title`}
            dir={dir}
            value={values.title}
            maxLength={200}
            onChange={(event) => {
              set('title', event.target.value);
              if (!slugTouched) set('slug', slugify(event.target.value));
            }}
            aria-invalid={errors.title ? true : undefined}
            aria-describedby={describedBy(`${uid}-title`, { error: errors.title })}
            className="text-body-lg"
          />
        </Field>

        <Field id={`${uid}-slug`} label={t('fieldSlug')} hint={t('slugHint')} error={errors.slug}>
          <Input
            id={`${uid}-slug`}
            dir="ltr"
            value={values.slug}
            maxLength={120}
            onChange={(event) => {
              setSlugTouched(true);
              set('slug', event.target.value.toLowerCase());
            }}
            aria-invalid={errors.slug ? true : undefined}
            aria-describedby={describedBy(`${uid}-slug`, {
              error: errors.slug,
              hint: t('slugHint'),
            })}
            className="font-mono"
          />
        </Field>

        {kind === 'post' && (
          <Field id={`${uid}-excerpt`} label={t('fieldExcerpt')} optionalLabel={t('optional')}>
            <Textarea
              id={`${uid}-excerpt`}
              dir={dir}
              rows={2}
              maxLength={500}
              value={values.excerpt ?? ''}
              onChange={(event) => set('excerpt', event.target.value)}
            />
          </Field>
        )}

        <Field id={`${uid}-body`} label={t('fieldBody')} hint={t('bodyHint')} error={errors.body}>
          <Textarea
            id={`${uid}-body`}
            dir={dir}
            rows={18}
            maxLength={100_000}
            value={values.body}
            onChange={(event) => set('body', event.target.value)}
            aria-invalid={errors.body ? true : undefined}
            aria-describedby={describedBy(`${uid}-body`, {
              error: errors.body,
              hint: t('bodyHint'),
            })}
            className="font-mono text-body-sm leading-relaxed"
          />
        </Field>
      </div>

      <aside className="space-y-md">
        {kind === 'post' && (
          <section className="space-y-md rounded-xl border border-rule bg-paper-raised p-md">
            <h2 className="text-body font-medium text-ink-1">{t('postDetails')}</h2>
            <Field id={`${uid}-author`} label={t('fieldAuthor')} error={errors.authorName}>
              <Input
                id={`${uid}-author`}
                dir="auto"
                maxLength={120}
                value={values.authorName ?? ''}
                onChange={(event) => set('authorName', event.target.value)}
                aria-invalid={errors.authorName ? true : undefined}
              />
            </Field>
            <Field id={`${uid}-tags`} label={t('fieldTags')} hint={t('tagsHint')}>
              <Input
                id={`${uid}-tags`}
                dir="auto"
                value={tagsText}
                onChange={(event) => setTagsText(event.target.value)}
              />
            </Field>
            <div className="space-y-1.5">
              <p className="text-body-sm text-ink-2">{t('cover')}</p>
              {coverShown ? (
                <div className="relative overflow-hidden rounded-lg border border-rule">
                  {/* eslint-disable-next-line @next/next/no-img-element -- presigned or blob URL */}
                  <img src={coverShown} alt="" className="aspect-[16/9] w-full object-cover" />
                  <Button
                    type="button"
                    variant="secondary"
                    size="icon-sm"
                    className="absolute end-2 top-2"
                    aria-label={t('removeCover')}
                    onClick={() => {
                      if (cover) URL.revokeObjectURL(cover.preview);
                      setCover(null);
                      setCoverRemoved(true);
                    }}
                  >
                    <XIcon />
                  </Button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => fileInput.current?.click()}
                  className="grid aspect-[16/9] w-full place-items-center rounded-lg border border-dashed border-rule-strong text-body-sm text-ink-3 transition-colors duration-[250ms] hover:border-green hover:text-ink-1"
                >
                  <span className="flex flex-col items-center gap-xs">
                    <ImageIcon aria-hidden="true" className="size-5" />
                    {t('chooseCover')}
                  </span>
                </button>
              )}
              <input
                ref={fileInput}
                type="file"
                accept={CMS_IMAGE_TYPES.join(',')}
                className="sr-only"
                tabIndex={-1}
                aria-hidden="true"
                onChange={(event) => pickCover(event.target.files?.[0])}
              />
              {errors.cover && <p className="text-body-sm text-danger">{errors.cover}</p>}
              <p className="text-body-sm text-ink-3">{t('coverHint')}</p>
            </div>
          </section>
        )}

        <section className="space-y-md rounded-xl border border-rule bg-paper-raised p-md">
          <h2 className="text-body font-medium text-ink-1">{t('seo')}</h2>
          <div className="space-y-1.5">
            <div className="flex justify-between gap-sm">
              <label htmlFor={`${uid}-seo-title`} className="text-body-sm text-ink-2">
                {t('seoTitle')}
              </label>
              <span
                className={cn(
                  'tabular text-label',
                  values.seoTitle.length > 60 ? 'text-warn' : 'text-ink-3',
                )}
              >
                {values.seoTitle.length}/70
              </span>
            </div>
            <Input
              id={`${uid}-seo-title`}
              dir={dir}
              maxLength={70}
              value={values.seoTitle}
              onChange={(event) => set('seoTitle', event.target.value)}
            />
          </div>
          <div className="space-y-1.5">
            <div className="flex justify-between gap-sm">
              <label htmlFor={`${uid}-seo-desc`} className="text-body-sm text-ink-2">
                {t('seoDescription')}
              </label>
              <span
                className={cn(
                  'tabular text-label',
                  values.seoDescription.length > 155 ? 'text-warn' : 'text-ink-3',
                )}
              >
                {values.seoDescription.length}/170
              </span>
            </div>
            <Textarea
              id={`${uid}-seo-desc`}
              dir={dir}
              rows={3}
              maxLength={170}
              value={values.seoDescription}
              onChange={(event) => set('seoDescription', event.target.value)}
            />
          </div>
          <figure className="space-y-0.5 rounded-lg bg-paper p-sm" dir={dir}>
            <figcaption className="sr-only">{t('searchPreview')}</figcaption>
            <p dir="ltr" className="truncate text-label text-ink-3">
              /{locale}/{kind === 'post' ? 'blog/' : ''}
              {values.slug || '…'}
            </p>
            <p className="truncate text-body text-green">{seoTitle || t('untitled')}</p>
            <p className="line-clamp-2 text-body-sm text-ink-2">
              {seoDescription || t('noDescription')}
            </p>
          </figure>
        </section>

        {formError && (
          <p role="alert" className="rounded-lg bg-danger/10 p-sm text-body-sm text-danger">
            {formError}
          </p>
        )}
        <Button type="submit" disabled={pending} className="w-full">
          {pending ? tCommon('working') : id ? tCommon('save') : t('createDraft')}
        </Button>
        {!id && <p className="text-body-sm text-ink-3">{t('draftHint')}</p>}
      </aside>
    </form>
  );
}
