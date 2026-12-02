import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';

const NEHR_ENDPOINT =
  'https://davewinter.link/nehr/api/passage';

export const GET: RequestHandler = async ({ url, fetch }) => {
  const id = url.searchParams.get('id')?.trim();

  if (!id || id.length > 120) {
    return json(
      { error: 'A valid Scripture reference is required.' },
      { status: 400 }
    );
  }

  const upstream = new URL(NEHR_ENDPOINT);
  upstream.searchParams.set('id', id);
  upstream.searchParams.set('verses', 'true');

  try {
    const response = await fetch(upstream.toString(), {
      headers: { Accept: 'application/json' },
      signal: AbortSignal.timeout(10000)
    });

    if (!response.ok) {
      return json(
        { error: 'Nehr could not retrieve this passage.' },
        { status: response.status === 400 ? 400 : 502 }
      );
    }

    const passage = await response.json();

    return json(passage, {
      headers: {
        'Cache-Control': 'private, max-age=300'
      }
    });
  } catch {
    return json(
      { error: 'Nehr is temporarily unavailable.' },
      { status: 502 }
    );
  }
};
