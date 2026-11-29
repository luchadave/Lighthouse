<script lang="ts">
  import { onMount } from 'svelte';
  import PhotographerProfile from '#lib/components/lighthouse/PhotographerProfile.svelte';
  import PhotographActions from '#lib/components/lighthouse/PhotographActions.svelte';
  import { Camera, ExternalLink, RefreshCw } from '@lucide/svelte';

  type Photograph = {
    id: string;
    url: string;
    caption: string;
    creatorHandle: string | null;
    images: string[];
    published: string | null;
    tags: string[];
  };

  let photographs = $state<Photograph[]>([]);
  let savedPhotoUrls = $state<string[]>([]);
  let selectedPhoto = $state<Photograph | null>(null);
  let loading = $state(true);
  let refreshing = $state(false);
  let refreshMessage = $state("");
  let error = $state('');

  async function loadPhotographs(force = false) {
    try {
      error = '';

      const response = await fetch(force ? '/api/discovery/photography?refresh=1' : '/api/discovery/photography');

      if (!response.ok) {
        throw new Error('Unable to load featured photographs.');
      }

      const data = await response.json();
      photographs = data.photographs;
      if (force) refreshMessage = "Updated just now";
    } catch {
      error = 'Unable to load featured photography.';
    } finally {
      loading = false;
      refreshing = false;
    }
  }

  function refresh() {
    if (refreshing) return;
    refreshing = true;
    refreshMessage = "";
    void loadPhotographs(true);
  }

  async function loadSavedPhotographs() {
    try {
      const response = await fetch('/api/discovery/saved');

      if (!response.ok) return;

      const data = await response.json();

      savedPhotoUrls = (data.items ?? [])
        .filter((item: { kind: string }) => item.kind === 'photo')
        .map((item: { url: string }) => item.url);
    } catch {
      // The gallery remains usable if saved items cannot load.
    }
  }

  onMount(() => {
    void loadPhotographs();
    void loadSavedPhotographs();
  });
</script>

<svelte:head>
  <title>Photography — Lighthouse</title>
</svelte:head>

<svelte:window onkeydown={(event) => {
  if (event.key === "Escape") selectedPhoto = null;
}} />
<main class="photography-page">
  <header>
    <div class="heading">
      <div>
        <h1>Photography</h1>
        <p>Featured photography from across the Fediverse.</p>
      </div>

      <button
        class="refresh-button"
        type="button"
        onclick={refresh}
        disabled={refreshing}
        aria-label="Refresh photography"
        title="Refresh photography"
      >
        <RefreshCw size={19} strokeWidth={1.8} class={refreshing ? "spinning" : ""} />
      </button>
    </div>

    {#if refreshMessage}
      <p class="refresh-status" role="status">{refreshMessage}</p>
    {/if}

    <div class="source">
      <Camera size={15} strokeWidth={1.8} />
      Curated by Vernissage
    </div>
  </header>

  {#if loading}
    <p class="message">Loading featured photography…</p>
  {:else if error}
    <p class="message error" role="alert">{error}</p>
  {:else if photographs.length === 0}
    <p class="message">No featured photographs available.</p>
  {:else}
    <div class="photo-grid">
      {#each photographs as photo (photo.id)}
        <article class="photo-card">
          <a
            class="photo-link"
            onclick={(event) => {
              event.preventDefault();
              selectedPhoto = photo;
            }}
            href={photo.url}
            target="_blank"
            rel="noopener noreferrer"
            aria-label="View original photograph"
          >
            <img
              src={photo.images[0]}
              alt={photo.caption || 'Featured photograph'}
              loading="lazy"
              referrerpolicy="no-referrer"
            />
          </a>

          <div class="photo-details">
            {#if photo.creatorHandle}
              <div class="photo-creator">
                <PhotographerProfile handle={photo.creatorHandle} />
              </div>
            {/if}

            {#if photo.caption}
              <p class="caption">{photo.caption}</p>
            {/if}

            <div class="photo-footer">
              <PhotographActions
                url={photo.url}
                title={photo.caption}
                thumbnailUrl={photo.images[0] ?? null}
                saved={savedPhotoUrls.includes(photo.url)}
                onSavedChange={(isSaved) => {
                  savedPhotoUrls = isSaved
                    ? [...new Set([...savedPhotoUrls, photo.url])]
                    : savedPhotoUrls.filter((url) => url !== photo.url);
                }}
              />

            <a
              class="original-link"
              href={photo.url}
              target="_blank"
              rel="noopener noreferrer"
            >
              Original post
              <ExternalLink size={13} strokeWidth={1.8} />
            </a>
            </div>
          </div>
        </article>
      {/each}
    </div>
  {/if}
  {#if selectedPhoto}
    <div class="lightbox">
      <button
        class="lightbox-backdrop"
        type="button"
        aria-label="Close photograph viewer"
        onclick={() => selectedPhoto = null}
      ></button>

      <div class="lightbox-content" role="dialog" aria-modal="true" aria-label="Photograph viewer">
        <button
          class="lightbox-close"
          type="button"
          aria-label="Close photograph viewer"
          onclick={() => selectedPhoto = null}
        >✕</button>

        <img
          src={selectedPhoto.images[0]}
          alt={selectedPhoto.caption || "Featured photograph"}
          referrerpolicy="no-referrer"
        />

        <div class="lightbox-details">
          {#if selectedPhoto.caption}
            <p>{selectedPhoto.caption}</p>
          {/if}
          <a href={selectedPhoto.url} target="_blank" rel="noopener noreferrer">
            View original post ↗
          </a>
        </div>
      </div>
    </div>
  {/if}

</main>

<style>
  .photography-page {
    max-width: 1100px;
    margin: 0 auto;
    color: #f5f5f5;
    font-family: Manrope, sans-serif;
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

  .source {
    display: flex;
    align-items: center;
    gap: 8px;
    margin: 22px 0 26px;
    color: #c084fc;
    font-size: 12px;
  }

  .refresh-button {
    display: grid;
    place-items: center;
    width: 36px;
    height: 36px;
    border: 1px solid #333;
    border-radius: 8px;
    background: transparent;
    color: #c084fc;
    cursor: pointer;
  }

  .refresh-button:hover {
    background: #252025;
  }

  .photo-grid {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 20px;
  }

  .photo-card {
    min-width: 0;
    border: 1px solid #292929;
    border-radius: 10px;
    background: #171717;
  }

  .photo-link {
    display: block;
    background: #202020;
  }

  .photo-link img {
    display: block;
    width: 100%;
    aspect-ratio: 4 / 3;
    object-fit: cover;
    border-radius: 9px 9px 0 0;
  }

  .photo-details {
    padding: 14px;
  }

  .caption {
    margin: 0 0 12px;
    color: #dedede;
    font-size: 13px;
    line-height: 1.5;
    overflow-wrap: anywhere;
    display: -webkit-box;
    -webkit-line-clamp: 3;
    line-clamp: 3;
    -webkit-box-orient: vertical;
    overflow: hidden;
  }

  .original-link {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    color: #c084fc;
    font-size: 12px;
    text-decoration: none;
  }

  .original-link:hover {
    text-decoration: underline;
  }

  .message {
    color: #a3a3a3;
  }

  .error {
    color: #fda4af;
  }

  @media (max-width: 650px) {
    .photography-page {
      padding-top: 25px;
    }

    .photo-grid {
      grid-template-columns: 1fr;
      gap: 14px;
    }
  }
  .lightbox {
    position: fixed;
    inset: 0;
    z-index: 1000;
    display: flex;
    align-items: center;
    justify-content: center;
    padding: 24px;
  }

  .lightbox-backdrop {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    border: 0;
    background: rgba(0, 0, 0, 0.92);
    cursor: zoom-out;
  }

  .lightbox-content {
    position: relative;
    z-index: 1;
    width: fit-content;
    max-width: min(1100px, 95vw);
    max-height: 94vh;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 14px;
  }

  .lightbox-content img {
    display: block;
    max-width: 100%;
    max-height: 72vh;
    width: auto;
    height: auto;
    object-fit: contain;
    border-radius: 6px;
  }

  .lightbox-close {
    position: absolute;
    top: 0;
    right: 0;
    z-index: 2;
    width: 28px;
    height: 28px;
    border: 0;
    border-radius: 50%;
    background: #27272a;
    color: #f5f5f5;
    cursor: pointer;
    font-size: 14px;
  }

  .lightbox-details {
    max-width: 760px;
    max-height: 18vh;
    overflow-y: auto;
    text-align: center;
    font-size: 13px;
    line-height: 1.5;
  }

  .lightbox-details p {
    margin: 0 0 10px;
    white-space: pre-wrap;
    overflow-wrap: anywhere;
  }

  .lightbox-details a {
    color: #c084fc;
    text-decoration: none;
  }

  .lightbox-details a:hover {
    text-decoration: underline;
  }

  .refresh-status {
    margin-top: 12px;
    color: #a3a3a3;
    font-size: 12px;
  }

  .refresh-button :global(.spinning) {
    animation: spin 800ms linear infinite;
  }

  @keyframes spin {
    to { transform: rotate(360deg); }
  }

  .photo-creator {
    margin: 0 0 8px;
    color: #c084fc;
    font-size: 12px;
    font-weight: 600;
  }
  .photo-footer {
    display: flex;
    flex-direction: row-reverse;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    margin-top: 16px;
  }

</style>
