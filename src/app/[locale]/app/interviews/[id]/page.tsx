import type { Metadata } from 'next';
import { CalendarClockIcon, ExternalLinkIcon, MapPinIcon, UserRoundIcon } from 'lucide-react';
import { getFormatter, getTranslations } from 'next-intl/server';
import { notFound, unstable_rethrow } from 'next/navigation';
import { Suspense } from 'react';
import { InterviewRoom } from '@/components/interview-room/interview-room';
import { ButtonLink } from '@/components/ui/button-link';
import { Notice } from '@/components/ui/notice';
import { Skeleton } from '@/components/ui/skeleton';
import { isNotFound } from '@/lib/api/errors';
import { getInterviewRoom } from '@/lib/api/ustad-lifecycle';
import type { InterviewRoom as InterviewRoomView } from '@/lib/api/ustad-lifecycle-shared';
import { requireViewer } from '@/lib/auth/viewer';

type Params = Promise<{ id: string }>;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('lifecycle.room');
  return { title: t('metaTitle'), robots: { index: false } };
}

async function load(id: string): Promise<InterviewRoomView> {
  try {
    return await getInterviewRoom(id);
  } catch (error) {
    unstable_rethrow(error);
    if (isNotFound(error)) notFound();
    throw error;
  }
}

/**
 * The interview page for the applicant, the interviewer and approving staff
 * (PRD §6). In-platform interviews open the room here; the others show where
 * and how to meet.
 */
async function Room({ params }: { params: Params }) {
  const viewer = await requireViewer();
  const { id } = await params;
  if (!UUID.test(id)) notFound();
  const room = await load(id);
  const t = await getTranslations('lifecycle.room');
  const tMode = await getTranslations('enums.interviewMode');
  const tStatus = await getTranslations('enums.interviewStatus');
  const format = await getFormatter();
  const timeZone = viewer.me.timezone;
  const applicant = room.role === 'APPLICANT';
  const counterpart = applicant
    ? (room.interviewerName ?? t('ourInterviewer'))
    : room.applicantName;

  return (
    <>
      <header className="mb-lg space-y-xs">
        <p className="label-caps text-gold-ink">{t('eyebrow')}</p>
        <h1 className="headline text-h2" dir="auto">
          {applicant ? t('titleApplicant') : t('titleStaff', { name: room.applicantName })}
        </h1>
        <dl className="flex flex-wrap gap-x-lg gap-y-xs text-body-sm text-ink-2">
          <div className="flex items-center gap-xs">
            <dt>
              <CalendarClockIcon aria-label={t('when')} className="size-4 text-ink-3" />
            </dt>
            <dd>
              {format.dateTime(new Date(room.scheduledAt), {
                dateStyle: 'full',
                timeStyle: 'short',
                timeZone,
              })}
              {' · '}
              {t('minutes', { minutes: room.durationMinutes })}
            </dd>
          </div>
          <div className="flex items-center gap-xs">
            <dt>
              <UserRoundIcon aria-label={t('with')} className="size-4 text-ink-3" />
            </dt>
            <dd dir="auto">{counterpart}</dd>
          </div>
        </dl>
      </header>

      {room.status !== 'SCHEDULED' ? (
        <Notice title={t('notScheduledTitle')}>
          <p>{t('notScheduledBody', { status: tStatus(room.status) })}</p>
        </Notice>
      ) : room.mode === 'IN_PLATFORM' ? (
        <InterviewRoom room={room} timeZone={timeZone} />
      ) : (
        <Notice
          title={tMode(room.mode)}
          actions={
            room.mode === 'EXTERNAL_LINK' && room.meetingUrl ? (
              <a
                href={room.meetingUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-11 items-center gap-sm rounded-full bg-primary px-5 text-body-sm text-primary-foreground"
              >
                {t('openLink')}
                <ExternalLinkIcon aria-hidden="true" className="size-4" />
              </a>
            ) : undefined
          }
        >
          {room.mode === 'IN_PERSON' && room.location ? (
            <p dir="auto" className="flex gap-xs">
              <MapPinIcon aria-hidden="true" className="mt-1 size-4 shrink-0 text-ink-3" />
              {room.location}
            </p>
          ) : (
            <p>{t('externalBody')}</p>
          )}
        </Notice>
      )}

      <div className="mt-lg">
        <ButtonLink href={applicant ? '/app/application' : '/admin/interviews'} variant="link">
          {applicant ? t('backApplicant') : t('backStaff')}
        </ButtonLink>
      </div>
    </>
  );
}

export default function InterviewRoomPage({ params }: { params: Params }) {
  return (
    <Suspense fallback={<Skeleton className="h-96 w-full rounded-2xl" />}>
      <Room params={params} />
    </Suspense>
  );
}
