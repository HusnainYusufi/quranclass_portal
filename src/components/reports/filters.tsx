import 'server-only';
import { DownloadIcon } from 'lucide-react';
import { getLocale, getTranslations } from 'next-intl/server';
import { dateParam, one, uuidParam, type SearchParams } from '@/components/admin-ops/page-utils';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { NativeSelect } from '@/components/ui/native-select';
import { listAdminPackages, listTeacherDirectory } from '@/lib/api/admin-catalog';
import type { ReportFilters } from '@/lib/api/reports';
import { SPECIALIZATIONS, type Specialization } from '@/lib/api/types';

export type FilterField = 'teacher' | 'course' | 'country' | 'package';

/** Report filters from the URL; anything malformed is dropped (the API would 400). */
export async function readFilters(searchParams: SearchParams): Promise<ReportFilters> {
  const params = await searchParams;
  const course = one(params.specialization);
  const country = one(params.country)?.trim().toUpperCase();
  return {
    from: dateParam(params.from),
    to: dateParam(params.to),
    teacherId: uuidParam(params.teacherId),
    studentId: uuidParam(params.studentId),
    packageId: uuidParam(params.packageId),
    specialization: SPECIALIZATIONS.find((s) => s === course) as Specialization | undefined,
    country: country && /^[A-Z]{2}$/.test(country) ? country : undefined,
  };
}

/** Filter fields for a RangeForm: Ustad, course, country and package, as each report needs. */
export async function FilterFields({
  fields,
  values,
}: {
  fields: readonly FilterField[];
  values: ReportFilters;
}) {
  const t = await getTranslations('reports.filters');
  const tCourse = await getTranslations('enums.specialization');
  const locale = await getLocale();
  const [teachers, packages] = await Promise.all([
    fields.includes('teacher')
      ? listTeacherDirectory({ limit: 50 })
          .then((page) => page.items)
          .catch(() => [])
      : Promise.resolve([]),
    fields.includes('package') ? listAdminPackages().catch(() => []) : Promise.resolve([]),
  ]);
  return (
    <>
      {fields.includes('teacher') && (
        <div className="w-52 space-y-1.5">
          <Label htmlFor="filter-teacher" className="text-body-sm text-ink-2">
            {t('ustad')}
          </Label>
          <NativeSelect id="filter-teacher" name="teacherId" defaultValue={values.teacherId ?? ''}>
            <option value="">{t('allUstads')}</option>
            {teachers.map((teacher) => (
              <option key={teacher.id} value={teacher.id}>
                {teacher.displayName}
              </option>
            ))}
          </NativeSelect>
        </div>
      )}
      {fields.includes('course') && (
        <div className="w-44 space-y-1.5">
          <Label htmlFor="filter-course" className="text-body-sm text-ink-2">
            {t('course')}
          </Label>
          <NativeSelect
            id="filter-course"
            name="specialization"
            defaultValue={values.specialization ?? ''}
          >
            <option value="">{t('allCourses')}</option>
            {SPECIALIZATIONS.map((course) => (
              <option key={course} value={course}>
                {tCourse(course)}
              </option>
            ))}
          </NativeSelect>
        </div>
      )}
      {fields.includes('package') && (
        <div className="w-48 space-y-1.5">
          <Label htmlFor="filter-package" className="text-body-sm text-ink-2">
            {t('package')}
          </Label>
          <NativeSelect id="filter-package" name="packageId" defaultValue={values.packageId ?? ''}>
            <option value="">{t('allPackages')}</option>
            {packages.map((pkg) => (
              <option key={pkg.id} value={pkg.id}>
                {locale === 'ur' && pkg.nameUr ? pkg.nameUr : pkg.name}
              </option>
            ))}
          </NativeSelect>
        </div>
      )}
      {fields.includes('country') && (
        <div className="space-y-1.5">
          <Label htmlFor="filter-country" className="text-body-sm text-ink-2">
            {t('country')}
          </Label>
          <Input
            id="filter-country"
            name="country"
            defaultValue={values.country ?? ''}
            placeholder="PK"
            maxLength={2}
            pattern="[A-Za-z]{2}"
            dir="ltr"
            autoComplete="off"
            className="w-24 uppercase"
            aria-describedby="filter-country-hint"
          />
          <span id="filter-country-hint" className="sr-only">
            {t('countryHint')}
          </span>
        </div>
      )}
    </>
  );
}

/** A CSV download link styled as an outline button. */
export async function CsvLink({ href, label }: { href: string; label?: string }) {
  const t = await getTranslations('reports');
  return (
    <a
      href={href}
      className="inline-flex min-h-11 items-center gap-xs rounded-full border border-rule-strong px-md text-body-sm font-medium text-ink-1 transition-colors hover:bg-paper-sunken focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none"
    >
      <DownloadIcon aria-hidden="true" className="size-4" />
      {label ?? t('csv')}
    </a>
  );
}
