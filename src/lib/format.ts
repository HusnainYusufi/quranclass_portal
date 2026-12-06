/** PKR amounts are stored in minor units (paisa): PKR 1,500 = 150000. */
export function toMinor(major: string): number | null {
  const trimmed = major.replace(/[,\s]/g, '');
  if (!trimmed) return null;
  const value = Number(trimmed);
  if (!Number.isFinite(value) || value < 0) return Number.NaN;
  return Math.round(value * 100);
}

export function toMajorInput(minor: number | null | undefined): string {
  return minor === null || minor === undefined ? '' : String(minor / 100);
}

/** 3520112345671 → 35201-1234567-1, as the user types. */
export function maskCnic(raw: string): string {
  const digits = raw.replace(/\D/g, '').slice(0, 13);
  if (digits.length <= 5) return digits;
  if (digits.length <= 12) return `${digits.slice(0, 5)}-${digits.slice(5)}`;
  return `${digits.slice(0, 5)}-${digits.slice(5, 12)}-${digits.slice(12)}`;
}

export function cnicComplete(masked: string): boolean {
  return /^\d{5}-\d{7}-\d$/.test(masked);
}

export function formatBytes(bytes: number, locale: string): string {
  const units = ['byte', 'kilobyte', 'megabyte'] as const;
  let value = bytes;
  let unit = 0;
  while (value >= 1024 && unit < units.length - 1) {
    value /= 1024;
    unit += 1;
  }
  return new Intl.NumberFormat(locale, {
    style: 'unit',
    unit: units[unit],
    unitDisplay: 'short',
    maximumFractionDigits: unit === 0 ? 0 : 1,
  }).format(value);
}
