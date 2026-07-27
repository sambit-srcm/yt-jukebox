'use client';

import { useTransition, useState } from 'react';
import { Check, Loader2, Plus, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import type { Video } from '@/lib/definitions';
import { useToast } from '@/hooks/use-toast';
import { cn } from '@/lib/utils';

type ButtonState = 'idle' | 'pending' | 'success' | 'error';

export function AddSongButton({ video }: { video: Video }) {
  const [, startTransition] = useTransition();
  const { toast } = useToast();
  const [state, setState] = useState<ButtonState>('idle');

  const handleClick = () => {
    setState('pending');
    startTransition(async () => {
      try {
        const res = await fetch('/api/youtube/add-to-playlist-guest', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ videoId: video.id, videoTitle: video.title }),
        });
        const result = await res.json();
        if (!res.ok || result.error) {
          toast({
            variant: 'destructive',
            title: 'Uh oh! Something went wrong.',
            description: result.error || 'Failed to add song',
          });
          setState('error');
        } else {
          setState('success');
          window.dispatchEvent(new CustomEvent('songAdded', { detail: { video } }));
        }
      } catch (err: any) {
        toast({
          variant: 'destructive',
          title: 'Uh oh! Something went wrong.',
          description: err.message || 'Network error',
        });
        setState('error');
      }
      setTimeout(() => setState('idle'), 2000);
    });
  };

  const buttonContent = {
    idle: <><Plus className="mr-2 h-4 w-4" /> Add</>,
    pending: <><Loader2 className="mr-2 h-4 w-4 animate-spin" /> Adding</>,
    success: <><Check className="mr-2 h-4 w-4" /> Added</>,
    error: <><X className="mr-2 h-4 w-4" /> Error</>,
  };

  return (
    <Button
      size="sm"
      onClick={handleClick}
      disabled={state === 'pending' || state === 'success' || state === 'error'}
      className={cn(
        "transition-all w-full sm:w-auto min-h-[36px] sm:min-h-[40px] text-xs sm:text-sm touch-manipulation px-3 sm:px-4",
        state === 'success' && 'bg-green-500 hover:bg-green-600',
        state === 'error' && 'bg-destructive hover:bg-destructive/90'
      )}
    >
      {buttonContent[state]}
    </Button>
  );
}
