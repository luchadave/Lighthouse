<script lang="ts">
  import { onMount } from 'svelte';
  import { cleanUrl } from '../../utils/cleanUrl';
  import { Globe2, Link2, Send, ExternalLink } from '@lucide/svelte';

  type Article = {
    title: string;
    url: string;
    source: string;
    published: string | null;
  };

  let articles = $state<Article[]>([]);
  let loading = $state(true);
  let unavailable = $state(false);
  let feedback = $state('');

  async function loadArticles() {
    try {
      const response = await fetch('/api/discovery/world-watch');

      if (!response.ok) throw new Error('World Watch unavailable');

      const data = await response.json();
      articles = Array.isArray(data.articles)
        ? data.articles.slice(0, 3)
        : [];

      unavailable = !data.available;
    } catch {
      unavailable = true;
    } finally {
      loading = false;
    }
  }

  function timeLabel(value: string | null): string {
    if (!value) return '';

    const timestamp = new Date(value).getTime();
    if (!Number.isFinite(timestamp)) return '';

    const minutes = Math.max(
      0,
      Math.floor((Date.now() - timestamp) / 60000)
    );

    if (minutes < 1) return 'Just now';
    if (minutes < 60) return `${minutes}m ago`;
    if (minutes < 1440) return `${Math.floor(minutes / 60)}h ago`;
    return `${Math.floor(minutes / 1440)}d ago`;
  }

  async function copyLink(article: Article) {
    try {
      await navigator.clipboard.writeText(cleanUrl(article.url));
      feedback = 'Article link copied';
    } catch {
      feedback = 'Unable to copy link';
    }
  }

  function shareArticle(article: Article) {
    const text = `${article.title} — ${article.source}\n\n${cleanUrl(article.url)}`;

    const params = new URLSearchParams({
      view: 'Compose',
      share: text
    });

    window.location.assign(`/?${params.toString()}`);
  }

  onMount(() => {
    void loadArticles();

    const interval = window.setInterval(() => {
      void loadArticles();
    }, 15 * 60 * 1000);

    return () => window.clearInterval(interval);
  });
</script>

<aside class="world-watch" aria-label="World Watch">
  <header>
    <div class="heading">
      <Globe2 size={17} strokeWidth={1.8} />
      <h2>World Watch</h2>
    </div>
    <span class="provider">RSS</span>
  </header>

  <p class="description">Geopolitics · Conflict · Cybersecurity</p>

  {#if loading}
    <p class="empty">Loading updates…</p>
  {:else if articles.length === 0}
    <p class="empty">
      No updates available at the moment.
    </p>
  {:else}
    <div class="articles">
      {#each articles as article (article.url)}
        <article>
          <a
            class="headline"
            href={article.url}
            target="_blank"
            rel="noopener noreferrer"
          >
            {article.title}
            <ExternalLink size={12} />
          </a>

          <div class="metadata">
            <span>{article.source}</span>
            {#if article.published}
              <span>· {timeLabel(article.published)}</span>
            {/if}
          </div>

          <div class="actions">
            <button
              type="button"
              onclick={() => copyLink(article)}
              title="Copy sanitized article link"
              aria-label={`Copy link: ${article.title}`}
            >
              <Link2 size={13} />
              Copy
            </button>

            <button
              type="button"
              onclick={() => shareArticle(article)}
              title="Share to Fediverse"
              aria-label={`Share to Fediverse: ${article.title}`}
            >
              <Send size={13} />
              Share
            </button>
          </div>
        </article>
      {/each}
    </div>
  {/if}

  {#if feedback}
    <p class="feedback" role="status">{feedback}</p>
  {/if}

  <footer>
    <span>Reporting from selected sources</span>
    {#if unavailable && articles.length > 0}
      <span>Cached results</span>
    {/if}
  </footer>
</aside>

<style>
  .world-watch {
    padding: 17px;
    border: 1px solid #29252e;
    border-radius: 12px;
    background: #111014;
    color: #f5f5f5;
    min-width: 0;
  }

  header,
  .heading,
  .metadata,
  .actions,
  footer {
    display: flex;
    align-items: center;
  }

  header,
  footer {
    justify-content: space-between;
    gap: 8px;
  }

  .heading {
    gap: 8px;
    color: #c084fc;
  }

  h2 {
    margin: 0;
    font-size: 14px;
    font-weight: 650;
  }

  .provider,
  footer {
    color: #89838f;
    font-size: 10px;
  }

  .description {
    margin: 9px 0 16px;
    color: #a69fad;
    font-size: 11px;
  }

  .articles article {
    padding: 13px 0;
    border-top: 1px solid #29252e;
  }

  .headline {
    display: flex;
    align-items: flex-start;
    gap: 5px;
    color: #f5f5f5;
    font-size: 12px;
    font-weight: 550;
    line-height: 1.5;
    text-decoration: none;
    overflow-wrap: anywhere;
  }

  .headline:hover {
    color: #c084fc;
  }

  .headline :global(svg) {
    flex-shrink: 0;
    margin-top: 3px;
    color: #89838f;
  }

  .metadata {
    flex-wrap: wrap;
    gap: 4px;
    margin-top: 7px;
    color: #89838f;
    font-size: 10px;
  }

  .actions {
    flex-wrap: wrap;
    gap: 8px;
    margin-top: 11px;
  }

  .actions button {
    display: inline-flex;
    align-items: center;
    gap: 5px;
    padding: 5px 8px;
    border: 1px solid #39323f;
    border-radius: 6px;
    background: transparent;
    color: #bdb3c5;
    font: inherit;
    font-size: 10px;
    cursor: pointer;
  }

  .actions button:hover {
    border-color: #c084fc;
    color: #c084fc;
  }

  .empty {
    padding: 15px 0;
    border-top: 1px solid #29252e;
    color: #a69fad;
    font-size: 12px;
    line-height: 1.5;
  }

  .feedback {
    color: #c084fc;
    font-size: 11px;
  }

  footer {
    padding-top: 12px;
    border-top: 1px solid #29252e;
  }
</style>
