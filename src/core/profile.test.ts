// @vitest-environment node
import { profileUrl } from './profile.ts';

describe('profileUrl', () => {
  it('rebuilds the canonical profile URL from the username', () => {
    expect(profileUrl('mutual_003')).toBe('https://www.instagram.com/mutual_003');
  });

  it('keeps dots and underscores, and escapes anything unexpected', () => {
    expect(profileUrl('le.petit_atelier')).toBe('https://www.instagram.com/le.petit_atelier');
    expect(profileUrl('a/b?c')).toBe('https://www.instagram.com/a%2Fb%3Fc');
  });
});
