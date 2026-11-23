
import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';

import { HOLLO_BASE_URL } from '$app/env/private';
import { getSession } from '#lib/server/auth.js';

export const GET: RequestHandler = async ({ cookies, fetch }) => {
  const session = getSession(cookies);

  if (!session) {
    return json({ error: 'Not authenticated.' }, { status: 401 });
  }

  const headers = {
    Authorization: `${session.tokenType} ${session.accessToken}`,
    Accept: 'application/json'
  };

  const [notificationsResponse, followRequestsResponse] =
    await Promise.all([
      fetch(
        new URL('/api/v1/notifications?limit=40', HOLLO_BASE_URL),
        { headers }
      ),
      fetch(
        new URL('/api/v1/follow_requests?limit=80', HOLLO_BASE_URL),
        { headers }
      )
    ]);

  if (!notificationsResponse.ok || !followRequestsResponse.ok) {
    return json(
      { error: 'Unable to fetch notifications from Hollo.' },
      { status: 502 }
    );
  }

  type Account = {
    id: string;
    username: string;
    acct: string;
    display_name: string;
    avatar: string;
    url: string;
    created_at?: string;
  };

  type Notification = {
    id: string;
    type: string;
    created_at: string;
    account: Account;
    status?: unknown;
    emoji?: string;
    emoji_url?: string;
  };

  const notifications =
    (await notificationsResponse.json()) as Notification[];

  const followRequests =
    (await followRequestsResponse.json()) as Account[];

  const pendingIds = new Set(
    followRequests.map((request) => request.id)
  );

  const filtered = notifications.filter(
    (notification) =>
      notification.type !== 'follow_request' ||
      pendingIds.has(notification.account.id)
  );

  const existingIds = new Set(
    filtered
      .filter((notification) => notification.type === 'follow_request')
      .map((notification) => notification.account.id)
  );

  for (const account of followRequests) {
    if (existingIds.has(account.id)) continue;

    filtered.push({
      id: `pending-follow-${account.id}`,
      type: 'follow_request',
      created_at: account.created_at ?? '1970-01-01T00:00:00.000Z',
      account
    });
  }

  filtered.sort(
    (a, b) =>
      Date.parse(b.created_at) - Date.parse(a.created_at)
  );

  return json({ notifications: filtered });
};
