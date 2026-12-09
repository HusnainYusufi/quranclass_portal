import {
  AwardIcon,
  BookOpenCheckIcon,
  BookOpenTextIcon,
  CalendarClockIcon,
  ChartNoAxesColumnIcon,
  HouseIcon,
  LifeBuoyIcon,
  NotebookTabsIcon,
  ReceiptTextIcon,
} from 'lucide-react';
import { getTranslations } from 'next-intl/server';
import { Suspense } from 'react';
import { Skeleton } from '@/components/ui/skeleton';
import { getViewer } from '@/lib/auth/viewer';
import { isLearner, learnerHome } from './access';
import { TabLink } from './tab-link';

/** The learner rail: one quiet row of sections above each learner page. */
async function Rail({ home }: { home: '/app/student' | '/app/parent' }) {
  const t = await getTranslations('learner.rail');
  const tLms = await getTranslations('lms.rail');
  const links = [
    { href: home, label: t('overview'), icon: <HouseIcon aria-hidden="true" />, exact: true },
    { href: '/app/classes', label: t('classes'), icon: <CalendarClockIcon aria-hidden="true" /> },
    {
      href: '/app/bookings',
      label: t('bookings'),
      icon: <NotebookTabsIcon aria-hidden="true" />,
    },
    {
      href: '/app/invoices',
      label: t('invoices'),
      icon: <ReceiptTextIcon aria-hidden="true" />,
    },
    {
      href: '/app/progress',
      label: t('progress'),
      icon: <ChartNoAxesColumnIcon aria-hidden="true" />,
    },
    {
      href: '/app/lessons',
      label: tLms('lessons'),
      icon: <BookOpenCheckIcon aria-hidden="true" />,
    },
    { href: '/app/quran', label: tLms('quran'), icon: <BookOpenTextIcon aria-hidden="true" /> },
    {
      href: '/app/certificates',
      label: t('certificates'),
      icon: <AwardIcon aria-hidden="true" />,
    },
    { href: '/app/support', label: t('support'), icon: <LifeBuoyIcon aria-hidden="true" /> },
  ];
  return (
    <nav aria-label={t('label')} className="-mx-md mb-lg sm:-mx-lg lg:mx-0">
      <ul className="flex [scrollbar-width:none] gap-0.5 overflow-x-auto border-b border-rule px-md sm:px-lg lg:px-0">
        {links.map((link) => (
          <li key={link.href} className="shrink-0">
            <TabLink href={link.href} exact={link.exact}>
              {link.icon}
              {link.label}
            </TabLink>
          </li>
        ))}
      </ul>
    </nav>
  );
}

async function ViewerRail() {
  const viewer = await getViewer();
  if (!viewer || !isLearner(viewer)) return null;
  return <Rail home={learnerHome(viewer)} />;
}

function RailSkeleton() {
  return (
    <div aria-hidden="true" className="mb-lg flex gap-sm border-b border-rule pb-2">
      {[0, 1, 2, 3, 4].map((i) => (
        <Skeleton key={i} className="block h-7 w-24 rounded-md" />
      ))}
    </div>
  );
}

/** With `home`, the rail is static; without, it follows the viewer's roles. */
export function LearnerNav({ home }: { home?: '/app/student' | '/app/parent' }) {
  if (home) return <Rail home={home} />;
  return (
    <Suspense fallback={<RailSkeleton />}>
      <ViewerRail />
    </Suspense>
  );
}
