'use server';

import { revalidatePath } from 'next/cache';
import { requireUser } from './auth';
import { setSelectedPlaylist, logoutHost } from './youtube';

export async function selectPlaylistAction(playlistId: string): Promise<{ error?: string }> {
  try {
    const user = await requireUser();
    await setSelectedPlaylist(user.id, playlistId);
    revalidatePath('/host');
    return {};
  } catch (error: any) {
    console.error('Failed to select playlist:', error);
    return { error: error.message || 'Failed to select playlist.' };
  }
}

export async function disconnectYoutubeAction(): Promise<void> {
  const user = await requireUser();
  await logoutHost(user.id);
  revalidatePath('/host');
}
