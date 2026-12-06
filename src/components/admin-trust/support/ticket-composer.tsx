'use client';

import { LockIcon, PaperclipIcon, SendIcon, XIcon } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { useId, useRef, useState, useTransition, type FormEvent } from 'react';
import { toast } from 'sonner';
import {
  createAttachmentUploadAction,
  postMessageAction,
} from '@/app/[locale]/admin/support/actions';
import { putFile } from '@/components/application/upload';
import { useProblemMessage } from '@/components/forms/use-problem-message';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import {
  ATTACHMENT_MAX_BYTES,
  ATTACHMENT_TYPES,
  ATTACHMENTS_PER_MESSAGE,
  type AttachmentType,
} from '@/lib/api/admin-support-shared';
import { formatBytes } from '@/lib/format';
import { cn } from '@/lib/utils';

type Mode = 'reply' | 'note';

interface Pending {
  key: string;
  file: File;
  progress: number;
}

function isAttachmentType(type: string): type is AttachmentType {
  return (ATTACHMENT_TYPES as readonly string[]).includes(type);
}

/**
 * Reply to the requester or leave an internal note. The two modes look
 * different on purpose: a note is gold and locked, a reply is green, so staff
 * never send a private note to a family by mistake.
 */
export function TicketComposer({ ticketId, closed }: { ticketId: string; closed: boolean }) {
  const t = useTranslations('adminTrust.support');
  const locale = useLocale();
  const problem = useProblemMessage();
  const fieldId = useId();
  const fileInput = useRef<HTMLInputElement>(null);
  const [mode, setMode] = useState<Mode>('reply');
  const [body, setBody] = useState('');
  const [files, setFiles] = useState<Pending[]>([]);
  const [waitOnRequester, setWaitOnRequester] = useState(true);
  const [error, setError] = useState<string>();
  const [pending, startTransition] = useTransition();

  const addFiles = (list: FileList | null) => {
    if (!list) return;
    const next = [...files];
    for (const file of Array.from(list)) {
      if (next.length >= ATTACHMENTS_PER_MESSAGE) {
        setError(t('tooManyFiles', { max: ATTACHMENTS_PER_MESSAGE }));
        break;
      }
      if (!isAttachmentType(file.type)) {
        setError(t('fileType'));
        continue;
      }
      if (file.size > ATTACHMENT_MAX_BYTES) {
        setError(t('fileSize'));
        continue;
      }
      next.push({ key: `${file.name}-${file.size}-${file.lastModified}`, file, progress: 0 });
    }
    setFiles(next);
    if (fileInput.current) fileInput.current.value = '';
  };

  const onSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!body.trim()) {
      setError(t('bodyRequired'));
      return;
    }
    setError(undefined);
    startTransition(async () => {
      const attachmentIds: string[] = [];
      for (const item of files) {
        const contentType = item.file.type;
        if (!isAttachmentType(contentType)) continue;
        const ticket = await createAttachmentUploadAction({
          contentType,
          sizeBytes: item.file.size,
          fileName: item.file.name.slice(0, 200),
        });
        if (!ticket.ok) {
          setError(problem(ticket.error));
          return;
        }
        try {
          await putFile(ticket.data, item.file, (fraction) =>
            setFiles((current) =>
              current.map((f) => (f.key === item.key ? { ...f, progress: fraction } : f)),
            ),
          );
        } catch {
          setError(t('uploadFailed'));
          return;
        }
        attachmentIds.push(ticket.data.fileId);
      }
      const result = await postMessageAction({
        id: ticketId,
        body: body.trim(),
        internal: mode === 'note',
        attachmentIds,
        ...(mode === 'reply' && waitOnRequester ? { thenStatus: 'WAITING_ON_REQUESTER' } : {}),
      });
      if (!result.ok) {
        setError(problem(result.error));
        return;
      }
      toast.success(mode === 'note' ? t('noteSaved') : t('replySent'));
      setBody('');
      setFiles([]);
    });
  };

  if (closed) {
    return (
      <p className="rounded-lg bg-paper-sunken p-md text-body-sm text-ink-3">{t('closedHint')}</p>
    );
  }

  const note = mode === 'note';

  return (
    <form
      onSubmit={onSubmit}
      noValidate
      className={cn(
        'space-y-sm rounded-xl border-2 p-md transition-colors duration-[250ms]',
        note ? 'border-dashed border-gold bg-gold-tint/40' : 'border-green/40 bg-paper-raised',
      )}
    >
      <div
        role="radiogroup"
        aria-label={t('composeMode')}
        className="inline-flex rounded-full bg-paper-sunken p-1"
      >
        {(['reply', 'note'] as const).map((value) => (
          <button
            key={value}
            type="button"
            role="radio"
            aria-checked={mode === value}
            onClick={() => setMode(value)}
            className={cn(
              'inline-flex min-h-9 items-center gap-1.5 rounded-full px-4 text-body-sm transition-colors duration-[250ms]',
              mode === value
                ? value === 'note'
                  ? 'bg-gold text-ink-1'
                  : 'bg-green text-on-green'
                : 'text-ink-2 hover:text-ink-1',
            )}
          >
            {value === 'note' && <LockIcon aria-hidden="true" className="size-3.5" />}
            {t(value === 'note' ? 'modeNote' : 'modeReply')}
          </button>
        ))}
      </div>
      <p className="text-body-sm text-ink-3">{t(note ? 'noteHint' : 'replyHint')}</p>
      <Label htmlFor={fieldId} className="sr-only">
        {t(note ? 'modeNote' : 'modeReply')}
      </Label>
      <Textarea
        id={fieldId}
        dir="auto"
        rows={5}
        maxLength={5000}
        value={body}
        onChange={(event) => {
          setBody(event.target.value);
          setError(undefined);
        }}
        placeholder={t(note ? 'notePlaceholder' : 'replyPlaceholder')}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? `${fieldId}-error` : undefined}
        className="bg-paper-raised"
      />
      {files.length > 0 && (
        <ul className="flex flex-wrap gap-xs">
          {files.map((item) => (
            <li
              key={item.key}
              className="relative inline-flex min-h-9 max-w-full items-center gap-1.5 overflow-hidden rounded-md border border-rule bg-paper-raised ps-2.5 pe-1 text-body-sm"
            >
              <span
                aria-hidden="true"
                className="absolute inset-y-0 start-0 bg-green-tint transition-[width]"
                style={{ width: `${Math.round(item.progress * 100)}%` }}
              />
              <span dir="auto" className="relative truncate">
                {item.file.name}
              </span>
              <span className="relative text-ink-3">{formatBytes(item.file.size, locale)}</span>
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                className="relative size-7"
                disabled={pending}
                onClick={() => setFiles((current) => current.filter((f) => f.key !== item.key))}
                aria-label={t('removeFile', { name: item.file.name })}
              >
                <XIcon />
              </Button>
            </li>
          ))}
        </ul>
      )}
      {error && (
        <p id={`${fieldId}-error`} role="alert" className="text-body-sm text-danger">
          {error}
        </p>
      )}
      <div className="flex flex-wrap items-center justify-between gap-sm">
        <div className="flex flex-wrap items-center gap-md">
          <input
            ref={fileInput}
            type="file"
            multiple
            accept={ATTACHMENT_TYPES.join(',')}
            className="sr-only"
            id={`${fieldId}-files`}
            onChange={(event) => addFiles(event.target.files)}
          />
          <Button
            type="button"
            variant="ghost"
            size="sm"
            disabled={pending || files.length >= ATTACHMENTS_PER_MESSAGE}
            onClick={() => fileInput.current?.click()}
          >
            <PaperclipIcon aria-hidden="true" />
            {t('attach')}
          </Button>
          {!note && (
            <label className="inline-flex min-h-9 cursor-pointer items-center gap-sm text-body-sm text-ink-2">
              <Checkbox
                checked={waitOnRequester}
                onCheckedChange={(value) => setWaitOnRequester(value === true)}
              />
              {t('thenWaiting')}
            </label>
          )}
        </div>
        <Button type="submit" disabled={pending} variant={note ? 'outline' : 'default'}>
          {note ? (
            <LockIcon aria-hidden="true" />
          ) : (
            <SendIcon aria-hidden="true" className="rtl:-scale-x-100" />
          )}
          {pending ? t('sending') : t(note ? 'saveNote' : 'sendReply')}
        </Button>
      </div>
    </form>
  );
}
