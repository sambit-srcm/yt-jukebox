import { setupServer } from 'msw/node';
import { http, HttpResponse } from 'msw';
import { mockVideos, mockJukeboxStatus } from '../fixtures';

// Default MSW handlers — individual tests can override these with server.use(...)
export const handlers = [
  // YouTube search API
  http.get('https://www.googleapis.com/youtube/v3/search', () => {
    return HttpResponse.json({
      items: mockVideos.map(v => ({
        id: { videoId: v.id },
        snippet: {
          title: v.title,
          channelTitle: v.channel,
          thumbnails: { medium: { url: v.thumbnail } },
        },
      })),
    });
  }),

  // YouTube playlist items (add to playlist)
  http.post('https://www.googleapis.com/youtube/v3/playlistItems', () => {
    return HttpResponse.json({ id: 'playlist-item-id-123' });
  }),

  // Google token refresh endpoint
  http.post('https://oauth2.googleapis.com/token', () => {
    return HttpResponse.json({
      access_token: 'refreshed-access-token',
      refresh_token: 'new-refresh-token',
      expires_in: 3600,
      token_type: 'Bearer',
    });
  }),

  // Internal app API — add to playlist (guest)
  http.post('http://localhost:9002/api/youtube/add-to-playlist-guest', () => {
    return HttpResponse.json({ success: true, playlistItemId: 'item-abc-123' });
  }),

  // Internal app API — jukebox status
  http.get('http://localhost:9002/api/jukebox/status', () => {
    return HttpResponse.json(mockJukeboxStatus);
  }),

  // Internal app API — playlist
  http.get('http://localhost:9002/api/playlist', () => {
    return HttpResponse.json({ playlist: mockVideos });
  }),
];

export const server = setupServer(...handlers);
