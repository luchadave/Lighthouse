import { version as APP_VERSION } from '../../../../../package.json';
import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';

import { getSession } from '#lib/server/auth.js';
import { mapStatus, type HolloStatus } from '#lib/server/status.js';

import {
  DISCOVERY_SERVERS,
  DISCOVERY_DEFAULT,
  DISCOVERY_PAGE_SIZE
} from '#lib/config/discovery.js';

type RemoteStatus = HolloStatus & {
  sensitive?: boolean;
  in_reply_to_id?: string | null;
  uri?: string;
};

type DiscoveryPost = ReturnType<typeof mapStatus> & {
  remoteId: string;
  sourceDomain: string;
  sensitive: boolean;
};

type TimelineData = {
  posts: DiscoveryPost[];
  nextMaxId: string | null;
  fetchedAt: string;
};

const CACHE_TTL = 60_000;
const CACHE_LIMIT = 100;

const cache = new Map<
  string,
  { expires: number; data: TimelineData }
>();

function safeUrl(value: unknown): string | null {
  if (typeof value !== 'string') return null;

  try {
    const url = new URL(value);

    if (
      url.protocol !== 'https:' ||
      url.username ||
      url.password
    ) return null;

    return url.href;
  } catch {
    return null;
  }
}

export const GET: RequestHandler = async ({
  cookies,
  url
}) => {
  if (!getSession(cookies)) {
    return json(
      { error: 'Not authenticated.' },
      { status: 401 }
    );
  }

  const serverId =
    url.searchParams.get('server') ?? DISCOVERY_DEFAULT;

  const server = DISCOVERY_SERVERS.find(
    item => item.id === serverId
  );

  if (!server) {
    return json(
      { error: 'Unknown discovery server.' },
      { status: 400 }
    );
  }

  const maxId = url.searchParams.get('max_id');

  if (maxId && !/^[0-9]{1,30}$/.test(maxId)) {
    return json(
      { error: 'Invalid pagination cursor.' },
      { status: 400 }
    );
  }

  const cacheKey = `${server.id}:${maxId ?? 'latest'}`;
  const cached = cache.get(cacheKey);

  const headers = {
    'Cache-Control': 'private, no-store'
  };

  const forceRefresh = url.searchParams.get('refresh') === '1';

  const recentlyFetched = cached &&
    Date.now() - Date.parse(cached.data.fetchedAt) < 10_000;

  if (
    cached &&
    cached.expires > Date.now() &&
    (!forceRefresh || recentlyFetched)
  ) {
    return json(cached.data, { headers });
  }

  const endpoint = new URL(
    '/api/v1/timelines/public',
    `https://${server.domain}`
  );

  endpoint.searchParams.set('local', 'true');
  endpoint.searchParams.set(
    'limit',
    String(DISCOVERY_PAGE_SIZE)
  );

  if (maxId) {
    endpoint.searchParams.set('max_id', maxId);
  }

  try {
    const response = await globalThis.fetch(endpoint, {
      headers: {
        Accept: 'application/json',
        'User-Agent': `Lighthouse/${APP_VERSION}`
      },
      signal: AbortSignal.timeout(15_000),
      redirect: 'error',
      credentials: 'omit'
    });

    if (response.status === 429) {
      return json(
        { error: 'Server rate limit reached. Try again later.' },
        { status: 429, headers }
      );
    }

    if (!response.ok) {
      return json(
        {
          error: `${server.label} returned HTTP ${response.status}.`
        },
        { status: 502, headers }
      );
    }

    const statuses: RemoteStatus[] = await response.json();

    if (!Array.isArray(statuses)) {
      throw new Error('Invalid timeline response.');
    }

    const posts = statuses
      .filter(status =>
        status &&
        status.account &&
        status.visibility === 'public' &&
        !status.reblog &&
        !status.in_reply_to_id &&
        safeUrl(status.url)
      )
      .map(status => {
        const mapped = mapStatus(status, '');

        return {
          ...mapped,
          remoteId: status.id,
          sourceDomain: server.domain,
          sensitive: status.sensitive === true,
          postUrl: safeUrl(status.url),
          avatar: safeUrl(mapped.avatar) ?? '',
          url: safeUrl(mapped.url) ?? '',
          handle: mapped.handle.includes('@', 1)
            ? mapped.handle
            : `${mapped.handle}@${server.domain}`,
          isOwnPost: false,
          liked: false,
          bookmarked: false,
          reposted: false,
          card: null,
          quotedPost: null,
          mediaAttachments: mapped.mediaAttachments
            .map(media => ({
              ...media,
              url: safeUrl(media.url),
              preview_url: safeUrl(media.preview_url)
            }))
            .filter(media => media.url)
        };
      });

    const link = response.headers.get('link');

    const nextUrl =
      link?.match(/<([^>]+)>;\s*rel="next"/)?.[1];

    let nextMaxId: string | null = null;

    if (nextUrl) {
      try {
        const cursor =
          new URL(nextUrl).searchParams.get('max_id');

        if (cursor && /^[0-9]{1,30}$/.test(cursor)) {
          nextMaxId = cursor;
        }
      } catch {
        // Ignore malformed pagination links.
      }
    }

    const data: TimelineData = {
      posts,
      nextMaxId,
      fetchedAt: new Date().toISOString()
    };

    if (cache.size >= CACHE_LIMIT) {
      const oldest = cache.keys().next().value;
      if (oldest !== undefined) cache.delete(oldest);
    }

    cache.set(cacheKey, {
      expires: Date.now() + CACHE_TTL,
      data
    });

    return json(data, { headers });

  } catch (error) {
    console.error(
      `Discovery error (${server.domain}):`,
      error
    );

    return json(
      { error: `Unable to load ${server.label}.` },
      { status: 502, headers }
    );
  }
};
