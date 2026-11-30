<script lang="ts">
  import { onMount } from 'svelte';
  import { Heart, Repeat2, Bookmark } from '@lucide/svelte';

  type ResolvedPost = {
    id: string;
    postUrl: string | null;
    liked: boolean;
    reposted: boolean;
  };

  let {
    url,
    title,
    thumbnailUrl,
    saved,
    onSavedChange,
    kind = 'photo',
    source = 'Vernissage Featured',
    accent = '#c084fc'
  }: {
    url: string;
    title: string;
    thumbnailUrl: string | null;
    saved: boolean;
    onSavedChange: (saved: boolean) => void;
    kind?: 'photo' | 'video';
    source?: string;
    accent?: string;
  } = $props();

  let post = $state<ResolvedPost | null>(null);
  let processing = $state<'like' | 'repost' | null>(null);
  let error = $state('');
  let saving = $state(false);

  function samePost(a: string | null, b: string): boolean {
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

  async function resolvePost(): Promise<ResolvedPost> {
    if (post) return post;

    const params = new URLSearchParams({
      q: url,
      type: 'statuses'
    });

    const response = await fetch(
      `/api/search?${params.toString()}`
    );

    const data = await response.json().catch(() => null);

    if (!response.ok) {
      throw new Error(data?.error || 'Unable to find photograph in Hollo.');
    }

    const match = (data?.statuses ?? []).find(
      (item: ResolvedPost) =>
        typeof item.id === 'string' &&
        samePost(item.postUrl, url)
    );

    if (!match) {
      throw new Error('This photograph could not be resolved through Hollo.');
    }

    post = {
      id: match.id,
      postUrl: match.postUrl,
      liked: Boolean(match.liked),
      reposted: Boolean(match.reposted)
    };

    return post;
  }

  let actionsElement: HTMLDivElement;

  onMount(() => {
    // Resolve interaction states when the card approaches the viewport.
    // Read Later remains independent of Hollo resolution.
    if (!actionsElement || !('IntersectionObserver' in window)) {
      void resolvePost().catch(() => {});
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          observer.disconnect();
          void resolvePost().catch(() => {});
        }
      },
      { rootMargin: '200px' }
    );

    observer.observe(actionsElement);

    return () => observer.disconnect();
  });

  async function interact(action: 'like' | 'repost') {
    if (processing) return;

    processing = action;
    error = '';

    try {
      const current = await resolvePost();

      const active = action === 'like'
        ? current.liked
        : current.reposted;

      const endpoint = action === 'like'
        ? 'favourite'
        : 'repost';

      const response = await fetch(
        `/api/statuses/${encodeURIComponent(current.id)}/${endpoint}`,
        { method: active ? 'DELETE' : 'POST' }
      );

      const result = await response.json().catch(() => null);

      if (!response.ok) {
        throw new Error(
          result?.error || `Unable to update ${action}.`
        );
      }

      post = {
        ...current,
        ...(action === 'like'
          ? { liked: !active }
          : { reposted: !active })
      };
    } catch (cause) {
      error = cause instanceof Error
        ? cause.message
        : 'Unable to update photograph.';
    } finally {
      processing = null;
    }
  }
  async function toggleSaved() {
    if (saving) return;

    saving = true;
    error = '';

    try {
      const response = await fetch('/api/discovery/saved', {
        method: saved ? 'DELETE' : 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(
          saved
            ? { url }
            : {
                kind,
                source,
                url,
                title: title.trim() || (kind === 'video' ? 'Saved video' : 'Featured photograph'),
                thumbnailUrl
              }
        )
      });

      const result = await response.json().catch(() => null);

      if (!response.ok) {
        throw new Error(result?.error || 'Unable to update Read Later.');
      }

      onSavedChange(!saved);
    } catch (cause) {
      error = cause instanceof Error
        ? cause.message
        : 'Unable to update Read Later.';
    } finally {
      saving = false;
    }
  }

</script>

<div class="photograph-actions" bind:this={actionsElement} style={`--actions-accent: ${accent};`}>
  <button
    class="action-button"
    class:liked={post?.liked}
    type="button"
    aria-label={post?.liked ? 'Unlike photograph' : 'Like photograph'}
    aria-pressed={post?.liked ?? false}
    aria-busy={processing === 'like'}
    disabled={processing !== null}
    title={post?.liked ? 'Unlike' : 'Like'}
    onclick={() => interact('like')}
  >
    <Heart
      size={19}
      strokeWidth={1.8}
      fill={post?.liked ? 'currentColor' : 'none'}
    />
  </button>

  <button
    class="action-button"
    class:reposted={post?.reposted}
    type="button"
    aria-label={post?.reposted ? 'Undo repost' : 'Repost photograph'}
    aria-pressed={post?.reposted ?? false}
    aria-busy={processing === 'repost'}
    disabled={processing !== null}
    title={post?.reposted ? 'Undo repost' : 'Repost'}
    onclick={() => interact('repost')}
  >
    <Repeat2 size={19} strokeWidth={1.8} />
  </button>

  <button
    class="action-button"
    class:saved
    type="button"
    aria-label={saved ? 'Remove from Read Later' : 'Save to Read Later'}
    aria-pressed={saved}
    aria-busy={saving}
    disabled={saving}
    title={saved ? 'Remove from Read Later' : 'Save to Read Later'}
    onclick={toggleSaved}
  >
    <Bookmark
      size={19}
      strokeWidth={1.8}
      fill={saved ? 'currentColor' : 'none'}
    />
  </button>

  {#if processing}
    <span class="action-status" role="status">Updating…</span>
  {/if}
</div>

{#if error}
  <p class="action-error" role="alert">{error}</p>
{/if}

<style>
  .photograph-actions {
    display: flex;
    align-items: center;
    gap: 12px;
  }

  .action-button {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    padding: 0;
    border: 0;
    background: transparent;
    color: #85808d;
    cursor: pointer;
    transition: color 150ms;
  }

  .action-button:hover,
  .action-button.liked,
  .action-button.reposted,
  .action-button.saved {
    color: var(--actions-accent, #c084fc);
  }

  .action-button:disabled {
    opacity: 0.6;
    cursor: wait;
  }

  .action-status {
    color: #85808d;
    font-size: 11px;
  }

  .action-error {
    margin: 8px 0 0;
    color: #fca5a5;
    font-size: 12px;
  }
</style>
