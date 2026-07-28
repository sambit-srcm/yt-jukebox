import { describe, it, expect } from 'vitest';
import { isTokenExpired } from '@/lib/youtube-tokens-db';
import type { YouTubeTokens } from '@/lib/youtube-tokens-db';

const baseTokens: YouTubeTokens = {
  accessToken: 'tok',
  refreshToken: 'ref',
  scope: 'youtube',
  tokenType: 'Bearer',
  lastUpdated: Date.now(),
  expiryDate: 0, // overridden per test
};

describe('isTokenExpired()', () => {
  it('returns false when token expires well beyond the buffer', () => {
    const tokens = { ...baseTokens, expiryDate: Date.now() + 60 * 60 * 1000 }; // 1 hour
    expect(isTokenExpired(tokens, 5)).toBe(false);
  });

  it('returns true when token expires within the buffer window', () => {
    const tokens = { ...baseTokens, expiryDate: Date.now() + 3 * 60 * 1000 }; // 3 min
    expect(isTokenExpired(tokens, 5)).toBe(true); // 5-min buffer
  });

  it('returns true when token is already expired', () => {
    const tokens = { ...baseTokens, expiryDate: Date.now() - 1000 }; // past
    expect(isTokenExpired(tokens)).toBe(true);
  });

  it('returns false when expiry is exactly at the buffer boundary (strict <)', () => {
    // isTokenExpired uses strict <, so at exactly (now + bufferMs) the token is
    // considered valid — one millisecond less would make it expired.
    const buffer = 5;
    const tokens = { ...baseTokens, expiryDate: Date.now() + buffer * 60 * 1000 };
    expect(isTokenExpired(tokens, buffer)).toBe(false);
  });

  it('respects a custom buffer of 0 — only expired tokens fail', () => {
    const tokens = { ...baseTokens, expiryDate: Date.now() + 1000 }; // 1 sec left
    expect(isTokenExpired(tokens, 0)).toBe(false);
  });
});
