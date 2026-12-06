import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

export interface ChartSeries {
  key: string;
  label: string;
  /** Background utility for the bar, e.g. `bg-green`. */
  swatch: string;
}

export interface ChartColumn {
  key: string;
  /** Axis label; empty to skip a crowded label. */
  label: string;
  values: Record<string, number>;
}

/** 0, then 1/2/5 × 10^k at or above the value, so gridlines land on round numbers. */
function niceCeil(value: number): number {
  if (value <= 0) return 1;
  const power = 10 ** Math.floor(Math.log10(value));
  const step = [1, 2, 2.5, 5, 10].find((m) => m * power >= value) ?? 10;
  return step * power;
}

const TICKS = [1, 0.75, 0.5, 0.25, 0];

/**
 * Column chart in plain HTML and CSS: stacked or grouped bars, round-number
 * gridlines and a legend. It is decorative to screen readers; every chart
 * comes with a data table, so the numbers are never only in the picture.
 */
export function ColumnChart({
  series,
  columns,
  mode,
  formatTick,
  label,
  minColumnWidth = 'min-w-3',
}: {
  series: ChartSeries[];
  columns: ChartColumn[];
  mode: 'stacked' | 'grouped';
  formatTick: (value: number) => string;
  /** One-sentence summary for assistive technology. */
  label: string;
  minColumnWidth?: string;
}) {
  const peak = Math.max(
    0,
    ...columns.map((column) =>
      mode === 'stacked'
        ? series.reduce((sum, s) => sum + Math.max(0, column.values[s.key] ?? 0), 0)
        : Math.max(0, ...series.map((s) => column.values[s.key] ?? 0)),
    ),
  );
  const top = niceCeil(peak);
  const pct = (value: number) => `${(Math.max(0, value) / top) * 100}%`;

  return (
    <figure className="space-y-sm">
      <div role="img" aria-label={label} className="flex gap-sm">
        <div
          aria-hidden="true"
          className="relative h-56 w-14 shrink-0 text-end tabular text-[0.7rem] leading-none text-ink-3"
        >
          {TICKS.map((tick) => (
            <span
              key={tick}
              className="absolute end-0 -translate-y-1/2"
              style={{ top: `${(1 - tick) * 100}%` }}
              dir="ltr"
            >
              {formatTick(top * tick)}
            </span>
          ))}
        </div>
        <div className="min-w-0 flex-1 overflow-x-auto">
          <div className="relative h-56">
            {TICKS.map((tick) => (
              <span
                key={tick}
                aria-hidden="true"
                className={cn(
                  'absolute inset-x-0 border-t',
                  tick === 0 ? 'border-rule-strong' : 'border-dashed border-rule',
                )}
                style={{ top: `${(1 - tick) * 100}%` }}
              />
            ))}
            <div aria-hidden="true" className="absolute inset-0 flex items-end gap-[3px] sm:gap-1">
              {columns.map((column) => (
                <div
                  key={column.key}
                  title={`${column.label}: ${series
                    .map((s) => `${s.label} ${formatTick(column.values[s.key] ?? 0)}`)
                    .join(' · ')}`}
                  className={cn(
                    'group relative flex h-full flex-1 items-end',
                    minColumnWidth,
                    mode === 'grouped' ? 'gap-px' : 'flex-col-reverse justify-start',
                  )}
                >
                  {series.map((s) => (
                    <span
                      key={s.key}
                      className={cn(
                        'block transition-opacity duration-[250ms] group-hover:opacity-80',
                        s.swatch,
                        mode === 'grouped'
                          ? 'flex-1 rounded-t-[2px]'
                          : 'w-full first:rounded-b-none last:rounded-t-[2px]',
                      )}
                      style={{ height: pct(column.values[s.key] ?? 0) }}
                    />
                  ))}
                </div>
              ))}
            </div>
          </div>
          <div aria-hidden="true" className="mt-1 flex gap-[3px] sm:gap-1">
            {columns.map((column) => (
              <span
                key={column.key}
                className={cn(
                  'flex-1 overflow-visible text-center text-[0.7rem] whitespace-nowrap text-ink-3',
                  minColumnWidth,
                )}
              >
                {column.label}
              </span>
            ))}
          </div>
        </div>
      </div>
      <Legend series={series} />
    </figure>
  );
}

export function Legend({ series }: { series: ChartSeries[] }) {
  return (
    <ul className="flex flex-wrap gap-x-md gap-y-xs ps-16 text-body-sm text-ink-2">
      {series.map((s) => (
        <li key={s.key} className="inline-flex items-center gap-1.5">
          <span aria-hidden="true" className={cn('size-2.5 rounded-[2px]', s.swatch)} />
          {s.label}
        </li>
      ))}
    </ul>
  );
}

/** Horizontal bars for a breakdown such as bookings by status. One accent colour. */
export function BarList({
  items,
  formatValue,
}: {
  items: { key: string; label: ReactNode; value: number }[];
  formatValue?: (value: number) => string;
}) {
  const max = Math.max(1, ...items.map((item) => item.value));
  return (
    <ul className="space-y-sm">
      {items.map((item) => (
        <li
          key={item.key}
          className="grid grid-cols-[minmax(7rem,10rem)_1fr_auto] items-center gap-sm"
        >
          <span className="truncate text-body-sm text-ink-2">{item.label}</span>
          <span aria-hidden="true" className="h-2 rounded-full bg-paper-sunken">
            <span
              className="block h-full rounded-full bg-green"
              style={{ width: `${(item.value / max) * 100}%` }}
            />
          </span>
          <span className="min-w-8 text-end tabular text-body-sm font-medium text-ink-1">
            {formatValue ? formatValue(item.value) : item.value}
          </span>
        </li>
      ))}
    </ul>
  );
}

/** A rate from basis points as a filled track; `invert` when lower is better. */
export function Meter({
  label,
  basisPoints,
  formatted,
  invert,
}: {
  label: string;
  basisPoints: number | null;
  formatted: string;
  invert?: boolean;
}) {
  const share = basisPoints === null ? 0 : Math.min(1, Math.max(0, basisPoints / 10_000));
  const good = invert ? share <= 0.1 : share >= 0.85;
  const bad = invert ? share >= 0.25 : share < 0.6;
  return (
    <div className="space-y-1.5">
      <div className="flex items-baseline justify-between gap-sm">
        <span className="text-body-sm text-ink-2">{label}</span>
        <span className="headline tabular text-h3" dir="ltr">
          {formatted}
        </span>
      </div>
      <div
        role="meter"
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={basisPoints === null ? undefined : Math.round(share * 100)}
        aria-valuetext={formatted}
        className="h-2 rounded-full bg-paper-sunken"
      >
        <span
          className={cn(
            'block h-full rounded-full',
            basisPoints === null
              ? 'bg-transparent'
              : good
                ? 'bg-green'
                : bad
                  ? 'bg-danger'
                  : 'bg-gold',
          )}
          style={{ width: `${share * 100}%` }}
        />
      </div>
    </div>
  );
}
