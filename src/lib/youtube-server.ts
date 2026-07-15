import 'server-only';
import type { Video } from './definitions';
import { getJukeboxStatus } from './jukebox-status-db';
import { getValidAccessToken } from './youtube-tokens-db';

/**
 * Get the public jukebox status plus a fresh, valid access token for its
 * active host (auto-refreshed if needed). Returns null if the jukebox isn't
 * active or the host's token can't be refreshed.
 */
export async function getJukeboxStatusWithValidToken() {
  const status = await getJukeboxStatus();

  if (!status || !status.isActive || !status.hostUserId) {
    return null;
  }

  const accessToken = await getValidAccessToken(status.hostUserId);

  if (!accessToken) {
    console.error('Failed to get valid access token for host:', status.hostUserId);
    return null;
  }

  return {
    isActive: status.isActive,
    selectedPlaylistId: status.selectedPlaylistId,
    hostUserId: status.hostUserId,
    accessToken,
  };
}

/**
 * Fetch the current playlist from YouTube (server-side only)
 */
export async function getPlaylist(): Promise<Video[]> {
  try {
    const status = await getJukeboxStatusWithValidToken();

    if (!status || !status.selectedPlaylistId || !status.accessToken) {
      console.log('No active jukebox or playlist selected, returning empty queue');
      return [];
    }

    const response = await fetch(
      `https://www.googleapis.com/youtube/v3/playlistItems?part=snippet&playlistId=${status.selectedPlaylistId}&maxResults=50`,
      {
        headers: {
          'Authorization': `Bearer ${status.accessToken}`,
        },
      }
    );

    if (!response.ok) {
      console.error('Failed to fetch playlist items from YouTube');
      return [];
    }

    const data = await response.json();

    const videos: Video[] = data.items?.map((item: any) => ({
      id: item.snippet.resourceId.videoId,
      title: item.snippet.title,
      channel: item.snippet.channelTitle || item.snippet.videoOwnerChannelTitle || 'Unknown',
      thumbnail: item.snippet.thumbnails?.default?.url || 'https://placehold.co/120x90/1f2937/ffffff?text=Video',
    })) || [];

    console.log(`Fetched ${videos.length} songs from YouTube playlist`);
    return videos;

  } catch (error) {
    console.error('Failed to get playlist from YouTube, returning empty array:', error);
    return [];
  }
}
