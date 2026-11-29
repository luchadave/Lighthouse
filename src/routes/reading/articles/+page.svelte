<script lang="ts">
import { onMount } from 'svelte';
import { RefreshCw } from '@lucide/svelte';

  type Article = {
    id: number;
    feed_id: number | null;
    source: string;
    url: string;
    title: string;
    published: number | null;
    fetched_at: number;
    saved: number;
    read: number;
    excerpt: string;
  };

  let articles: Article[] = $state([]);
  let loading = $state(true);
  let error = $state('');
  let refreshing = $state(false);
let refreshMessage = $state('');
let refreshError = $state('');

  function articleDate(article: Article): string {
    const timestamp = article.published ?? article.fetched_at;

    return new Date(timestamp).toLocaleDateString(undefined, {
      year: 'numeric',
      month: 'short',
      day: 'numeric'
    });
  }

  function plainText(html: string): string {
    if (typeof DOMParser === 'undefined') return '';
    const document = new DOMParser().parseFromString(html, 'text/html');
    return document.body.textContent?.trim() ?? '';
  }

  async function loadArticles() {
  try {
    const response = await fetch('/api/reading/articles');

    if (!response.ok) {
      error = 'Unable to load articles.';
      return;
    }

    const data = await response.json();
    articles = data.articles;
    error = '';
  } catch {
    error = 'Unable to connect to Lighthouse.';
  } finally {
    loading = false;
  }
}

async function refreshArticles() {
  if (refreshing) return;

  refreshing = true;
  refreshMessage = '';
  refreshError = '';

  try {
    const response = await fetch('/api/reading/refresh', {
      method: 'POST'
    });

    const data = await response.json();

    if (!response.ok) {
      refreshError = data.error || 'Unable to refresh feeds.';
      return;
    }

    await loadArticles();

    refreshMessage = data.failed > 0
      ? `Checked ${data.refreshed} feeds. ${data.failed} reported errors.`
      : `Checked ${data.refreshed} feeds. Articles are up to date.`;
  } catch {
    refreshError = 'Unable to connect to Lighthouse.';
  } finally {
    refreshing = false;
  }
}

onMount(() => {
  loadArticles();
});
</script>
<svelte:head>
  <title>All Articles — Lighthouse</title>
</svelte:head>

<main class="reading-page">
  <header>
  <div class="articles-heading">
    <h1>All Articles</h1>

    <button
      type="button"
      class="refresh-button"
      disabled={refreshing}
      onclick={refreshArticles}
      title="Refresh RSS feeds"
      aria-label="Refresh RSS feeds"
    >
      <RefreshCw
        size={19}
        strokeWidth={1.8}
        class={refreshing ? 'spinning' : ''}
      />
    </button>
  </div>

  <p>Latest stories from your RSS subscriptions.</p>

  {#if refreshing}
    <p class="refresh-status" role="status">Refreshing feeds…</p>
  {:else if refreshMessage}
    <p class="refresh-status" role="status">{refreshMessage}</p>
  {:else if refreshError}
    <p class="error" role="alert">{refreshError}</p>
  {/if}
</header>

  {#if loading}
    <p>Loading articles…</p>
  {:else if error}
    <p class="error">{error}</p>
  {:else if articles.length === 0}
    <p>No articles yet. Add a feed to get started.</p>
    <a href="/reading/feeds">Manage feeds</a>
  {:else}
    <div class="article-list">
      {#each articles as article (article.id)}
        <article class="article-card">
          <div class="metadata">
            <span>{article.source}</span>
            <span>{articleDate(article)}</span>
          </div>

        <h2>
  <a href={`/reading/articles/${article.id}`}>
    {article.title}
  </a>
</h2>

          <p class="excerpt">{plainText(article.excerpt)}</p>

          <a
            class="read-link"
            href={article.url}
            target="_blank"
            rel="noopener noreferrer"
          >
            Read original
          </a>
        </article>
      {/each}
    </div>
  {/if}
</main>

<style>
  :global(body) {
    background: #0a0a0a;
    color: #f5f5f5;
  }

  .reading-page {
    max-width: 760px;
    margin: 0 auto;
    padding: 0;
    font-family: Manrope, sans-serif;
  }

  header {
    margin-bottom: 32px;
  }

  h1 {
    margin-bottom: 8px;
  }

  header p,
  .metadata {
    color: #a3a3a3;
  }

  .article-list {
    display: flex;
    flex-direction: column;
    gap: 16px;
  }

  .article-card {
    padding: 24px;
    background: #171717;
    border: 1px solid #292929;
    border-radius: 12px;
  }

  .metadata {
    display: flex;
    flex-wrap: wrap;
    gap: 16px;
    font-size: 0.85rem;
  }

  h2 {
    margin: 12px 0;
    font-size: 1.25rem;
    line-height: 1.4;
  }

  a {
    color: #d4a84b;
    text-decoration: none;
  }

  a:hover {
    text-decoration: underline;
  }

  .excerpt {
    color: #d4d4d4;
    line-height: 1.6;
    margin-bottom: 16px;
  }

  .read-link {
    font-size: 0.9rem;
    font-weight: 600;
  }

  .error {
    color: #fda4af;
  }

.articles-heading {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
}

.articles-heading h1 {
  margin: 0;
}

.refresh-button {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 36px;
  height: 36px;
  flex-shrink: 0;
  padding: 0;
  background: transparent;
  color: #d4a84b;
  border: 1px solid #333333;
  border-radius: 8px;
  cursor: pointer;
}

.refresh-button:hover:not(:disabled) {
  background: #302530;
}

.refresh-button:disabled {
  opacity: 0.6;
  cursor: wait;
}

.refresh-button:focus-visible {
  outline: 2px solid #d4a84b;
  outline-offset: 3px;
}

.refresh-button :global(.spinning) {
  animation: refresh-spin 1s linear infinite;
}

@keyframes refresh-spin {
  to {
    transform: rotate(360deg);
  }
}

.refresh-status {
  margin-top: 12px;
  color: #c084fc;
  font-size: 0.85rem;
}

</style>
