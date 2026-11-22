<script lang="ts">
  import { onMount } from 'svelte';
  import { page } from '$app/state';
  import { Share2 } from '@lucide/svelte';
  import { cleanUrl } from '../../../../lib/utils/cleanUrl';

  type Article = {
    id: number;
    source: string;
    url: string;
    title: string;
    content: string;
    published: number | null;
    fetched_at: number;
    saved: number;
    read: number;
  };

  let article: Article | null = $state(null);
  let loading = $state(true);
  let error = $state('');
  let actionLoading = $state(false);
let actionError = $state('');

function shareArticle() {
  if (!article) return;

  const escapeMarkdown = (value: string) =>
    value.replaceAll('\\', '\\\\')
      .replaceAll('[', '\\[')
      .replaceAll(']', '\\]');

  const title = escapeMarkdown(article.title);
  const feed = escapeMarkdown(article.source);
  const url = cleanUrl(article.url);

  const markdown = `🔗 [${title} | ${feed}](${url})`;

  window.location.href =
    `/?view=Compose&share=${encodeURIComponent(markdown)}`;
}

async function updateArticle(action: 'read' | 'saved', value: boolean) {
  if (!article || actionLoading) return;

  actionLoading = true;
  actionError = '';

  try {
    const response = await fetch(
      `/api/reading/articles/${article.id}/actions`,
      {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action, value })
      }
    );

    if (!response.ok) {
      actionError = 'Unable to update article.';
      return;
    }

    const data = await response.json();

    article = {
      ...article,
      read: data.article.read,
      saved: data.article.saved
    };
  } catch {
    actionError = 'Unable to connect to Lighthouse.';
  } finally {
    actionLoading = false;
  }
}

  function articleDate(timestamp: number): string {
    return new Date(timestamp).toLocaleDateString(undefined, {
      year: 'numeric',
      month: 'long',
      day: 'numeric'
    });
  }

  onMount(async () => {
    try {
      const response = await fetch(
  `/api/reading/articles/${encodeURIComponent(page.params.id ?? '')}`
);

      if (!response.ok) {
        error = response.status === 404
          ? 'Article not found.'
          : 'Unable to load article.';
        return;
      }

      const data = await response.json();
      article = data.article;
    } catch {
      error = 'Unable to connect to Lighthouse.';
    } finally {
      loading = false;
    }
  });
</script>

<svelte:head>
  <title>{article?.title ?? 'Article'} — Lighthouse</title>
</svelte:head>

<main class="reader">
  <nav>
    <a class="back-link" href="/reading/articles">
      <span aria-hidden="true">←</span>
      <span>All Articles</span>
    </a>
  </nav>

  {#if loading}
    <p>Loading article…</p>
  {:else if error}
    <p class="error">{error}</p>
  {:else if article}
    <article>
      <header>
        <p class="source">{article.source}</p>

        <h1>{article.title}</h1>

        <p class="date">
          {articleDate(article.published ?? article.fetched_at)}
        </p>
      </header>

<div class="article-actions">
  <button
    type="button"
    disabled={actionLoading}
    onclick={() => article && updateArticle('read', !article.read)}
  >
    {article.read ? 'Mark as Unread' : 'Mark as Read'}
  </button>

  <button
    type="button"
    class:saved={Boolean(article.saved)}
    disabled={actionLoading}
    onclick={() => article && updateArticle('saved', !article.saved)}
  >
    {article.saved ? 'Remove from Read Later' : 'Save to Read Later'}
  </button>

  <button
    class="share-article-button"
    type="button"
    onclick={shareArticle}
    title="Share to Fediverse"
    aria-label="Share to Fediverse"
  >
    <Share2 size={18} strokeWidth={1.8} />
  </button>
</div>

{#if actionError}
  <p class="action-error" role="alert">{actionError}</p>
{/if}

      <div class="article-content">
  {@html article.content}
</div>

      <footer>
        <a
          href={article.url}
          target="_blank"
          rel="noopener noreferrer"
        >
          View original article
        </a>
      </footer>
    </article>
  {/if}
</main>

<style>
  :global(body) {
    background: #0a0a0a;
    color: #f5f5f5;
  }

  .reader {
    max-width: 780px;
    margin: 0 auto;
    padding: 0;
  }

  nav {
    margin-bottom: 48px;
    font-family: Manrope, sans-serif;
  }

  a {
    color: #f472b6;
    text-decoration: none;
  }

  a:hover {
    text-decoration: underline;
  }

  header {
    margin-bottom: 40px;
  }

  .source {
    color: #f472b6;
    font-family: Manrope, sans-serif;
    font-size: 0.9rem;
    font-weight: 600;
  }

  h1 {
    margin: 16px 0;
    font-family: 'Source Serif 4', Georgia, serif;
    font-size: clamp(2rem, 5vw, 3rem);
    line-height: 1.2;
  }

  .date {
    color: #a3a3a3;
    font-family: Manrope, sans-serif;
    font-size: 0.9rem;
  }

  .article-content {
    font-family: 'Source Serif 4', Georgia, serif;
    font-size: 1.2rem;
    line-height: 1.85;
    overflow-wrap: anywhere;
  }

/* RSS article content */

.article-content :global(p) {
  margin: 0 0 1.5em;
}

.article-content :global(h1),
.article-content :global(h2),
.article-content :global(h3),
.article-content :global(h4) {
  color: #f5f5f5;
  font-family: Manrope, sans-serif;
  line-height: 1.35;
  margin: 1.8em 0 0.7em;
}

.article-content :global(h2) {
  font-size: 1.6rem;
}

.article-content :global(h3) {
  font-size: 1.3rem;
}

.article-content :global(a) {
  color: #f472b6;
  text-decoration: underline;
  text-underline-offset: 3px;
}

.article-content :global(a:hover) {
  color: #f9a8d4;
}

.article-content :global(img) {
  display: block;
  max-width: 100%;
  height: auto;
  margin: 1.5em auto;
  border-radius: 8px;
}

.article-content :global(figure) {
  margin: 2em 0;
}

.article-content :global(figcaption) {
  color: #a3a3a3;
  font-family: Manrope, sans-serif;
  font-size: 0.85rem;
  text-align: center;
}

.article-content :global(ul),
.article-content :global(ol) {
  margin: 0 0 1.5em;
  padding-left: 1.75em;
}

.article-content :global(li) {
  margin-bottom: 0.5em;
}

.article-content :global(blockquote) {
  margin: 2em 0;
  padding: 0.5em 1.5em;
  border-left: 3px solid #f472b6;
  background: #171717;
  color: #d4d4d4;
  font-style: italic;
}

.article-content :global(pre) {
  padding: 1.25em;
  background: #171717;
  border: 1px solid #333333;
  border-radius: 8px;
  overflow-x: auto;
}

.article-content :global(code) {
  font-family: 'IBM Plex Mono', monospace;
  font-size: 0.9em;
}

.article-content :global(table) {
  display: block;
  max-width: 100%;
  overflow-x: auto;
  border-collapse: collapse;
  margin: 1.5em 0;
}

.article-content :global(th),
.article-content :global(td) {
  padding: 10px 14px;
  border: 1px solid #333333;
}

.article-content :global(th) {
  background: #171717;
}

.article-content :global(hr) {
  border: 0;
  border-top: 1px solid #333333;
  margin: 2.5em 0;
}

  footer {
    margin-top: 48px;
    padding-top: 24px;
    border-top: 1px solid #292929;
    font-family: Manrope, sans-serif;
  }

  .error {
    color: #fda4af;
  }

.back-link {
  display: inline-flex;
  align-items: center;
  gap: 10px;
  padding: 10px 16px;
  background: #171717;
  border: 1px solid #333333;
  border-radius: 8px;
  color: #f5f5f5;
  font-family: Manrope, sans-serif;
  font-size: 0.9rem;
  font-weight: 500;
  text-decoration: none;
  transition: background 0.2s, border-color 0.2s;
}

.back-link span:first-child {
  color: #f472b6;
  font-size: 1.2rem;
  line-height: 1;
}

.back-link:hover {
  background: #242024;
  border-color: #f472b6;
  text-decoration: none;
}

.back-link:focus-visible {
  outline: 2px solid #f472b6;
  outline-offset: 3px;
}
.article-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
  margin-bottom: 36px;
}

.article-actions button {
  padding: 10px 16px;
  background: #171717;
  border: 1px solid #333333;
  border-radius: 8px;
  color: #f5f5f5;
  font-family: Manrope, sans-serif;
  font-size: 0.9rem;
  font-weight: 500;
  cursor: pointer;
  transition: background 0.2s, border-color 0.2s;
}

.article-actions button:hover:not(:disabled) {
  background: #242024;
  border-color: #f472b6;
}

.article-actions button.saved {
  color: #f472b6;
  border-color: #f472b6;
}

.article-actions button:focus-visible {
  outline: 2px solid #f472b6;
  outline-offset: 3px;
}

.article-actions button:disabled {
  opacity: 0.5;
  cursor: wait;
}

.action-error {
  color: #fda4af;
  font-family: Manrope, sans-serif;
}

  .article-actions button.share-article-button {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    flex: 0 0 38px;
    width: 38px;
    height: 38px;
    padding: 0;
    border-radius: 50%;
    color: #f472b6;
    cursor: pointer;
  }

  .article-actions button.share-article-button:hover {
    color: #f9a8d4;
    border-color: #f472b6;
  }

</style>
