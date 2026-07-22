import { NextRequest, NextResponse } from 'next/server';

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const query = searchParams.get('q');
  const maxResults = searchParams.get('maxResults') || '8';

  if (!query || query.trim().length < 2) {
    return NextResponse.json({ videos: [] });
  }

  try {
    const YOUTUBE_API_KEY = process.env.YOUTUBE_API_KEY;

    if (!YOUTUBE_API_KEY) {
      return NextResponse.json({
        videos: [],
        query,
        source: 'error',
        error: 'YouTube API key not configured',
      });
    }

    const apiUrl = `https://www.googleapis.com/youtube/v3/search?part=snippet&type=video&q=${encodeURIComponent(query)}&maxResults=${maxResults}&videoCategoryId=10&key=${YOUTUBE_API_KEY}`;
    const response = await fetch(apiUrl, { headers: { Accept: 'application/json' } });

    if (response.ok) {
      const data = await response.json();
      const videos = data.items?.map((item: any) => ({
        id: item.id.videoId,
        title: item.snippet.title,
        channel: item.snippet.channelTitle,
        thumbnail: item.snippet.thumbnails?.medium?.url || item.snippet.thumbnails?.default?.url,
      })) || [];
      return NextResponse.json({ videos, query, source: 'youtube' });
    } else {
      const errorData = await response.json();
      console.error('YouTube search API error:', errorData);
      return NextResponse.json({
        videos: [],
        query,
        source: 'error',
        error: errorData.error?.message || 'YouTube API error',
      });
    }
  } catch (error) {
    console.error('Search API error:', error);
    return NextResponse.json(
      { videos: [], query, source: 'error', error: 'Failed to search videos' },
      { status: 500 }
    );
  }
}
