'use server';

import { revalidatePath } from 'next/cache';
import { searchVideos } from './youtube';
import type { Video } from './definitions';

export interface SearchState {
  songs?: Video[];
  error?: string | null;
}

export async function searchSongsAction(
  _prevState: SearchState,
  formData: FormData
): Promise<SearchState> {
  const query = formData.get('query') as string;

  if (!query) {
    return { songs: [] };
  }

  try {
    const songs = await searchVideos(query);
    if (songs.length === 0) {
      return { songs: [], error: 'No songs found for your query.' };
    }
    return { songs };
  } catch (error) {
    return { error: 'Failed to search for songs.' };
  }
}

export async function addSongToPlaylistAction(video: Video) {
  try {
    const baseUrl = process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:9002';
    const response = await fetch(`${baseUrl}/api/youtube/add-to-playlist-guest`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        videoId: video.id,
        videoTitle: video.title,
      }),
    });

    if (!response.ok) {
      const error = await response.json();
      console.error('Failed to add song:', error);
      return { error: error.error || 'Failed to add song to playlist.' };
    }

    revalidatePath('/');
    return { success: true };
  } catch (error: any) {
    console.error('Error adding song:', error);
    return { error: error.message || 'Failed to add song to playlist.' };
  }
}
