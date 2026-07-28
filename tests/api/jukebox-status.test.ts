// @vitest-environment node
import { describe, it, expect, vi } from 'vitest';
import { mockJukeboxStatus } from '../fixtures';

vi.mock('@/lib/jukebox-status-db', () => ({
  getJukeboxStatus: vi.fn(),
}));

import { GET } from '@/app/api/jukebox/status/route';
import { getJukeboxStatus } from '@/lib/jukebox-status-db';

const mockGetStatus = getJukeboxStatus as ReturnType<typeof vi.fn>;

describe('GET /api/jukebox/status', () => {
  it('returns the full status object when the jukebox is active', async () => {
    mockGetStatus.mockResolvedValue(mockJukeboxStatus);

    const response = await GET();
    const data = await response.json();

    expect(response.status).toBe(200);
    expect(data.isActive).toBe(true);
    expect(data.selectedPlaylistId).toBe(mockJukeboxStatus.selectedPlaylistId);
    expect(data.hostUserId).toBe(mockJukeboxStatus.hostUserId);
  });

  it('returns a safe inactive payload when no status document exists', async () => {
    mockGetStatus.mockResolvedValue(null);

    const response = await GET();
    const data = await response.json();

    expect(response.status).toBe(200);
    expect(data.isActive).toBe(false);
    expect(data.selectedPlaylistId).toBeNull();
    expect(data.hostUserId).toBeNull();
    // Tokens must never appear in the response
    expect(data).not.toHaveProperty('accessToken');
  });

  it('returns 500 when the database throws', async () => {
    mockGetStatus.mockRejectedValue(new Error('Database unavailable'));

    const response = await GET();
    const data = await response.json();

    expect(response.status).toBe(500);
    expect(data.error).toBeTruthy();
  });
});
