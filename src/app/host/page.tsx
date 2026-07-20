import { redirect } from 'next/navigation';
import { getCurrentUser } from '@/lib/auth';
import { isHostAuthenticated, handleOAuthCallback, getYoutubeAuthUrl, getUserPlaylists, type Playlist } from '@/lib/youtube';
import { getPlaylistSettings } from '@/lib/playlist-db';
import { HostPageClient } from '@/components/HostPageClient';

const CONNECT_ERRORS: Record<string, string> = {
  denied: 'YouTube access was denied. Nothing was connected.',
  state_mismatch:
    'That YouTube connection link was invalid or not started from this page. For your security, nothing was connected — please try again.',
  exchange_failed:
    "Couldn't complete the YouTube connection. The link may have already been used or expired — please try connecting again.",
};

export default async function HostPage({
  searchParams,
}: {
  searchParams: Promise<{ code?: string; state?: string; error?: string; connect_error?: string }>;
}) {
  const user = await getCurrentUser();
  if (!user) {
    redirect('/login');
  }

  const { code, state, error, connect_error: connectErrorParam } = await searchParams;

  // Google redirects back with ?error=access_denied when the host declines consent.
  if (error) {
    redirect('/host?connect_error=denied');
  }

  if (code) {
    let failure: string | null = null;

    // OAuth CSRF check: `state` must match the session user this flow started from,
    // otherwise an attacker could link their own YouTube account to this jukebox.
    if (state !== String(user.id)) {
      console.error('OAuth state mismatch for user', user.id, '- refusing code exchange');
      failure = 'state_mismatch';
    } else {
      try {
        await handleOAuthCallback(user.id, code);
      } catch (err) {
        // Authorization codes are single-use, so a refresh or back-nav on this URL
        // lands here. Degrade to a message instead of throwing a 500.
        console.error('YouTube OAuth callback failed:', err);
        failure = 'exchange_failed';
      }
    }

    // redirect() signals via a thrown NEXT_REDIRECT, so it must stay outside the
    // try/catch above or the redirect itself would be swallowed as a failure.
    redirect(failure ? `/host?connect_error=${failure}` : '/host');
  }

  const isYoutubeConnected = await isHostAuthenticated(user.id);

  // getUserPlaylists throws if the token became unusable since the check above.
  // Degrade to an empty list so the panel still renders instead of 500-ing.
  let settings = null;
  let playlists: Playlist[] = [];
  if (isYoutubeConnected) {
    try {
      [settings, playlists] = await Promise.all([
        getPlaylistSettings(user.id),
        getUserPlaylists(user.id),
      ]);
    } catch (err) {
      console.error('Failed to load host playlists:', err);
    }
  }

  return (
    <HostPageClient
      isYoutubeConnected={isYoutubeConnected}
      authUrl={getYoutubeAuthUrl(user.id)}
      initialPlaylists={playlists}
      initialSelectedPlaylistId={settings?.selectedPlaylistId ?? null}
      connectError={connectErrorParam ? CONNECT_ERRORS[connectErrorParam] ?? CONNECT_ERRORS.exchange_failed : null}
    />
  );
}
