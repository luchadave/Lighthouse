import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';

import { getSession } from '#lib/server/auth.js';

const CACHE_DURATION = 15 * 60 * 1000;

const CATEGORIES = {
  nature: 'nature',
  travel: 'Travel',
  music: 'music',
  funny: 'Funny'
} as const;

type Category = keyof typeof CATEGORIES;

type Video = {
  id: string;
  url: string;
  caption: string;
  thumbnail: string;
  duration: number;
  width: number;
  height: number;
  creator: {
    name: string;
    username: string;
    avatar: string;
  };
  published: string | null;
  sensitive: boolean;
};

type FeedResult = {
  videos: Video[];
};

const cache = new Map<Category, {
  expires: number;
  result: FeedResult;
}>();

const pending = new Map<Category, Promise<FeedResult>>();

function isHttpsUrl(value: unknown): value is string {
  if (typeof value !== 'string') return false;

  try {
    return new URL(value).protocol === 'https:';
  } catch {
    return false;
  }
}

function normalizeVideo(item: any): Video | null {
  if (
    !item ||
    typeof item.id !== 'string' ||
    !isHttpsUrl(item.url) ||
    !isHttpsUrl(item.media?.thumbnail)
  ) {
    return null;
  }

  const date = Date.parse(String(item.created_at || ''));

  return {
    id: item.id,
    url: item.url,
    caption: String(item.caption || '').slice(0, 3000),
    thumbnail: item.media.thumbnail,
    duration: Number(item.media.duration) || 0,
    width: Number(item.media.width) || 0,
    height: Number(item.media.height) || 0,
    creator: {
      name: String(
        item.account?.display_name ||
        item.account?.name ||
        item.account?.username ||
        'Unknown'
      ),
      username: String(item.account?.username || ''),
      avatar: isHttpsUrl(item.account?.avatar)
        ? item.account.avatar
        : ''
    },
    published: Number.isFinite(date)
      ? new Date(date).toISOString()
      : null,
    sensitive: Boolean(item.is_sensitive)
  };
}

async function fetchVideos(
  category: Category,
  force = false
): Promise<FeedResult> {
  const cached = cache.get(category);

  if (!force && cached && cached.expires > Date.now()) {
    return cached.result;
  }

  const existing = pending.get(category);
  if (existing) return existing;

  const request = (async () => {
    const tag = CATEGORIES[category];

    const endpoint =
      `https://loops.video/api/v1/explore/tag-feed/${encodeURIComponent(tag)}`;

    const response = await fetch(endpoint, {
      headers: {
        Accept: 'application/json'
      },
      signal: AbortSignal.timeout(12000)
    });

    if (!response.ok) {
      throw new Error(`Loops returned HTTP ${response.status}`);
    }

    const payload = await response.json();

    if (!Array.isArray(payload?.data)) {
      throw new Error('Unexpected Loops response format.');
    }

    const videos = payload.data
      .slice(0, 40)
      .map(normalizeVideo)
      .filter((video: Video | null): video is Video =>
        video !== null
      );

    const result = { videos };

    cache.set(category, {
      expires: Date.now() + CACHE_DURATION,
      result
    });

    return result;
  })();

  pending.set(category, request);

  try {
    return await request;
  } finally {
    pending.delete(category);
  }
}

export const GET: RequestHandler = async ({ cookies, url }) => {
  if (!getSession(cookies)) {
    return json(
      { error: 'Not authenticated.' },
      { status: 401 }
    );
  }

  const category = url.searchParams.get('category') || 'nature';

  if (!(category in CATEGORIES)) {
    return json(
      { error: 'Unknown video category.' },
      { status: 400 }
    );
  }

  try {
    const selected = category as Category;

    const result = await fetchVideos(
      selected,
      url.searchParams.get('refresh') === '1'
    );

    return json(
      {
        source: 'Loops',
        category: selected,
        videos: result.videos
      },
      {
        headers: {
          'Cache-Control': 'private, no-store'
        }
      }
    );
  } catch (error) {
    console.error('Loops discovery error:', error);

    return json(
      { error: 'Unable to load Loops videos.' },
      { status: 502 }
    );
  }
};
