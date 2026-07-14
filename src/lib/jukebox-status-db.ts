import 'server-only';
import { eq } from 'drizzle-orm';
import { db } from '@/db';
import { jukeboxStatus } from '@/db/schema';

export interface JukeboxStatus {
  isActive: boolean;
  selectedPlaylistId: string | null;
  hostUserId: number | null;
  lastUpdated: number;
}

/**
 * Get the current jukebox status (public, safe to expose to any visitor)
 */
export async function getJukeboxStatus(): Promise<JukeboxStatus | null> {
  const [row] = await db.select().from(jukeboxStatus).where(eq(jukeboxStatus.id, 1));
  return row ?? null;
}

/**
 * Update jukebox status (only the host does this). Tokens are stored
 * separately in youtube_auth, never in this public-facing row.
 */
export async function updateJukeboxStatus(status: {
  isActive: boolean;
  selectedPlaylistId: string | null;
  hostUserId: number;
}): Promise<void> {
  const lastUpdated = Date.now();
  await db
    .insert(jukeboxStatus)
    .values({ id: 1, ...status, lastUpdated })
    .onConflictDoUpdate({ target: jukeboxStatus.id, set: { ...status, lastUpdated } });
  console.log('Updated jukebox status (tokens managed separately in youtube_auth)');
}

/**
 * Deactivate the jukebox if the given user is currently the active host.
 * Used when a host disconnects YouTube or logs out, so a stale hostUserId
 * with no valid tokens doesn't linger and break guest requests.
 */
export async function deactivateJukeboxIfHost(userId: number): Promise<void> {
  const status = await getJukeboxStatus();
  if (!status || status.hostUserId !== userId) return;

  await db
    .update(jukeboxStatus)
    .set({ isActive: false, lastUpdated: Date.now() })
    .where(eq(jukeboxStatus.id, 1));
  console.log(`Deactivated jukebox (host ${userId} disconnected)`);
}
