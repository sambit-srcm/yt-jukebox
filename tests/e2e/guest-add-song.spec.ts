import { test, expect } from '@playwright/test';
import { mockVideos, mockJukeboxStatus } from '../fixtures';

test.beforeEach(async ({ page }) => {
  await page.route('/api/jukebox/status', route =>
    route.fulfill({ json: mockJukeboxStatus })
  );
  await page.route('/api/youtube/search**', route =>
    route.fulfill({
      json: { videos: mockVideos, source: 'youtube' },
    })
  );
  await page.route('/api/playlist', route =>
    route.fulfill({ json: { playlist: mockVideos } })
  );
  await page.route('/api/youtube/add-to-playlist-guest', route =>
    route.fulfill({ json: { success: true, playlistItemId: 'item-123' } })
  );
});

test('guest sees "Jukebox is ready" when jukebox is active', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByText('Jukebox is ready')).toBeVisible();
});

test('search suggestions appear after typing 2+ characters', async ({ page }) => {
  await page.goto('/');
  await page.getByPlaceholder('Search for songs...').fill('te');

  await expect(page.getByText(mockVideos[0].title)).toBeVisible();
  await expect(page.getByText(mockVideos[1].title)).toBeVisible();
});

test('clicking a suggestion moves it to Selected Songs', async ({ page }) => {
  await page.goto('/');
  await page.getByPlaceholder('Search for songs...').fill('te');

  await page.getByText(mockVideos[0].title).first().click();

  await expect(page.getByText('Selected Songs (1)')).toBeVisible();
  await expect(page.getByText(mockVideos[0].title)).toBeVisible();
});

test('guest can add a selected song and see success state', async ({ page }) => {
  await page.goto('/');
  await page.getByPlaceholder('Search for songs...').fill('te');
  await page.getByText(mockVideos[0].title).first().click();

  await page.getByRole('button', { name: /^Add/ }).first().click();

  await expect(page.getByRole('button', { name: /Added/ })).toBeVisible();
});

test('current queue displays playlist items', async ({ page }) => {
  await page.goto('/');

  // The playlist is server-rendered; trigger a client-side refresh to pick up the mock
  await page.getByRole('button', { name: 'Refresh queue' }).click();

  await expect(page.getByText('Current Queue')).toBeVisible();
  await expect(page.getByText(mockVideos[0].title)).toBeVisible();
});

test('keyboard navigation works in suggestions dropdown', async ({ page }) => {
  await page.goto('/');
  const input = page.getByPlaceholder('Search for songs...');
  await input.fill('te');

  await expect(page.getByText(mockVideos[0].title)).toBeVisible();

  await input.press('ArrowDown');
  await input.press('Enter');

  await expect(page.getByText('Selected Songs (1)')).toBeVisible();
});

test('Escape closes the suggestions dropdown', async ({ page }) => {
  await page.goto('/');
  const input = page.getByPlaceholder('Search for songs...');
  await input.fill('te');
  await expect(page.getByText(mockVideos[0].title)).toBeVisible();

  await input.press('Escape');

  await expect(page.getByText(mockVideos[0].title)).not.toBeVisible();
});
