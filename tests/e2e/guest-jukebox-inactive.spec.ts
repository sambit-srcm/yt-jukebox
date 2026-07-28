import { test, expect } from '@playwright/test';
import { mockVideos } from '../fixtures';

test.describe('Jukebox not configured', () => {
  test.beforeEach(async ({ page }) => {
    await page.route('/api/jukebox/status', route =>
      route.fulfill({
        json: { isActive: false, selectedPlaylistId: null, hostUserId: null },
      })
    );
    await page.route('/api/youtube/search**', route =>
      route.fulfill({ json: { videos: mockVideos, source: 'youtube' } })
    );
    await page.route('/api/playlist', route =>
      route.fulfill({ json: { playlist: [] } })
    );
  });

  test('shows "Jukebox not configured" when jukebox is inactive', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByText('Jukebox not configured')).toBeVisible();
  });

  test('shows an error toast when a guest tries to add a song with inactive jukebox', async ({
    page,
  }) => {
    await page.route('/api/youtube/add-to-playlist-guest', route =>
      route.fulfill({
        status: 403,
        json: { error: 'Jukebox is not active. Please ask the host to set up the jukebox.' },
      })
    );

    await page.goto('/');
    await page.getByPlaceholder('Search for songs...').fill('te');
    await page.getByText(mockVideos[0].title).first().click();
    await page.getByRole('button', { name: /^Add/ }).first().click();

    // Check for the toast title (unique to the toast, not the status message)
    await expect(page.getByText('Uh oh! Something went wrong.')).toBeVisible();
    await expect(page.getByRole('button', { name: /Error/ })).toBeVisible();
  });

  test('shows empty queue when no songs have been added', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByText('The queue is empty')).toBeVisible();
  });
});

test.describe('No playlist selected', () => {
  test.beforeEach(async ({ page }) => {
    await page.route('/api/jukebox/status', route =>
      route.fulfill({
        json: {
          isActive: true,
          selectedPlaylistId: null,
          hostUserId: 'host-uid',
          lastUpdated: Date.now(),
        },
      })
    );
    await page.route('/api/youtube/search**', route =>
      route.fulfill({ json: { videos: mockVideos, source: 'youtube' } })
    );
    await page.route('/api/playlist', route =>
      route.fulfill({ json: { playlist: [] } })
    );
    await page.route('/api/youtube/add-to-playlist-guest', route =>
      route.fulfill({
        status: 403,
        json: { error: 'No playlist selected. Please ask the host to select a playlist.' },
      })
    );
  });

  test('shows error toast when no playlist is configured', async ({ page }) => {
    await page.goto('/');
    await page.getByPlaceholder('Search for songs...').fill('te');
    await page.getByText(mockVideos[0].title).first().click();
    await page.getByRole('button', { name: /^Add/ }).first().click();

    await expect(page.getByText('Uh oh! Something went wrong.')).toBeVisible();
    await expect(page.getByText(/No playlist selected/).first()).toBeVisible();
  });
});
