import { json } from '@sveltejs/kit';
import { XMLParser } from 'fast-xml-parser';
import { decodeHTML } from 'entities';
import type { RequestHandler } from './$types';

type Category = 'geopolitics' | 'conflict' | 'cybersecurity';

type Article = {
  title: string;
  url: string;
  source: string;
  published: string | null;
};

type Feed = {
  name: string;
  url: string;
  category: Category;
};

const FEEDS: Feed[] = [
  {
    name: 'BBC World',
    url: 'https://feeds.bbci.co.uk/news/world/rss.xml',
    category: 'geopolitics'
  },
  {
    name: 'Defense One',
    url: 'https://www.defenseone.com/rss/all/',
    category: 'conflict'
  },
  {
    name: 'International Crisis Group',
    url: 'https://www.crisisgroup.org/rss.xml',
    category: 'conflict'
  },
  {
    name: 'The Record',
    url: 'https://therecord.media/feed',
    category: 'cybersecurity'
  },
  {
    name: 'BleepingComputer',
    url: 'https://www.bleepingcomputer.com/feed/',
    category: 'cybersecurity'
  },
  {
    name: 'OCCRP',
    url: 'https://www.occrp.org/en/feed',
    category: 'geopolitics'
  },
  {
    name: 'Krebs on Security',
    url: 'https://krebsonsecurity.com/feed/',
    category: 'cybersecurity'
  },
  {
    name: 'CBC News — World',
    url: 'https://www.cbc.ca/webfeed/rss/rss-world',
    category: 'geopolitics'
  }
];

const CATEGORIES: Category[] = [
  'geopolitics',
  'conflict',
  'cybersecurity'
];

const CACHE_MS = 15 * 60 * 1000;
const TIMEOUT_MS = 12000;

const parser = new XMLParser({
  ignoreAttributes: false,
  attributeNamePrefix: '@_',
  trimValues: true,
  processEntities: true
});

let cached: Article[] = [];
let cachedByCategory = new Map<Category, Article>();
let lastSuccess = 0;
let nextAttempt = 0;
let pending: Promise<void> | null = null;

function text(value: unknown): string {
  if (typeof value === 'string') return value;
  if (typeof value === 'number') return String(value);

  if (value && typeof value === 'object') {
    const obj = value as Record<string, unknown>;
    return text(obj['#text'] ?? obj['__cdata'] ?? '');
  }

  return '';
}

function cleanTitle(value: unknown): string {
  return decodeHTML(text(value))
    .replace(/<[^>]*>/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function parseDate(value: unknown): string | null {
  const raw = text(value);
  if (!raw) return null;

  const date = new Date(raw);
  return Number.isFinite(date.getTime())
    ? date.toISOString()
    : null;
}

function safeUrl(value: unknown): string | null {
  const raw = text(value);

  try {
    const url = new URL(raw);

    if (url.protocol !== 'https:' && url.protocol !== 'http:') {
      return null;
    }

    return url.toString();
  } catch {
    return null;
  }
}

function asArray(value: unknown): unknown[] {
  if (value == null) return [];
  return Array.isArray(value) ? value : [value];
}

async function fetchFeed(feed: Feed): Promise<Article[]> {
  const response = await fetch(feed.url, {
    signal: AbortSignal.timeout(TIMEOUT_MS),
    headers: {
      Accept: 'application/rss+xml, application/xml, text/xml'
    }
  });

  if (!response.ok) {
    throw new Error(`HTTP ${response.status}`);
  }

  const xml = await response.text();

  if (xml.length > 5 * 1024 * 1024) {
    throw new Error('Feed exceeds size limit');
  }

  const parsed = parser.parse(xml);

  const rssItems = parsed?.rss?.channel?.item;
  const atomItems = parsed?.feed?.entry;
  const items = asArray(rssItems ?? atomItems);

  if (items.length === 0) {
    throw new Error('No feed entries found');
  }

  const articles: Article[] = [];

  for (const item of items) {
    if (!item || typeof item !== 'object') continue;

    const entry = item as Record<string, unknown>;

    let link: unknown = entry.link;

    if (Array.isArray(link)) {
      link =
        link.find(
          (candidate) =>
            candidate &&
            typeof candidate === 'object' &&
            (candidate as Record<string, unknown>)['@_rel'] === 'alternate'
        ) ?? link[0];
    }

    if (link && typeof link === 'object') {
      link = (link as Record<string, unknown>)['@_href'];
    }

    const title = cleanTitle(entry.title);
    const url = safeUrl(link);

    if (!title || !url) continue;

    articles.push({
      title,
      url,
      source: feed.name,
      published: parseDate(
        entry.pubDate ??
        entry.published ??
        entry.updated ??
        entry['dc:date']
      )
    });
  }

  return articles;
}

function newestFirst(a: Article, b: Article): number {
  const aTime = a.published ? Date.parse(a.published) : 0;
  const bTime = b.published ? Date.parse(b.published) : 0;

  return bTime - aTime;
}

async function refresh(): Promise<void> {
  nextAttempt = Date.now() + CACHE_MS;

  const results = await Promise.allSettled(
    FEEDS.map((feed) => fetchFeed(feed))
  );

  const grouped = new Map<Category, Article[]>();

  for (const category of CATEGORIES) {
    grouped.set(category, []);
  }

  let successfulFeeds = 0;

  results.forEach((result, index) => {
    const feed = FEEDS[index];

    if (result.status === 'rejected') {
      console.warn(
        `World Watch: ${feed.name} failed`,
        result.reason
      );
      return;
    }

    successfulFeeds++;

    grouped.get(feed.category)?.push(...result.value);
  });

  const selected: Article[] = [];
  const seen = new Set<string>();

  for (const category of CATEGORIES) {
    const candidates = (grouped.get(category) ?? [])
      .sort(newestFirst);

    let chosen: Article | undefined;

    for (const article of candidates) {
      if (seen.has(article.url)) continue;

      chosen = article;
      break;
    }

    if (chosen) {
      cachedByCategory.set(category, chosen);
    } else {
      chosen = cachedByCategory.get(category);
    }

    if (chosen && !seen.has(chosen.url)) {
      selected.push(chosen);
      seen.add(chosen.url);
    }
  }

  if (selected.length > 0) {
    cached = selected;
  }

  if (successfulFeeds > 0) {
    lastSuccess = Date.now();
  }
}

export const GET: RequestHandler = async () => {
  const now = Date.now();

  if (now >= nextAttempt && !pending) {
    pending = refresh()
      .catch((error) => {
        console.warn('World Watch: Refresh failed', error);
      })
      .finally(() => {
        pending = null;
      });
  }

  if (pending) {
    await pending;
  }

  return json(
    {
      source: 'Selected RSS feeds',
      articles: cached,
      updatedAt: lastSuccess
        ? new Date(lastSuccess).toISOString()
        : null,
      stale: !lastSuccess ||
        Date.now() - lastSuccess > CACHE_MS,
      available: cached.length > 0
    },
    {
      headers: {
        'Cache-Control': 'private, no-store'
      }
    }
  );
};
