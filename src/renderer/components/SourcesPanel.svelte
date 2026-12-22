<script lang="ts">
  /**
   * Sources & Bibliography panel inside the unified Document sidebar.
   * Reads live `.bib` entries (apROPos `references.bib`, Zotero `zotero.bib`,
   * etc.), shows how often each key is cited across the project, supports
   * filtering (All / Cited / Unused), one-click citation insertion at cursor,
   * backlinks search, and opening linked PDFs directly.
   */
  import { onMount, onDestroy } from 'svelte';
  import type { Editor } from '@tiptap/core';
  import {
    getCitationEntries,
    onCitationEntriesUpdate,
    type CitationEntry,
  } from '../../editor/lib/citationSuggestion';
  import { t } from '@shared/i18n/store.svelte';

  let {
    editor,
    docVersion = 0,
    onOpenPdf,
    onEntriesCountChange,
  }: {
    editor: Editor | null;
    docVersion?: number;
    onOpenPdf?: (path: string) => void;
    onEntriesCountChange?: (count: number) => void;
  } = $props();

  let entries = $state<CitationEntry[]>(getCitationEntries());
  let counts = $state<Record<string, number>>({});
  let query = $state('');
  let filter = $state<'all' | 'cited' | 'unused'>('all');
  let openingKey = $state<string | null>(null);
  let usageTimer: ReturnType<typeof setTimeout> | undefined;

  async function refreshUsage() {
    try {
      const api = (window as unknown as {
        electronAPI?: { invoke(channel: string, ...args: unknown[]): Promise<unknown> };
      }).electronAPI;
      if (!api) return;
      const res = await api.invoke('project:getCitationUsage') as { counts?: Record<string, number> } | null;
      counts = res?.counts ?? {};
    } catch {
      /* keep previous counts */
    }
  }

  let unsubEntries: (() => void) | null = null;
  onMount(() => {
    entries = getCitationEntries();
    onEntriesCountChange?.(entries.length);
    unsubEntries = onCitationEntriesUpdate((next) => {
      entries = next;
      onEntriesCountChange?.(next.length);
      void refreshUsage();
    });
    void refreshUsage();
  });

  onDestroy(() => {
    unsubEntries?.();
    clearTimeout(usageTimer);
  });

  $effect(() => {
    void docVersion;
    clearTimeout(usageTimer);
    usageTimer = setTimeout(() => { void refreshUsage(); }, 600);
    return () => clearTimeout(usageTimer);
  });

  let filtered = $derived.by(() => {
    const q = query.trim().toLowerCase();
    return entries.filter((e) => {
      const count = counts[e.citekey] ?? 0;
      if (filter === 'cited' && count === 0) return false;
      if (filter === 'unused' && count > 0) return false;
      if (!q) return true;
      return (
        e.citekey.toLowerCase().includes(q)
        || e.author.toLowerCase().includes(q)
        || e.title.toLowerCase().includes(q)
        || e.year.toLowerCase().includes(q)
      );
    });
  });

  function formatShortAuthor(author: string): string {
    const first = author.split(' and ')[0]?.trim() || '';
    if (!first) return t().pickers.citationNoAuthor;
    const surname = first.includes(',') ? first.split(',')[0].trim() : first;
    return author.includes(' and ') ? `${surname} et al.` : surname;
  }

  function insertCitation(entry: CitationEntry) {
    if (!editor) return;
    const firstAuthor = entry.author.split(',')[0].split(' and ')[0].trim();
    const label = entry.year ? `${firstAuthor} (${entry.year})` : firstAuthor || entry.citekey;
    editor
      .chain()
      .focus()
      .insertContent({
        type: 'citation',
        attrs: {
          citekey: entry.citekey,
          label,
          supplement: '',
        },
      })
      .run();
  }

  function findOccurrences(citekey: string) {
    window.dispatchEvent(new CustomEvent('penwright:find-backlinks', {
      detail: { query: `@${citekey}`, wholeWord: true, caseSensitive: true },
    }));
  }

  async function openPdf(citekey: string) {
    openingKey = citekey;
    try {
      const api = (window as unknown as {
        electronAPI?: { invoke(channel: string, ...args: unknown[]): Promise<unknown> };
      }).electronAPI;
      if (!api) return;
      const opened = await api.invoke('project:openCitationPdf', citekey) as string | null;
      if (opened) onOpenPdf?.(opened);
    } catch {
      /* no linked pdf */
    } finally {
      openingKey = null;
    }
  }
</script>

<div class="sources-panel">
  {#if entries.length === 0}
    <div class="sources-empty">{t().pickers.sourcesEmpty}</div>
  {:else}
    <div class="sources-toolbar">
      <input
        type="text"
        class="sources-search"
        placeholder={t().pickers.sourcesSearchPlaceholder}
        bind:value={query}
      />
      <div class="sources-filters" role="tablist">
        <button
          type="button"
          class="filter-pill"
          class:active={filter === 'all'}
          onclick={() => { filter = 'all'; }}
        >{t().pickers.sourcesFilterAll}</button>
        <button
          type="button"
          class="filter-pill"
          class:active={filter === 'cited'}
          onclick={() => { filter = 'cited'; }}
        >{t().pickers.sourcesFilterCited}</button>
        <button
          type="button"
          class="filter-pill"
          class:active={filter === 'unused'}
          onclick={() => { filter = 'unused'; }}
        >{t().pickers.sourcesFilterUnused}</button>
      </div>
    </div>

    {#if filtered.length === 0}
      <div class="sources-empty">{t().pickers.sourcesNoMatch}</div>
    {:else}
      <ul class="sources-list">
        {#each filtered as entry (entry.citekey)}
          {@const count = counts[entry.citekey] ?? 0}
          <li class="source-item">
            <div class="source-top">
              <span class="source-author">
                {formatShortAuthor(entry.author)}{#if entry.year} ({entry.year}){/if}
              </span>
              {#if count > 0}
                <button
                  type="button"
                  class="usage-badge cited"
                  onclick={() => findOccurrences(entry.citekey)}
                  title={t().pickers.sourcesUsageTitle(count)}
                >{t().pickers.sourcesUsageCount(count)}</button>
              {:else}
                <span class="usage-badge unused">{t().pickers.sourcesUnusedBadge}</span>
              {/if}
            </div>
            <div class="source-title" title={entry.title || entry.citekey}>
              {entry.title || t().pickers.citationNoTitle}
            </div>
            <div class="source-bottom">
              <span class="source-key">@{entry.citekey}</span>
              <div class="source-actions">
                {#if editor}
                  <button
                    type="button"
                    class="source-btn"
                    onclick={() => insertCitation(entry)}
                    title={t().pickers.sourcesCiteTitle}
                  >{t().pickers.sourcesCiteBtn}</button>
                {/if}
                <button
                  type="button"
                  class="source-btn"
                  disabled={openingKey === entry.citekey}
                  onclick={() => openPdf(entry.citekey)}
                  title={t().pickers.sourcesPdfTitle}
                >{t().pickers.sourcesPdfBtn}</button>
              </div>
            </div>
          </li>
        {/each}
      </ul>
    {/if}
  {/if}
</div>

<style>
  .sources-panel {
    display: flex;
    flex-direction: column;
    height: 100%;
    font-size: 12px;
  }

  .sources-toolbar {
    padding: 6px 10px;
    display: flex;
    flex-direction: column;
    gap: 5px;
    border-bottom: 1px solid #ececef;
    flex-shrink: 0;
  }

  .sources-search {
    width: 100%;
    box-sizing: border-box;
    padding: 4px 8px;
    border: 1px solid #dcdce0;
    border-radius: 6px;
    background: #ffffff;
    color: var(--ink, #18181b);
    font: inherit;
    font-size: 12px;
    outline: none;
  }

  .sources-search:focus {
    border-color: var(--accent, #c2410c);
  }

  .sources-filters {
    display: flex;
    gap: 3px;
  }

  .filter-pill {
    flex: 1;
    border: 1px solid transparent;
    background: #ececef;
    color: var(--ink-muted, #52525b);
    font: inherit;
    font-size: 11px;
    padding: 2px 6px;
    border-radius: 5px;
    cursor: pointer;
  }

  .filter-pill.active {
    background: #ffffff;
    color: var(--ink, #18181b);
    border-color: #d4d4d8;
    font-weight: 500;
  }

  .sources-empty {
    padding: 16px 12px;
    color: var(--ink-subtle, #71717a);
    text-align: center;
    font-size: 12px;
  }

  .sources-list {
    list-style: none;
    margin: 0;
    padding: 4px 0;
    overflow-y: auto;
  }

  .source-item {
    padding: 6px 10px;
    border-bottom: 1px solid #f0f0f3;
  }

  .source-item:last-child {
    border-bottom: none;
  }

  .source-top {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 6px;
  }

  .source-author {
    font-weight: 600;
    color: var(--ink, #18181b);
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
    min-width: 0;
  }

  .usage-badge {
    flex-shrink: 0;
    font-size: 10px;
    font-weight: 600;
    padding: 1px 5px;
    border-radius: 999px;
    font-variant-numeric: tabular-nums;
  }

  .usage-badge.cited {
    border: none;
    background: var(--accent-soft, #fff7ed);
    color: var(--accent, #c2410c);
    cursor: pointer;
  }

  .usage-badge.cited:hover {
    background: #fed7aa;
  }

  .usage-badge.unused {
    background: #f1f1f4;
    color: #9ca3af;
  }

  .source-title {
    color: var(--ink-muted, #52525b);
    font-size: 11px;
    line-height: 1.35;
    margin-top: 2px;
    display: -webkit-box;
    -webkit-line-clamp: 2;
    line-clamp: 2;
    -webkit-box-orient: vertical;
    overflow: hidden;
  }

  .source-bottom {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 6px;
    margin-top: 4px;
  }

  .source-key {
    font-family: 'SF Mono', Menlo, Consolas, monospace;
    font-size: 10.5px;
    color: var(--ink-subtle, #71717a);
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
    min-width: 0;
  }

  .source-actions {
    display: flex;
    gap: 4px;
    flex-shrink: 0;
  }

  .source-btn {
    border: 1px solid #e0e0e4;
    background: #ffffff;
    color: var(--ink, #18181b);
    font: inherit;
    font-size: 10.5px;
    padding: 1px 6px;
    border-radius: 4px;
    cursor: pointer;
  }

  .source-btn:hover:not(:disabled) {
    border-color: var(--accent, #c2410c);
    color: var(--accent, #c2410c);
  }

  .source-btn:disabled {
    opacity: 0.5;
    cursor: default;
  }
</style>
