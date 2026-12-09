import type { Metadata } from 'next';
import { getFormatter, getTranslations } from 'next-intl/server';
import { notFound } from 'next/navigation';
import { Suspense } from 'react';
import { AdminAccountActions } from '@/components/account/admin-account-actions';
import { ConsentsPanel } from '@/components/account/consents-panel';
import { Forbidden } from '@/components/admin/forbidden';
import { Fact } from '@/components/admin-trust/listing';
import { AccountStatusPill } from '@/components/admin-trust/status';
import { PageHeader } from '@/components/app/page-header';
import { ButtonLink } from '@/components/ui/button-link';
import { Notice } from '@/components/ui/notice';
import { Skeleton } from '@/components/ui/skeleton';
import { Link } from '@/i18n/navigation';
import type { AdminUserDetail, ClosureCheck, FamilyView } from '@/lib/api/account-shared';
import {
  getAdminUser,
  getUserClosureCheck,
  getUserConsents,
  getUserFamily,
} from '@/lib/api/admin-accounts';
import { isNotFound } from '@/lib/api/errors';
import { requireArea } from '@/lib/auth/viewer';

type Params = Promise<{ id: string }>;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('account.admin');
  return { title: t('metaTitle') };
}

async function Account({ params }: { params: Params }) {
  const { id } = await params;
  if (!UUID.test(id)) notFound();
  const viewer = await requireArea('admin');
  const tAdmin = await getTranslations('admin');
  if (!viewer.can('students.read')) return <Forbidden title={tAdmin('students')} />;
  const t = await getTranslations('account.admin');
  const tEnums = await getTranslations('enums');
  const tType = await getTranslations('adminTrust.enums.peopleType');
  const tConsent = await getTranslations('account.guardian.status');
  const format = await getFormatter();
  const tLms = await getTranslations('lms.admin.report');
  const canManage = viewer.can('students.manage');
  const when = (iso: string) =>
    format.dateTime(new Date(iso), { dateStyle: 'medium', timeZone: viewer.me.timezone });

  let user: AdminUserDetail;
  try {
    user = await getAdminUser(id);
  } catch (error) {
    if (isNotFound(error)) notFound();
    return <Notice as="h1" tone="problem" title={t('loadError')} />;
  }
  const [family, consents, closure] = await Promise.all([
    getUserFamily(id).catch(() => null as FamilyView | null),
    getUserConsents(id).catch(() => null),
    canManage ? getUserClosureCheck(id).catch(() => null as ClosureCheck | null) : null,
  ]);
  const managedElsewhere = user.accountType === 'STAFF' || user.teacherProfileId !== null;

  return (
    <>
      <PageHeader
        eyebrow={user.accountType ? tType(user.accountType) : t('eyebrow')}
        title={user.fullName || t('unnamed')}
        actions={
          <ButtonLink href="/admin/students" variant="ghost">
            {t('back')}
          </ButtonLink>
        }
      />
      <div className="grid gap-xl lg:grid-cols-[minmax(0,1fr)_22rem]">
        <div className="space-y-xl">
          <section aria-labelledby="account-facts" className="space-y-sm">
            <div className="flex flex-wrap items-center gap-sm">
              <h2 id="account-facts" className="headline text-h3">
                {t('details')}
              </h2>
              <AccountStatusPill status={user.status} />
            </div>
            {user.status !== 'ACTIVE' && user.statusReason && (
              <p className="rounded-lg border border-rule bg-paper-sunken px-md py-sm text-body-sm text-ink-2">
                {t('statusReason', {
                  reason: user.statusReason,
                  date: user.statusChangedAt ? when(user.statusChangedAt) : '—',
                })}
              </p>
            )}
            <dl className="rounded-xl border border-rule bg-paper-raised px-md py-xs">
              <Fact term={t('email')}>
                {user.email ? <span dir="ltr">{user.email}</span> : '—'}
              </Fact>
              <Fact term={t('phone')}>
                {user.phone ? (
                  <span dir="ltr">
                    {user.phone}{' '}
                    {user.phoneVerified ? `· ${t('verified')}` : `· ${t('unverified')}`}
                  </span>
                ) : (
                  '—'
                )}
              </Fact>
              <Fact term={t('dateOfBirth')}>{user.dateOfBirth ?? '—'}</Fact>
              <Fact term={t('gender')}>{user.gender ? tEnums(`gender.${user.gender}`) : '—'}</Fact>
              <Fact term={t('place')}>
                {[user.city, user.country].filter(Boolean).join(', ') || '—'}
              </Fact>
              <Fact term={t('language')}>
                {user.preferredLanguage === 'ur' ? 'اردو' : 'English'}
              </Fact>
              <Fact term={t('timezone')}>
                <span dir="ltr">{user.timezone}</span>
              </Fact>
              <Fact term={t('login')}>{user.hasLogin ? t('ownLogin') : t('managedByParent')}</Fact>
              {user.guardianConsent && user.guardianConsent !== 'NOT_REQUIRED' && (
                <Fact term={t('guardianConsent')}>{tConsent(user.guardianConsent)}</Fact>
              )}
              <Fact term={t('joined')}>{when(user.createdAt)}</Fact>
            </dl>
          </section>

          {family && (family.children.length > 0 || family.guardians.length > 0) && (
            <section aria-labelledby="account-family" className="space-y-sm">
              <h2 id="account-family" className="headline text-h3">
                {t('family')}
              </h2>
              <ul className="divide-y divide-rule overflow-hidden rounded-xl border border-rule bg-paper-raised">
                {family.guardians.map((guardian, index) => (
                  <li
                    key={`g-${index}`}
                    className="flex flex-wrap items-center justify-between gap-sm p-md"
                  >
                    <span className="min-w-0">
                      <span dir="auto" className="block font-medium text-ink-1">
                        {guardian.userId ? (
                          <Link
                            href={`/admin/students/${guardian.userId}`}
                            className="text-green hover:underline"
                          >
                            {guardian.fullName}
                          </Link>
                        ) : (
                          guardian.fullName
                        )}
                      </span>
                      <span className="block text-body-sm text-ink-3">
                        {t('guardianOf')} ·{' '}
                        {tEnums.has(`relation.${guardian.relation}` as never)
                          ? tEnums(`relation.${guardian.relation}` as never)
                          : guardian.relation}
                        {guardian.isPrimary && ` · ${t('primary')}`}
                        {!guardian.userId && ` · ${t('noAccount')}`}
                      </span>
                    </span>
                    <span dir="ltr" className="text-body-sm text-ink-3">
                      {guardian.email ?? guardian.phone ?? ''}
                    </span>
                  </li>
                ))}
                {family.children.map((child) => (
                  <li
                    key={child.userId}
                    className="flex flex-wrap items-center justify-between gap-sm p-md"
                  >
                    <span className="min-w-0">
                      <Link
                        href={`/admin/students/${child.userId}`}
                        dir="auto"
                        className="block font-medium text-green hover:underline"
                      >
                        {child.fullName}
                      </Link>
                      <span className="block text-body-sm text-ink-3">
                        {t('childOf')}
                        {child.hasLogin && ` · ${t('ownLogin')}`}
                        {child.archived && ` · ${t('archived')}`}
                        {child.guardianConsent !== 'NOT_REQUIRED' &&
                          ` · ${tConsent(child.guardianConsent)}`}
                      </span>
                    </span>
                    <AccountStatusPill status={child.status} />
                  </li>
                ))}
              </ul>
              {family.consentRequests.length > 0 && (
                <div className="space-y-xs">
                  <h3 className="text-body font-medium text-ink-1">{t('requests')}</h3>
                  <ul className="space-y-1 text-body-sm text-ink-2">
                    {family.consentRequests.map((request) => (
                      <li key={request.id}>
                        {when(request.createdAt)} · {t(`requestState.${request.state}`)} ·{' '}
                        {t('sent', { count: request.sentCount })}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </section>
          )}

          {consents && (
            <section aria-labelledby="account-consents" className="space-y-sm">
              <h2 id="account-consents" className="headline text-h3">
                {t('consents')}
              </h2>
              <ConsentsPanel overview={consents} timeZone={viewer.me.timezone} readOnly />
            </section>
          )}
        </div>

        <aside className="space-y-md">
          <div className="space-y-sm rounded-xl border border-rule bg-paper-raised p-md">
            <h2 className="text-body font-medium text-ink-1">{t('actions')}</h2>
            {managedElsewhere ? (
              <p className="text-body-sm text-ink-3">
                {user.accountType === 'STAFF' ? t('managedAsStaff') : t('managedAsUstad')}
              </p>
            ) : (
              <AdminAccountActions
                user={user}
                canManage={canManage}
                closureBlocked={closure ? !closure.allowed : false}
              />
            )}
            {closure &&
              !managedElsewhere &&
              closure.blockers.some((b) => b.code === 'open-bookings') && (
                <p className="text-body-sm text-ink-3">
                  {t('openBookings', {
                    count: closure.blockers.find((b) => b.code === 'open-bookings')?.count ?? 0,
                  })}
                </p>
              )}
            {closure &&
              closure.childrenToDeactivate.length > 0 &&
              user.status !== 'DEACTIVATED' && (
                <p className="text-body-sm text-ink-3">
                  {t('childrenClose', {
                    names: closure.childrenToDeactivate.map((c) => c.fullName).join(', '),
                  })}
                </p>
              )}
          </div>
          {user.studentProfileId && (
            <Link
              href={`/admin/curriculum/learners/${user.studentProfileId}`}
              className="inline-flex min-h-11 items-center text-body-sm text-green underline-offset-4 hover:underline"
            >
              {tLms('openReport')}
            </Link>
          )}
          {user.studentProfileId && viewer.can('students.read') && (
            <Link
              href={`/admin/reports/learners/${user.studentProfileId}`}
              className="inline-flex min-h-11 items-center text-body-sm text-green underline-offset-4 hover:underline"
            >
              {(await getTranslations('reports.statements'))('academic')}
            </Link>
          )}
          {viewer.can('ledger.read') && (
            <Link
              href={`/admin/payments/statements/payers/${user.id}`}
              className="inline-flex min-h-11 items-center text-body-sm text-green underline-offset-4 hover:underline"
            >
              {(await getTranslations('reports.statements'))('payer')}
            </Link>
          )}
          {viewer.can('audit.read') && (
            <Link
              href={{ pathname: '/admin/audit', query: { entityType: 'user', entityId: user.id } }}
              className="inline-flex min-h-11 items-center text-body-sm text-green underline-offset-4 hover:underline"
            >
              {t('history')}
            </Link>
          )}
        </aside>
      </div>
    </>
  );
}

/** One student, parent or child account: details, family, consents and support actions. */
export default function AdminAccountPage({ params }: { params: Params }) {
  return (
    <Suspense
      fallback={
        <div className="space-y-lg">
          <Skeleton className="block h-10 w-72" />
          <Skeleton className="block h-64 w-full rounded-xl" />
        </div>
      }
    >
      <Account params={params} />
    </Suspense>
  );
}
