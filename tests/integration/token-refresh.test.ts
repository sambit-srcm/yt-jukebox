// @vitest-environment node
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { server } from '../mocks/server';
import { http, HttpResponse } from 'msw';
import { mockTokens, mockExpiredTokens } from '../fixtures';

// vi.hoisted so these are available when the mock factory runs
const { mockWhere, mockUpdateSet } = vi.hoisted(() => ({
  mockWhere: vi.fn(),
  mockUpdateSet: vi.fn().mockResolvedValue(undefined),
}));

vi.mock('@/db', () => ({
  db: {
    select: () => ({ from: () => ({ where: mockWhere }) }),
    update: () => ({ set: (values: any) => ({ where: () => mockUpdateSet(values) }) }),
  },
}));

import { getValidAccessToken } from '@/lib/youtube-tokens-db';

describe('getValidAccessToken()', () => {
  const userId = 42;

  beforeEach(() => {
    mockWhere.mockReset();
    mockUpdateSet.mockClear();
    // refreshAccessToken checks these before making any network call
    process.env.NEXT_PUBLIC_YOUTUBE_CLIENT_ID = 'test-client-id';
    process.env.YOUTUBE_CLIENT_SECRET = 'test-client-secret';
  });

  afterEach(() => {
    delete process.env.NEXT_PUBLIC_YOUTUBE_CLIENT_ID;
    delete process.env.YOUTUBE_CLIENT_SECRET;
  });

  it('returns the stored access token when it is still fresh', async () => {
    mockWhere.mockResolvedValue([mockTokens]);

    const token = await getValidAccessToken(userId);

    expect(token).toBe(mockTokens.accessToken);
    // Should NOT have called the refresh endpoint
    expect(mockUpdateSet).not.toHaveBeenCalled();
  });

  it('refreshes and returns a new token when the stored token is expired', async () => {
    mockWhere.mockResolvedValue([mockExpiredTokens]);

    const token = await getValidAccessToken(userId);

    // Default MSW handler returns 'refreshed-access-token'
    expect(token).toBe('refreshed-access-token');
    expect(mockUpdateSet).toHaveBeenCalled();
  });

  it('returns null when no token row exists in the database', async () => {
    mockWhere.mockResolvedValue([]);

    const token = await getValidAccessToken(userId);

    expect(token).toBeNull();
  });

  it('returns null when the token refresh endpoint responds with an error', async () => {
    mockWhere.mockResolvedValue([mockExpiredTokens]);

    server.use(
      http.post('https://oauth2.googleapis.com/token', () =>
        HttpResponse.json({ error: 'invalid_grant' }, { status: 400 })
      )
    );

    const token = await getValidAccessToken(userId);

    expect(token).toBeNull();
  });
});
