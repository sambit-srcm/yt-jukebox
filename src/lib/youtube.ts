import 'server-only';
import type { Video } from '@/lib/definitions';
import placeholderData from '@/lib/placeholder-images.json';
import {
  getValidAccessToken,
  saveYouTubeTokens,
  clearYouTubeTokens,
} from '@/lib/youtube-tokens-db';
import { updateSelectedPlaylist, clearPlaylistSettings } from '@/lib/playlist-db';
import { updateJukeboxStatus, deactivateJukeboxIfHost } from '@/lib/jukebox-status-db';
import { getJukeboxStatusWithValidToken } from '@/lib/youtube-server';

export interface Playlist {
  id: string;
  title: string;
  description?: string;
  itemCount: number;
  thumbnail?: string;
}

const MOCK_SEARCH_RESULTS: Video[] = placeholderData.placeholderImages.map(
  (p, index) => ({
    id: `VIDEO_${index + 1}`,
    title: p.description,
    channel: 'Various Artists',
    thumbnail: p.imageUrl,
  })
);

export async function isHostAuthenticated(userId: number): Promise<boolean> {
  return !!(await getValidAccessToken(userId));
}

// Build the Google OAuth consent URL for a host to connect their YouTube account
export function getYoutubeAuthUrl(userId: number): string {
  const YOUTUBE_CLIENT_ID = process.env.NEXT_PUBLIC_YOUTUBE_CLIENT_ID;

  if (!YOUTUBE_CLIENT_ID || YOUTUBE_CLIENT_ID === 'your_youtube_client_id_here') {
    console.warn('YouTube credentials not configured, using mock authentication');
    // Carries `state` like the real flow so the callback's CSRF check
    // behaves identically in mock mode.
    return `/host?code=mock_auth_code&state=${userId}`;
  }

  const YOUTUBE_REDIRECT_URI = process.env.NEXT_PUBLIC_YOUTUBE_REDIRECT_URI || 'http://localhost:9002/host';
  const params = new URLSearchParams({
    client_id: YOUTUBE_CLIENT_ID,
    redirect_uri: YOUTUBE_REDIRECT_URI,
    response_type: 'code',
    scope: [
      'https://www.googleapis.com/auth/youtube.readonly',
      'https://www.googleapis.com/auth/youtube.force-ssl',
    ].join(' '),
    access_type: 'offline',
    prompt: 'consent',
    state: String(userId),
  });

  return `https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`;
}

// Handle the OAuth callback and exchange code for tokens
export async function handleOAuthCallback(userId: number, code?: string): Promise<void> {
  const YOUTUBE_CLIENT_ID = process.env.NEXT_PUBLIC_YOUTUBE_CLIENT_ID;
  const YOUTUBE_CLIENT_SECRET = process.env.YOUTUBE_CLIENT_SECRET;

  if (!YOUTUBE_CLIENT_ID || YOUTUBE_CLIENT_ID === 'your_youtube_client_id_here' || !code) {
    console.warn('Using mock authentication');
    await saveYouTubeTokens(userId, {
      accessToken: 'mock_access_token_for_' + userId,
      refreshToken: 'mock_refresh_token',
      expiresIn: 3600,
    });
    console.log(`Host authenticated for user ${userId} (mock tokens)`);
    return;
  }

  if (!YOUTUBE_CLIENT_SECRET) {
    throw new Error('YOUTUBE_CLIENT_SECRET is not configured on the server');
  }

  const YOUTUBE_REDIRECT_URI = process.env.NEXT_PUBLIC_YOUTUBE_REDIRECT_URI || 'http://localhost:9002/host';

  const tokenResponse = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      client_id: YOUTUBE_CLIENT_ID,
      client_secret: YOUTUBE_CLIENT_SECRET,
      code,
      grant_type: 'authorization_code',
      redirect_uri: YOUTUBE_REDIRECT_URI,
    }),
  });

  if (!tokenResponse.ok) {
    const errorText = await tokenResponse.text();
    console.error('Google token exchange failed:', errorText);
    throw new Error('Failed to exchange code for tokens');
  }

  const tokens = await tokenResponse.json();

  await saveYouTubeTokens(userId, {
    accessToken: tokens.access_token,
    refreshToken: tokens.refresh_token,
    expiresIn: tokens.expires_in,
    tokenType: tokens.token_type,
  });

  console.log(`Host authenticated for user ${userId} with real YouTube tokens`);
}

// Search for videos on YouTube
export async function searchVideos(query: string): Promise<Video[]> {
  console.log(`Searching for: ${query}`);

  if (!query) {
    return [];
  }

  try {
    // Use the active jukebox host's OAuth token, if the jukebox is live
    const hostStatus = await getJukeboxStatusWithValidToken();
    const accessToken = hostStatus?.accessToken ?? null;

    if (accessToken) {
      const response = await fetch(
        `https://www.googleapis.com/youtube/v3/search?part=snippet&type=video&q=${encodeURIComponent(query)}&maxResults=10`,
        { headers: { 'Authorization': `Bearer ${accessToken}` } }
      );

      if (!response.ok) {
        const error = await response.json();
        console.error('YouTube search API error:', error);
        throw new Error(`Search failed: ${error.error?.message || 'Unknown error'}`);
      }

      const data = await response.json();
      const videos: Video[] = data.items?.map((item: any) => ({
        id: item.id.videoId,
        title: item.snippet.title,
        channel: item.snippet.channelTitle,
        thumbnail: item.snippet.thumbnails?.medium?.url || item.snippet.thumbnails?.default?.url,
      })) || [];

      console.log(`Found ${videos.length} real YouTube videos for query: ${query}`);
      return videos;
    }

    // No host token available — fall back to the public server key
    const YOUTUBE_API_KEY = process.env.YOUTUBE_API_KEY;
    if (YOUTUBE_API_KEY) {
      const response = await fetch(
        `https://www.googleapis.com/youtube/v3/search?part=snippet&type=video&q=${encodeURIComponent(query)}&maxResults=10&key=${YOUTUBE_API_KEY}`
      );

      if (response.ok) {
        const data = await response.json();
        const videos: Video[] = data.items?.map((item: any) => ({
          id: item.id.videoId,
          title: item.snippet.title,
          channel: item.snippet.channelTitle,
          thumbnail: item.snippet.thumbnails?.medium?.url || item.snippet.thumbnails?.default?.url,
        })) || [];

        console.log(`Found ${videos.length} real YouTube videos (public key) for query: ${query}`);
        return videos;
      }
      console.error('Public YouTube search failed, falling back to mock data');
    }

    console.log('No YouTube credentials available, using mock search results');
    return MOCK_SEARCH_RESULTS.filter((video) =>
      video.title.toLowerCase().includes(query.toLowerCase())
    );

  } catch (error) {
    console.error('Failed to search YouTube, falling back to mock data:', error);
    return MOCK_SEARCH_RESULTS.filter((video) =>
      video.title.toLowerCase().includes(query.toLowerCase())
    );
  }
}

// Fetch the host's real YouTube playlists
export async function getUserPlaylists(userId: number): Promise<Playlist[]> {
  const accessToken = await getValidAccessToken(userId);
  if (!accessToken) {
    throw new Error('Host is not connected to a YouTube account.');
  }

  try {
    console.log('Fetching playlists from YouTube API...');

    const response = await fetch(
      'https://www.googleapis.com/youtube/v3/playlists?part=snippet,contentDetails&mine=true&maxResults=50',
      { headers: { 'Authorization': `Bearer ${accessToken}` } }
    );

    if (!response.ok) {
      const error = await response.json();
      console.error('YouTube API error:', error);
      throw new Error(`Failed to fetch playlists: ${error.error?.message || 'Unknown error'}`);
    }

    const data = await response.json();

    const playlists: Playlist[] = data.items?.map((item: any) => ({
      id: item.id,
      title: item.snippet.title,
      description: item.snippet.description,
      itemCount: item.contentDetails?.itemCount || 0,
      thumbnail: item.snippet.thumbnails?.default?.url || 'https://placehold.co/120x90/1f2937/ffffff?text=Playlist',
    })) || [];

    console.log(`Fetched ${playlists.length} real playlists from YouTube`);
    return playlists;

  } catch (error) {
    console.error('Failed to fetch real playlists, falling back to mock data:', error);

    return [
      { id: 'PL_MOCK_1', title: 'My Favorites', description: 'My personal favorite songs', itemCount: 25, thumbnail: 'https://placehold.co/120x90/1f2937/ffffff?text=My+Favorites' },
      { id: 'PL_MOCK_2', title: 'Party Mix', description: 'Great songs for parties', itemCount: 50, thumbnail: 'https://placehold.co/120x90/1f2937/ffffff?text=Party+Mix' },
      { id: 'PL_MOCK_3', title: 'Chill Vibes', description: 'Relaxing music collection', itemCount: 30, thumbnail: 'https://placehold.co/120x90/1f2937/ffffff?text=Chill+Vibes' },
      { id: 'PL_MOCK_4', title: 'Jukebox Queue', description: 'Songs added by guests', itemCount: 0, thumbnail: 'https://placehold.co/120x90/1f2937/ffffff?text=Jukebox+Queue' },
    ];
  }
}

// Set the selected playlist for adding songs, and activate the jukebox
export async function setSelectedPlaylist(userId: number, playlistId: string): Promise<void> {
  const accessToken = await getValidAccessToken(userId);
  if (!accessToken) {
    throw new Error('Host is not connected to YouTube. Please reconnect.');
  }

  await updateSelectedPlaylist(userId, playlistId);
  await updateJukeboxStatus({ isActive: true, selectedPlaylistId: playlistId, hostUserId: userId });

  console.log(`Selected playlist: ${playlistId} (jukebox status updated)`);
}

// Disconnect the host's YouTube account and clear their settings
export async function logoutHost(userId: number): Promise<void> {
  await clearPlaylistSettings(userId);
  await clearYouTubeTokens(userId);
  await deactivateJukeboxIfHost(userId);
  console.log('Host logged out, YouTube tokens and playlist settings cleared.');
}
