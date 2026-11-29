<script lang="ts">
  import { onMount } from 'svelte';
  import PhotographerProfile from '#lib/components/lighthouse/PhotographerProfile.svelte';
  import PhotographActions from '#lib/components/lighthouse/PhotographActions.svelte';
  import {
    Clapperboard,
    ExternalLink,
    Play,
    RefreshCw,
    X
  } from '@lucide/svelte';

  type Category = 'nature' | 'travel' | 'music' | 'funny';

  type Video = {
    id: string;
    url: string;
    caption: string;
    thumbnail: string;
    duration: number;
    width: number;
    height: number;
    creator: {
      name: string;
      username: string;
      avatar: string;
    };
    published: string | null;
    sensitive: boolean;
  };

  type Playback = {
    mp4: string | null;
    hls: string | null;
    altText: string;
  };

  const categories: { id: Category; label: string }[] = [
    { id: 'nature', label: 'Nature' },
    { id: 'travel', label: 'Travel' },
    { id: 'music', label: 'Music' },
    { id: 'funny', label: 'Funny' }
  ];

  let category = $state<Category>('nature');
  let videos = $state<Video[]>([]);
  let savedVideoUrls = $state<string[]>([]);
  let loading = $state(true);
  let refreshing = $state(false);
  let refreshMessage = $state('');
  let error = $state('');

  let selectedVideo = $state<Video | null>(null);
  let playback = $state<Playback | null>(null);
  let playbackLoading = $state(false);
  let playbackError = $state('');

  let feedRequest = 0;
  let playbackRequest = 0;

  function durationLabel(seconds: number): string {
    const minutes = Math.floor(seconds / 60);
    const remainder = Math.floor(seconds % 60);

    return `${minutes}:${String(remainder).padStart(2, '0')}`;
  }

  async function loadVideos(
    selected: Category,
    force = false
  ) {
    const requestId = ++feedRequest;

    loading = !force;
    refreshing = force;
    error = '';
    refreshMessage = '';

    try {
      const params = new URLSearchParams({ category: selected });
      if (force) params.set('refresh', '1');

      const response = await fetch(
        `/api/discovery/videos?${params.toString()}`
      );

      if (!response.ok) {
        throw new Error('Unable to load videos.');
      }

      const result = await response.json();

      if (requestId !== feedRequest) return;

      videos = result.videos ?? [];
      if (force) refreshMessage = 'Updated just now';
    } catch {
      if (requestId === feedRequest) {
        error = 'Unable to load Loops videos.';
      }
    } finally {
      if (requestId === feedRequest) {
        loading = false;
        refreshing = false;
      }
    }
  }

  function selectCategory(next: Category) {
    if (next === category) return;

    category = next;
    videos = [];
    void loadVideos(next);
  }

  function refresh() {
    if (refreshing || loading) return;
    void loadVideos(category, true);
  }

  async function openVideo(video: Video) {
    const requestId = ++playbackRequest;

    selectedVideo = video;
    playback = null;
    playbackError = '';
    playbackLoading = true;

    try {
      const response = await fetch(
        `/api/discovery/videos/${encodeURIComponent(video.id)}`
      );

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.error || 'Unable to load video.');
      }

      if (requestId !== playbackRequest) return;

      playback = result;
    } catch (cause) {
      if (requestId === playbackRequest) {
        playbackError = cause instanceof Error
          ? cause.message
          : 'Unable to load video.';
      }
    } finally {
      if (requestId === playbackRequest) {
        playbackLoading = false;
      }
    }
  }

  function closeVideo() {
    playbackRequest++;
    selectedVideo = null;
    playback = null;
    playbackLoading = false;
    playbackError = '';
  }

  async function loadSavedVideos() {
    try {
      const response = await fetch('/api/discovery/saved');
      if (!response.ok) return;

      const result = await response.json();

      savedVideoUrls = (result.items ?? [])
        .filter((item: { kind: string }) => item.kind === 'video')
        .map((item: { url: string }) => item.url);
    } catch (cause) {
      console.error('Unable to load saved videos:', cause);
    }
  }

  onMount(() => {
    void loadVideos(category);
    void loadSavedVideos();
  });
</script>

<svelte:head>
  <title>Videos — Lighthouse</title>
</svelte:head>

<svelte:window
  onkeydown={(event) => {
    if (event.key === 'Escape' && selectedVideo) {
      closeVideo();
    }
  }}
/>

<main class="videos-page">
  <header>
    <div class="heading">
      <div>
        <h1>Videos</h1>
        <p>Discover videos from across Loops.</p>
      </div>

      <button
        class="refresh-button"
        type="button"
        onclick={refresh}
        disabled={refreshing || loading}
        aria-label="Refresh videos"
        title="Refresh videos"
      >
        <RefreshCw
          size={19}
          strokeWidth={1.8}
          class={refreshing ? 'spinning' : ''}
        />
      </button>
    </div>

    {#if refreshMessage}
      <p class="refresh-status" role="status">
        {refreshMessage}
      </p>
    {/if}

    <div class="source">
      <Clapperboard size={15} strokeWidth={1.8} />
      Public videos from Loops
    </div>

    <div class="categories" aria-label="Video categories">
      {#each categories as item}
        <button
          class:active={category === item.id}
          type="button"
          aria-pressed={category === item.id}
          onclick={() => selectCategory(item.id)}
        >
          {item.label}
        </button>
      {/each}
    </div>
  </header>

  {#if loading}
    <p class="message">Loading videos…</p>
  {:else if error}
    <p class="message error" role="alert">{error}</p>
  {:else if videos.length === 0}
    <p class="message">No videos available.</p>
  {:else}
    <div class="video-grid">
      {#each videos as video (video.id)}
        <article class="video-card">
          <button
            class="video-preview"
            type="button"
            onclick={() => openVideo(video)}
            aria-label={`Watch video by ${video.creator.name}`}
          >
            {#if video.sensitive}
              <span class="sensitive-preview">
                Sensitive content — select to view
              </span>
            {:else}
              <img
                src={video.thumbnail}
                alt={video.caption || 'Video thumbnail'}
                loading="lazy"
                referrerpolicy="no-referrer"
              />
            {/if}

            <span class="play-icon">
              <Play size={22} fill="currentColor" />
            </span>

            <span class="duration">
              {durationLabel(video.duration)}
            </span>
          </button>

          <div class="video-details">
            <div class="creator">
              {#if video.creator.avatar}
                <img
                  src={video.creator.avatar}
                  alt=""
                  loading="lazy"
                />
              {/if}
              <PhotographerProfile
                handle={`${video.creator.username}@loops.video`}
                label={video.creator.name}
                accent="#67e8f9"
                followAccent="#67e8f9"
              />
            </div>

            {#if video.caption}
              <p class="caption">{video.caption}</p>
            {/if}

            <div class="video-footer">
              <PhotographActions
                url={video.url}
                title={video.caption}
                thumbnailUrl={video.thumbnail}
                saved={savedVideoUrls.includes(video.url)}
                kind="video"
                source="Loops"
                accent="#67e8f9"
                onSavedChange={(isSaved) => {
                  savedVideoUrls = isSaved
                    ? [...new Set([...savedVideoUrls, video.url])]
                    : savedVideoUrls.filter((url) => url !== video.url);
                }}
              />

              <a
                href={video.url}
                target="_blank"
                rel="noopener noreferrer"
              >
                Original video
                <ExternalLink size={13} strokeWidth={1.8} />
              </a>
            </div>
          </div>
        </article>
      {/each}
    </div>
  {/if}
</main>

{#if selectedVideo}
  <div class="player-modal">
    <button
      class="modal-backdrop"
      type="button"
      aria-label="Close video player"
      onclick={closeVideo}
    ></button>

    <div
      class="player-dialog"
      role="dialog"
      aria-modal="true"
      aria-label="Loops video player"
    >
      <button
        class="close-button"
        type="button"
        aria-label="Close video player"
        onclick={closeVideo}
      >
        <X size={18} />
      </button>

      {#if playbackLoading}
        <p class="player-message">Loading video…</p>
      {:else if playbackError}
        <p class="player-message error" role="alert">
          {playbackError}
        </p>
      {:else if playback?.mp4}
        <!-- svelte-ignore a11y_media_has_caption -->
        <video
          src={playback.mp4}
          poster={selectedVideo.thumbnail}
          controls
          playsinline
          preload="metadata"
          aria-label={playback.altText || selectedVideo.caption || 'Loops video'}
        ></video>
      {:else}
        <p class="player-message">
          No browser-compatible video source available.
        </p>
      {/if}

      <div class="player-details">
        <strong>{selectedVideo.creator.name}</strong>

        {#if selectedVideo.caption}
          <p>{selectedVideo.caption}</p>
        {/if}

        <a
          href={selectedVideo.url}
          target="_blank"
          rel="noopener noreferrer"
        >
          View on Loops
          <ExternalLink size={13} strokeWidth={1.8} />
        </a>
      </div>
    </div>
  </div>
{/if}

<style>
  .videos-page {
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
    margin: 22px 0 20px;
    color: #67e8f9;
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
    color: #67e8f9;
    cursor: pointer;
  }

  .refresh-button:hover {
    background: #202a2d;
  }

  .refresh-button:disabled {
    opacity: 0.6;
    cursor: default;
  }

  .refresh-button :global(.spinning) {
    animation: spin 800ms linear infinite;
  }

  @keyframes spin {
    to { transform: rotate(360deg); }
  }

  .refresh-status {
    margin-top: 12px;
    color: #a3a3a3;
    font-size: 12px;
  }

  .categories {
    display: flex;
    flex-wrap: wrap;
    gap: 10px;
    margin-bottom: 26px;
  }

  .categories button {
    padding: 9px 18px;
    border: 1px solid #333;
    border-radius: 8px;
    background: #1b1b1b;
    color: #d4d4d4;
    font: inherit;
    font-size: 13px;
    cursor: pointer;
  }

  .categories button:hover {
    border-color: #67e8f9;
  }

  .categories button.active {
    background: #67e8f9;
    border-color: #67e8f9;
    color: #111;
    font-weight: 700;
  }

  .video-grid {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 20px;
  }

  .video-card {
    min-width: 0;
    border: 1px solid #292929;
    border-radius: 10px;
    background: #171717;
    overflow: visible;
  }

  .video-preview {
    position: relative;
    display: grid;
    place-items: center;
    width: 100%;
    height: 250px;
    padding: 0;
    border: 0;
    background: #202020;
    color: white;
    cursor: pointer;
    overflow: hidden;
    border-radius: 9px 9px 0 0;
  }

  .video-preview > img {
    display: block;
    width: 100%;
    height: 100%;
    object-fit: contain;
  }

  .play-icon {
    position: absolute;
    display: grid;
    place-items: center;
    width: 52px;
    height: 52px;
    border-radius: 50%;
    background: #000b;
    color: #67e8f9;
  }

  .video-preview:hover .play-icon {
    background: #67e8f9;
    color: #111;
  }

  .duration {
    position: absolute;
    right: 12px;
    bottom: 10px;
    padding: 4px 7px;
    border-radius: 5px;
    background: #000c;
    font-size: 12px;
  }

  .sensitive-preview {
    max-width: 80%;
    color: #aaa;
    font-size: 13px;
    text-align: center;
  }

  .video-details {
    padding: 14px;
  }

  .creator {
    display: flex;
    align-items: center;
    gap: 8px;
    margin-bottom: 10px;
    color: #67e8f9;
    font-size: 12px;
    font-weight: 600;
  }

  .creator img {
    width: 25px;
    height: 25px;
    border-radius: 50%;
    object-fit: cover;
  }

  .caption {
    margin: 0;
    color: #dedede;
    font-size: 13px;
    line-height: 1.5;
    white-space: pre-wrap;
    overflow-wrap: anywhere;
    display: -webkit-box;
    -webkit-line-clamp: 3;
    line-clamp: 3;
    -webkit-box-orient: vertical;
    overflow: hidden;
  }

  .video-footer {
    display: flex;
    flex-direction: row-reverse;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    margin-top: 16px;
  }

  .video-footer a,
  .player-details a {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    color: #67e8f9;
    font-size: 12px;
    text-decoration: none;
  }

  .video-footer a:hover,
  .player-details a:hover {
    text-decoration: underline;
  }

  .message {
    color: #a3a3a3;
  }

  .error {
    color: #fda4af;
  }

  .player-modal {
    position: fixed;
    inset: 0;
    z-index: 1000;
    display: grid;
    place-items: center;
    padding: 24px;
  }

  .modal-backdrop {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    border: 0;
    background: #000e;
    cursor: zoom-out;
  }

  .player-dialog {
    position: relative;
    z-index: 1;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 14px;
    max-width: min(1000px, 95vw);
    max-height: 94vh;
  }

  .player-dialog video {
    display: block;
    max-width: 100%;
    max-height: 72vh;
    width: auto;
    height: auto;
    border-radius: 8px;
    background: #000;
  }

  .close-button {
    position: absolute;
    top: 0;
    right: 0;
    z-index: 2;
    display: grid;
    place-items: center;
    width: 30px;
    height: 30px;
    border: 0;
    border-radius: 50%;
    background: #27272a;
    color: #fff;
    cursor: pointer;
  }

  .player-message {
    min-width: 260px;
    padding: 60px 20px;
    text-align: center;
    color: #ccc;
  }

  .player-details {
    max-width: 760px;
    max-height: 18vh;
    overflow-y: auto;
    text-align: center;
    font-size: 13px;
    line-height: 1.5;
  }

  .player-details strong {
    color: #67e8f9;
  }

  .player-details p {
    margin: 10px 0;
    white-space: pre-wrap;
    overflow-wrap: anywhere;
  }

  @media (max-width: 650px) {
    .videos-page {
      padding-top: 25px;
    }

    .video-grid {
      grid-template-columns: 1fr;
      gap: 14px;
    }

    .video-preview {
      height: 280px;
    }
  }
</style>
