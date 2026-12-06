import type { Metadata } from 'next';
import { getFormatter, getTranslations } from 'next-intl/server';
import { Suspense } from 'react';
import { Forbidden } from '@/components/admin/forbidden';
import { ActiveToggle } from '@/components/admin-ops/active-toggle';
import {
  CreateRuleDialog,
  DefaultCommissionDialog,
  EditRuleDialog,
} from '@/components/admin-ops/commission-actions';
import { Block } from '@/components/admin-ops/facts';
import { Hint, ModuleHeader } from '@/components/admin-ops/module-header';
import { OpsTable } from '@/components/admin-ops/ops-table';
import { ListSkeleton } from '@/components/admin-ops/states';
import { Notice } from '@/components/ui/notice';
import { listSettings } from '@/lib/api/admin';
import {
  getCommission,
  listAdminPackages,
  listTeacherDirectory,
  teacherNames,
  type CommissionRule,
} from '@/lib/api/admin-catalog';
import { requireArea } from '@/lib/auth/viewer';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('adminOps.nav');
  return { title: t('commission') };
}

/** Rule specificity, most specific first (backend CommissionService). */
const ORDER: Record<CommissionRule['scope'], number> = {
  TEACHER_PACKAGE: 0,
  TEACHER: 1,
  PACKAGE: 2,
  RANK: 3,
};

/**
 * Platform commission (PRD §10, ARCHITECTURE §5.6): the default from settings,
 * plus overrides per Ustad, package or rank.
 */
async function Commission() {
  const viewer = await requireArea('admin');
  const canRules = viewer.can('catalog.manage');
  const canDefault = viewer.can('settings.manage');
  if (!canRules && !canDefault) {
    return <Forbidden title={(await getTranslations('adminOps.nav'))('commission')} />;
  }
  const t = await getTranslations('adminOps.commission');
  const tScope = await getTranslations('adminOps.commissionScope');
  const tRank = await getTranslations('enums.rankInternal');
  const tCommon = await getTranslations('adminOps.common');
  const format = await getFormatter();

  const [overview, packages, teacherPage, settings] = await Promise.all([
    canRules ? getCommission() : null,
    canRules ? listAdminPackages() : [],
    canRules ? listTeacherDirectory({ limit: 20 }).catch(() => null) : null,
    !canRules ? listSettings() : null,
  ]);
  const teachers = teacherPage?.items ?? [];
  const teacherName = new Map(teachers.map((x) => [x.id, x.displayName]));
  const unnamed = new Set(
    (overview?.rules ?? []).flatMap((rule) =>
      rule.teacherId && !teacherName.has(rule.teacherId) ? [rule.teacherId] : [],
    ),
  );
  if (unnamed.size > 0) {
    const found = await teacherNames(unnamed).catch(() => new Map<string, string>());
    for (const [teacherId, name] of found) teacherName.set(teacherId, name);
  }
  const defaultBp =
    overview?.defaultBasisPoints ??
    Number(settings?.find((s) => s.key === 'finance.commissionBasisPoints')?.value ?? 0);
  const percent = (bp: number) =>
    format.number(bp / 10_000, { style: 'percent', maximumFractionDigits: 2 });
  const packageName = new Map(packages.map((p) => [p.id, p.name]));
  const target = (rule: CommissionRule): string => {
    const parts: string[] = [];
    if (rule.teacherId) parts.push(teacherName.get(rule.teacherId) ?? t('unknownTeacher'));
    if (rule.packageId) parts.push(packageName.get(rule.packageId) ?? t('unknownPackage'));
    if (rule.rank) parts.push(tRank(rule.rank));
    return parts.join(' · ');
  };
  const rules = [...(overview?.rules ?? [])].sort(
    (a, b) => Number(b.active) - Number(a.active) || ORDER[a.scope] - ORDER[b.scope],
  );

  return (
    <>
      <ModuleHeader
        module="catalog"
        current="commission"
        viewer={viewer}
        actions={
          canRules ? (
            <CreateRuleDialog
              teachers={teachers.map(({ id, displayName, status }) => ({
                id,
                displayName,
                status,
              }))}
              packages={packages.map((p) => ({ id: p.id, label: p.name }))}
            />
          ) : undefined
        }
      />

      <Block
        title={t('defaultTitle')}
        className="mb-lg"
        actions={canDefault ? <DefaultCommissionDialog basisPoints={defaultBp} /> : undefined}
      >
        <div className="flex flex-wrap items-end gap-x-lg gap-y-xs">
          <p className="headline tabular text-h1" dir="ltr">
            {percent(defaultBp)}
          </p>
          <p className="max-w-[48ch] pb-1 text-body-sm text-ink-3">{t('defaultBody')}</p>
        </div>
        {!canDefault && <p className="mt-sm text-body-sm text-ink-3">{t('defaultReadOnly')}</p>}
      </Block>

      {canRules ? (
        <>
          <Hint>{t('precedence')}</Hint>
          {rules.length === 0 ? (
            <Notice title={t('emptyTitle')}>
              <p>{t('emptyBody')}</p>
            </Notice>
          ) : (
            <OpsTable
              caption={t('caption')}
              rows={rules}
              rowKey={(r) => r.id}
              columns={[
                {
                  key: 'target',
                  header: t('target'),
                  cell: (r) => (
                    <span className="block">
                      <span dir="auto">{target(r)}</span>
                      <span className="block text-body-sm font-normal text-ink-3">
                        {tScope(r.scope)}
                      </span>
                    </span>
                  ),
                },
                {
                  key: 'rate',
                  header: t('rate'),
                  numeric: true,
                  cell: (r) => (
                    <span dir="ltr" className="font-medium text-ink-1">
                      {percent(r.basisPoints)}
                    </span>
                  ),
                },
                {
                  key: 'note',
                  header: tCommon('note'),
                  hideBelow: 'md',
                  className: 'max-w-[32ch]',
                  cell: (r) => (
                    <span className="line-clamp-2" dir="auto">
                      {r.note ?? '—'}
                    </span>
                  ),
                },
                {
                  key: 'active',
                  header: tCommon('status'),
                  interactive: true,
                  cell: (r) => (
                    <ActiveToggle kind="rule" id={r.id} active={r.active} name={target(r)} />
                  ),
                },
                {
                  key: 'edit',
                  header: tCommon('edit'),
                  interactive: true,
                  cell: (r) => (
                    <EditRuleDialog
                      ruleId={r.id}
                      basisPoints={r.basisPoints}
                      note={r.note}
                      label={`${tScope(r.scope)}: ${target(r)}`}
                    />
                  ),
                },
              ]}
            />
          )}
        </>
      ) : (
        <p className="text-body-sm text-ink-3">{t('rulesForbidden')}</p>
      )}
    </>
  );
}

export default function CommissionPage() {
  return (
    <Suspense fallback={<ListSkeleton />}>
      <Commission />
    </Suspense>
  );
}
