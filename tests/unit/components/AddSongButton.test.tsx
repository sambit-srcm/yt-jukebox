import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import { fireEvent } from '@testing-library/react';
import { AddSongButton } from '@/components/AddSongButton';
import { mockVideos } from '../../fixtures';

const { mockToast } = vi.hoisted(() => ({
  mockToast: vi.fn(),
}));

vi.mock('@/hooks/use-toast', () => ({
  useToast: () => ({ toast: mockToast }),
}));

const video = mockVideos[0];

const mockFetch = (body: object, ok = true) => {
  vi.stubGlobal(
    'fetch',
    vi.fn().mockResolvedValue({
      ok,
      json: () => Promise.resolve(body),
    })
  );
};

describe('AddSongButton', () => {
  beforeEach(() => {
    mockFetch({ success: true });
  });

  it('renders in idle state with Add label and enabled', () => {
    render(<AddSongButton video={video} />);
    expect(screen.getByRole('button')).not.toBeDisabled();
    expect(screen.getByText('Add')).toBeInTheDocument();
  });

  it('shows Added and disables button after a successful add', async () => {
    render(<AddSongButton video={video} />);
    fireEvent.click(screen.getByRole('button'));

    await screen.findByText('Added');
    expect(screen.getByRole('button')).toBeDisabled();
    expect(fetch).toHaveBeenCalledWith(
      '/api/youtube/add-to-playlist-guest',
      expect.objectContaining({ method: 'POST' })
    );
  });

  it('shows Error state and fires a destructive toast on failure', async () => {
    mockFetch({ error: 'Jukebox is not active.' }, false);

    render(<AddSongButton video={video} />);
    fireEvent.click(screen.getByRole('button'));

    await screen.findByText('Error');
    expect(mockToast).toHaveBeenCalledWith(
      expect.objectContaining({
        variant: 'destructive',
        description: 'Jukebox is not active.',
      })
    );
  });

  it('dispatches a songAdded custom event on success', async () => {
    const dispatchSpy = vi.spyOn(window, 'dispatchEvent');
    render(<AddSongButton video={video} />);
    fireEvent.click(screen.getByRole('button'));

    await screen.findByText('Added');
    expect(dispatchSpy).toHaveBeenCalledWith(
      expect.objectContaining({ type: 'songAdded' })
    );
  });
});
