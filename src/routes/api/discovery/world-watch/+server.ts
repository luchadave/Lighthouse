import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';

type Article = {
  title: string;
  url: string;
  source: string;
  published: string | null;
};

type GdeltArticle = {
  title?: string;
  url?: string;
  domain?: string;
  seendate?: string;
};

const CACHE_MS = 15 * 60 * 1000;
const RETRY_MS = 15 * 60 * 1000;

let cached: Article[] = [];
let lastSuccess = 0;
let nextAttempt = 0;
let pending: Promise<void> | null = null;

function parseDate(value?: string): string | null {
  if (!value) return null;

  const match = value.match(
    /^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})Z$/
  );

  if (!match) return null;

  return `${match[1]}-${match[2]}-${match[3]}T${match[4]}:${match[5]}:${match[6]}Z`;
}

async function refresh(): Promise<void> {
  const now = Date.now();
  nextAttempt = now + RETRY_MS;

  const api = new URL('https://api.gdeltproject.org/api/v2/doc/doc');

  api.searchParams.set(
    'query',
    '(cyberattack OR cybersecurity OR geopolitics OR "armed conflict" OR "military escalation") sourcelang:english'
  );
  api.searchParams.set('mode', 'artlist');
  api.searchParams.set('format', 'json');
  api.searchParams.set('maxrecords', '30');
  api.searchParams.set('timespan', '1d');
  api.searchParams.set('sort', 'datedesc');

  try {
    const response = await fetch(api, {
      signal: AbortSignal.timeout(12000),
      headers: { Accept: 'application/json' }
    });

    if (!response.ok) {
      console.warn(`World Watch: GDELT returned HTTP ${response.status}`);
      return;
    }

    const data = await response.json();

    if (!Array.isArray(data.articles)) {
      console.warn('World Watch: Unexpected GDELT response');
      return;
    }

    const seen = new Set<string>();
    const articles: Article[] = [];

    for (const item of data.articles as GdeltArticle[]) {
      const title = item.title;
      if (!title || !item.url) continue;

      let url: URL;

      try {
        url = new URL(item.url);

        if (!['https:', 'http:'].includes(url.protocol)) continue;
      } catch {
        continue;
      }

      const key = url.toString();

      if (seen.has(key)) continue;
      seen.add(key);

      articles.push({
        title: title.trim(),
        url: key,
        source: item.domain || url.hostname,
        published: parseDate(item.seendate)
      });

      if (articles.length === 3) break;
    }

    cached = articles;
    lastSuccess = Date.now();
    nextAttempt = lastSuccess + CACHE_MS;
  } catch (error) {
    console.warn('World Watch: GDELT request failed', error);
  }
}

export const GET: RequestHandler = async () => {
  const now = Date.now();

  if (now >= nextAttempt && !pending) {
    pending = refresh().finally(() => {
      pending = null;
    });
  }

  if (pending) await pending;

  return json(
    {
      source: 'GDELT',
      articles: cached,
      updatedAt: lastSuccess
        ? new Date(lastSuccess).toISOString()
        : null,
      stale: !lastSuccess || Date.now() - lastSuccess > CACHE_MS,
      available: cached.length > 0
    },
    {
      headers: {
        'Cache-Control': 'private, no-store'
      }
    }
  );
};
