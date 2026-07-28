import { test, expect } from '@playwright/test';

test.describe('Unauthenticated access', () => {
  test('visiting /host without being logged in redirects to /login', async ({ page }) => {
    await page.goto('/host');
    await expect(page).toHaveURL(/\/login/);
  });

  test('/login page renders the sign-in form', async ({ page }) => {
    await page.goto('/login');
    // CardTitle renders as <div>, not a heading element
    await expect(page.getByText('Admin Login')).toBeVisible();
    await expect(page.getByLabel('Email')).toBeVisible();
    await expect(page.getByLabel('Password', { exact: true })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Sign In' })).toBeVisible();
  });

  test('shows an error toast on invalid credentials', async ({ page }) => {
    await page.goto('/login');
    await page.getByLabel('Email').fill('wrong@test.com');
    await page.getByLabel('Password', { exact: true }).fill('wrongpass');
    await page.getByRole('button', { name: 'Sign In' }).click();

    await expect(page.getByText('Login Failed', { exact: true })).toBeVisible({ timeout: 8000 });
  });

  test('password visibility toggle works', async ({ page }) => {
    await page.goto('/login');
    const passwordInput = page.getByLabel('Password', { exact: true });

    await expect(passwordInput).toHaveAttribute('type', 'password');

    await page.getByRole('button', { name: 'Toggle password visibility' }).click();
    await expect(passwordInput).toHaveAttribute('type', 'text');
  });
});

test.describe('QR Code page', () => {
  test('renders a QR code on /qr', async ({ page }) => {
    await page.goto('/qr');
    const qr = page.locator('svg, canvas').first();
    await expect(qr).toBeVisible();
  });
});

test.describe('Home page layout', () => {
  test.beforeEach(async ({ page }) => {
    await page.route('/api/jukebox/status', route =>
      route.fulfill({
        json: { isActive: false, selectedPlaylistId: null, hostUserId: null },
      })
    );
    await page.route('/api/playlist', route =>
      route.fulfill({ json: { playlist: [] } })
    );
  });

  test('renders the TubeQueue heading and search panel', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByText('Welcome to TubeQueue')).toBeVisible();
    // Use exact match to avoid matching the subtitle "Search for songs and add them..."
    await expect(page.getByText('Search for Songs', { exact: true })).toBeVisible();
    await expect(page.getByText('Current Queue')).toBeVisible();
  });

  test('mobile layout: search and queue stack vertically on small screens', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await page.goto('/');

    // Use exact match to avoid matching the subtitle
    const search = page.getByText('Search for Songs', { exact: true });
    const queue = page.getByText('Current Queue', { exact: true });

    await expect(search).toBeVisible();
    await expect(queue).toBeVisible();

    const searchBox = await search.boundingBox();
    const queueBox = await queue.boundingBox();

    // On mobile, queue (order-1) appears above search (order-2)
    expect(queueBox!.y).toBeLessThan(searchBox!.y);
  });
});
