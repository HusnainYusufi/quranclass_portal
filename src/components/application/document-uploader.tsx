'use client';

import {
  FileIcon,
  FileImageIcon,
  FileVideoIcon,
  Trash2Icon,
  UploadIcon,
  XIcon,
} from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { useId, useRef, useState, useTransition, type DragEvent } from 'react';
import { toast } from 'sonner';
import {
  attachDocumentAction,
  createUploadAction,
  removeDocumentAction,
} from '@/app/[locale]/app/application/actions';
import { useProblemMessage } from '@/components/forms/use-problem-message';
import { Button } from '@/components/ui/button';
import type { ApplicationDocument, DocumentType, UploadContentType } from '@/lib/api/types';
import { formatBytes } from '@/lib/format';
import { cn } from '@/lib/utils';
import { UPLOAD_RULES } from './rules';
import { putFile, UploadError } from './upload';
import { useWizard } from './wizard-context';

type Phase =
  | { kind: 'idle' }
  | { kind: 'uploading'; name: string; progress: number }
  | { kind: 'finishing'; name: string };

interface DocumentUploaderProps {
  type: DocumentType;
  /** Shown on the button: "Upload" or "Replace". */
  label: string;
  /** Called with the new document's id once it is attached. */
  onAttached?: (documentId: string | undefined) => void;
  disabled?: boolean;
}

/**
 * Uploads one file: asks the API for a presigned PUT, sends the bytes straight
 * to storage with real progress, then completes and attaches it.
 */
export function DocumentUploader({ type, label, onAttached, disabled }: DocumentUploaderProps) {
  const t = useTranslations('application.documents');
  const locale = useLocale();
  const { app, setApp } = useWizard();
  const problem = useProblemMessage();
  const rule = UPLOAD_RULES[type];
  const inputId = useId();
  const [phase, setPhase] = useState<Phase>({ kind: 'idle' });
  const [error, setError] = useState<string>();
  const [announcement, setAnnouncement] = useState('');
  const [dragging, setDragging] = useState(false);
  const abort = useRef<AbortController | null>(null);
  const busy = phase.kind !== 'idle';
  const max = formatBytes(rule.maxBytes, locale);

  async function upload(file: File) {
    setError(undefined);
    if (!rule.accept.includes(file.type)) {
      setError(t('errorType', { types: t(`types.${rule.kind}`) }));
      return;
    }
    if (file.size > rule.maxBytes) {
      setError(t('errorSize', { max }));
      return;
    }
    const before = new Set(app.documents.map((document) => document.id));
    setPhase({ kind: 'uploading', name: file.name, progress: 0 });
    setAnnouncement(t('uploadingNamed', { name: file.name }));
    const ticket = await createUploadAction({
      contentType: file.type as UploadContentType,
      sizeBytes: file.size,
      fileName: file.name.slice(0, 255),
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
        return;
      }
      setError(t('errorUpload'));
      return;
    } finally {
      abort.current = null;
    }
    setPhase({ kind: 'finishing', name: file.name });
    const result = await attachDocumentAction({ id: app.id, type, fileId: ticket.data.fileId });
    setPhase({ kind: 'idle' });
    if (!result.ok) {
      setError(problem(result.error));
      return;
    }
    setApp(result.data);
    setAnnouncement(t('uploaded', { name: file.name }));
    toast.success(t('uploaded', { name: file.name }));
    onAttached?.(
      result.data.documents.find((document) => !before.has(document.id) && document.type === type)
        ?.id,
    );
  }

  const onDrop = (event: DragEvent<HTMLLabelElement>) => {
    event.preventDefault();
    setDragging(false);
    const file = event.dataTransfer.files[0];
    if (file && !busy && !disabled) void upload(file);
  };

  const percent = phase.kind === 'uploading' ? Math.round(phase.progress * 100) : 100;
  const Icon =
    rule.kind === 'image' ? FileImageIcon : rule.kind === 'video' ? FileVideoIcon : FileIcon;

  return (
    <div className="space-y-xs">
      {busy ? (
        <div className="space-y-xs rounded-lg border border-rule bg-paper px-md py-sm">
          <div className="flex items-center justify-between gap-sm text-body-sm">
            <span className="min-w-0 truncate text-ink-1">{phase.name}</span>
            <span className="shrink-0 tabular text-ink-3">
              {phase.kind === 'uploading' ? t('percent', { percent }) : t('finishing')}
            </span>
          </div>
          <div
            role="progressbar"
            aria-label={t('progressLabel', { name: phase.name })}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={percent}
            className="h-1.5 overflow-hidden rounded-full bg-paper-sunken"
          >
            <div
              className={cn(
                'h-full rounded-full bg-green transition-[width] duration-200 motion-reduce:transition-none',
                phase.kind === 'finishing' && 'animate-pulse motion-reduce:animate-none',
              )}
              style={{ width: `${percent}%` }}
            />
          </div>
          {phase.kind === 'uploading' && (
            <Button
              type="button"
              variant="ghost"
              onClick={() => abort.current?.abort()}
              className="-ms-2"
            >
              <XIcon aria-hidden="true" />
              {t('cancel')}
            </Button>
          )}
        </div>
      ) : (
        <label
          htmlFor={inputId}
          onDragOver={(event) => {
            event.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={onDrop}
          className={cn(
            'flex min-h-11 cursor-pointer flex-wrap items-center gap-x-sm gap-y-1 rounded-lg border border-dashed px-md py-sm text-body-sm transition-colors',
            'has-[:focus-visible]:ring-[3px] has-[:focus-visible]:ring-ring/50',
            dragging ? 'border-green bg-green-tint' : 'border-rule-strong hover:border-ink-3',
            disabled && 'pointer-events-none opacity-50',
          )}
        >
          <input
            id={inputId}
            type="file"
            className="sr-only"
            accept={rule.accept.join(',')}
            disabled={disabled}
            aria-describedby={`${inputId}-hint${error ? ` ${inputId}-error` : ''}`}
            onChange={(event) => {
              const file = event.target.files?.[0];
              event.target.value = '';
              if (file) void upload(file);
            }}
          />
          <UploadIcon aria-hidden="true" className="size-4 text-green" />
          <span className="font-medium text-ink-1">{label}</span>
          <span id={`${inputId}-hint`} className="inline-flex items-center gap-1 text-ink-3">
            <Icon aria-hidden="true" className="size-3.5" />
            {t('hint', { types: t(`types.${rule.kind}`), max })}
          </span>
        </label>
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

/** One attached document: name, size, review state and, unless accepted, a remove button. */
export function DocumentRow({ document }: { document: ApplicationDocument }) {
  const t = useTranslations('application.documents');
  const locale = useLocale();
  const { app, setApp } = useWizard();
  const problem = useProblemMessage();
  const [pending, startTransition] = useTransition();
  const name = document.file.originalName ?? t(`type.${document.type}`);

  const remove = () =>
    startTransition(async () => {
      const result = await removeDocumentAction({ id: app.id, itemId: document.id });
      if (!result.ok) {
        toast.error(problem(result.error));
        return;
      }
      setApp(result.data);
      toast.success(t('removed', { name }));
    });

  return (
    <li
      className={cn(
        'flex flex-wrap items-center gap-sm rounded-lg border px-md py-sm',
        document.status === 'REJECTED' ? 'border-danger/40 bg-danger/5' : 'border-rule bg-paper',
      )}
    >
      <div className="min-w-0 flex-1">
        <p className="truncate text-body-sm font-medium text-ink-1">{name}</p>
        <p className="text-body-sm text-ink-3">
          <span className="tabular">{formatBytes(document.file.sizeBytes, locale)}</span>
          <span aria-hidden="true"> · </span>
          <span
            className={cn(
              document.status === 'ACCEPTED' && 'text-ok',
              document.status === 'REJECTED' && 'text-danger',
            )}
          >
            {t(`status.${document.status}`)}
          </span>
        </p>
        {document.reviewNote && (
          <p className="mt-1 text-body-sm text-ink-2">
            {t('reviewNote', { note: document.reviewNote })}
          </p>
        )}
      </div>
      {document.status !== 'ACCEPTED' && (
        <Button
          type="button"
          variant="ghost"
          size="icon"
          onClick={remove}
          disabled={pending}
          aria-label={t('remove', { name })}
        >
          <Trash2Icon aria-hidden="true" />
        </Button>
      )}
    </li>
  );
}
