import 'server-only';
import type { ReactNode } from 'react';
import { ModuleHeader } from '@/components/admin-ops/module-header';
import { RangeForm } from '@/components/admin-ops/range-form';
import type { ReportFilters, ReportRange } from '@/lib/api/reports';
import { type ReportCsvKind, reportCsvHref } from '@/lib/api/reports-shared';
import type { Viewer } from '@/lib/auth/viewer';
import { CsvLink, type FilterField, FilterFields } from './filters';
import { reportFormat } from './format';

type ReportNavKey =
  'acquisition' | 'funnel' | 'retention' | 'utilization' | 'support' | 'reviews' | 'learners';

/** Header, tabs, filters and CSV link around one report. */
export async function ReportShell({
  current,
  viewer,
  csv,
  filters,
  fields,
  range,
  extraFields,
  children,
}: {
  current: ReportNavKey;
  viewer: Viewer;
  csv: ReportCsvKind;
  filters: ReportFilters & { q?: string };
  fields: readonly FilterField[];
  range: ReportRange;
  extraFields?: ReactNode;
  children: ReactNode;
}) {
  const { shown } = await reportFormat();
  return (
    <>
      <ModuleHeader
        module="reports"
        current={current}
        viewer={viewer}
        actions={
          <CsvLink href={reportCsvHref(csv, { ...filters, from: range.from, to: range.to })} />
        }
      />
      <RangeForm from={range.from} to={range.to} shown={shown(range)}>
        <FilterFields fields={fields} values={filters} />
        {extraFields}
      </RangeForm>
      <div className="space-y-md">{children}</div>
    </>
  );
}
