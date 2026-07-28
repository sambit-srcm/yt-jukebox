// @vitest-environment node
import { describe, it, expect, vi } from 'vitest';
import { NextRequest } from 'next/server';
import { server } from '../mocks/server';
import { http, HttpResponse } from 'msw';
import { mockJukeboxStatus } from '../fixtures';

vi.mock('@/lib/youtube-server', () => ({
  getJukeboxStatusWithValidToken: vi.fn(),
}));

import { POST } from '@/app/api/youtube/add-to-playlist-guest/route';
import { getJukeboxStatusWithValidToken } from '@/lib/youtube-server';

const mockGetJukeboxStatus = getJukeboxStatusWithValidToken as ReturnType<typeof vi.fn>;

function makeRequest(body: object) {
  return new NextRequest('http://localhost/api/youtube/add-to-playlist-guest', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
}

const activeJukebox = {
  ...mockJukeboxStatus,
  accessToken: 'valid-access-token',
};

describe('POST /api/youtube/add-to-playlist-guest', () => {
  it('returns 400 when videoId is missing', async () => {
    mockGetJukeboxStatus.mockResolvedValue(activeJukebox);

    const response = await POST(makeRequest({ videoTitle: 'No ID' }));
    const data = await response.json();

    expect(response.status).toBe(400);
    expect(data.error).toMatch(/missing video id/i);
  });

  it('returns 403 when the jukebox is not active', async () => {
    mockGetJukeboxStatus.mockResolvedValue(null);

    const response = await POST(makeRequest({ videoId: 'vid1', videoTitle: 'Test' }));
    const data = await response.json();

    expect(response.status).toBe(403);
    expect(data.error).toMatch(/not active/i);
  });

  it('returns 403 when no playlist is selected', async () => {
    mockGetJukeboxStatus.mockResolvedValue({
      ...activeJukebox,
      selectedPlaylistId: null,
    });

    const response = await POST(makeRequest({ videoId: 'vid1', videoTitle: 'Test' }));
    const data = await response.json();

    expect(response.status).toBe(403);
    expect(data.error).toMatch(/no playlist selected/i);
  });

  it('returns 403 when no valid access token is available', async () => {
    mockGetJukeboxStatus.mockResolvedValue({
      ...activeJukebox,
      accessToken: null,
    });

    const response = await POST(makeRequest({ videoId: 'vid1', videoTitle: 'Test' }));
    const data = await response.json();

    expect(response.status).toBe(403);
    expect(data.error).toMatch(/authenticate/i);
  });

  it('returns success with playlistItemId when YouTube API accepts the song', async () => {
    mockGetJukeboxStatus.mockResolvedValue(activeJukebox);

    const response = await POST(makeRequest({ videoId: 'vid1', videoTitle: 'Test Song' }));
    const data = await response.json();

    expect(response.status).toBe(200);
    expect(data.success).toBe(true);
    expect(data.playlistItemId).toBe('playlist-item-id-123');
  });

  it('proxies the YouTube API error status and message on failure', async () => {
    mockGetJukeboxStatus.mockResolvedValue(activeJukebox);

    server.use(
      http.post('https://www.googleapis.com/youtube/v3/playlistItems', () =>
        HttpResponse.json(
          { error: { message: 'Video not found', code: 404 } },
          { status: 404 }
        )
      )
    );

    const response = await POST(makeRequest({ videoId: 'bad-id', videoTitle: 'Test' }));
    const data = await response.json();

    expect(response.status).toBe(404);
    expect(data.error).toBeTruthy();
    expect(data.details).toMatch(/video not found/i);
  });
});
