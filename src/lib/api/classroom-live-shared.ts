/**
 * Client-safe constants and types for the live classroom (backend
 * `classes.contracts.ts`): ending a class, the reading position, chat,
 * the network check and disputes. Server calls live in classroom-live.ts.
 */

/** Why the Ustad ended a class before its scheduled end. */
export const EARLY_END_REASONS = [
  'LESSON_COMPLETE',
  'STUDENT_LEFT',
  'STUDENT_UNWELL',
  'TECHNICAL',
  'SAFEGUARDING',
  'OTHER',
] as const;
export type EarlyEndReason = (typeof EARLY_END_REASONS)[number];

/** Why a participant disputes a class outcome. */
export const DISPUTE_REASONS = [
  'WRONG_NO_SHOW',
  'CLASS_DID_NOT_HAPPEN',
  'CLASS_TOO_SHORT',
  'TECHNICAL_PROBLEM',
  'OTHER',
] as const;
export type DisputeReason = (typeof DISPUTE_REASONS)[number];

/** Outcomes a participant may dispute within the window. */
export const DISPUTABLE_STATUSES = ['COMPLETED', 'STUDENT_NO_SHOW', 'USTAD_NO_SHOW'] as const;

export const CHAT_MAX_LENGTH = 1000;
/** The highest page number across the Mushaf layouts in use (backend limit). */
export const MAX_MUSHAF_PAGE = 1027;

/** Where the Ustad is reading: a reference to open in one's own Mushaf, never text. */
export interface ReadingPosition {
  surahNumber: number | null;
  ayah: number | null;
  page: number | null;
  juz: number | null;
  updatedAt: string;
  /** Orders updates that arrive out of order; larger is newer. */
  seq: number;
}

export type ReadingPositionInput = Pick<ReadingPosition, 'surahNumber' | 'ayah' | 'page' | 'juz'>;

export interface ChatMessage {
  id: string;
  sessionId: string;
  clientId: string;
  senderId: string;
  senderRole: 'USTAD' | 'STUDENT' | 'GUARDIAN' | 'OBSERVER';
  senderName: string;
  body: string;
  sentAt: string;
}

export type NetworkVerdict = 'good' | 'fair' | 'weak' | 'failed';
export type CandidateType = 'host' | 'srflx' | 'prflx' | 'relay';
export type TransportProtocol = 'udp' | 'tcp' | 'tls';

export interface NetworkTestGrant {
  url: string;
  token: string;
  room: string;
  expiresAt: string;
}

export interface JoinAttempt {
  outcome: 'CONNECTED' | 'FAILED';
  joinMs?: number;
  errorCode?: string;
  candidateType?: CandidateType;
  protocol?: TransportProtocol;
  networkVerdict?: NetworkVerdict;
  attemptedAt: string;
}

export interface EarlyEnd {
  at: string;
  reason: EarlyEndReason;
  note: string | null;
}

/** A participant's dispute as they see it. */
export interface SessionDispute {
  disputedAt: string;
  reason: DisputeReason;
  previousStatus: string;
  byMe: boolean;
}

/** Data-message topics in the room. Only the server sends chat, reading and class. */
export const ROOM_TOPICS = {
  chat: 'chat',
  reading: 'reading',
  class: 'class',
  /** Sent by the Ustad's client; it only makes the learner reload the lesson. */
  lesson: 'lesson',
} as const;
