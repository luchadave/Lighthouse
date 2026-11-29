<script lang="ts">
  import { onDestroy } from 'svelte';
  import { Plus, CheckCircle, Hourglass, LoaderCircle } from '@lucide/svelte';

  type Relationship = {
    following: boolean;
    requested: boolean;
  };

  type Account = {
    id: string;
    acct: string;
    username: string;
    display_name: string;
    avatar: string;
    url: string;
    note: string;
    relationship: Relationship | null;
  };

  let {
    handle,
    label = '',
    accent = '#c084fc',
    followAccent = '#f472b6'
  }: {
    handle: string;
    label?: string;
    accent?: string;
    followAccent?: string;
  } = $props();

  let visible = $state(false);
  let account = $state<Account | null>(null);
  let loading = $state(false);
  let processing = $state(false);
  let error = $state('');

  let hoverTimer: ReturnType<typeof setTimeout> | undefined;
  let controller: AbortController | undefined;

  function plainText(html: string): string {
    return html
      .replace(/<br\s*\/?>/gi, ' ')
      .replace(/<[^>]+>/g, ' ')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 200);
  }

  async function loadAccount() {
    if (account || loading) return;

    loading = true;
    error = '';

    controller?.abort();
    controller = new AbortController();

    try {
      const params = new URLSearchParams({
        q: `@${handle}`,
        type: 'accounts'
      });

      const response = await fetch(
        `/api/search?${params.toString()}`,
        { signal: controller.signal }
      );

      if (!response.ok) {
        throw new Error('Unable to find photographer.');
      }

      const data = await response.json();

      const match = (data.accounts ?? []).find(
        (item: Account) =>
          item.acct.toLowerCase() === handle.toLowerCase()
      );

      if (!match) {
        throw new Error('Photographer not found through Hollo.');
      }

      account = match;
    } catch (cause) {
      if (controller.signal.aborted) return;

      error = cause instanceof Error
        ? cause.message
        : 'Unable to load photographer.';
    } finally {
      loading = false;
    }
  }

  function openCard() {
    clearTimeout(hoverTimer);
    visible = true;
    void loadAccount();
  }

  function startHover() {
    clearTimeout(hoverTimer);
    hoverTimer = setTimeout(openCard, 300);
  }

  function closeCard() {
    clearTimeout(hoverTimer);
    visible = false;
  }

  async function toggleFollow() {
    if (!account || processing) return;

    processing = true;
    error = '';

    const action =
      account.relationship?.following ||
      account.relationship?.requested
        ? 'unfollow'
        : 'follow';

    try {
      const response = await fetch(
        `/api/accounts/${encodeURIComponent(account.id)}/follow`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json'
          },
          body: JSON.stringify({ action })
        }
      );

      const result = await response.json();

      if (!response.ok) {
        throw new Error(
          result.error || 'Unable to update follow relationship.'
        );
      }

      account = {
        ...account,
        relationship: result.relationship
      };
    } catch (cause) {
      error = cause instanceof Error
        ? cause.message
        : 'Unable to update follow relationship.';
    } finally {
      processing = false;
    }
  }

  onDestroy(() => {
    clearTimeout(hoverTimer);
    controller?.abort();
  });
</script>

<span
  class="photographer-anchor"
  style={`--profile-accent: ${accent}; --follow-accent: ${followAccent};`}
  onpointerenter={startHover}
  onpointerleave={closeCard}
  role="presentation"
>
  <button
    class="photographer-handle"
    type="button"
    onclick={() => {
      if (visible) {
        closeCard();
      } else {
        openCard();
      }
    }}
    aria-expanded={visible}
    aria-label={`View profile for @${handle}`}
  >
    {label || `@${handle}`}
  </button>

  {#if visible}
    <span class="popover-position">
      <span class="photographer-popover">
        {#if loading}
          <span class="loading-message">Loading profile…</span>
        {:else if account}
          <span class="profile-header">
            <img src={account.avatar} alt="" class="avatar" />

            <span class="identity">
              <a
                href={account.url}
                target="_blank"
                rel="noopener noreferrer"
              >
                {account.display_name || account.username}
              </a>
              <span>@{account.acct}</span>
            </span>

            <button
              class="follow-button"
              class:following={account.relationship?.following}
              class:pending={account.relationship?.requested}
              type="button"
              disabled={processing}
              onclick={toggleFollow}
              title={account.relationship?.following
                ? 'Following'
                : account.relationship?.requested
                  ? 'Follow request pending'
                  : 'Follow'}
              aria-label={account.relationship?.following
                ? `Unfollow ${account.acct}`
                : account.relationship?.requested
                  ? `Cancel follow request to ${account.acct}`
                  : `Follow ${account.acct}`}
            >
              {#if processing}
                <LoaderCircle size={18} class="processing-icon" />
              {:else if account.relationship?.following}
                <CheckCircle size={19} />
              {:else if account.relationship?.requested}
                <Hourglass size={18} />
              {:else}
                <Plus size={20} />
              {/if}
            </button>
          </span>

          {#if account.note}
            <span class="profile-bio">{plainText(account.note)}</span>
          {/if}
        {/if}

        {#if error}
          <span class="profile-error" role="alert">{error}</span>
        {/if}
      </span>
    </span>
  {/if}
</span>

<style>
  .photographer-anchor {
    display: inline-flex;
    position: relative;
    max-width: 100%;
    min-width: 0;
  }

  .photographer-handle {
    display: block;
    max-width: 100%;
    padding: 0;
    border: 0;
    background: transparent;
    color: var(--profile-accent, #c084fc);
    font: inherit;
    font-weight: 600;
    text-align: left;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    cursor: pointer;
  }

  .photographer-handle:hover {
    text-decoration: underline;
  }

  .popover-position {
    position: absolute;
    top: 100%;
    left: 0;
    z-index: 200;
    width: 300px;
    max-width: calc(100vw - 32px);
    padding-top: 8px;
  }

  .photographer-popover {
    display: flex;
    flex-direction: column;
    gap: 12px;
    padding: 16px;
    border: 1px solid #383038;
    border-radius: 12px;
    background: #171717;
    color: #f5f5f5;
    box-shadow: 0 12px 32px #0009;
    font-family: Manrope, sans-serif;
    white-space: normal;
  }

  .profile-header {
    display: flex;
    align-items: center;
    gap: 12px;
  }

  .avatar {
    width: 44px;
    height: 44px;
    flex: 0 0 44px;
    border-radius: 50%;
    object-fit: cover;
  }

  .identity {
    display: flex;
    flex: 1;
    flex-direction: column;
    min-width: 0;
    gap: 3px;
  }

  .identity a {
    color: #f5f5f5;
    font-size: 14px;
    font-weight: 700;
    text-decoration: none;
    overflow-wrap: anywhere;
  }

  .identity > span {
    display: block;
    max-width: 100%;
    color: #a3a3a3;
    font-size: 12px;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .follow-button {
    display: grid;
    flex: 0 0 32px;
    width: 32px;
    height: 32px;
    place-items: center;
    padding: 0;
    line-height: 1;
    border: 1px solid #383038;
    border-radius: 8px;
    background: #252025;
    color: var(--follow-accent, #f472b6);
    cursor: pointer;
  }

  .follow-button.following {
    color: #86efac;
  }

  .follow-button.pending {
    color: #fbbf24;
  }

  .follow-button:disabled {
    opacity: .6;
    cursor: wait;
  }

  .profile-bio {
    color: #dedede;
    font-size: 13px;
    line-height: 1.5;
    overflow-wrap: anywhere;
  }

  .profile-error {
    color: #fca5a5;
    font-size: 12px;
  }

  .loading-message {
    color: #a3a3a3;
    font-size: 12px;
  }

  :global(.processing-icon) {
    animation: spin 800ms linear infinite;
  }

  @keyframes spin {
    to { transform: rotate(360deg); }
  }
</style>
