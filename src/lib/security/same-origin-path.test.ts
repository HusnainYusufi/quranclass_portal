import { describe, expect, it } from 'vitest';
import { sameOriginPath } from './same-origin-path';

describe('sameOriginPath', () => {
  it('keeps paths on this site, with query and hash', () => {
    expect(sameOriginPath('/en/app/classes?tab=past#today')).toBe('/en/app/classes?tab=past#today');
    expect(sameOriginPath('/ur/dashboard')).toBe('/ur/dashboard');
  });

  it('refuses values a browser would send off-site', () => {
    for (const value of [
      'https://evil.com',
      '//evil.com',
      '/\\evil.com',
      '/\t/evil.com',
      '/\n/evil.com',
      'javascript:alert(1)',
      'en/app',
      '',
    ]) {
      expect(sameOriginPath(value)).toBeNull();
    }
  });
});
