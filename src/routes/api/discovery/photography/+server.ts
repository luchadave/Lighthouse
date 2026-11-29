import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';

import { XMLParser } from 'fast-xml-parser';
import sanitize from 'sanitize-html';
import { decodeHTML } from 'entities';

import { getSession } from '#lib/server/auth.js';
import { fetchFeed, webURL } from '#lib/server/rss/network.js';

const FEED_URL = "https://vernissage.photos/rss/featured";
const CACHE_DURATION = 15 * 60 * 1000;

type Photograph = {
  id: string;
  url: string;
  caption: string;
  creatorHandle: string | null;
  images: string[];
  published: string | null;
  tags: string[];
};

let cache: {
  expires: number;
  photographs: Photograph[];
} | null = null;

let pending: Promise<Photograph[]> | null = null;

const parser = new XMLParser({
  ignoreAttributes: false,
  attributeNamePrefix: '@_',
  processEntities: true,
  isArray: (name) =>
    ['item', 'media:content', 'category'].includes(name)
});

function asArray(value: unknown): any[] {
  if (!value) return [];
  return Array.isArray(value) ? value : [value];
}

function plainText(value: unknown): string {
  const html = typeof value === 'string' ? value : '';

  return decodeHTML(
    sanitize(html, {
      allowedTags: [],
      allowedAttributes: {}
    })
  ).trim().slice(0, 3000);
}

function creatorHandleFromUrl(value: string): string | null {
  try {
    const url = new URL(value);
    const segments = url.pathname.split('/').filter(Boolean);

    let username: string | undefined;

    if (segments.length >= 2 && segments[0].startsWith('@')) {
      username = segments[0].slice(1);
    } else if (
      segments.length >= 3 &&
      segments[0] === 'p'
    ) {
      username = segments[1];
    }

    if (!username || !/^[\w.-]+$/.test(username)) {
      return null;
    }

    return `${username}@${url.hostname}`;
  } catch {
    return null;
  }
}

function parsePhotographs(xml: string): Photograph[] {
  const document = parser.parse(xml);
  const items = asArray(document?.rss?.channel?.item);

  return items.slice(0, 100).flatMap((item) => {
    let url: string;

    try {
      url = webURL(String(item.link || ''));
    } catch {
      return [];
    }

    const images = asArray(item['media:content'])
      .filter((media) =>
        String(media?.['@_type'] || '').startsWith('image/')
      )
      .flatMap((media) => {
        try {
          const imageUrl = webURL(String(media['@_url'] || ''));
          return imageUrl.startsWith('https://')
            ? [imageUrl]
            : [];
        } catch {
          return [];
        }
      })
      .slice(0, 8);

    if (images.length === 0) return [];

    const date = Date.parse(String(item.pubDate || ''));

    const tags = asArray(item.category)
      .map((tag) => plainText(tag))
      .filter(Boolean)
      .slice(0, 20);

    return [{
      id: String(item.guid?.['#text'] || item.guid || url),
      url,
      caption: plainText(item.description),
      creatorHandle: creatorHandleFromUrl(url),
      images,
      published: Number.isFinite(date)
        ? new Date(date).toISOString()
        : null,
      tags
    }];
  });
}

async function getPhotographs(force = false): Promise<Photograph[]> {
  if (!force && cache && cache.expires > Date.now()) {
    return cache.photographs;
  }

  if (pending) return pending;

  pending = (async () => {
    const response = await fetchFeed(FEED_URL);

    if (response.status !== 200 || !response.text) {
      throw new Error('Unable to retrieve Featured photographs.');
    }

    const photographs = parsePhotographs(response.text);

    cache = {
      expires: Date.now() + CACHE_DURATION,
      photographs
    };

    return photographs;
  })();

  try {
    return await pending;
  } finally {
    pending = null;
  }
}

export const GET: RequestHandler = async ({ cookies, url }) => {
  if (!getSession(cookies)) {
    return json(
      { error: 'Not authenticated.' },
      { status: 401 }
    );
  }

  try {
    const photographs = await getPhotographs(url.searchParams.get("refresh") === "1");

    return json(
      { source: 'Vernissage Featured', photographs },
      {
        headers: {
          'Cache-Control': 'private, no-store'
        }
      }
    );
  } catch (error) {
    console.error('Photography discovery error:', error);

    return json(
      { error: 'Unable to load featured photography.' },
      { status: 502 }
    );
  }
};
