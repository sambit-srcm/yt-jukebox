import { NextRequest, NextResponse } from 'next/server';
import { getJukeboxStatusWithValidToken } from '@/lib/youtube-server';

export async function POST(request: NextRequest) {
  try {
    const { videoId, videoTitle } = await request.json();

    if (!videoId) {
      return NextResponse.json(
        { error: 'Missing video ID' },
        { status: 400 }
      );
    }

    const jukeboxStatus = await getJukeboxStatusWithValidToken();
    
    if (!jukeboxStatus || !jukeboxStatus.isActive) {
      return NextResponse.json(
        { error: 'Jukebox is not active. Please ask the host to set up the jukebox.' },
        { status: 403 }
      );
    }
    
    if (!jukeboxStatus.selectedPlaylistId) {
      return NextResponse.json(
        { error: 'No playlist selected. Please ask the host to select a playlist in the admin panel.' },
        { status: 403 }
      );
    }
    
    if (!jukeboxStatus.accessToken) {
      return NextResponse.json(
        { error: 'Unable to authenticate. Please ask the host to reconnect to YouTube.' },
        { status: 403 }
      );
    }
    
    const { selectedPlaylistId: playlistId, accessToken } = jukeboxStatus;

    const response = await fetch(
      'https://www.googleapis.com/youtube/v3/playlistItems?part=snippet',
      {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          snippet: {
            playlistId: playlistId,
            resourceId: {
              kind: 'youtube#video',
              videoId: videoId,
            },
          },
        }),
      }
    );

    if (!response.ok) {
      const error = await response.json();
      console.error('Failed to add to YouTube playlist:', error);
      return NextResponse.json(
        { 
          error: 'Failed to add to YouTube playlist',
          details: error.error?.message || 'Unknown error'
        },
        { status: response.status }
      );
    }

    const result = await response.json();
    return NextResponse.json({
      success: true,
      message: `Successfully added "${videoTitle}" to YouTube playlist`,
      playlistItemId: result.id
    });

  } catch (error) {
    console.error('Add to Playlist Guest API error:', error);
    return NextResponse.json(
      { error: 'Internal server error during playlist addition' },
      { status: 500 }
    );
  }
}
