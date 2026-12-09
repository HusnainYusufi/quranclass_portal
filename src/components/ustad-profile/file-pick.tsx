'use client';

import { CheckIcon, UploadIcon, XIcon } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { useId, useRef, useState } from 'react';
import {
  completeChangeUploadAction,
  createChangeUploadAction,
} from '@/app/[locale]/app/ustad/profile/change-actions';
import { UPLOAD_RULES } from '@/components/application/rules';
import { putFile, UploadError } from '@/components/application/upload';
import { useProblemMessage } from '@/components/forms/use-problem-message';
import { Button } from '@/components/ui/button';
import type { UploadContentType } from '@/lib/api/types';
import { formatBytes } from '@/lib/format';

/** Same limits as the application wizard (backend upload policy). */
const RULE = {
  image: UPLOAD_RULES.PHOTO,
  video: UPLOAD_RULES.INTRO_VIDEO,
  document: UPLOAD_RULES.CERTIFICATE,
} as const;

type State =
  | { kind: 'idle' }
  | { kind: 'uploading'; name: string; percent: number }
  | { kind: 'done'; name: string; fileId: string };

/**
 * Picks one file and uploads it straight to storage with progress, then
 * completes it so it can be attached to a change request. Reports the file
 * id, or undefined when cleared.
 */
export function FilePick({
  id: givenId,
  label,
  fileKind,
  onChange,
  disabled,
}: {
  id?: string;
  label: string;
  fileKind: keyof typeof RULE;
  onChange: (fileId: string | undefined) => void;
  disabled?: boolean;
}) {
  const t = useTranslations('lifecycle.ustadChanges.file');
  const locale = useLocale();
  const problem = useProblemMessage();
  const generated = useId();
  const inputId = givenId ?? generated;
  const rule = RULE[fileKind];
  const [state, setState] = useState<State>({ kind: 'idle' });
  const [error, setError] = useState<string>();
  const abort = useRef<AbortController | null>(null);

  async function upload(file: File) {
    setError(undefined);
    if (!rule.accept.includes(file.type)) {
      setError(t('errorType'));
      return;
    }
    if (file.size > rule.maxBytes) {
      setError(t('errorSize', { max: formatBytes(rule.maxBytes, locale) }));
      return;
    }
    setState({ kind: 'uploading', name: file.name, percent: 0 });
    const ticket = await createChangeUploadAction({
      contentType: file.type as UploadContentType,
      sizeBytes: file.size,
      fileName: file.name.slice(0, 255),
    });
    if (!ticket.ok) {
      setState({ kind: 'idle' });
      setError(problem(ticket.error));
      return;
    }
    const controller = new AbortController();
    abort.current = controller;
    try {
      await putFile(
        ticket.data,
        file,
        (fraction) =>
          setState({ kind: 'uploading', name: file.name, percent: Math.round(fraction * 100) }),
        controller.signal,
      );
    } catch (failure) {
      setState({ kind: 'idle' });
      if (!(failure instanceof UploadError && failure.reason === 'aborted')) {
        setError(t('errorUpload'));
      }
      return;
    } finally {
      abort.current = null;
    }
    const completed = await completeChangeUploadAction({ fileId: ticket.data.fileId });
    if (!completed.ok) {
      setState({ kind: 'idle' });
      setError(problem(completed.error));
      return;
    }
    setState({ kind: 'done', name: file.name, fileId: ticket.data.fileId });
    onChange(ticket.data.fileId);
  }

  const clear = () => {
    abort.current?.abort();
    setState({ kind: 'idle' });
    onChange(undefined);
  };

  return (
    <div className="space-y-1.5">
      <p id={`${inputId}-label`} className="text-body-sm font-medium text-ink-2">
        {label}
      </p>
      {state.kind === 'idle' ? (
        <label
          htmlFor={inputId}
          className="flex min-h-14 cursor-pointer items-center gap-sm rounded-xl border border-dashed border-rule-strong bg-paper px-md py-sm text-body-sm text-ink-2 transition-colors hover:border-green has-[:focus-visible]:ring-[3px] has-[:focus-visible]:ring-ring/50"
        >
          <UploadIcon aria-hidden="true" className="size-4 text-green" />
          <span>
            {t('choose')}
            <span className="block text-ink-3">
              {t(`hint.${fileKind}`, { max: formatBytes(rule.maxBytes, locale) })}
            </span>
          </span>
          <input
            id={inputId}
            type="file"
            accept={rule.accept.join(',')}
            className="sr-only"
            disabled={disabled}
            aria-labelledby={`${inputId}-label`}
            aria-invalid={error ? true : undefined}
            aria-describedby={error ? `${inputId}-error` : undefined}
            onChange={(event) => {
              const file = event.target.files?.[0];
              event.target.value = '';
              if (file) void upload(file);
            }}
          />
        </label>
      ) : (
        <div className="flex items-center gap-sm rounded-xl border border-rule bg-paper px-md py-sm text-body-sm">
          {state.kind === 'done' ? (
            <CheckIcon aria-hidden="true" className="size-4 shrink-0 text-green" />
          ) : (
            <span className="shrink-0 tabular text-ink-3">
              {t('percent', { percent: state.percent })}
            </span>
          )}
          <span className="min-w-0 flex-1 truncate text-ink-1" dir="auto">
            {state.name}
          </span>
          <Button type="button" variant="ghost" size="icon-sm" onClick={clear} disabled={disabled}>
            <XIcon aria-hidden="true" />
            <span className="sr-only">
              {state.kind === 'done' ? t('remove', { name: state.name }) : t('cancel')}
            </span>
          </Button>
        </div>
      )}
      <p role="status" className="sr-only">
        {state.kind === 'done' ? t('uploaded', { name: state.name }) : ''}
      </p>
      {error && (
        <p id={`${inputId}-error`} className="text-body-sm text-danger">
          {error}
        </p>
      )}
    </div>
  );
}
