'use client';

import { ExternalLinkIcon, FileTextIcon } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useState } from 'react';

/**
 * Shows the payment proof inline when it is an image; PDFs and anything the
 * browser cannot draw fall back to a link. The URL expires after 5 minutes.
 */
export function ProofViewer({ url }: { url: string }) {
  const t = useTranslations('adminOps.payments');
  const [failed, setFailed] = useState(false);
  return (
    <div className="space-y-sm">
      {failed ? (
        <div className="flex min-h-40 flex-col items-center justify-center gap-sm rounded-xl border border-dashed border-rule-strong bg-paper-sunken p-lg text-center text-body-sm text-ink-3">
          <FileTextIcon aria-hidden="true" className="size-8 text-ink-4" />
          {t('proofNoPreview')}
        </div>
      ) : (
        <a
          href={url}
          target="_blank"
          rel="noreferrer noopener"
          className="block overflow-hidden rounded-xl border border-rule bg-paper-sunken focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none"
        >
          {/* A presigned object-storage URL: next/image cannot optimise or cache it. */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={url}
            alt={t('proofAlt')}
            onError={() => setFailed(true)}
            className="mx-auto max-h-[32rem] w-auto object-contain"
          />
        </a>
      )}
      <div className="flex flex-wrap items-center justify-between gap-sm text-body-sm">
        <a
          href={url}
          target="_blank"
          rel="noreferrer noopener"
          className="inline-flex min-h-11 items-center gap-1.5 font-medium text-green underline-offset-4 hover:underline"
        >
          <ExternalLinkIcon aria-hidden="true" className="size-4" />
          {t('proofOpen')}
        </a>
        <span className="text-ink-3">{t('proofExpires')}</span>
      </div>
    </div>
  );
}
