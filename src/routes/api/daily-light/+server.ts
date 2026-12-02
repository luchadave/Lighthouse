import { json } from '@sveltejs/kit';
import { getDailyReadings } from '../../../lib/lectionary/readings';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = ({ url }) => {
  const date = url.searchParams.get('date');

  if (!date) {
    return json(
      { error: 'Date is required (YYYY-MM-DD)' },
      { status: 400 }
    );
  }

  try {
    const readings = getDailyReadings(date);

    if (!readings) {
      return json(
        { error: 'No supported readings for this date yet' },
        { status: 404 }
      );
    }

    return json(readings);
  } catch {
    return json(
      { error: 'Invalid date' },
      { status: 400 }
    );
  }
};
