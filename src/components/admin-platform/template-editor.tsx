'use client';

import { EyeIcon, RotateCcwIcon, SaveIcon } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useId, useState, useTransition } from 'react';
import { toast } from 'sonner';
import {
  previewTemplateAction,
  resetTemplateAction,
  saveTemplateAction,
} from '@/app/[locale]/admin/notifications/actions';
import { useProblemMessage } from '@/components/forms/use-problem-message';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import type { Locale, TemplatePreview, TemplateText } from '@/lib/api/admin-platform-shared';

/**
 * Edits one language of a message template (PRD §18). Saving makes a new
 * version; reset returns to the built-in text. The preview fills the
 * placeholders with sample data and sends nothing.
 */
export function TemplateEditor({
  templateKey,
  locale,
  builtIn,
  current,
  canEdit,
}: {
  templateKey: string;
  locale: Locale;
  builtIn: TemplateText;
  current: TemplateText | null;
  canEdit: boolean;
}) {
  const t = useTranslations('adminPlatform.notifications.editor');
  const tLanguage = useTranslations('adminPlatform.language');
  const tCommon = useTranslations('common');
  const problem = useProblemMessage();
  const id = useId();
  const [title, setTitle] = useState((current ?? builtIn).title);
  const [body, setBody] = useState((current ?? builtIn).body);
  const [error, setError] = useState<string>();
  const [preview, setPreview] = useState<TemplatePreview | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);
  const [pending, startTransition] = useTransition();
  const dir = locale === 'ur' ? 'rtl' : 'ltr';
  const input = { key: templateKey, locale, title: title.trim(), body: body.trim() };
  const valid = input.title.length > 0 && input.body.length > 0;

  const save = () =>
    startTransition(async () => {
      setError(undefined);
      const result = await saveTemplateAction(input);
      if (result.ok) toast.success(t('saved'));
      else setError(problem(result.error));
    });

  const showPreview = () =>
    startTransition(async () => {
      setError(undefined);
      const result = await previewTemplateAction(input);
      if (result.ok) setPreview(result.data);
      else setError(problem(result.error));
    });

  const reset = () =>
    startTransition(async () => {
      const result = await resetTemplateAction({ key: templateKey, locale });
      setConfirmReset(false);
      if (!result.ok) {
        toast.error(problem(result.error));
        return;
      }
      setTitle(builtIn.title);
      setBody(builtIn.body);
      setPreview(null);
      toast.success(t('resetDone'));
    });

  return (
    <section
      aria-labelledby={`${id}-heading`}
      className="rounded-xl border border-rule bg-paper-raised p-md"
    >
      <div className="mb-sm flex flex-wrap items-baseline justify-between gap-sm">
        <h2 id={`${id}-heading`} className="text-body font-medium text-ink-1">
          {tLanguage(locale)}
        </h2>
        <p className="text-body-sm text-ink-3">{current ? t('usingCustom') : t('usingBuiltIn')}</p>
      </div>
      <div className="space-y-sm">
        <div className="space-y-1.5">
          <Label htmlFor={`${id}-title`}>{t('title')}</Label>
          <Input
            id={`${id}-title`}
            dir={dir}
            lang={locale}
            value={title}
            maxLength={200}
            readOnly={!canEdit}
            onChange={(event) => setTitle(event.target.value)}
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor={`${id}-body`}>{t('body')}</Label>
          <Textarea
            id={`${id}-body`}
            dir={dir}
            lang={locale}
            rows={5}
            value={body}
            maxLength={2000}
            readOnly={!canEdit}
            aria-describedby={error ? `${id}-error` : undefined}
            onChange={(event) => setBody(event.target.value)}
          />
        </div>
        {error && (
          <p id={`${id}-error`} role="alert" className="text-body-sm text-danger">
            {error}
          </p>
        )}
        <details className="text-body-sm text-ink-3">
          <summary className="cursor-pointer">{t('builtInText')}</summary>
          <div dir={dir} lang={locale} className="mt-xs rounded-lg bg-paper-sunken/50 p-sm">
            <p className="font-medium text-ink-2">{builtIn.title}</p>
            <p className="mt-0.5 whitespace-pre-line">{builtIn.body}</p>
          </div>
        </details>
        <div className="flex flex-wrap gap-xs">
          <Button
            type="button"
            variant="outline"
            disabled={pending || !valid}
            onClick={showPreview}
          >
            <EyeIcon aria-hidden="true" />
            {t('preview')}
          </Button>
          {canEdit && (
            <>
              <Button type="button" disabled={pending || !valid} onClick={save}>
                <SaveIcon aria-hidden="true" />
                {t('save')}
              </Button>
              {current && (
                <Button
                  type="button"
                  variant="ghost"
                  disabled={pending}
                  onClick={() => setConfirmReset(true)}
                >
                  <RotateCcwIcon aria-hidden="true" />
                  {t('reset')}
                </Button>
              )}
            </>
          )}
        </div>
      </div>

      {preview && (
        <div className="mt-md space-y-sm border-t border-rule pt-md" aria-live="polite">
          <div>
            <h3 className="text-body-sm font-medium text-ink-1">{t('previewTitle')}</h3>
            <p className="text-body-sm text-ink-3">{t('previewHint')}</p>
          </div>
          <div>
            <p className="label-caps text-ink-3">{t('inApp')}</p>
            <div dir={dir} lang={locale} className="mt-1 rounded-lg border border-rule p-sm">
              <p className="font-medium text-ink-1">{preview.title}</p>
              <p className="mt-0.5 text-body-sm whitespace-pre-line text-ink-2">{preview.body}</p>
            </div>
          </div>
          <div>
            <p className="label-caps text-ink-3">{t('sms')}</p>
            <p
              dir={dir}
              lang={locale}
              className="mt-1 rounded-lg border border-rule p-sm text-body-sm text-ink-2"
            >
              {preview.sms}
            </p>
          </div>
          <div>
            <p className="label-caps text-ink-3">
              {t('email')} · {t('subject')}: <span dir={dir}>{preview.email.subject}</span>
            </p>
            <iframe
              title={t('email')}
              sandbox=""
              srcDoc={preview.email.html}
              className="bg-white mt-1 h-80 w-full rounded-lg border border-rule"
            />
          </div>
        </div>
      )}

      <Dialog open={confirmReset} onOpenChange={setConfirmReset}>
        <DialogContent closeLabel={tCommon('close')} className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{t('reset')}</DialogTitle>
            <DialogDescription>
              {t('resetConfirm', { language: tLanguage(locale) })}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setConfirmReset(false)}>
              {t('cancel')}
            </Button>
            <Button disabled={pending} onClick={reset}>
              {t('reset')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </section>
  );
}
