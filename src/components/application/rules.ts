import {
  DOCUMENT_CONTENT_TYPES,
  IMAGE_TYPES,
  REQUIRED_DOCUMENT_TYPES,
  VIDEO_TYPES,
  type Application,
  type ApplicationStatus,
  type DocumentType,
} from '@/lib/api/types';

/** Wizard steps, in order. `review` holds the checklist and the submit button. */
export const STEPS = [
  'profile',
  'teaching',
  'qualifications',
  'documents',
  'references',
  'payout',
  'review',
] as const;
export type StepKey = (typeof STEPS)[number];

/** Statuses in which the applicant may still change the application. */
export const EDITABLE_STATUSES: readonly ApplicationStatus[] = ['DRAFT', 'DOCUMENTS_REQUIRED'];

const MB = 1024 * 1024;

export type UploadKind = 'image' | 'document' | 'video';

/** What the API accepts for each document type (backend upload policy). */
export const UPLOAD_RULES: Record<
  DocumentType,
  { kind: UploadKind; accept: readonly string[]; maxBytes: number; single: boolean }
> = {
  PHOTO: { kind: 'image', accept: IMAGE_TYPES, maxBytes: 10 * MB, single: true },
  CNIC_FRONT: { kind: 'document', accept: DOCUMENT_CONTENT_TYPES, maxBytes: 10 * MB, single: true },
  CNIC_BACK: { kind: 'document', accept: DOCUMENT_CONTENT_TYPES, maxBytes: 10 * MB, single: true },
  CERTIFICATE: {
    kind: 'document',
    accept: DOCUMENT_CONTENT_TYPES,
    maxBytes: 10 * MB,
    single: false,
  },
  INTRO_VIDEO: { kind: 'video', accept: VIDEO_TYPES, maxBytes: 100 * MB, single: true },
  OTHER: { kind: 'document', accept: DOCUMENT_CONTENT_TYPES, maxBytes: 10 * MB, single: false },
};

export const MAX_DOCUMENTS = 20;
export const MAX_QUALIFICATIONS = 20;
export const MAX_REFERENCES = 5;

/** Keys the API reports in `missing` (backend application-policies.ts). */
export type MissingKey =
  | 'displayName'
  | 'dateOfBirth'
  | 'city'
  | 'country'
  | 'cnic'
  | 'phoneVerified'
  | 'specializations'
  | 'languages'
  | 'ageGroups'
  | 'bio'
  | 'expectedFee'
  | 'qualifications'
  | 'documents.PHOTO'
  | 'documents.CNIC_FRONT'
  | 'documents.CNIC_BACK'
  | 'references'
  | 'payoutAccount';

export const MISSING_KEYS: readonly MissingKey[] = [
  'displayName',
  'dateOfBirth',
  'city',
  'country',
  'cnic',
  'phoneVerified',
  'specializations',
  'languages',
  'ageGroups',
  'bio',
  'expectedFee',
  'qualifications',
  'documents.PHOTO',
  'documents.CNIC_FRONT',
  'documents.CNIC_BACK',
  'references',
  'payoutAccount',
];

/** Message keys cannot contain dots, so `documents.PHOTO` is `documents_PHOTO` in the messages. */
export type MissingMessageKey =
  | Exclude<MissingKey, `documents.${string}`>
  | 'documents_PHOTO'
  | 'documents_CNIC_FRONT'
  | 'documents_CNIC_BACK';

export function missingMessageKey(key: MissingKey): MissingMessageKey {
  return key.replace('.', '_') as MissingMessageKey;
}

export function isMissingKey(value: unknown): value is MissingKey {
  return typeof value === 'string' && (MISSING_KEYS as readonly string[]).includes(value);
}

const STEP_OF: Record<MissingKey, StepKey> = {
  displayName: 'profile',
  dateOfBirth: 'profile',
  city: 'profile',
  country: 'profile',
  cnic: 'profile',
  phoneVerified: 'profile',
  specializations: 'teaching',
  languages: 'teaching',
  ageGroups: 'teaching',
  bio: 'teaching',
  expectedFee: 'teaching',
  qualifications: 'qualifications',
  'documents.PHOTO': 'documents',
  'documents.CNIC_FRONT': 'documents',
  'documents.CNIC_BACK': 'documents',
  references: 'references',
  payoutAccount: 'payout',
};

export function stepOf(key: MissingKey): StepKey {
  return STEP_OF[key];
}

/** The same checks the API runs on submit, so the checklist is live. */
export function missingFor(app: Application, phoneVerified: boolean): MissingKey[] {
  const types = new Set(app.documents.map((document) => document.type));
  const checks: [MissingKey, boolean][] = [
    ['displayName', app.displayName.trim().length > 0],
    ['dateOfBirth', app.dateOfBirth !== null],
    ['city', Boolean(app.city)],
    ['country', Boolean(app.country)],
    ['cnic', app.cnicLast4 !== null],
    ['phoneVerified', phoneVerified],
    ['specializations', app.specializations.length > 0],
    ['languages', app.languages.length > 0],
    ['ageGroups', app.ageGroups.length > 0],
    ['bio', Boolean(app.bio)],
    ['expectedFee', app.expectedHourlyFeeMinor !== null || app.expectedMonthlyFeeMinor !== null],
    ['qualifications', app.qualifications.length > 0],
    ...REQUIRED_DOCUMENT_TYPES.map(
      (type) => [`documents.${type}`, types.has(type)] as [MissingKey, boolean],
    ),
    ['references', app.references.length > 0],
    ['payoutAccount', app.payoutAccount !== null],
  ];
  return checks.filter(([, ok]) => !ok).map(([key]) => key);
}

/** A step is complete when none of its required items is missing. */
export function stepComplete(step: StepKey, missing: readonly MissingKey[]): boolean {
  if (step === 'review') return missing.length === 0;
  return !missing.some((key) => STEP_OF[key] === step);
}
