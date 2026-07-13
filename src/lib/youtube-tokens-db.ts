import 'server-only';
import { eq } from 'drizzle-orm';
import { db } from '@/db';
import { youtubeAuth } from '@/db/schema';

export interface YouTubeTokens {
  accessToken: string;
  refreshToken: string;
  expiryDate: number;
  scope: string;
  tokenType: string;
  lastUpdated: number;
}

export async function getYouTubeTokens(userId: number): Promise<YouTubeTokens | null> {
  const [row] = await db.select().from(youtubeAuth).where(eq(youtubeAuth.userId, userId));
  return row ?? null;
}

export async function saveYouTubeTokens(
  userId: number,
  tokens: { accessToken: string; refreshToken: string; expiresIn: number; scope?: string; tokenType?: string }
): Promise<void> {
  const values = {
    accessToken: tokens.accessToken,
    refreshToken: tokens.refreshToken,
    expiryDate: Date.now() + tokens.expiresIn * 1000,
    scope: tokens.scope || '',
    tokenType: tokens.tokenType || 'Bearer',
    lastUpdated: Date.now(),
  };

  await db
    .insert(youtubeAuth)
    .values({ userId, ...values })
    .onConflictDoUpdate({ target: youtubeAuth.userId, set: values });
}

export async function updateAccessToken(
  userId: number,
  accessToken: string,
  expiresIn: number,
  // Google usually omits refresh_token on refresh, but rotates it in some cases.
  // Persist the new one when present, otherwise keep the stored one.
  refreshToken?: string
): Promise<void> {
  await db
    .update(youtubeAuth)
    .set({
      accessToken,
      expiryDate: Date.now() + expiresIn * 1000,
      lastUpdated: Date.now(),
      ...(refreshToken ? { refreshToken } : {}),
    })
    .where(eq(youtubeAuth.userId, userId));
}

export function isTokenExpired(tokens: YouTubeTokens, bufferMinutes: number = 5): boolean {
  const bufferMs = bufferMinutes * 60 * 1000;
  return tokens.expiryDate - bufferMs < Date.now();
}

/**
 * Refresh the stored access token. Returns null on any failure (missing
 * credentials, network error, rejected refresh token) rather than throwing —
 * callers run inside server components and API routes where an unhandled
 * rejection would surface as a 500 instead of a "not connected" state.
 */
export async function refreshAccessToken(userId: number): Promise<string | null> {
  try {
    const tokens = await getYouTubeTokens(userId);
    if (!tokens || !tokens.refreshToken) {
      console.log('No refresh token available for user:', userId);
      return null;
    }

    const YOUTUBE_CLIENT_ID = process.env.NEXT_PUBLIC_YOUTUBE_CLIENT_ID;
    const YOUTUBE_CLIENT_SECRET = process.env.YOUTUBE_CLIENT_SECRET;
    if (!YOUTUBE_CLIENT_ID || !YOUTUBE_CLIENT_SECRET) {
      console.error('YouTube OAuth credentials not configured');
      return null;
    }

    console.log('Refreshing access token...');
    const response = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        client_id: YOUTUBE_CLIENT_ID,
        client_secret: YOUTUBE_CLIENT_SECRET,
        refresh_token: tokens.refreshToken,
        grant_type: 'refresh_token',
      }),
    });

    if (!response.ok) {
      console.error('Token refresh failed:', response.status);
      return null;
    }

    const data = await response.json();
    await updateAccessToken(userId, data.access_token, data.expires_in, data.refresh_token);
    console.log('Access token refreshed successfully');
    return data.access_token;
  } catch (error) {
    console.error('Failed to refresh access token:', error);
    return null;
  }
}

/**
 * Get a usable access token for a host, refreshing if needed.
 * Never throws — returns null when no valid token can be obtained.
 */
export async function getValidAccessToken(userId: number): Promise<string | null> {
  try {
    const tokens = await getYouTubeTokens(userId);
    if (!tokens) return null;

    if (isTokenExpired(tokens)) {
      console.log('Access token expired, refreshing...');
      return await refreshAccessToken(userId);
    }

    return tokens.accessToken;
  } catch (error) {
    console.error('Failed to get valid access token:', error);
    return null;
  }
}

export async function clearYouTubeTokens(userId: number): Promise<void> {
  await db.delete(youtubeAuth).where(eq(youtubeAuth.userId, userId));
  console.log(`Cleared YouTube tokens for user ${userId}`);
}
