// @vitest-environment node
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { NextRequest } from 'next/server';
import { server } from '../mocks/server';
import { http, HttpResponse } from 'msw';

import { GET } from '@/app/api/youtube/search/route';

function makeRequest(query: string, maxResults = '8') {
  const url = new URL('http://localhost/api/youtube/search');
  if (query) url.searchParams.set('q', query);
  url.searchParams.set('maxResults', maxResults);
  return new NextRequest(url.toString());
}

describe('GET /api/youtube/search', () => {
  beforeEach(() => {
    process.env.YOUTUBE_API_KEY = 'test-api-key';
  });

  it('returns videos when the YouTube API responds successfully', async () => {
    const request = makeRequest('lo-fi hip hop');
    const response = await GET(request);
    const data = await response.json();

    expect(response.status).toBe(200);
    expect(data.source).toBe('youtube');
    expect(Array.isArray(data.videos)).toBe(true);
    expect(data.videos.length).toBeGreaterThan(0);
    expect(data.videos[0]).toMatchObject({
      id: expect.any(String),
      title: expect.any(String),
      channel: expect.any(String),
      thumbnail: expect.any(String),
    });
  });

  it('returns empty videos when query is shorter than 2 characters', async () => {
    const request = makeRequest('a');
    const response = await GET(request);
    const data = await response.json();

    expect(response.status).toBe(200);
    expect(data.videos).toHaveLength(0);
  });

  it('returns empty videos with an error field when YOUTUBE_API_KEY is missing', async () => {
    delete process.env.YOUTUBE_API_KEY;

    const request = makeRequest('test song');
    const response = await GET(request);
    const data = await response.json();

    expect(response.status).toBe(200);
    expect(data.videos).toHaveLength(0);
    expect(data.error).toMatch(/api key not configured/i);
  });

  it('returns source:error when the YouTube API returns an error', async () => {
    server.use(
      http.get('https://www.googleapis.com/youtube/v3/search', () =>
        HttpResponse.json(
          { error: { message: 'quotaExceeded', code: 403 } },
          { status: 403 }
        )
      )
    );

    const request = makeRequest('test song');
    const response = await GET(request);
    const data = await response.json();

    expect(data.source).toBe('error');
    expect(data.videos).toHaveLength(0);
    expect(data.error).toBeTruthy();
  });
});
