import type { Metadata } from 'next';
import { getFormatter, getTranslations } from 'next-intl/server';
import { Suspense } from 'react';
import { Forbidden } from '@/components/admin/forbidden';
import {
  ApproveCancellationDialog,
  RejectCancellationDialog,
} from '@/components/admin-ops/cancellation-actions';
import { Block, Facts } from '@/components/admin-ops/facts';
import { Money } from '@/components/admin-ops/money';
import { isUuid } from '@/components/admin-ops/page-utils';
import {
  BackLink,
  DetailHeader,
  DetailSkeleton,
  NotFoundNotice,
} from '@/components/admin-ops/states';
import { BookingStatusPill, CancellationStatusPill } from '@/components/admin-ops/status';
import { ButtonLink } from '@/components/ui/button-link';
import { getCancellationPreview, type CancellationPreview } from '@/lib/api/admin-bookings';
import { isNotFound } from '@/lib/api/errors';
import { requireArea } from '@/lib/auth/viewer';

type Params = Promise<{ id: string }>;

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('adminOps.nav');
  return { title: t('cancellations') };
}

async function load(id: string): Promise<CancellationPreview | null> {
  if (!isUuid(id)) return null;
  try {
    return await getCancellationPreview(id);
  } catch (error) {
    if (isNotFound(error)) return null;
    throw error;
  }
}

/**
 * The payer's request beside what the refund policy gives if approved now
 * (PRD §20). Staff may change the refund, with a note for the audit trail.
 */
async function Detail({ params }: { params: Params }) {
  const viewer = await requireArea('admin');
  const tNav = await getTranslations('adminOps.nav');
  if (!viewer.can('bookings.manage')) return <Forbidden title={tNav('cancellations')} />;
  const t = await getTranslations('adminOps.cancellations');
  const tBookings = await getTranslations('adminOps.bookings');
  const tReason = await getTranslations('adminOps.cancellationReason');
  const tType = await getTranslations('adminOps.bookingType');
  const tSpec = await getTranslations('enums.specialization');
  const format = await getFormatter();
  const { id } = await params;
  const preview = await load(id);
  if (!preview) {
    return <NotFoundNotice backHref="/admin/bookings/cancellations" backLabel={t('backToList')} />;
  }
  const { cancellation, booking } = preview;
  const when = (iso: string) =>
    format.dateTime(new Date(iso), {
      dateStyle: 'medium',
      timeStyle: 'short',
      timeZone: viewer.me.timezone,
    });
  const pending = cancellation.status === 'PENDING';

  return (
    <>
      <BackLink href="/admin/bookings/cancellations">{t('backToList')}</BackLink>
      <DetailHeader
        eyebrow={tNav('cancellations')}
        title={t('detailTitle')}
        meta={
          <>
            <CancellationStatusPill status={cancellation.status} />
            <span>{tReason(cancellation.reasonCategory)}</span>
            <span aria-hidden="true">·</span>
            <span className="tabular">{when(cancellation.createdAt)}</span>
          </>
        }
        actions={
          pending ? (
            <>
              <RejectCancellationDialog cancellationId={cancellation.id} />
              <ApproveCancellationDialog
                cancellationId={cancellation.id}
                policyMinor={preview.estimatedRefundMinor}
                maxMinor={preview.refundableBalanceMinor}
                feeMinor={preview.estimatedFeeMinor}
                cashMaxMinor={preview.cashRefundableMinor}
                currency={preview.currency}
              />
            </>
          ) : undefined
        }
      />

      <div className="grid gap-md lg:grid-cols-[1.2fr_1fr]">
        <div className="space-y-md">
          <Block title={t('requestTitle')}>
            <p className="text-body-sm text-ink-3">{t('details')}</p>
            <blockquote
              className="mt-xs border-s-2 border-gold ps-md text-body whitespace-pre-line text-ink-1"
              dir="auto"
            >
              {cancellation.details}
            </blockquote>
          </Block>

          {!pending && (
            <Block title={t('decisionTitle')}>
              <Facts
                items={[
                  {
                    label: t('decidedAt'),
                    value: (
                      <span className="tabular">
                        {cancellation.decidedAt ? when(cancellation.decidedAt) : ''}
                      </span>
                    ),
                    hidden: !cancellation.decidedAt,
                  },
                  {
                    label: t('refundGiven'),
                    value:
                      cancellation.refundMinor === null ? (
                        '—'
                      ) : (
                        <Money minor={cancellation.refundMinor} currency={preview.currency} />
                      ),
                    hidden: cancellation.status !== 'APPROVED',
                  },
                  {
                    label: t('decisionNote'),
                    value: <span dir="auto">{cancellation.decisionNote}</span>,
                    hidden: !cancellation.decisionNote,
                  },
                ]}
              />
            </Block>
          )}

          <Block
            title={t('bookingTitle')}
            actions={
              <ButtonLink href={`/admin/bookings/${booking.id}`} variant="outline">
                {t('openBooking')}
              </ButtonLink>
            }
          >
            <Facts
              items={[
                {
                  label: tBookings('learner'),
                  value: <span dir="auto">{booking.student.name}</span>,
                },
                {
                  label: tBookings('ustad'),
                  value: <span dir="auto">{booking.teacher.displayName}</span>,
                },
                {
                  label: tBookings('package'),
                  value: `${tType(booking.type)} · ${tSpec(booking.specialization)}`,
                },
                {
                  label: tBookings('overviewTitle'),
                  value: <BookingStatusPill status={booking.status} />,
                },
              ]}
            />
          </Block>
        </div>

        {pending && (
          <Block title={t('policyTitle')} className="h-fit">
            <p className="text-body-sm text-ink-2">{t('cutoff', { date: when(preview.cutoff) })}</p>
            <dl className="mt-md space-y-sm text-body-sm">
              <div className="flex items-baseline justify-between gap-md">
                <dt className="text-ink-3">{t('estimatedSessions')}</dt>
                <dd className="tabular text-ink-1">{preview.estimatedSessions}</dd>
              </div>
              <div className="flex items-baseline justify-between gap-md border-t border-rule pt-sm">
                <dt className="text-ink-1">{t('estimatedRefund')}</dt>
                <dd className="headline text-h3">
                  <Money minor={preview.estimatedRefundMinor} currency={preview.currency} />
                </dd>
              </div>
              <div className="flex items-baseline justify-between gap-md">
                <dt className="text-ink-3">{t('refundable')}</dt>
                <dd>
                  <Money minor={preview.refundableBalanceMinor} currency={preview.currency} />
                </dd>
              </div>
            </dl>
          </Block>
        )}
      </div>
    </>
  );
}

export default function CancellationDetailPage({ params }: { params: Params }) {
  return (
    <Suspense fallback={<DetailSkeleton />}>
      <Detail params={params} />
    </Suspense>
  );
}
