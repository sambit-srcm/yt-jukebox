'use client';

import Link from 'next/link';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import type { Playlist } from '@/lib/youtube';
import { CheckCircle, LogIn, LogOut, Loader2, Music, Settings, LinkIcon, Unlink } from 'lucide-react';
import { useEffect, useState, useTransition } from 'react';
import AutomixPlayer from '@/components/AutomixPlayer';
import type { Video } from '@/lib/definitions';
import { useToast } from '@/hooks/use-toast';
import { selectPlaylistAction, disconnectYoutubeAction } from '@/lib/host-actions';
import { logoutAction } from '@/lib/auth-actions';

interface HostPageClientProps {
  isYoutubeConnected: boolean;
  authUrl: string;
  initialPlaylists: Playlist[];
  initialSelectedPlaylistId: string | null;
  connectError?: string | null;
}

export function HostPageClient({
  isYoutubeConnected,
  authUrl,
  initialPlaylists,
  initialSelectedPlaylistId,
  connectError = null,
}: HostPageClientProps) {
  const [isLoggingOut, startLogout] = useTransition();
  const [isDisconnecting, startDisconnect] = useTransition();
  const [isSelecting, startSelect] = useTransition();
  const { toast } = useToast();

  const [selectedPlaylistId, setSelectedPlaylistId] = useState(initialSelectedPlaylistId);
  const [queueVideos, setQueueVideos] = useState<Video[]>([]);

  // Fetch current queue videos periodically (host-side)
  useEffect(() => {
    if (!isYoutubeConnected) return;
    let cancelled = false;
    const fetchQueue = async () => {
      try {
        const res = await fetch('/api/playlist');
        if (!res.ok) return;
        const data = await res.json();
        const vids: Video[] = (data.playlist || []);
        if (!cancelled) {
          setQueueVideos(prev => {
            if (prev.length !== vids.length) return vids;
            const hasChanged = prev.some((p, i) => p.id !== vids[i]?.id);
            return hasChanged ? vids : prev;
          });
        }
      } catch (_) {}
    };
    fetchQueue();
    const i = setInterval(fetchQueue, 60000);
    return () => { cancelled = true; clearInterval(i); };
  }, [isYoutubeConnected]);

  const handlePlaylistSelect = (playlistId: string) => {
    startSelect(async () => {
      const result = await selectPlaylistAction(playlistId);
      if (result.error) {
        toast({ variant: 'destructive', title: 'Failed to select playlist', description: result.error });
        return;
      }
      setSelectedPlaylistId(playlistId);
    });
  };

  const handleDisconnectYouTube = () => {
    startDisconnect(async () => {
      await disconnectYoutubeAction();
    });
  };

  const handleLogout = () => {
    startLogout(async () => {
      await logoutAction();
    });
  };

  return (
    <div className="flex min-h-screen w-full flex-col items-center justify-center bg-background px-3 py-6 sm:px-4 sm:py-8 md:p-6 lg:p-8 overflow-x-hidden">
      <div className="w-full max-w-2xl space-y-3 sm:space-y-4 md:space-y-6">
        {/* Main Host Panel */}
        <Card className="shadow-2xl">
          <CardHeader className="text-center">
            <CardTitle className="text-2xl md:text-3xl font-headline">Host Control Panel</CardTitle>
            <CardDescription className="text-xs md:text-sm">
              {isYoutubeConnected
                ? 'Your YouTube account is linked. You can disconnect and link a different account below.'
                : 'Connect your YouTube account to get started.'}
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col items-center gap-6">
            {connectError && (
              <div
                role="alert"
                className="w-full rounded-lg border border-destructive/40 bg-destructive/10 p-3 text-center text-xs sm:text-sm text-destructive"
              >
                {connectError}
              </div>
            )}
            {isYoutubeConnected ? (
              <div className="flex flex-col items-center gap-4 text-center w-full">
                <CheckCircle className="h-12 w-12 md:h-16 md:w-16 text-green-500" />
                <div>
                  <p className="text-base md:text-lg font-semibold">YouTube Account Connected</p>
                  <p className="text-xs md:text-sm text-muted-foreground mt-1">
                    Guests can now add songs to your selected playlist.
                  </p>
                </div>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={handleDisconnectYouTube}
                  disabled={isDisconnecting}
                  className="text-destructive border-destructive/40 hover:bg-destructive/10 hover:text-destructive"
                >
                  {isDisconnecting
                    ? <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    : <Unlink className="mr-2 h-4 w-4" />}
                  Disconnect YouTube Account
                </Button>
              </div>
            ) : (
              <div className="flex flex-col items-center gap-4 text-center">
                <LinkIcon className="h-10 w-10 text-muted-foreground/50" />
                <p className="text-sm text-muted-foreground">
                  Connect your YouTube account so guests can add songs to your playlist.
                </p>
                <Button asChild size="lg">
                  <Link href={authUrl}>
                    <LogIn className="mr-2 h-4 w-4" />
                    Connect with Google
                  </Link>
                </Button>
              </div>
            )}
            <div className="flex flex-col items-center gap-2 w-full border-t pt-4">
              <Button onClick={handleLogout} variant="destructive" size="sm" disabled={isLoggingOut}>
                {isLoggingOut ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <LogOut className="mr-2 h-4 w-4" />}
                Log Out
              </Button>
              <Button variant="link" asChild className="text-xs">
                <Link href="/">Back to Jukebox</Link>
              </Button>
            </div>
          </CardContent>
        </Card>

        {/* Playlist Selection */}
        {isYoutubeConnected && (
          <Card className="shadow-2xl">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Music className="h-5 w-5" />
                Playlist Selection
              </CardTitle>
              <CardDescription>
                Choose which playlist guests can add songs to.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {isSelecting ? (
                <div className="flex items-center justify-center py-8">
                  <Loader2 className="h-8 w-8 animate-spin" />
                  <span className="ml-2">Updating playlist...</span>
                </div>
              ) : (
                <div className="space-y-3">
                  <Select value={selectedPlaylistId || ""} onValueChange={handlePlaylistSelect}>
                    <SelectTrigger className="w-full">
                      <SelectValue placeholder="Select a playlist">
                        {selectedPlaylistId ?
                          initialPlaylists.find(p => p.id === selectedPlaylistId)?.title || "Selected playlist"
                          : "Select a playlist"
                        }
                      </SelectValue>
                    </SelectTrigger>
                    <SelectContent>
                      {initialPlaylists.map((playlist) => (
                        <SelectItem key={playlist.id} value={playlist.id}>
                          <div className="flex items-center gap-3">
                            {playlist.thumbnail && (
                              <img
                                src={playlist.thumbnail}
                                alt={playlist.title}
                                className="w-8 h-6 object-cover rounded"
                              />
                            )}
                            <div>
                              <div className="font-medium">{playlist.title}</div>
                              <div className="text-sm text-muted-foreground">
                                {playlist.itemCount} songs
                              </div>
                            </div>
                          </div>
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>

                  {selectedPlaylistId && (
                    <div className="p-4 bg-green-50 dark:bg-green-950/20 border border-green-200 dark:border-green-800 rounded-lg">
                      <div className="flex items-center gap-2 text-sm">
                        <CheckCircle className="h-4 w-4 text-green-600" />
                        <span className="font-medium text-green-800 dark:text-green-200">Active Playlist:</span>
                        <span className="text-green-700 dark:text-green-300 font-semibold">
                          {initialPlaylists.find(p => p.id === selectedPlaylistId)?.title}
                        </span>
                      </div>
                      <p className="text-xs text-green-600 dark:text-green-400 mt-1">
                        Guests can now add songs to this playlist
                      </p>
                    </div>
                  )}
                </div>
              )}
            </CardContent>
          </Card>
        )}

        {/* Automix Player */}
        {isYoutubeConnected && (
          <Card className="shadow-2xl">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Settings className="h-5 w-5" />
                Automix Player
              </CardTitle>
              <CardDescription>
                Seamless crossfades between tracks. Click Play to start.
              </CardDescription>
            </CardHeader>
            <CardContent>
              {queueVideos.length > 0 ? (
                <AutomixPlayer videos={queueVideos} />
              ) : (
                <div className="text-sm text-muted-foreground">No tracks in the queue yet. Add songs to start playback.</div>
              )}
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );
}
