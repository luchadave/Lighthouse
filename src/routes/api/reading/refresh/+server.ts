
import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';

import { getSession } from '#lib/server/auth.js';
import { db } from '#lib/server/rss/db.js';
import { refreshFeed } from '#lib/server/rss/feeds.js';

type Feed = {
  id: number;
  url: string;
  title: string;
  etag: string | null;
  modified: string | null;
};

const COOLDOWN = 5 * 60 * 1000;

let lastRefresh = 0;
let refreshing = false;

export const POST: RequestHandler = async ({ cookies, request, url }) => {
  if (!getSession(cookies)) {
    return json({ error: 'Not authenticated.' }, { status: 401 });
  }

  // Require same-origin requests.
  if (request.headers.get('origin') !== url.origin) {
    return json({ error: 'Invalid request origin.' }, { status: 403 });
  }

  if (refreshing) {
    return json(
      { error: 'A feed refresh is already running.' },
      { status: 409 }
    );
  }

  const remaining = COOLDOWN - (Date.now() - lastRefresh);

  if (remaining > 0) {
    return json(
      {
        error: 'Feeds were refreshed recently. Please try again later.',
        retryAfter: Math.ceil(remaining / 1000)
      },
      { status: 429 }
    );
  }

  refreshing = true;
  lastRefresh = Date.now();

  try {
    const feeds = db.prepare(`
      SELECT id, url, title, etag, modified
      FROM feeds
      ORDER BY id
    `).all() as Feed[];

    for (let i = 0; i < feeds.length; i += 3) {
      await Promise.all(
        feeds.slice(i, i + 3).map((feed) => refreshFeed(feed))
      );
    }

    const failures = db.prepare(`
      SELECT COUNT(*) AS total
      FROM feeds
      WHERE error IS NOT NULL
    `).get() as { total: number };

    return json(
      {
        success: true,
        refreshed: feeds.length,
        failed: failures.total
      },
      {
        headers: { 'Cache-Control': 'private, no-store' }
      }
    );
  } catch (error) {
    console.error('Manual RSS refresh failed:', error);

    return json(
      { error: 'Unable to refresh RSS feeds.' },
      { status: 500 }
    );
  } finally {
    refreshing = false;
  }
};
