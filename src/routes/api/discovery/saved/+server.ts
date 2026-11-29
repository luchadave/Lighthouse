import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';

import { getSession } from '#lib/server/auth.js';
import { db } from '#lib/server/rss/db.js';

type DiscoveryKind = 'photo' | 'video';

type SaveRequest = {
  kind?: DiscoveryKind;
  source?: string;
  url?: string;
  title?: string;
  thumbnailUrl?: string | null;
};

function validUrl(value: unknown): value is string {
  if (typeof value !== 'string' || value.length > 2048) {
    return false;
  }

  try {
    const url = new URL(value);
    return url.protocol === 'https:' &&
      Boolean(url.hostname) &&
      !url.username &&
      !url.password;
  } catch {
    return false;
  }
}

export const GET: RequestHandler = ({ cookies }) => {
  if (!getSession(cookies)) {
    return json({ error: 'Not authenticated.' }, { status: 401 });
  }

  const items = db.prepare(`
    SELECT
      id,
      kind,
      source,
      url,
      title,
      thumbnail_url AS thumbnailUrl,
      saved_at AS savedAt
    FROM discovery_saved
    ORDER BY saved_at DESC, id DESC
    LIMIT 200
  `).all();

  return json(
    { items },
    { headers: { 'Cache-Control': 'private, no-store' } }
  );
};

export const POST: RequestHandler = async ({
  cookies,
  request
}) => {
  if (!getSession(cookies)) {
    return json({ error: 'Not authenticated.' }, { status: 401 });
  }

  const body: SaveRequest | null =
    await request.json().catch(() => null);

  if (
    !body ||
    (body.kind !== 'photo' && body.kind !== 'video') ||
    !validUrl(body.url) ||
    typeof body.source !== 'string' ||
    !body.source.trim() ||
    body.source.length > 100 ||
    typeof body.title !== 'string' ||
    !body.title.trim() ||
    body.title.length > 3000 ||
    (body.thumbnailUrl != null &&
      !validUrl(body.thumbnailUrl))
  ) {
    return json(
      { error: 'Invalid discovery item.' },
      { status: 400 }
    );
  }

  db.prepare(`
    INSERT INTO discovery_saved (
      kind, source, url, title, thumbnail_url, saved_at
    )
    VALUES (?, ?, ?, ?, ?, ?)
    ON CONFLICT(url) DO NOTHING
  `).run(
    body.kind,
    body.source.trim(),
    body.url,
    body.title.trim(),
    body.thumbnailUrl ?? null,
    Date.now()
  );

  const item = db.prepare(`
    SELECT
      id,
      kind,
      source,
      url,
      title,
      thumbnail_url AS thumbnailUrl,
      saved_at AS savedAt
    FROM discovery_saved
    WHERE url = ?
  `).get(body.url);

  return json({ saved: true, item });
};

export const DELETE: RequestHandler = async ({
  cookies,
  request
}) => {
  if (!getSession(cookies)) {
    return json({ error: 'Not authenticated.' }, { status: 401 });
  }

  const body = await request.json().catch(() => null);

  if (!validUrl(body?.url)) {
    return json({ error: 'Invalid URL.' }, { status: 400 });
  }

  const result = db.prepare(
    'DELETE FROM discovery_saved WHERE url = ?'
  ).run(body.url);

  return json({
    saved: false,
    removed: result.changes > 0
  });
};
