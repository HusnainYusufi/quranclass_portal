/**
 * Staff permission keys, mirroring the backend catalogue
 * (backend docs/ARCHITECTURE.md §2.2). The API enforces them; the portal only
 * uses them to decide which admin sections to show.
 */
export const PERMISSIONS = [
  'teacher_applications.review',
  'interviews.manage',
  'teachers.approve',
  'teachers.manage',
  'teacher_documents.read',
  'students.read',
  'students.manage',
  'bookings.manage',
  'payments.verify',
  'refunds.manage',
  'payouts.manage',
  'ledger.read',
  'classes.monitor',
  'classes.terminate',
  'curriculum.manage',
  'assessments.review',
  'certificates.approve',
  'support.handle',
  'support.safeguarding',
  'cms.manage',
  'staff.manage',
  'settings.manage',
  'audit.read',
  'reports.read',
  'catalog.manage',
  'coupons.manage',
  'reviews.moderate',
] as const;

export type Permission = (typeof PERMISSIONS)[number];

/** Admin sections (PRD §18) and the permissions that open each. Any one is enough. */
export const ADMIN_SECTIONS = [
  { slug: 'applications', icon: 'clipboard', anyOf: ['teacher_applications.review'] },
  { slug: 'interviews', icon: 'mic', anyOf: ['interviews.manage'] },
  { slug: 'ustads', icon: 'badge', anyOf: ['teachers.approve', 'teachers.manage'] },
  { slug: 'students', icon: 'users', anyOf: ['students.read'] },
  { slug: 'bookings', icon: 'calendar', anyOf: ['bookings.manage'] },
  { slug: 'payments', icon: 'wallet', anyOf: ['payments.verify', 'ledger.read'] },
  { slug: 'payouts', icon: 'banknote', anyOf: ['payouts.manage', 'refunds.manage'] },
  { slug: 'monitoring', icon: 'eye', anyOf: ['classes.monitor'] },
  { slug: 'catalog', icon: 'tag', anyOf: ['catalog.manage', 'coupons.manage', 'settings.manage'] },
  { slug: 'curriculum', icon: 'book', anyOf: ['curriculum.manage', 'assessments.review'] },
  { slug: 'certificates', icon: 'award', anyOf: ['certificates.approve'] },
  { slug: 'support', icon: 'lifebuoy', anyOf: ['support.handle', 'support.safeguarding'] },
  {
    slug: 'notifications',
    icon: 'bell',
    anyOf: ['settings.manage', 'audit.read', 'support.handle'],
  },
  {
    slug: 'agreements',
    icon: 'signature',
    anyOf: ['bookings.manage', 'teachers.manage', 'audit.read'],
  },
  { slug: 'cms', icon: 'layout', anyOf: ['cms.manage'] },
  { slug: 'reviews', icon: 'star', anyOf: ['reviews.moderate'] },
  { slug: 'staff', icon: 'shield', anyOf: ['staff.manage'] },
  { slug: 'settings', icon: 'settings', anyOf: ['settings.manage'] },
  { slug: 'integrations', icon: 'plug', anyOf: ['settings.manage'] },
  { slug: 'audit', icon: 'scroll', anyOf: ['audit.read'] },
  { slug: 'reports', icon: 'chart', anyOf: ['reports.read'] },
] as const satisfies readonly {
  slug: string;
  icon: string;
  anyOf: readonly Permission[];
}[];

export type AdminSection = (typeof ADMIN_SECTIONS)[number];
export type AdminSectionSlug = AdminSection['slug'];
export type AdminIcon = AdminSection['icon'];

export function isAdminSectionSlug(value: string): value is AdminSectionSlug {
  return ADMIN_SECTIONS.some((section) => section.slug === value);
}

export interface PermissionSubject {
  roles: readonly string[];
  permissions: readonly string[];
}

/** Super admins hold every permission (backend §2.1), whatever the list says. */
export function hasPermission(subject: PermissionSubject, permission: Permission): boolean {
  return subject.roles.includes('super_admin') || subject.permissions.includes(permission);
}

export function canOpenSection(subject: PermissionSubject, section: AdminSection): boolean {
  return section.anyOf.some((permission) => hasPermission(subject, permission));
}

export function sectionsFor(subject: PermissionSubject): AdminSection[] {
  return ADMIN_SECTIONS.filter((section) => canOpenSection(subject, section));
}
