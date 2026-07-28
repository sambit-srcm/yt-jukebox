// @vitest-environment node
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { server } from '../mocks/server';
import { http, HttpResponse } from 'msw';
import { mockVideos } from '../fixtures';

// Mock next/cache before importing actions
vi.mock('next/cache', () => ({ revalidatePath: vi.fn() }));

// Mock searchVideos — actions.ts calls it server-side
vi.mock('@/lib/youtube', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/youtube')>();
  return {
    ...actual,
    searchVideos: vi.fn(),
  };
});

// Import after mocks are in place
import { searchSongsAction, addSongToPlaylistAction } from '@/lib/actions';
import { searchVideos } from '@/lib/youtube';

const mockSearchVideos = searchVideos as ReturnType<typeof vi.fn>;

describe('searchSongsAction()', () => {
  beforeEach(() => {
    mockSearchVideos.mockResolvedValue(mockVideos);
  });

  it('returns songs when results are found', async () => {
    const formData = new FormData();
    formData.set('query', 'test song');

    const result = await searchSongsAction({ songs: [] }, formData);

    expect(result.songs).toHaveLength(mockVideos.length);
    expect(result.songs![0].title).toBe(mockVideos[0].title);
    expect(result.error).toBeUndefined();
  });

  it('returns an error message when no results are found', async () => {
    mockSearchVideos.mockResolvedValue([]);
    const formData = new FormData();
    formData.set('query', 'nothing here');

    const result = await searchSongsAction({ songs: [] }, formData);

    expect(result.songs).toHaveLength(0);
    expect(result.error).toMatch(/no songs found/i);
  });

  it('returns empty songs for an empty query without calling search', async () => {
    const formData = new FormData();
    formData.set('query', '');

    const result = await searchSongsAction({ songs: [] }, formData);

    expect(result.songs).toHaveLength(0);
    expect(mockSearchVideos).not.toHaveBeenCalled();
  });

  it('returns an error when searchVideos throws', async () => {
    mockSearchVideos.mockRejectedValue(new Error('API down'));
    const formData = new FormData();
    formData.set('query', 'test');

    const result = await searchSongsAction({ songs: [] }, formData);

    expect(result.error).toMatch(/failed to search/i);
  });
});

describe('addSongToPlaylistAction()', () => {
  const video = mockVideos[0];

  it('returns success when the API call succeeds', async () => {
    const result = await addSongToPlaylistAction(video);
    expect(result).toEqual({ success: true });
  });

  it('returns the error message when the API responds with an error', async () => {
    server.use(
      http.post('http://localhost:9002/api/youtube/add-to-playlist-guest', () =>
        HttpResponse.json(
          { error: 'Jukebox is not active. Please ask the host to set up the jukebox.' },
          { status: 403 }
        )
      )
    );

    const result = await addSongToPlaylistAction(video);

    expect(result.error).toMatch(/Jukebox is not active/);
  });

  it('returns a generic error on network failure', async () => {
    server.use(
      http.post('http://localhost:9002/api/youtube/add-to-playlist-guest', () =>
        HttpResponse.error()
      )
    );

    const result = await addSongToPlaylistAction(video);

    expect(result.error).toBeTruthy();
  });
});
