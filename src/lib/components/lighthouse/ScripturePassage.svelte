<script lang="ts">
  import { tick, onDestroy, onMount } from 'svelte';
  import { BookOpen, ChevronDown, ChevronUp } from '@lucide/svelte';
  import { toNehrId } from '../../lectionary/nehr';
  import { reportScriptureView } from '../../lectionary/fums';

  type Passage = {
    id: string;
    reference: string;
    translation: string;
    content: string;
    copyright: string;
    attribution: string;
    fumsToken?: string;
  };

  let {
    reference,
    onSelect,
    autoOpen = false
  }: {
    reference: string;
    onSelect?: (reference: string) => void;
    autoOpen?: boolean;
  } = $props();

  const nehrId = $derived(toNehrId(reference));

  let passage = $state<Passage | null>(null);
  let loading = $state(false);
  let expanded = $state(false);
  let error = $state('');

  let contentElement = $state<HTMLDivElement | undefined>(undefined);
  let observer: IntersectionObserver | undefined;
  let reported = false;

  async function observePassage() {
    await tick();

    if (!contentElement || !passage?.fumsToken || reported) return;

    observer?.disconnect();

    const token = passage.fumsToken;

    observer = new IntersectionObserver((entries) => {
      if (entries.some((entry) => entry.isIntersecting)) {
        reportScriptureView(token);
        reported = true;
        observer?.disconnect();
      }
    }, { threshold: 0 });

    observer.observe(contentElement);
  }

  async function togglePassage() {
    if (expanded) {
      expanded = false;
      observer?.disconnect();
      return;
    }

    expanded = true;

    if (passage) {
      void observePassage();
      return;
    }

    if (!nehrId || loading) return;

    loading = true;
    error = '';

    try {
      const response = await fetch(
        `/api/daily-light/scripture?id=${encodeURIComponent(nehrId)}`
      );

      if (!response.ok) {
        throw new Error('Unable to retrieve this passage.');
      }

      passage = await response.json();
      void observePassage();
    } catch {
      error = 'This passage is currently unavailable.';
    } finally {
      loading = false;
    }
  }

  onMount(() => {
    if (autoOpen) void togglePassage();
  });

  onDestroy(() => {
    observer?.disconnect();
  });
</script>

<div class="scripture-reference">
  {#if !autoOpen}
    <div class="reference">{reference}</div>
  {/if}

  {#if nehrId && !autoOpen}
    <button
      type="button"
      class="read-button"
      onclick={() => {
        if (onSelect) {
          onSelect(reference);
        } else {
          void togglePassage();
        }
      }}
      disabled={loading}
      aria-expanded={expanded}
    >
      <BookOpen size={14} strokeWidth={1.8} />
      {expanded ? 'Hide passage' : 'Read passage'}
      {#if expanded}
        <ChevronUp size={13} />
      {:else}
        <ChevronDown size={13} />
      {/if}
    </button>
  {/if}

  {#if expanded}
    {#if loading}
      <p class="status">Loading Scripture…</p>
    {:else if error}
      <p class="status error" role="alert">{error}</p>
    {:else if passage}
      <div class="passage" class:wide={autoOpen} aria-label={`${passage.reference} in the CSB`}>
        <div class="passage-heading">
          <span>{passage.reference}</span>
          <span class="translation">{passage.translation}</span>
        </div>

        <div class="passage-content" bind:this={contentElement}>
          {passage.content}
        </div>

        <div class="passage-footer">
          <p>{passage.copyright}</p>
          <p>{passage.attribution}</p>
          <div class="credits">
            <a href="https://api.bible" target="_blank" rel="noopener noreferrer">
              Powered by API.Bible
            </a>
            <a href="https://github.com/luchadave/nehr" target="_blank" rel="noopener noreferrer">
              Nehr
            </a>
          </div>
        </div>
      </div>
    {/if}
  {/if}
</div>

<style>
  .scripture-reference {
    min-width: 0;
  }

  .reference {
    font-size: 15px;
    color: #f5f5f5;
    line-height: 1.5;
  }

  .read-button {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    margin-top: 5px;
    padding: 4px 0;
    border: 0;
    background: transparent;
    color: #c084fc;
    font-size: 12px;
    cursor: pointer;
  }

  .read-button:hover {
    color: #e9d5ff;
  }

  .read-button:disabled {
    opacity: 0.6;
    cursor: wait;
  }

  .passage {
    margin-top: 12px;
    padding: 17px;
    background: #19151e;
    border: 1px solid #3b2845;
    border-radius: 10px;
  }

  .passage-heading {
    display: flex;
    justify-content: space-between;
    gap: 12px;
    font-size: 13px;
    font-weight: 600;
    color: #e9d5ff;
  }

  .translation {
    font-size: 11px;
    color: #c084fc;
  }

  .passage-content {
    margin-top: 16px;
    color: #f5f5f5;
    line-height: 1.8;
    font-size: 15px;
    white-space: pre-wrap;
    overflow-wrap: anywhere;
  }

  .passage-footer {
    margin-top: 20px;
    padding-top: 12px;
    border-top: 1px solid #3b2845;
    color: #a3a3a3;
    font-size: 10px;
    line-height: 1.6;
    overflow-wrap: anywhere;
  }

  .passage-footer p {
    margin: 0 0 5px;
  }

  .credits {
    display: flex;
    gap: 16px;
    margin-top: 9px;
  }

  .credits a {
    color: #c084fc;
    text-decoration: none;
  }

  .credits a:hover {
    text-decoration: underline;
  }

  .status {
    font-size: 12px;
    color: #a3a3a3;
    margin: 9px 0;
  }

  .error {
    color: #f472b6;
  }

  /* Expanded, full-width reading presentation */
  .passage.wide {
    margin-top: 0;
    padding: 0;
    background: transparent;
    border: 0;
  }

  .passage.wide .passage-content {
    max-width: 75ch;
    font-family: 'Source Serif 4', Georgia, serif;
    font-size: 18px;
    line-height: 1.85;
    overflow-wrap: break-word;
  }

  .passage.wide .passage-footer {
    margin-top: 26px;
  }
</style>
