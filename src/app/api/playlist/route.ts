import { NextResponse } from 'next/server';
import { getPlaylist } from '@/lib/youtube-server';

export async function GET() {
  try {
    const playlist = await getPlaylist();
    return NextResponse.json({ playlist });
  } catch (error) {
    console.error('Failed to fetch playlist:', error);
    return NextResponse.json(
      { error: 'Failed to fetch playlist', playlist: [] },
      { status: 500 }
    );
  }
}

