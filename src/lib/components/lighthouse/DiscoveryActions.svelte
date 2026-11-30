<script lang="ts">
  import { onMount } from 'svelte';
  import { cleanUrl } from '#lib/utils/cleanUrl.js';
  import {
    Heart,
    Repeat2,
    Bookmark,
    MessageCircle,
    Quote,
    Send,
    Link2,
    X
  } from '@lucide/svelte';

  type ResolvedPost = {
    id: string;
    postUrl: string | null;
    liked: boolean;
    reposted: boolean;
    bookmarked: boolean;
  };

  type Action = 'like' | 'repost' | 'bookmark';

  let {
    url,
    handle
  }: {
    url: string;
    handle: string;
  } = $props();

  let post = $state<ResolvedPost | null>(null);
  let processing = $state<string | null>(null);
  let error = $state('');
  let message = $state('');
  let composer = $state<'reply' | 'quote' | null>(null);
  let text = $state('');
  let visibility = $state('public');

  function samePost(a: string | null, b: string) {
    if (!a) return false;

    try {
      const first = new URL(a);
      const second = new URL(b);

      return (
        first.origin === second.origin &&
        first.pathname.replace(/\/+$/, '') ===
          second.pathname.replace(/\/+$/, '')
      );
    } catch {
      return false;
    }
  }

  let pendingResolution: Promise<ResolvedPost> | null = null;

  async function resolvePost(): Promise<ResolvedPost> {
    if (post) return post;
    if (pendingResolution) return pendingResolution;

    pendingResolution = fetchResolvedPost();

    try {
      return await pendingResolution;
    } finally {
      pendingResolution = null;
    }
  }

  async function fetchResolvedPost(): Promise<ResolvedPost> {

    const params = new URLSearchParams({
      q: url,
      type: 'statuses'
    });

    const response = await fetch(
      `/api/search?${params.toString()}`
    );

    const data = await response.json().catch(() => null);

    if (!response.ok) {
      throw new Error(
        data?.error || 'Unable to resolve post through Hollo.'
      );
    }

    const match = (data?.statuses ?? []).find(
      (item: ResolvedPost) =>
        typeof item.id === 'string' &&
        samePost(item.postUrl, url)
    );

    if (!match) {
      throw new Error(
        'This post could not be resolved through Hollo.'
      );
    }

    post = {
      id: match.id,
      postUrl: match.postUrl,
      liked: Boolean(match.liked),
      reposted: Boolean(match.reposted),
      bookmarked: Boolean(match.bookmarked)
    };

    return post;
  }

  let actionsElement: HTMLDivElement;

  onMount(() => {
    if (!actionsElement || !('IntersectionObserver' in window)) {
      void resolvePost().catch(() => {});
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some(entry => entry.isIntersecting)) {
          observer.disconnect();
          void resolvePost().catch(() => {});
        }
      },
      { rootMargin: '100px' }
    );

    observer.observe(actionsElement);

    return () => observer.disconnect();
  });

  async function interact(action: Action) {
    if (processing) return;

    processing = action;
    error = '';
    message = '';

    try {
      const current = await resolvePost();

      const endpoint =
        action === 'like' ? 'favourite' : action;

      const field =
        action === 'like'
          ? 'liked'
          : action === 'repost'
            ? 'reposted'
            : 'bookmarked';

      const active = current[field];

      const response = await fetch(
        `/api/statuses/${encodeURIComponent(current.id)}/${endpoint}`,
        { method: active ? 'DELETE' : 'POST' }
      );

      const result = await response.json().catch(() => null);

      if (!response.ok) {
        throw new Error(
          result?.error || 'Unable to update post.'
        );
      }

      post = {
        ...current,
        [field]: !active
      };

      if (action === 'bookmark') {
        message = active
          ? 'Removed from Read Later.'
          : 'Saved to Read Later.';

        window.dispatchEvent(
          new Event('lighthouse:bookmarks-changed')
        );
      }
    } catch (cause) {
      error = cause instanceof Error
        ? cause.message
        : 'Unable to update post.';
    } finally {
      processing = null;
    }
  }

  async function copyPostLink() {
    error = '';
    message = '';

    try {
      await navigator.clipboard.writeText(cleanUrl(url));
      message = 'Post link copied to clipboard.';
    } catch {
      error = 'Unable to copy post link.';
    }
  }

  function openComposer(mode: 'reply' | 'quote') {
    if (processing) return;
    if (composer === mode) return;

    composer = mode;
    error = '';
    message = '';
    visibility = 'public';

    text = mode === 'reply'
      ? `${handle} `
      : '';
  }

  function closeComposer() {
    composer = null;
    text = '';
    error = '';
  }

  async function publish() {
    if (!composer || !text.trim() || processing) return;

    const mode = composer;
    const content = text.trim();
    const audience = visibility;

    processing = 'publish';
    error = '';
    message = '';

    try {
      const current = await resolvePost();

      const response = await fetch('/api/statuses', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          status: content,
          visibility: audience,
          ...(mode === 'reply'
            ? { in_reply_to_id: current.id }
            : { quoted_status_id: current.id })
        })
      });

      const result = await response.json().catch(() => null);

      if (!response.ok) {
        throw new Error(
          result?.error || 'Unable to publish post.'
        );
      }

      composer = null;
      text = '';

      message = mode === 'reply'
        ? 'Reply published.'
        : 'Quote published.';

    } catch (cause) {
      error = cause instanceof Error
        ? cause.message
        : 'Unable to publish post.';
    } finally {
      processing = null;
    }
  }
</script>

<div class="discovery-actions" bind:this={actionsElement}>
  <button
    type="button"
    class:active={composer === 'reply'}
    title="Reply"
    aria-label="Reply"
    disabled={processing !== null}
    onclick={() => openComposer('reply')}
  >
    <MessageCircle size={19} strokeWidth={1.8} />
  </button>

  <button
    type="button"
    class:active={post?.reposted}
    title={post?.reposted ? 'Undo repost' : 'Repost'}
    aria-label={post?.reposted ? 'Undo repost' : 'Repost'}
    aria-pressed={post?.reposted ?? undefined}
    disabled={processing !== null}
    onclick={() => interact('repost')}
  >
    <Repeat2 size={19} strokeWidth={1.8} />
  </button>

  <button
    type="button"
    class:active={composer === 'quote'}
    title="Quote"
    aria-label="Quote"
    disabled={processing !== null}
    onclick={() => openComposer('quote')}
  >
    <Quote size={19} strokeWidth={1.8} />
  </button>

  <button
    type="button"
    class:active={post?.liked}
    title={post?.liked ? 'Unlike' : 'Favourite'}
    aria-label={post?.liked ? 'Unlike' : 'Favourite'}
    aria-pressed={post?.liked ?? undefined}
    disabled={processing !== null}
    onclick={() => interact('like')}
  >
    <Heart
      size={19}
      strokeWidth={1.8}
      fill={post?.liked ? 'currentColor' : 'none'}
    />
  </button>

  <button
    type="button"
    class:active={post?.bookmarked}
    title={post?.bookmarked
      ? 'Remove from Read Later'
      : 'Save to Read Later'}
    aria-label={post?.bookmarked
      ? 'Remove from Read Later'
      : 'Save to Read Later'}
    aria-pressed={post?.bookmarked ?? undefined}
    disabled={processing !== null}
    onclick={() => interact('bookmark')}
  >
    <Bookmark
      size={19}
      strokeWidth={1.8}
      fill={post?.bookmarked ? 'currentColor' : 'none'}
    />
  </button>
  <button
    type="button"
    title="Copy sanitised post link"
    aria-label="Copy sanitised post link"
    onclick={copyPostLink}
  >
    <Link2 size={19} strokeWidth={1.8} />
  </button>
</div>

{#if composer}
  <div class="composer">
    <div class="composer-heading">
      <span>
        {composer === 'reply'
          ? `Replying to ${handle}`
          : `Quoting ${handle}`}
      </span>

      <button
        type="button"
        aria-label="Close composer"
        disabled={processing !== null}
        onclick={closeComposer}
      >
        <X size={16} />
      </button>
    </div>

    <textarea
      bind:value={text}
      disabled={processing !== null}
      placeholder="Write your post…"
      aria-label="Post text"
      rows="4"
    ></textarea>

    <div class="composer-footer">
      <select
        bind:value={visibility}
        aria-label="Post visibility"
        disabled={processing !== null}
      >
        <option value="public">Public</option>
        <option value="unlisted">Unlisted</option>
        <option value="private">Followers only</option>
      </select>

      <button
        class="publish-button"
        type="button"
        disabled={!text.trim() || processing !== null}
        onclick={publish}
      >
        <Send size={15} strokeWidth={1.8} />
        {processing === 'publish'
          ? 'Publishing…'
          : composer === 'reply'
            ? 'Reply'
            : 'Quote'}
      </button>
    </div>
  </div>
{/if}

{#if processing && processing !== 'publish'}
  <p class="action-message" role="status">Updating…</p>
{/if}

{#if message}
  <p class="action-message" role="status">{message}</p>
{/if}

{#if error}
  <p class="action-error" role="alert">{error}</p>
{/if}

<style>
  .discovery-actions {
    display: flex;
    align-items: center;
    justify-content: space-between;
    max-width: 300px;
    gap: 14px;
    margin: 18px 0 8px;
  }

  button {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    padding: 0;
    border: 0;
    background: transparent;
    color: #858585;
    cursor: pointer;
    font: inherit;
    transition: color 150ms;
  }

  button:hover,
  button.active {
    color: #8fb573;
  }

  button:disabled {
    opacity: 0.5;
    cursor: wait;
  }

  .composer {
    display: flex;
    flex-direction: column;
    gap: 12px;
    margin-top: 16px;
    padding: 14px;
    border: 1px solid #333;
    border-radius: 9px;
    background: #111111;
  }

  .composer-heading,
  .composer-footer {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
  }

  .composer-heading {
    color: #8fb573;
    font-size: 12px;
    overflow-wrap: anywhere;
  }

  textarea {
    box-sizing: border-box;
    width: 100%;
    resize: vertical;
    border: 1px solid #333;
    border-radius: 8px;
    padding: 12px;
    background: #171717;
    color: #f5f5f5;
    font: inherit;
    line-height: 1.6;
  }

  textarea:focus,
  select:focus {
    outline: 1px solid #8fb573;
  }

  select {
    max-width: 100%;
    padding: 7px 10px;
    border: 1px solid #333;
    border-radius: 7px;
    background: #222222;
    color: #dedede;
    font: inherit;
    font-size: 12px;
  }

  .publish-button {
    gap: 8px;
    padding: 8px 14px;
    border-radius: 7px;
    background: #8fb573;
    color: #0a0a0a;
    font-size: 12px;
    font-weight: 600;
  }

  .publish-button:hover {
    color: #0a0a0a;
    background: #a3c38c;
  }

  .action-message {
    margin: 8px 0 0;
    color: #8fb573;
    font-size: 12px;
  }

  .action-error {
    margin: 8px 0 0;
    color: #fca5a5;
    font-size: 12px;
  }
</style>
