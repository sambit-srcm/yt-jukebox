import { NextResponse } from 'next/server';
import { getJukeboxStatus } from '@/lib/jukebox-status-db';

export async function GET() {
  try {
    const status = await getJukeboxStatus();

    if (!status) {
      return NextResponse.json({
        isActive: false,
        selectedPlaylistId: null,
        hostUserId: null,
        lastUpdated: null,
      });
    }

    return NextResponse.json(status);
  } catch (error) {
    console.error('Failed to fetch jukebox status:', error);
    return NextResponse.json(
      { error: 'Failed to fetch jukebox status' },
      { status: 500 }
    );
  }
}
