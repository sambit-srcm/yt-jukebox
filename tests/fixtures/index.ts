import type { Video } from '@/lib/definitions';

export const mockVideos: Video[] = [
  { id: 'vid1', title: 'Test Song One', channel: 'Artist One', thumbnail: 'https://placehold.co/120x90' },
  { id: 'vid2', title: 'Test Song Two', channel: 'Artist Two', thumbnail: 'https://placehold.co/120x90' },
  { id: 'vid3', title: 'Test Song Three', channel: 'Artist Three', thumbnail: 'https://placehold.co/120x90' },
];

export const mockJukeboxStatus = {
  isActive: true,
  selectedPlaylistId: 'PL_TEST_123',
  hostUserId: 42,
  lastUpdated: Date.now(),
};

export const mockInactiveJukeboxStatus = {
  isActive: false,
  selectedPlaylistId: null,
  hostUserId: null,
  lastUpdated: null,
};

export const mockTokens = {
  accessToken: 'mock-access-token',
  refreshToken: 'mock-refresh-token',
  expiryDate: Date.now() + 3_600_000, // 1 hour from now
  scope: 'https://www.googleapis.com/auth/youtube',
  tokenType: 'Bearer',
  lastUpdated: Date.now(),
};

export const mockExpiredTokens = {
  ...mockTokens,
  accessToken: 'expired-access-token',
  expiryDate: Date.now() - 60_000, // expired 1 minute ago
};

export const mockUser = {
  id: 42,
  email: 'host@test.com',
};
