import type { Metadata } from 'next';
import { ArrowLeftIcon } from 'lucide-react';
import { NextIntlClientProvider } from 'next-intl';
import { getMessages, getTranslations } from 'next-intl/server';
import { notFound, unstable_rethrow } from 'next/navigation';
import { Suspense } from 'react';
import { Forbidden } from '@/components/admin/forbidden';
import { ObserveClass, type ObservedClass } from '@/components/classroom/observer';
import { ButtonLink } from '@/components/ui/button-link';
import { Notice } from '@/components/ui/notice';
import { Skeleton } from '@/components/ui/skeleton';
import { getAdminClass, getLiveBoard } from '@/lib/api/classes';
import { requireArea } from '@/lib/auth/viewer';

type Params = Promise<{ id: string }>;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** What the observer's Client Components translate (the root list is not ours to change). */
const NAMESPACES = [
  'common',
  'errors',
  'problems',
  'enums',
  'classroom',
  'classEnums',
  'observe',
] as const;

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('observe');
  return { title: t('title'), robots: { index: false } };
}

async function optional<T>(work: () => Promise<T>): Promise<T | null> {
  try {
    return await work();
  } catch (error) {
    unstable_rethrow(error);
    return null;
  }
}

async function Observe({ params }: { params: Params }) {
  const { id } = await params;
  if (!UUID.test(id)) notFound();
  const viewer = await requireArea('admin');
  const t = await getTranslations('observe');
  if (!viewer.can('classes.monitor')) return <Forbidden title={t('title')} />;
  const tStatus = await getTranslations('classEnums.status');

  // Today's board has everything the panel shows; staff who manage bookings
  // can also open a class that is not on it.
  const board = await optional(() => getLiveBoard());
  const item = board?.items.find((entry) => entry.id === id);
  let info: ObservedClass | null = null;
  if (item) {
    info = {
      id,
      startsAt: item.startsAt,
      endsAt: item.endsAt,
      teacherName: item.teacher.displayName,
      studentName: item.student.fullName,
      statusLabel: tStatus(item.status),
    };
  } else if (viewer.can('bookings.manage')) {
    const session = await optional(() => getAdminClass(id));
    if (session) {
      info = {
        id,
        startsAt: session.startsAt,
        endsAt: session.endsAt,
        teacherName: session.teacher.displayName,
        studentName: session.student.fullName,
        statusLabel: tStatus(session.status),
      };
    }
  }

  const messages = await getMessages();
  const picked = Object.fromEntries(NAMESPACES.map((ns) => [ns, messages[ns]]));

  return (
    <div
      data-theme="dark"
      className="-mx-md -my-lg min-h-[calc(100svh-4rem)] bg-paper px-md py-lg text-ink-1 sm:-mx-lg sm:px-lg lg:-mx-xl lg:-my-xl lg:min-h-svh lg:px-xl lg:py-xl"
    >
      <header className="mb-lg space-y-sm">
        <ButtonLink href="/admin/monitoring" variant="ghost" size="sm" className="-ms-3">
          <ArrowLeftIcon aria-hidden="true" className="rtl:rotate-180" />
          {t('backToBoard')}
        </ButtonLink>
        <p className="label-caps text-gold">{t('eyebrow')}</p>
        <h1 className="headline text-h2">
          {info ? t('heading', { ustad: info.teacherName, student: info.studentName }) : t('title')}
        </h1>
      </header>
      {info ? (
        <NextIntlClientProvider messages={picked}>
          <ObserveClass info={info} canTerminate={viewer.can('classes.terminate')} />
        </NextIntlClientProvider>
      ) : (
        <Notice title={t('missingTitle')}>
          <p>{t('missingBody')}</p>
        </Notice>
      )}
    </div>
  );
}

export default function ObservePage({ params }: { params: Params }) {
  return (
    <Suspense
      fallback={
        <div className="space-y-md">
          <Skeleton className="h-10 w-72" />
          <Skeleton className="h-64 w-full" />
        </div>
      }
    >
      <Observe params={params} />
    </Suspense>
  );
}
