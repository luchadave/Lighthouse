<script lang="ts">
  import { onMount } from 'svelte';
  import DiscoveryActions from '#lib/components/lighthouse/DiscoveryActions.svelte';
  import PhotographerProfile from '#lib/components/lighthouse/PhotographerProfile.svelte';
  import { Compass, RefreshCw, ExternalLink } from '@lucide/svelte';

  import {
    DISCOVERY_SERVERS,
    DISCOVERY_DEFAULT,
    DISCOVERY_REFRESH_MS
  } from '#lib/config/discovery.js';

  type Attachment = {
    id: string;
    type: string;
    url: string | null;
    preview_url: string | null;
    description: string | null;
  };

  type DiscoveryPost = {
    id: string;
    remoteId: string;
    sourceDomain: string;
    postUrl: string | null;
    name: string;
    handle: string;
    avatar: string;
    url: string;
    time: string;
    content: string;
    spoilerText: string;
    sensitive: boolean;
    mediaAttachments: Attachment[];
    replies: number;
    reposts: number;
  };

  let selected = $state<string>(DISCOVERY_DEFAULT);
  let posts = $state<DiscoveryPost[]>([]);
  let nextMaxId = $state<string | null>(null);
  let fetchedAt = $state('');
  let refreshMessage = $state('');
  let loading = $state(true);
  let refreshing = $state(false);
  let loadingMore = $state(false);
  let error = $state('');
  let revealed = $state<string[]>([]);

  let controller: AbortController | null = null;
  let requestNumber = 0;

  let currentServer = $derived(
    DISCOVERY_SERVERS.find(server => server.id === selected)
  );

  function postKey(post: DiscoveryPost) {
    return `${post.sourceDomain}:${post.remoteId}`;
  }

  function toggleReveal(post: DiscoveryPost) {
    const key = postKey(post);

    revealed = revealed.includes(key)
      ? revealed.filter(item => item !== key)
      : [...revealed, key];
  }

  function formatTime(value: string) {
    const date = new Date(value);

    if (!Number.isFinite(date.getTime())) return '';

    const minutes = Math.max(
      0,
      Math.floor((Date.now() - date.getTime()) / 60000)
    );

    if (minutes < 1) return 'Just now';
    if (minutes < 60) return `${minutes}m`;
    if (minutes < 1440) return `${Math.floor(minutes / 60)}h`;

    return `${Math.floor(minutes / 1440)}d`;
  }

  async function loadTimeline(
    mode: 'initial' | 'refresh' | 'more' = 'initial'
  ) {
    if (mode === 'more' && !nextMaxId) return;

    controller?.abort();

    const currentController = new AbortController();
    controller = currentController;

    const requestId = ++requestNumber;

    const params = new URLSearchParams({
      server: selected
    });

    if (mode === 'refresh') {
      params.set('refresh', '1');
      refreshMessage = '';
    }

    if (mode === 'more' && nextMaxId) {
      params.set('max_id', nextMaxId);
    }

    loading = mode === 'initial';
    refreshing = mode === 'refresh';
    loadingMore = mode === 'more';
    error = '';

    try {
      const response = await fetch(
        `/api/discovery/timeline?${params.toString()}`,
        { signal: currentController.signal }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || 'Unable to load timeline.');
      }

      if (requestId !== requestNumber) return;

      const incoming: DiscoveryPost[] = data.posts ?? [];

      if (mode === 'more') {
        const known = new Set(posts.map(postKey));

        posts = [
          ...posts,
          ...incoming.filter(post => !known.has(postKey(post)))
        ];

        nextMaxId = data.nextMaxId ?? null;

      } else if (mode === 'refresh' && posts.length > 0) {
        const known = new Set(posts.map(postKey));

        posts = [
          ...incoming.filter(post => !known.has(postKey(post))),
          ...posts
        ];

      } else {
        posts = incoming;
        nextMaxId = data.nextMaxId ?? null;
      }

      if (mode !== 'more') {
        const previousFetch = fetchedAt;
        fetchedAt = data.fetchedAt ?? '';

        if (mode === 'refresh') {
          refreshMessage = fetchedAt !== previousFetch
            ? 'Timeline refreshed.'
            : 'Timeline already up to date.';
        }
      }

    } catch (cause) {
      if (
        currentController.signal.aborted ||
        requestId !== requestNumber
      ) return;

      error = cause instanceof Error
        ? cause.message
        : 'Unable to load Discovery.';

    } finally {
      if (requestId === requestNumber) {
        loading = false;
        refreshing = false;
        loadingMore = false;
      }
    }
  }

  function selectServer(id: string) {
    if (id === selected) return;

    selected = id;
    posts = [];
    nextMaxId = null;
    fetchedAt = '';
    refreshMessage = '';
    revealed = [];

    try {
      localStorage.setItem('lighthouse-discovery-server', id);
    } catch {
      // Discovery remains usable without local storage.
    }

    void loadTimeline();
  }

  function refresh() {
    if (loading || refreshing || loadingMore) return;

    void loadTimeline('refresh');
  }

  onMount(() => {
    try {
      const saved = localStorage.getItem(
        'lighthouse-discovery-server'
      );

      if (DISCOVERY_SERVERS.some(server => server.id === saved)) {
        selected = saved!;
      }
    } catch {
      // Use the default server.
    }

    void loadTimeline();

    const timer = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        refresh();
      }
    }, DISCOVERY_REFRESH_MS);

    return () => {
      window.clearInterval(timer);
      controller?.abort();
    };
  });
</script>

<svelte:head>
  <title>Discovery — Lighthouse</title>
</svelte:head>

<section class="discovery-page">
  <header>
    <div class="heading">
      <div>
        <h1>Discovery</h1>
        <p>Explore conversations from across the Fediverse.</p>
      </div>

      <button
        class="refresh-button"
        type="button"
        onclick={refresh}
        disabled={loading || refreshing || loadingMore}
        aria-label="Refresh timeline"
        title="Refresh timeline"
      >
        <RefreshCw
          size={19}
          strokeWidth={1.8}
          class={refreshing ? 'spinning' : ''}
        />
      </button>
    </div>

    <div class="server-pills" aria-label="Discovery servers">
      {#each DISCOVERY_SERVERS as server}
        <button
          type="button"
          class="server-pill"
          class:active={selected === server.id}
          aria-pressed={selected === server.id}
          onclick={() => selectServer(server.id)}
        >
          {server.label}
        </button>
      {/each}
    </div>

    <div class="source">
      <Compass size={15} strokeWidth={1.8} />

      {#if currentServer}
        <a
          href={`https://${currentServer.domain}`}
          target="_blank"
          rel="noopener noreferrer"
        >
          {currentServer.domain}
        </a>
      {/if}

      <span class="source-label">Local timeline</span>
    </div>

    {#if refreshing}
      <p class="refresh-status" role="status">Refreshing timeline…</p>
    {:else if refreshMessage}
      <p class="refresh-status" role="status">{refreshMessage}</p>
    {/if}

    {#if fetchedAt}
      <p class="refresh-status">
        Last fetched: {new Date(fetchedAt).toLocaleTimeString()}
      </p>
    {/if}
  </header>

  {#if error}
    <p class="message error" role="alert">{error}</p>
  {/if}

  {#if loading}
    <p class="message">Loading timeline…</p>
  {:else if posts.length === 0 && !error}
    <p class="message">No eligible posts available.</p>
  {/if}

  <div class="timeline">
    {#each posts as post (postKey(post))}
      <article class="post-card">
        <div class="post-header">
          {#if post.avatar}
            <img
              class="avatar"
              src={post.avatar}
              alt=""
              loading="lazy"
              referrerpolicy="no-referrer"
            />
          {/if}

          <div class="author">
            <PhotographerProfile
              handle={post.handle.replace(/^@/, '')}
              label={post.name}
              accent="#8fb573"
              followAccent="#8fb573"
            />
            <span>{post.handle}</span>
          </div>

          <time datetime={post.time}>
            {formatTime(post.time)}
          </time>
        </div>

        {#if post.spoilerText || post.sensitive}
          <div class="content-warning">
            <span>
              {post.spoilerText || 'Sensitive content'}
            </span>

            <button
              type="button"
              onclick={() => toggleReveal(post)}
              aria-expanded={revealed.includes(postKey(post))}
            >
              {revealed.includes(postKey(post))
                ? 'Hide content'
                : 'Show content'}
            </button>
          </div>
        {/if}

        {#if (!post.spoilerText && !post.sensitive) ||
          revealed.includes(postKey(post))}
          <div class="post-content">
            {@html post.content}
          </div>

          {#if post.mediaAttachments.length > 0}
            <div class="post-media">
              {#each post.mediaAttachments as media (media.id)}
                {#if media.type === 'image' && media.url}
                  <a
                    href={media.url}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    <img
                      src={media.preview_url || media.url}
                      alt={media.description || 'Post attachment'}
                      loading="lazy"
                      referrerpolicy="no-referrer"
                    />
                  </a>
                {:else if media.url}
                  <a
                    href={media.url}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    View {media.type} attachment
                  </a>
                {/if}
              {/each}
            </div>
          {/if}
        {/if}

        {#if post.postUrl}
          <DiscoveryActions
            url={post.postUrl}
            handle={post.handle}
          />
        {/if}

        <footer class="post-footer">
          <span>
            {post.replies} replies · {post.reposts} reposts
          </span>

          {#if post.postUrl}
            <a
              href={post.postUrl}
              target="_blank"
              rel="noopener noreferrer"
            >
              Original post
              <ExternalLink size={13} strokeWidth={1.8} />
            </a>
          {/if}
        </footer>
      </article>
    {/each}
  </div>

  {#if nextMaxId}
    <button
      class="load-more"
      type="button"
      onclick={() => loadTimeline('more')}
      disabled={loadingMore || refreshing || loading}
    >
      {loadingMore ? 'Loading…' : 'Load more'}
    </button>
  {/if}
</section>

<style>
  .discovery-page {
    --accent: #8fb573;
    max-width: 760px;
    margin: 0 auto;
    font-family: Manrope, sans-serif;
    color: #f5f5f5;
  }

  .heading {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 20px;
  }

  h1 {
    margin: 0 0 8px;
    font-size: 28px;
    font-weight: 700;
  }

  header p {
    margin: 0;
    color: #a3a3a3;
    font-size: 13px;
  }

  button {
    font: inherit;
    cursor: pointer;
  }

  button:disabled {
    opacity: 0.5;
    cursor: wait;
  }

  .refresh-button {
    display: grid;
    place-items: center;
    width: 36px;
    height: 36px;
    border: 1px solid #333;
    border-radius: 8px;
    background: transparent;
    color: var(--accent);
  }

  .server-pills {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
    margin-top: 24px;
  }

  .server-pill {
    padding: 7px 14px;
    border: 1px solid #333;
    border-radius: 20px;
    background: #171717;
    color: #a3a3a3;
    font-size: 12px;
    font-weight: 600;
  }

  .server-pill:hover {
    border-color: var(--accent);
    color: var(--accent);
  }

  .server-pill.active {
    background: var(--accent);
    border-color: var(--accent);
    color: #0a0a0a;
  }

  .source {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 8px;
    margin: 22px 0 8px;
    color: var(--accent);
    font-size: 12px;
  }

  a {
    color: var(--accent);
    text-decoration: none;
  }

  a:hover {
    text-decoration: underline;
  }

  .source-label {
    margin-left: auto;
    color: #a3a3a3;
  }

  header .refresh-status {
    font-size: 11px;
    margin-bottom: 22px;
  }

  .timeline {
    display: flex;
    flex-direction: column;
    gap: 14px;
    margin-top: 20px;
  }

  .post-card {
    min-width: 0;
    padding: 20px;
    border: 1px solid #292929;
    border-radius: 12px;
    background: #171717;
  }

  .post-header {
    display: flex;
    align-items: center;
    gap: 12px;
  }

  .avatar {
    width: 42px;
    height: 42px;
    border-radius: 50%;
    object-fit: cover;
    background: #292929;
    flex-shrink: 0;
  }

  .author {
    min-width: 0;
    display: flex;
    flex-direction: column;
    gap: 4px;
  }

  .author :global(.photographer-handle) {
    font-size: 14px;
    overflow-wrap: anywhere;
  }

  .author span {
    font-size: 11px;
    color: #a3a3a3;
    overflow-wrap: anywhere;
  }

  time {
    margin-left: auto;
    color: #a3a3a3;
    font-size: 11px;
    flex-shrink: 0;
  }

  .post-content {
    margin: 16px 0;
    color: #dedede;
    font-size: 14px;
    line-height: 1.7;
    overflow-wrap: anywhere;
  }

  .post-content :global(p) {
    margin: 0 0 12px;
  }

  .post-content :global(a) {
    color: var(--accent);
  }

  .post-content :global(pre) {
    max-width: 100%;
    overflow-x: auto;
    background: #0a0a0a;
    padding: 12px;
    border-radius: 8px;
  }

  .post-content :global(blockquote) {
    margin: 12px 0;
    padding-left: 14px;
    border-left: 2px solid var(--accent);
  }

  .post-media {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 8px;
    margin: 14px 0;
  }

  .post-media a:only-child {
    grid-column: 1 / -1;
  }

  .post-media img {
    display: block;
    width: 100%;
    max-height: 360px;
    object-fit: contain;
    border-radius: 9px;
    background: #0a0a0a;
  }

  .content-warning {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 10px;
    padding: 12px;
    margin-top: 16px;
    background: #242424;
    border-radius: 8px;
    font-size: 12px;
  }

  .content-warning button,
  .load-more {
    padding: 8px 14px;
    background: #222222;
    border: 1px solid #404040;
    color: var(--accent);
    border-radius: 8px;
    font-size: 12px;
  }

  .post-footer {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    margin-top: 16px;
    color: #858585;
    font-size: 11px;
  }

  .post-footer a {
    display: inline-flex;
    align-items: center;
    gap: 5px;
  }

  .load-more {
    display: block;
    margin: 24px auto;
  }

  .message {
    color: #a3a3a3;
  }

  .error {
    color: #fda4af;
  }

  .refresh-button :global(.spinning) {
    animation: spin 800ms linear infinite;
  }

  @keyframes spin {
    to { transform: rotate(360deg); }
  }

  @media (max-width: 650px) {
    .discovery-page {
      padding-top: 25px;
    }

    .post-card {
      padding: 14px;
    }

    .server-pills {
      gap: 6px;
    }

    .server-pill {
      padding: 6px 10px;
    }
  }
</style>
