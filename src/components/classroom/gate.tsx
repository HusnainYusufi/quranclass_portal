'use client';

import { useTranslations } from 'next-intl';
import type { ReactNode } from 'react';
import { Girih } from '@/components/ornament/girih';
import { ButtonLink } from '@/components/ui/button-link';
import { clock, useNow } from './hooks';

export type GateKind =
  | 'too-early'
  | 'not-confirmed'
  | 'finished'
  | 'too-late'
  | 'cancelled'
  | 'left'
  | 'ended'
  | 'ended-by-ustad'
  | 'replaced'
  | 'removed'
  | 'unavailable';

interface GateProps {
  kind: GateKind;
  heading: string;
  summary: ReactNode;
  /** For `too-early`: when the room opens. */
  opensAt?: string;
  /** Where "back" goes: the area home. */
  homeHref: string;
  /** Extra actions, such as Rejoin or Record the assessment. */
  actions?: ReactNode;
  /** Shown beside the message, for example the lesson to prepare. */
  aside?: ReactNode;
}

/**
 * A calm full-page state for everything that is not the live room: the
 * countdown before it opens, a class not confirmed yet, a class that ended,
 * and what happens after leaving. One sentence, one way forward.
 */
export function Gate({ kind, heading, summary, opensAt, homeHref, actions, aside }: GateProps) {
  const t = useTranslations('classroom.gate');
  const now = useNow(1000);
  const secondsToOpen = opensAt ? (new Date(opensAt).getTime() - now) / 1000 : 0;

  return (
    <div className="relative min-h-dvh overflow-hidden bg-paper text-ink-1">
      <Girih className="pointer-events-none absolute inset-0 size-full [mask-image:radial-gradient(ellipse_at_top,black,transparent_70%)] text-gold opacity-[0.07]" />
      <main
        id="main"
        className="relative page-container grid min-h-dvh content-center gap-xl py-xl lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:items-center"
      >
        <section className="space-y-md" aria-labelledby="gate-title">
          <p className="label-caps text-gold-ink">{heading}</p>
          <h1 id="gate-title" className="headline text-h1">
            {t(`${kind}.title`)}
          </h1>
          {kind === 'too-early' && opensAt && (
            <p className="tabular text-display font-semibold text-green" role="timer">
              <span className="sr-only">{t('too-early.opensIn')} </span>
              {clock(secondsToOpen)}
            </p>
          )}
          <p className="max-w-[46ch] text-body-lg text-ink-2">{t(`${kind}.body`)}</p>
          <div className="text-body text-ink-2">{summary}</div>
          <div className="flex flex-wrap gap-sm pt-xs">
            {actions}
            <ButtonLink href={homeHref} variant="outline" size="lg">
              {t('back')}
            </ButtonLink>
          </div>
        </section>
        {aside && <div className="min-w-0">{aside}</div>}
      </main>
    </div>
  );
}
