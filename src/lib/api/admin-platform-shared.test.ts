import { describe, expect, it } from 'vitest';
import { isResendable, searchTerm } from './admin-platform-shared';

describe('searchTerm', () => {
  it('keeps what was typed and sends only 2 to 100 characters', () => {
    expect(searchTerm(undefined)).toEqual({ raw: '', q: undefined });
    expect(searchTerm('  a ')).toEqual({ raw: 'a', q: undefined });
    expect(searchTerm(' TKT-12 ')).toEqual({ raw: 'TKT-12', q: 'TKT-12' });
    expect(searchTerm(['ab', 'cd'])).toEqual({ raw: 'ab', q: 'ab' });
    expect(searchTerm('x'.repeat(150)).q).toHaveLength(100);
  });
});

describe('isResendable', () => {
  it('allows only failed or skipped messages on a real channel', () => {
    expect(isResendable({ status: 'FAILED', channel: 'EMAIL' })).toBe(true);
    expect(isResendable({ status: 'SKIPPED', channel: 'PUSH' })).toBe(true);
    expect(isResendable({ status: 'SENT', channel: 'SMS' })).toBe(false);
    expect(isResendable({ status: 'QUEUED', channel: 'WHATSAPP' })).toBe(false);
    expect(isResendable({ status: 'FAILED', channel: 'IN_APP' })).toBe(false);
  });
});
