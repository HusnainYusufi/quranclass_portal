'use client';

import { PencilIcon, PlusIcon } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useId, useState, useTransition, type FormEvent } from 'react';
import { toast } from 'sonner';
import {
  createAnnouncementAction,
  setAnnouncementStatusAction,
  updateAnnouncementAction,
} from '@/app/[locale]/admin/cms/announcements/actions';
import { useProblemMessage } from '@/components/forms/use-problem-message';
import { Field } from '@/components/onboarding/field';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { NativeSelect } from '@/components/ui/native-select';
import { Textarea } from '@/components/ui/textarea';
import {
  ANNOUNCEMENT_AUDIENCES,
  type Announcement,
  type AnnouncementAudience,
} from '@/lib/api/lms-shared';

/** An ISO instant as a `datetime-local` value in the browser's zone. */
function toLocalInput(iso: string | null): string {
  if (!iso) return '';
  const date = new Date(iso);
  return new Date(date.getTime() - date.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);
}

const toIso = (value: string) => (value ? new Date(value).toISOString() : null);

/** Create or edit an announcement for the dashboards (PRD §16). */
export function AnnouncementDialog({ announcement }: { announcement?: Announcement }) {
  const t = useTranslations('lms.admin.announcements');
  const problem = useProblemMessage();
  const base = useId();
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState(announcement?.title ?? '');
  const [titleUr, setTitleUr] = useState(announcement?.titleUr ?? '');
  const [body, setBody] = useState(announcement?.body ?? '');
  const [bodyUr, setBodyUr] = useState(announcement?.bodyUr ?? '');
  const [audience, setAudience] = useState<AnnouncementAudience>(
    announcement?.audience ?? 'EVERYONE',
  );
  const [locale, setLocale] = useState<'' | 'en' | 'ur'>(announcement?.locale ?? '');
  const [pinned, setPinned] = useState(announcement?.pinned ?? false);
  const [startsAt, setStartsAt] = useState(toLocalInput(announcement?.startsAt ?? null));
  const [endsAt, setEndsAt] = useState(toLocalInput(announcement?.endsAt ?? null));
  const [error, setError] = useState<string>();
  const [pending, startTransition] = useTransition();

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (title.trim().length < 3) return setError(t('titleRequired'));
    if (body.trim().length < 3) return setError(t('bodyRequired'));
    if (startsAt && endsAt && new Date(endsAt) <= new Date(startsAt))
      return setError(t('windowInvalid'));
    setError(undefined);
    const payload = {
      title: title.trim(),
      titleUr: titleUr.trim() || null,
      body: body.trim(),
      bodyUr: bodyUr.trim() || null,
      audience,
      locale: locale || null,
      pinned,
      startsAt: toIso(startsAt),
      endsAt: toIso(endsAt),
    };
    startTransition(async () => {
      const result = announcement
        ? await updateAnnouncementAction({ id: announcement.id, ...payload })
        : await createAnnouncementAction(payload);
      if (!result.ok) {
        setError(problem(result.error));
        return;
      }
      toast.success(announcement ? t('updated') : t('created'));
      setOpen(false);
    });
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        {announcement ? (
          <Button variant="ghost" size="sm">
            <PencilIcon aria-hidden="true" />
            {t('edit')}
          </Button>
        ) : (
          <Button>
            <PlusIcon aria-hidden="true" />
            {t('new')}
          </Button>
        )}
      </DialogTrigger>
      <DialogContent closeLabel={t('close')} className="sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>{announcement ? t('editTitle') : t('newTitle')}</DialogTitle>
          <DialogDescription>{t('formBody')}</DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} noValidate className="space-y-md">
          <div className="grid gap-md sm:grid-cols-2">
            <Field id={`${base}-title`} label={t('titleEn')}>
              <Input
                id={`${base}-title`}
                dir="ltr"
                lang="en"
                maxLength={160}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
              />
            </Field>
            <Field id={`${base}-title-ur`} label={t('titleUr')} optionalLabel={t('optional')}>
              <Input
                id={`${base}-title-ur`}
                dir="rtl"
                lang="ur"
                maxLength={160}
                value={titleUr}
                onChange={(e) => setTitleUr(e.target.value)}
              />
            </Field>
            <Field id={`${base}-body`} label={t('bodyEn')}>
              <Textarea
                id={`${base}-body`}
                dir="ltr"
                lang="en"
                rows={5}
                maxLength={4000}
                value={body}
                onChange={(e) => setBody(e.target.value)}
              />
            </Field>
            <Field id={`${base}-body-ur`} label={t('bodyUr')} optionalLabel={t('optional')}>
              <Textarea
                id={`${base}-body-ur`}
                dir="rtl"
                lang="ur"
                rows={5}
                maxLength={4000}
                value={bodyUr}
                onChange={(e) => setBodyUr(e.target.value)}
              />
            </Field>
            <Field id={`${base}-audience`} label={t('audience')}>
              <NativeSelect
                id={`${base}-audience`}
                value={audience}
                onChange={(e) => setAudience(e.target.value as AnnouncementAudience)}
              >
                {ANNOUNCEMENT_AUDIENCES.map((value) => (
                  <option key={value} value={value}>
                    {t(`audienceName.${value}`)}
                  </option>
                ))}
              </NativeSelect>
            </Field>
            <Field id={`${base}-locale`} label={t('language')} hint={t('languageHint')}>
              <NativeSelect
                id={`${base}-locale`}
                value={locale}
                onChange={(e) => setLocale(e.target.value as '' | 'en' | 'ur')}
                aria-describedby={`${base}-locale-hint`}
              >
                <option value="">{t('languageAll')}</option>
                <option value="en">English</option>
                <option value="ur">اردو</option>
              </NativeSelect>
            </Field>
            <Field id={`${base}-starts`} label={t('startsAt')} optionalLabel={t('optional')}>
              <Input
                id={`${base}-starts`}
                type="datetime-local"
                dir="ltr"
                value={startsAt}
                onChange={(e) => setStartsAt(e.target.value)}
              />
            </Field>
            <Field id={`${base}-ends`} label={t('endsAt')} optionalLabel={t('optional')}>
              <Input
                id={`${base}-ends`}
                type="datetime-local"
                dir="ltr"
                value={endsAt}
                onChange={(e) => setEndsAt(e.target.value)}
              />
            </Field>
          </div>
          <label className="flex min-h-11 items-center gap-sm text-body-sm text-ink-1">
            <input
              type="checkbox"
              className="size-5 accent-green"
              checked={pinned}
              onChange={(e) => setPinned(e.target.checked)}
            />
            {t('pinned')}
          </label>
          {error && (
            <p role="alert" className="text-body-sm text-danger">
              {error}
            </p>
          )}
          <div className="flex justify-end">
            <Button type="submit" disabled={pending}>
              {pending ? t('saving') : t('save')}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

/** Publish a draft or archive an announcement. */
export function AnnouncementStatusActions({
  id,
  status,
}: {
  id: string;
  status: Announcement['status'];
}) {
  const t = useTranslations('lms.admin.announcements');
  const problem = useProblemMessage();
  const [pending, startTransition] = useTransition();
  const run = (action: 'publish' | 'archive') =>
    startTransition(async () => {
      const result = await setAnnouncementStatusAction({ id, action });
      if (!result.ok) toast.error(problem(result.error));
      else toast.success(action === 'publish' ? t('publishedToast') : t('archivedToast'));
    });
  if (status === 'ARCHIVED') return null;
  return (
    <>
      {status === 'DRAFT' && (
        <Button size="sm" disabled={pending} onClick={() => run('publish')}>
          {t('publish')}
        </Button>
      )}
      <Button size="sm" variant="outline" disabled={pending} onClick={() => run('archive')}>
        {t('archive')}
      </Button>
    </>
  );
}
