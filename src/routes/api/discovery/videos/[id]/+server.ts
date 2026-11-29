import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';

import { getSession } from '#lib/server/auth.js';

function validLoopsMedia(value: unknown): value is string {
  if (typeof value !== 'string') return false;

  try {
    const url = new URL(value);

    return (
      url.protocol === 'https:' &&
      url.hostname === 'loopsusercontent.com'
    );
  } catch {
    return false;
  }
}

export const GET: RequestHandler = async ({ cookies, params }) => {
  if (!getSession(cookies)) {
    return json(
      { error: 'Not authenticated.' },
      { status: 401 }
    );
  }

  const { id } = params;

  if (!/^[0-9]{1,30}$/.test(id)) {
    return json(
      { error: 'Invalid video ID.' },
      { status: 400 }
    );
  }

  try {
    const response = await fetch(
      `https://loops.video/api/v1/video/${id}`,
      {
        headers: {
          Accept: 'application/json'
        },
        signal: AbortSignal.timeout(12000)
      }
    );

    if (!response.ok) {
      throw new Error(`Loops returned HTTP ${response.status}`);
    }

    const payload = await response.json();
    const video = payload?.data;

    if (!video || String(video.id) !== id) {
      throw new Error('Unexpected Loops video response.');
    }

    if (video.permissions?.can_embed !== true) {
      return json(
        { error: 'This video cannot be embedded.' },
        { status: 403 }
      );
    }

    const mp4 = validLoopsMedia(video.media?.src_url)
      ? video.media.src_url
      : null;

    const hls = validLoopsMedia(video.media?.hls_url)
      ? video.media.hls_url
      : null;

    if (!mp4 && !hls) {
      return json(
        { error: 'No supported video source available.' },
        { status: 404 }
      );
    }

    return json(
      {
        id,
        url: video.url,
        mp4,
        hls,
        altText: String(video.media?.alt_text || ''),
        width: Number(video.media?.width) || 0,
        height: Number(video.media?.height) || 0
      },
      {
        headers: {
          'Cache-Control': 'private, no-store'
        }
      }
    );
  } catch (error) {
    console.error('Loops video playback error:', error);

    return json(
      { error: 'Unable to load video.' },
      { status: 502 }
    );
  }
};
