import { getLocale } from 'next-intl/server';
import { Suspense } from 'react';
import { NavSkeleton } from '@/components/app/shell';
import { redirect } from '@/i18n/navigation';
import { homeFor, requireViewer } from '@/lib/auth/viewer';

async function ToHome() {
  const viewer = await requireViewer();
  return redirect({ href: homeFor(viewer), locale: await getLocale() });
}

/** /app picks the viewer's first area. */
export default function AppIndex() {
  return (
    <Suspense fallback={<NavSkeleton />}>
      <ToHome />
    </Suspense>
  );
}
