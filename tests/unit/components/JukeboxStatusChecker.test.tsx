import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { JukeboxStatusChecker } from '@/components/JukeboxStatusChecker';
import { server } from '../../mocks/server';
import { http, HttpResponse } from 'msw';
import { mockJukeboxStatus } from '../../fixtures';

describe('JukeboxStatusChecker', () => {
  it('shows loading spinner on initial render', () => {
    // Response is delayed so we catch the loading state
    server.use(
      http.get('/api/jukebox/status', async () => {
        await new Promise(r => setTimeout(r, 500));
        return HttpResponse.json(mockJukeboxStatus);
      })
    );

    render(<JukeboxStatusChecker />);
    expect(screen.getByText('Checking jukebox status...')).toBeInTheDocument();
  });

  it('shows ready state when jukebox is active', async () => {
    server.use(
      http.get('/api/jukebox/status', () =>
        HttpResponse.json(mockJukeboxStatus)
      )
    );

    render(<JukeboxStatusChecker />);
    await screen.findByText('Jukebox is ready');
  });

  it('shows not-configured when jukebox is inactive', async () => {
    server.use(
      http.get('/api/jukebox/status', () =>
        HttpResponse.json({ isActive: false, selectedPlaylistId: null, hostUserId: null })
      )
    );

    render(<JukeboxStatusChecker />);
    await screen.findByText('Jukebox not configured');
  });

  it('shows not-configured on API error', async () => {
    server.use(
      http.get('/api/jukebox/status', () => HttpResponse.error())
    );

    render(<JukeboxStatusChecker />);
    await screen.findByText('Jukebox not configured');
  });
});
