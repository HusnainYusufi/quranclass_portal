'use client';

import { FileIcon, FileImageIcon, PaperclipIcon, XIcon } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { useId, useRef, useState, type DragEvent } from 'react';
import {
  completeLearnerUploadAction,
  createLearnerUploadAction,
} from '@/app/[locale]/app/(learner)/invoices/actions';
import { putFile, UploadError } from '@/components/application/upload';
import { useProblemMessage } from '@/components/forms/use-problem-message';
import { Button } from '@/components/ui/button';
import { DOCUMENT_CONTENT_TYPES, type UploadContentType } from '@/lib/api/types';
import { formatBytes } from '@/lib/format';
import { cn } from '@/lib/utils';

const MAX_BYTES = 10 * 1024 * 1024;
const ACCEPT: readonly string[] = DOCUMENT_CONTENT_TYPES;

export interface DroppedFile {
  id: string;
  name: string;
  sizeBytes: number;
  contentType: string;
}

interface FileDropProps {
  purpose: 'PAYMENT_PROOF' | 'TICKET_ATTACHMENT';
  files: DroppedFile[];
  onChange: (files: DroppedFile[]) => void;
  /** Most files the list may hold. */
  max: number;
  label: string;
  disabled?: boolean;
  /** Outlines the drop zone in red when the form says a file is still needed. */
  invalid?: boolean;
}

type Phase = { kind: 'idle' } | { kind: 'uploading'; name: string; progress: number };

/**
 * Screenshots, photos or PDFs (10 MB each): the API hands out a presigned PUT,
 * the bytes go straight to storage with real progress, then the file is
 * completed so the API will accept its id.
 */
export function FileDrop({
  purpose,
  files,
  onChange,
  max,
  label,
  disabled,
  invalid,
}: FileDropProps) {
  const t = useTranslations('learner.files');
  const locale = useLocale();
  const problem = useProblemMessage();
  const inputId = useId();
  const [phase, setPhase] = useState<Phase>({ kind: 'idle' });
  const [error, setError] = useState<string>();
  const [announcement, setAnnouncement] = useState('');
  const [dragging, setDragging] = useState(false);
  const abort = useRef<AbortController | null>(null);
  const busy = phase.kind !== 'idle';
  const full = files.length >= max;
  const maxLabel = formatBytes(MAX_BYTES, locale);

  async function upload(file: File) {
    setError(undefined);
    if (!ACCEPT.includes(file.type)) {
      setError(t('errorType'));
      return;
    }
    if (file.size > MAX_BYTES) {
      setError(t('errorSize', { max: maxLabel }));
      return;
    }
    setPhase({ kind: 'uploading', name: file.name, progress: 0 });
    setAnnouncement(t('uploading', { name: file.name }));
    const ticket = await createLearnerUploadAction({
      purpose,
      contentType: file.type as UploadContentType,
      sizeBytes: file.size,
      fileName: file.name.slice(0, 200),
    });
    if (!ticket.ok) {
      setPhase({ kind: 'idle' });
      setError(problem(ticket.error));
      return;
    }
    const controller = new AbortController();
    abort.current = controller;
    try {
      await putFile(
        ticket.data,
        file,
        (progress) => setPhase({ kind: 'uploading', name: file.name, progress }),
        controller.signal,
      );
    } catch (failure) {
      setPhase({ kind: 'idle' });
      if (failure instanceof UploadError && failure.reason === 'aborted') {
        setAnnouncement(t('cancelled'));
      } else {
        setError(t('errorUpload'));
      }
      return;
    } finally {
      abort.current = null;
    }
    const done = await completeLearnerUploadAction(ticket.data.fileId);
    setPhase({ kind: 'idle' });
    if (!done.ok) {
      setError(problem(done.error));
      return;
    }
    onChange([
      ...files,
      { id: done.data, name: file.name, sizeBytes: file.size, contentType: file.type },
    ]);
    setAnnouncement(t('uploaded', { name: file.name }));
  }

  const onDrop = (event: DragEvent<HTMLLabelElement>) => {
    event.preventDefault();
    setDragging(false);
    const file = event.dataTransfer.files[0];
    if (file && !busy && !disabled && !full) void upload(file);
  };

  const percent = phase.kind === 'uploading' ? Math.round(phase.progress * 100) : 0;

  return (
    <div className="space-y-xs">
      {files.length > 0 && (
        <ul className="space-y-xs" aria-label={t('attached')}>
          {files.map((file) => {
            const Icon = file.contentType === 'application/pdf' ? FileIcon : FileImageIcon;
            return (
              <li
                key={file.id}
                className="flex items-center gap-sm rounded-lg border border-rule bg-paper px-md py-xs text-body-sm"
              >
                <Icon aria-hidden="true" className="size-4 shrink-0 text-green" />
                <span className="min-w-0 flex-1 truncate text-ink-1" dir="auto">
                  {file.name}
                </span>
                <span className="shrink-0 tabular text-ink-3">
                  {formatBytes(file.sizeBytes, locale)}
                </span>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-sm"
                  disabled={disabled}
                  onClick={() => onChange(files.filter((item) => item.id !== file.id))}
                  aria-label={t('remove', { name: file.name })}
                  className="-me-2"
                >
                  <XIcon aria-hidden="true" />
                </Button>
              </li>
            );
          })}
        </ul>
      )}
      {busy ? (
        <div className="space-y-xs rounded-lg border border-rule bg-paper px-md py-sm">
          <div className="flex items-center justify-between gap-sm text-body-sm">
            <span className="min-w-0 truncate text-ink-1" dir="auto">
              {phase.name}
            </span>
            <span className="shrink-0 tabular text-ink-3">{t('percent', { percent })}</span>
          </div>
          <div
            role="progressbar"
            aria-label={t('progress', { name: phase.name })}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={percent}
            className="h-1.5 overflow-hidden rounded-full bg-paper-sunken"
          >
            <div
              className="h-full rounded-full bg-green transition-[width] duration-200 motion-reduce:transition-none"
              style={{ width: `${percent}%` }}
            />
          </div>
          <Button
            type="button"
            variant="ghost"
            onClick={() => abort.current?.abort()}
            className="-ms-2"
          >
            <XIcon aria-hidden="true" />
            {t('cancel')}
          </Button>
        </div>
      ) : (
        !full && (
          <label
            htmlFor={inputId}
            onDragOver={(event) => {
              event.preventDefault();
              setDragging(true);
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={onDrop}
            className={cn(
              'flex min-h-11 cursor-pointer flex-wrap items-center gap-x-sm gap-y-1 rounded-lg border border-dashed px-md py-sm text-body-sm transition-colors motion-reduce:transition-none',
              'has-[:focus-visible]:ring-[3px] has-[:focus-visible]:ring-ring/50',
              dragging ? 'border-green bg-green-tint' : 'border-rule-strong hover:border-ink-3',
              invalid && 'border-danger',
              disabled && 'pointer-events-none opacity-50',
            )}
          >
            <input
              id={inputId}
              type="file"
              className="sr-only"
              accept={ACCEPT.join(',')}
              disabled={disabled}
              aria-describedby={`${inputId}-hint${error ? ` ${inputId}-error` : ''}`}
              onChange={(event) => {
                const file = event.target.files?.[0];
                event.target.value = '';
                if (file) void upload(file);
              }}
            />
            <PaperclipIcon aria-hidden="true" className="size-4 text-green" />
            <span className="font-medium text-ink-1">{label}</span>
            <span id={`${inputId}-hint`} className="text-ink-3">
              {max > 1
                ? t('hintMany', { max: maxLabel, count: max })
                : t('hint', { max: maxLabel })}
            </span>
          </label>
        )
      )}
      {error && (
        <p id={`${inputId}-error`} role="alert" className="text-body-sm text-danger">
          {error}
        </p>
      )}
      <p aria-live="polite" className="sr-only">
        {announcement}
      </p>
    </div>
  );
}
