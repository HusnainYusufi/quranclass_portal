import type { Metadata } from 'next';
import { ListIcon } from 'lucide-react';
import { getTranslations } from 'next-intl/server';
import { Suspense } from 'react';
import { Forbidden } from '@/components/admin/forbidden';
import { TrustIntl } from '@/components/admin-trust/intl';
import { LiveBoardView } from '@/components/admin-trust/monitoring/live-board';
import { ButtonLink } from '@/components/ui/button-link';
import { Skeleton } from '@/components/ui/skeleton';
import { getLiveBoard, type LiveBoard } from '@/lib/api/admin-classes';
import { requireArea } from '@/lib/auth/viewer';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('admin');
  return { title: t('monitoring') };
}

/**
 * Live monitoring board (PRD §12). Always dark, for long sessions watching
 * many classes. Observation is listen-only, logged, and needs a reason.
 */
async function Board() {
  const viewer = await requireArea('admin');
  const t = await getTranslations('admin');
  if (!viewer.can('classes.monitor')) return <Forbidden title={t('monitoring')} />;
  const tBoard = await getTranslations('adminTrust.board');
  // A failed first load still renders the board; it retries on its own.
  const initial: LiveBoard | null = await getLiveBoard().catch(() => null);

  return (
    <div
      data-theme="dark"
      className="-mx-md -my-lg min-h-[calc(100svh-4rem)] bg-paper px-md py-lg text-ink-1 sm:-mx-lg sm:px-lg lg:-mx-xl lg:-my-xl lg:min-h-svh lg:px-xl lg:py-xl"
    >
      <header className="mb-lg flex flex-wrap items-end justify-between gap-md">
        <div className="space-y-xs">
          <p className="label-caps text-gold">{t('monitoringEyebrow')}</p>
          <h1 className="headline text-h2">{t('monitoringTitle')}</h1>
        </div>
        {viewer.can('bookings.manage') && (
          <ButtonLink href="/admin/monitoring/sessions" variant="outline">
            <ListIcon aria-hidden="true" />
            {tBoard('allSessions')}
          </ButtonLink>
        )}
      </header>
      <TrustIntl sections={['board']}>
        <LiveBoardView
          initial={initial}
          timeZone={viewer.me.timezone}
          canTerminate={viewer.can('classes.terminate')}
          canOpenSessions={viewer.can('bookings.manage')}
        />
      </TrustIntl>
      <p className="mt-lg max-w-[64ch] text-body-sm text-ink-3">{t('monitoringBody')}</p>
    </div>
  );
}

export default function MonitoringPage() {
  return (
    <Suspense
      fallback={
        <div
          data-theme="dark"
          className="-mx-md -my-lg min-h-[calc(100svh-4rem)] space-y-md bg-paper px-md py-lg sm:-mx-lg sm:px-lg lg:-mx-xl lg:-my-xl lg:min-h-svh lg:px-xl lg:py-xl"
        >
          <Skeleton className="h-16 w-72" />
          <div className="grid gap-md md:grid-cols-2 2xl:grid-cols-4">
            {[0, 1, 2, 3].map((i) => (
              <Skeleton key={i} className="h-72 rounded-xl" />
            ))}
          </div>
        </div>
      }
    >
      <Board />
    </Suspense>
  );
}
