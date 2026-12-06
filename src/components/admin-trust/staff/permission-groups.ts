/** Permissions grouped by the work they open, for the role editor. Unknown keys fall into "other". */
export const PERMISSION_GROUPS = [
  {
    key: 'people',
    permissions: [
      'teacher_applications.review',
      'teacher_documents.read',
      'interviews.manage',
      'teachers.approve',
      'teachers.manage',
      'students.read',
    ],
  },
  {
    key: 'teaching',
    permissions: [
      'bookings.manage',
      'classes.monitor',
      'classes.terminate',
      'curriculum.manage',
      'assessments.review',
      'certificates.approve',
    ],
  },
  {
    key: 'money',
    permissions: [
      'payments.verify',
      'refunds.manage',
      'payouts.manage',
      'ledger.read',
      'coupons.manage',
      'catalog.manage',
    ],
  },
  {
    key: 'trust',
    permissions: ['support.handle', 'support.safeguarding', 'reviews.moderate', 'cms.manage'],
  },
  {
    key: 'platform',
    permissions: ['staff.manage', 'settings.manage', 'audit.read', 'reports.read'],
  },
] as const;

export type PermissionGroupKey = (typeof PERMISSION_GROUPS)[number]['key'] | 'other';

/** Groups the permissions the API knows, keeping the order above. */
export function groupPermissions<T extends { key: string }>(
  items: readonly T[],
): { key: PermissionGroupKey; items: T[] }[] {
  const byKey = new Map(items.map((item) => [item.key, item]));
  const used = new Set<string>();
  const groups: { key: PermissionGroupKey; items: T[] }[] = PERMISSION_GROUPS.map((group) => {
    const found = group.permissions.flatMap((key) => {
      const item = byKey.get(key);
      if (!item) return [];
      used.add(key);
      return [item];
    });
    return { key: group.key, items: found };
  });
  const other = items.filter((item) => !used.has(item.key));
  if (other.length > 0) groups.push({ key: 'other', items: other });
  return groups.filter((group) => group.items.length > 0);
}

/** Permissions that read or affect children's safety or money get a caution mark. */
export const SENSITIVE_PERMISSIONS: ReadonlySet<string> = new Set([
  'support.safeguarding',
  'staff.manage',
  'settings.manage',
  'payouts.manage',
  'refunds.manage',
  'classes.terminate',
  'teacher_documents.read',
]);
