import type { UploadTicket } from '@/lib/api/types';

export class UploadError extends Error {
  constructor(readonly reason: 'network' | 'rejected' | 'aborted') {
    super(`Upload ${reason}`);
    this.name = 'UploadError';
  }
}

/**
 * PUTs the file to the presigned storage URL with progress events. XHR, not
 * fetch, because fetch has no upload progress. The browser sets
 * Content-Length itself, which the signature covers.
 */
export function putFile(
  ticket: UploadTicket,
  file: File,
  onProgress: (fraction: number) => void,
  signal?: AbortSignal,
): Promise<void> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open(ticket.method, ticket.uploadUrl);
    for (const [name, value] of Object.entries(ticket.headers)) {
      if (name.toLowerCase() !== 'content-length') xhr.setRequestHeader(name, value);
    }
    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable) onProgress(event.loaded / event.total);
    };
    xhr.onload = () =>
      xhr.status >= 200 && xhr.status < 300 ? resolve() : reject(new UploadError('rejected'));
    xhr.onerror = () => reject(new UploadError('network'));
    xhr.onabort = () => reject(new UploadError('aborted'));
    signal?.addEventListener('abort', () => xhr.abort(), { once: true });
    xhr.send(file);
  });
}
