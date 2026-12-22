<script lang="ts">
  /**
   * Unified Document panel — merges the former Files, Outline, and Chapters
   * sidebar tabs into one scrollable structure with collapsible sections:
   *   1. Outline (current chapter headings, drag-to-reorder)
   *   2. Chapters (shown when the open file contains `#include` directives)
   *   3. Files & Assets (project tree, +Folder / +File / +Asset)
   */
  import { onMount, onDestroy } from 'svelte';
  import type { Editor } from '@tiptap/core';
  import type { ProjectOverview } from '@shared/projectOverview';
  import { getCitationEntries, onCitationEntriesUpdate } from '../../editor/lib/citationSuggestion';
  import { t } from '@shared/i18n/store.svelte';
  import Sidebar from './Sidebar.svelte';
  import OutlinePanel from './OutlinePanel.svelte';
  import IncludesPanel from './IncludesPanel.svelte';
  import SourcesPanel from './SourcesPanel.svelte';

  let {
    editor,
    editorVersion = 0,
    docVersion = 0,
    content = '',
    currentFile = '',
    overview = null,
    onFileOpen,
    onOpenChapterHeading,
    onOpenPdf,
    onContextMenu,
  }: {
    editor: Editor | null;
    editorVersion: number;
    docVersion?: number;
    content: string;
    currentFile: string;
    overview?: ProjectOverview | null;
    onFileOpen: (path: string) => void;
    onOpenChapterHeading?: (relPath: string, title: string) => void;
    onOpenPdf?: (path: string) => void;
    onContextMenu?: (e: MouseEvent, path: string) => void;
  } = $props();

  let showOutline = $state(true);
  let showChapters = $state(true);
  let showSources = $state(false);
  let showFiles = $state(true);
  let sourcesCount = $state(getCitationEntries().length);

  let unsubSources: (() => void) | null = null;
  onMount(() => {
    sourcesCount = getCitationEntries().length;
    unsubSources = onCitationEntriesUpdate((list) => {
      sourcesCount = list.length;
    });
  });
  onDestroy(() => {
    unsubSources?.();
  });

  let hasIncludes = $derived(/^#include\s+"[^"]+"/m.test(content));
</script>

<div class="doc-panel">
  <section class="doc-section" class:open={showOutline} class:compact={true}>
    <button
      type="button"
      class="doc-section-head"
      onclick={() => { showOutline = !showOutline; }}
      aria-expanded={showOutline}
    >
      <span class="chev">{showOutline ? '▾' : '▸'}</span>
      <span>{t().app.navOutline}</span>
    </button>
    {#if showOutline}
      <div class="doc-section-body doc-outline-body">
        <OutlinePanel {editor} {editorVersion} {overview} {currentFile} {onOpenChapterHeading} />
      </div>
    {/if}
  </section>

  {#if hasIncludes}
    <section class="doc-section" class:open={showChapters} class:compact={true}>
      <button
        type="button"
        class="doc-section-head"
        onclick={() => { showChapters = !showChapters; }}
        aria-expanded={showChapters}
      >
        <span class="chev">{showChapters ? '▾' : '▸'}</span>
        <span>{t().app.navChapters}</span>
      </button>
      {#if showChapters}
        <div class="doc-section-body doc-chapters-body">
          <IncludesPanel {content} {currentFile} />
        </div>
      {/if}
    </section>
  {/if}

  {#if sourcesCount > 0}
    <section class="doc-section" class:open={showSources} class:compact={true}>
      <button
        type="button"
        class="doc-section-head"
        onclick={() => { showSources = !showSources; }}
        aria-expanded={showSources}
      >
        <span class="chev">{showSources ? '▾' : '▸'}</span>
        <span>{t().app.navSources}</span>
        <span class="section-count">{sourcesCount}</span>
      </button>
      {#if showSources}
        <div class="doc-section-body doc-sources-body">
          <SourcesPanel
            {editor}
            {docVersion}
            {onOpenPdf}
            onEntriesCountChange={(n) => { sourcesCount = n; }}
          />
        </div>
      {/if}
    </section>
  {/if}

  <section class="doc-section doc-files-section" class:open={showFiles}>
    <button
      type="button"
      class="doc-section-head"
      onclick={() => { showFiles = !showFiles; }}
      aria-expanded={showFiles}
    >
      <span class="chev">{showFiles ? '▾' : '▸'}</span>
      <span>{t().app.navFiles}</span>
    </button>
    {#if showFiles}
      <div class="doc-section-body doc-files-body">
        <Sidebar {onFileOpen} {onContextMenu} {currentFile} />
      </div>
    {/if}
  </section>
</div>

<style>
  .doc-panel {
    display: flex;
    flex-direction: column;
    height: 100%;
    min-height: 0;
    overflow: hidden;
  }

  .doc-section {
    display: flex;
    flex-direction: column;
    min-height: 0;
    border-bottom: 1px solid var(--sidebar-border, #e8e8ec);
    flex-shrink: 0;
  }

  .doc-section:last-child {
    border-bottom: none;
  }

  .doc-files-section.open {
    flex: 1 1 0;
    min-height: 120px;
  }

  .doc-section-head {
    display: flex;
    align-items: center;
    gap: 5px;
    width: 100%;
    padding: 7px 10px;
    border: none;
    background: var(--sidebar-bg, #f8f8fa);
    color: var(--ink-muted, #52525b);
    font: inherit;
    font-size: 11px;
    font-weight: 600;
    letter-spacing: 0.03em;
    text-transform: uppercase;
    text-align: left;
    cursor: pointer;
    flex-shrink: 0;
  }

  .doc-section-head:hover {
    color: var(--ink, #18181b);
    background: #f1f1f4;
  }

  .chev {
    width: 10px;
    font-size: 10px;
    color: #888;
  }

  .doc-section-body {
    overflow: auto;
    min-height: 0;
  }

  .doc-outline-body {
    max-height: 36vh;
  }

  .doc-chapters-body {
    max-height: 28vh;
  }

  .doc-sources-body {
    max-height: 36vh;
  }

  .section-count {
    margin-left: auto;
    font-size: 10px;
    font-weight: 600;
    color: var(--ink-subtle, #71717a);
    background: #ececef;
    padding: 0 5px;
    border-radius: 999px;
  }

  .doc-files-body {
    flex: 1 1 0;
    display: flex;
    flex-direction: column;
    overflow: hidden;
  }
</style>
