import 'server-only';
import { eq } from 'drizzle-orm';
import { db } from '@/db';
import { playlistSettings } from '@/db/schema';

export interface PlaylistSettings {
  selectedPlaylistId: string | null;
  lastUpdated: number;
}

export async function getPlaylistSettings(userId: number): Promise<PlaylistSettings | null> {
  const [row] = await db.select().from(playlistSettings).where(eq(playlistSettings.userId, userId));
  return row ?? null;
}

export async function updateSelectedPlaylist(userId: number, playlistId: string | null): Promise<void> {
  const lastUpdated = Date.now();
  await db
    .insert(playlistSettings)
    .values({ userId, selectedPlaylistId: playlistId, lastUpdated })
    .onConflictDoUpdate({
      target: playlistSettings.userId,
      set: { selectedPlaylistId: playlistId, lastUpdated },
    });
  console.log(`Updated selected playlist for user ${userId}: ${playlistId}`);
}

export async function clearPlaylistSettings(userId: number): Promise<void> {
  await db.delete(playlistSettings).where(eq(playlistSettings.userId, userId));
  console.log(`Cleared playlist settings for user ${userId}`);
}
