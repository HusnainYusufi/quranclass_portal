'use client';

import { ImageUpIcon, Trash2Icon, UserIcon } from 'lucide-react';
import { useId, useRef, useState, useTransition, type ChangeEvent } from 'react';
import { toast } from 'sonner';
import {
  createAvatarUploadAction,
  setAvatarAction,
} from '@/app/[locale]/app/(account)/settings/avatar-actions';
import { putFile } from '@/components/application/upload';
import { useProblemMessage } from '@/components/forms/use-problem-message';
import { Button } from '@/components/ui/button';

const TYPES = ['image/jpeg', 'image/png', 'image/webp'] as const;
const MAX_BYTES = 5 * 1024 * 1024;

export interface AvatarLabels {
  title: string;
  hint: string;
  upload: string;
  change: string;
  remove: string;
  uploading: string;
  saved: string;
  removed: string;
  tooLarge: string;
  wrongType: string;
  failed: string;
  alt: string;
}

function isAllowed(type: string): type is (typeof TYPES)[number] {
  return (TYPES as readonly string[]).includes(type);
}

/**
 * Profile photo (PATCH /me avatarFileId): the file goes straight to storage
 * with a presigned link, the API checks it, then it becomes the photo.
 */
export function AvatarForm({
  avatarUrl,
  labels,
}: {
  avatarUrl: string | null;
  labels: AvatarLabels;
}) {
  const problem = useProblemMessage();
  const inputId = useId();
  const input = useRef<HTMLInputElement>(null);
  const [preview, setPreview] = useState<string | null>(avatarUrl);
  const [progress, setProgress] = useState<number | null>(null);
  const [error, setError] = useState<string>();
  const [pending, startTransition] = useTransition();
  const busy = pending || progress !== null;

  const choose = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    if (!isAllowed(file.type)) {
      setError(labels.wrongType);
      return;
    }
    if (file.size > MAX_BYTES) {
      setError(labels.tooLarge);
      return;
    }
    setError(undefined);
    startTransition(async () => {
      const ticket = await createAvatarUploadAction({
        contentType: file.type,
        sizeBytes: file.size,
        fileName: file.name.slice(0, 200),
      });
      if (!ticket.ok) {
        setError(problem(ticket.error));
        return;
      }
      try {
        setProgress(0);
        await putFile(ticket.data, file, setProgress);
      } catch {
        setProgress(null);
        setError(labels.failed);
        return;
      }
      const saved = await setAvatarAction({ fileId: ticket.data.fileId });
      setProgress(null);
      if (!saved.ok) {
        setError(problem(saved.error));
        return;
      }
      setPreview(URL.createObjectURL(file));
      toast.success(labels.saved);
    });
  };

  const remove = () =>
    startTransition(async () => {
      const result = await setAvatarAction({ fileId: null });
      if (!result.ok) {
        setError(problem(result.error));
        return;
      }
      setPreview(null);
      toast.success(labels.removed);
    });

  return (
    <div className="mb-md flex flex-wrap items-center gap-md">
      <div className="flex size-20 shrink-0 items-center justify-center overflow-hidden rounded-full border border-rule bg-paper-sunken">
        {preview ? (
          // eslint-disable-next-line @next/next/no-img-element -- short-lived presigned or blob URL
          <img src={preview} alt={labels.alt} className="size-full object-cover" />
        ) : (
          <UserIcon aria-hidden="true" className="size-8 text-ink-3" />
        )}
      </div>
      <div className="min-w-0 space-y-xs">
        <p className="text-body font-medium text-ink-1">{labels.title}</p>
        <p id={`${inputId}-hint`} className="text-body-sm text-ink-3">
          {progress !== null ? `${labels.uploading} ${Math.round(progress * 100)}%` : labels.hint}
        </p>
        <div className="flex flex-wrap gap-xs">
          <input
            ref={input}
            id={inputId}
            type="file"
            accept={TYPES.join(',')}
            className="sr-only"
            aria-describedby={`${inputId}-hint`}
            onChange={choose}
            disabled={busy}
          />
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={busy}
            onClick={() => input.current?.click()}
          >
            <ImageUpIcon aria-hidden="true" />
            {preview ? labels.change : labels.upload}
          </Button>
          {preview && (
            <Button type="button" variant="ghost" size="sm" disabled={busy} onClick={remove}>
              <Trash2Icon aria-hidden="true" />
              {labels.remove}
            </Button>
          )}
        </div>
        {error && (
          <p role="alert" className="text-body-sm text-danger">
            {error}
          </p>
        )}
      </div>
    </div>
  );
}
