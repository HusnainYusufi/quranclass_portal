import { CalendarClockIcon, ExternalLinkIcon, MapPinIcon, VideoIcon } from 'lucide-react';
import { getFormatter, getTranslations } from 'next-intl/server';
import { ButtonLink } from '@/components/ui/button-link';
import type { Application } from '@/lib/api/types';
import { cn } from '@/lib/utils';
import { ReapplyButton } from './reapply-button';

const STAGES = ['submitted', 'review', 'interview', 'decision'] as const;
type Stage = (typeof STAGES)[number];

/** Index of the stage in progress; stages before it are done. */
function currentStage(app: Application): number {
  switch (app.status) {
    case 'SUBMITTED':
    case 'UNDER_REVIEW':
    case 'DOCUMENTS_REQUIRED':
      return 1;
    case 'INTERVIEW_SCHEDULED':
      return 2;
    case 'INTERVIEW_COMPLETED':
      return 3;
    default:
      return STAGES.length;
  }
}

/** After submission: where the application stands and what happens next (PRD §6). */
export async function StatusTracker({ app, timeZone }: { app: Application; timeZone: string }) {
  const t = await getTranslations('application.status');
  const tDocs = await getTranslations('application.documents');
  const format = await getFormatter();
  const current = currentStage(app);
  const rejected = app.status === 'REJECTED';
  const date = (iso: string) =>
    format.dateTime(new Date(iso), { dateStyle: 'long', timeStyle: 'short', timeZone });

  const stageNote: Record<Stage, string> = {
    submitted: app.submittedAt ? t('submittedOn', { date: date(app.submittedAt) }) : '',
    review: t('reviewNote'),
    interview: t('interviewNote'),
    decision: rejected ? t('rejectedNote') : t('decisionNote'),
  };

  return (
    <div className="grid gap-lg lg:grid-cols-[minmax(0,1fr)_20rem]">
      <div className="space-y-lg">
        <StatusCard app={app} timeZone={timeZone} date={date} />
        <section
          aria-labelledby="status-timeline"
          className="rounded-2xl border border-rule bg-paper-raised p-lg"
        >
          <h2 id="status-timeline" className="mb-md text-body font-medium text-ink-1">
            {t('timeline')}
          </h2>
          <ol className="relative space-y-lg">
            {STAGES.map((stage, index) => {
              const done = index < current;
              const active = index === current;
              const failed = rejected && stage === 'decision';
              return (
                <li
                  key={stage}
                  aria-current={active ? 'step' : undefined}
                  className="relative flex gap-md ps-0"
                >
                  {index < STAGES.length - 1 && (
                    <span
                      aria-hidden="true"
                      className={cn(
                        'absolute start-[0.6875rem] top-7 -bottom-6 w-px',
                        done ? 'bg-green' : 'bg-rule-strong',
                      )}
                    />
                  )}
                  <span
                    aria-hidden="true"
                    className={cn(
                      'relative z-10 mt-0.5 grid size-6 shrink-0 place-items-center rounded-full',
                      failed
                        ? 'bg-danger'
                        : done
                          ? 'bg-green'
                          : active
                            ? 'bg-gold ring-4 ring-gold-tint'
                            : 'border border-rule-strong bg-paper-raised',
                    )}
                  >
                    <span className="block size-1.5 rotate-45 bg-paper-raised" />
                  </span>
                  <div className="space-y-0.5">
                    <p
                      className={cn(
                        'text-body font-medium',
                        done || active ? 'text-ink-1' : 'text-ink-3',
                      )}
                    >
                      {t(`stage.${stage}`)}
                      <span className="sr-only">
                        {' '}
                        (
                        {failed
                          ? t('stageRejected')
                          : done
                            ? t('stageDone')
                            : active
                              ? t('stageNow')
                              : t('stageLater')}
                        )
                      </span>
                    </p>
                    <p className="text-body-sm text-ink-3">{stageNote[stage]}</p>
                  </div>
                </li>
              );
            })}
          </ol>
        </section>
      </div>
      <aside
        aria-labelledby="status-sent"
        className="h-fit rounded-2xl border border-rule bg-paper-raised p-lg"
      >
        <h2 id="status-sent" className="mb-sm text-body font-medium text-ink-1">
          {t('whatYouSent')}
        </h2>
        <dl className="space-y-sm text-body-sm">
          <div className="flex justify-between gap-sm">
            <dt className="text-ink-3">{t('sentDocuments')}</dt>
            <dd className="tabular text-ink-1">{app.documents.length}</dd>
          </div>
          <div className="flex justify-between gap-sm">
            <dt className="text-ink-3">{t('sentQualifications')}</dt>
            <dd className="tabular text-ink-1">{app.qualifications.length}</dd>
          </div>
          <div className="flex justify-between gap-sm">
            <dt className="text-ink-3">{t('sentReferences')}</dt>
            <dd className="tabular text-ink-1">{app.references.length}</dd>
          </div>
        </dl>
        {app.documents.length > 0 && (
          <ul className="mt-md space-y-1 border-t border-rule pt-md text-body-sm">
            {app.documents.map((document) => (
              <li key={document.id} className="flex justify-between gap-sm">
                <span className="truncate text-ink-2">{tDocs(`type.${document.type}`)}</span>
                <span
                  className={cn(
                    'shrink-0',
                    document.status === 'ACCEPTED' && 'text-ok',
                    document.status === 'REJECTED' && 'text-danger',
                    document.status === 'PENDING' && 'text-ink-3',
                  )}
                >
                  {tDocs(`status.${document.status}`)}
                </span>
              </li>
            ))}
          </ul>
        )}
      </aside>
    </div>
  );
}

async function StatusCard({
  app,
  timeZone,
  date,
}: {
  app: Application;
  timeZone: string;
  date: (iso: string) => string;
}) {
  const t = await getTranslations('application.status');
  const tMode = await getTranslations('enums.interviewMode');
  const tRoom = await getTranslations('lifecycle.room');

  if (app.status === 'INTERVIEW_SCHEDULED' && app.interview) {
    const interview = app.interview;
    const ModeIcon = interview.mode === 'IN_PERSON' ? MapPinIcon : VideoIcon;
    return (
      <section
        aria-labelledby="status-card"
        className="relative overflow-hidden rounded-2xl bg-green p-lg text-on-green"
      >
        <p className="label-caps text-gold">{t('interviewEyebrow')}</p>
        <h2 id="status-card" className="mt-xs headline text-h2">
          {t('interviewTitle')}
        </h2>
        <dl className="mt-md grid gap-sm text-body sm:grid-cols-2">
          <div className="flex gap-sm">
            <CalendarClockIcon aria-hidden="true" className="mt-0.5 size-5 shrink-0 text-gold" />
            <div>
              <dt className="sr-only">{t('when')}</dt>
              <dd>{date(interview.scheduledAt)}</dd>
              <dd className="text-body-sm text-on-green/75">
                {t('duration', { minutes: interview.durationMinutes })}
              </dd>
            </div>
          </div>
          <div className="flex gap-sm">
            <ModeIcon aria-hidden="true" className="mt-0.5 size-5 shrink-0 text-gold" />
            <div>
              <dt className="sr-only">{t('where')}</dt>
              <dd>{tMode(interview.mode)}</dd>
              <dd className="text-body-sm text-on-green/75">{t(`modeNote.${interview.mode}`)}</dd>
            </div>
          </div>
        </dl>
        {interview.mode === 'EXTERNAL_LINK' && interview.meetingUrl && (
          <a
            href={interview.meetingUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-lg inline-flex min-h-11 items-center gap-sm rounded-full bg-gold px-lg font-medium text-ink-1 transition-colors hover:bg-gold/90 focus-visible:ring-[3px] focus-visible:ring-gold/50 focus-visible:outline-none"
          >
            {t('joinInterview')}
            <ExternalLinkIcon aria-hidden="true" className="size-4" />
            <span className="sr-only">{t('opensNewTab')}</span>
          </a>
        )}
        {interview.mode === 'IN_PERSON' && interview.location && (
          <p dir="auto" className="mt-md flex gap-sm text-body">
            <MapPinIcon aria-hidden="true" className="mt-0.5 size-5 shrink-0 text-gold" />
            <span>
              <span className="sr-only">{tRoom('location')} </span>
              {interview.location}
            </span>
          </p>
        )}
        {interview.mode === 'IN_PLATFORM' && (
          <ButtonLink
            href={`/app/interviews/${interview.id}`}
            className="mt-lg bg-gold text-ink-1 hover:bg-gold/90"
          >
            <VideoIcon aria-hidden="true" />
            {tRoom('openRoom')}
          </ButtonLink>
        )}
        <p className="mt-md text-body-sm text-on-green/75">{t('timeZoneNote', { timeZone })}</p>
      </section>
    );
  }

  if (app.status === 'REJECTED') {
    return (
      <section
        aria-labelledby="status-card"
        className="rounded-2xl border border-rule bg-paper-raised p-lg"
      >
        <p className="label-caps text-danger">{t('rejectedEyebrow')}</p>
        <h2 id="status-card" className="mt-xs headline text-h2">
          {t('rejectedTitle')}
        </h2>
        {app.decisionReason && (
          <blockquote
            dir="auto"
            className="mt-md border-s-2 border-gold ps-md text-body text-ink-2"
          >
            {app.decisionReason}
          </blockquote>
        )}
        <p className="mt-md text-body-sm text-ink-3">{t('rejectedBody')}</p>
        <div className="mt-md">
          <ReapplyButton displayName={app.displayName} gender={app.gender} timeZone={timeZone} />
        </div>
      </section>
    );
  }

  if (app.status === 'APPROVED') {
    return (
      <section aria-labelledby="status-card" className="rounded-2xl bg-green p-lg text-on-green">
        <p className="label-caps text-gold">{t('approvedEyebrow')}</p>
        <h2 id="status-card" className="mt-xs headline text-h2">
          {t('approvedTitle')}
        </h2>
        <p className="mt-sm text-body text-on-green/80">{t('approvedBody')}</p>
        <ButtonLink href="/app/ustad/profile" className="mt-md bg-gold text-ink-1 hover:bg-gold/90">
          {t('approvedAction')}
        </ButtonLink>
      </section>
    );
  }

  const key =
    app.status === 'INTERVIEW_COMPLETED'
      ? 'completed'
      : app.status === 'UNDER_REVIEW'
        ? 'review'
        : 'submitted';
  return (
    <section
      aria-labelledby="status-card"
      className="rounded-2xl border border-rule bg-paper-raised p-lg"
    >
      <p className="label-caps text-gold-ink">{t(`${key}.eyebrow`)}</p>
      <h2 id="status-card" className="mt-xs headline text-h2">
        {t(`${key}.title`)}
      </h2>
      <p className="mt-sm max-w-[60ch] text-body text-ink-2">{t(`${key}.body`)}</p>
    </section>
  );
}
