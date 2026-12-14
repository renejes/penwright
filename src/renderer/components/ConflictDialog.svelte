<script lang="ts">
  import { computeLineDiff, type CloudConflictInfo } from '@shared/cloudConflicts';
  import { t } from '@shared/i18n/store.svelte';

  export interface LiveSyncConflict {
    file: string;
    relPath: string;
    localContent: string;
    diskContent: string;
  }

  export interface CloudConflictEntry extends CloudConflictInfo {
    originalExists: boolean;
  }

  interface CloudConflictDetail {
    info: CloudConflictEntry;
    originalContent: string;
    conflictContent: string;
  }

  let {
    liveConflict = null,
    cloudConflicts = [],
    onResolved,
    onClose,
  }: {
    liveConflict: LiveSyncConflict | null;
    cloudConflicts: CloudConflictEntry[];
    onResolved: (message?: string) => void;
    onClose: () => void;
  } = $props();

  const api = (window as unknown as {
    electronAPI: { invoke(channel: string, ...args: unknown[]): Promise<unknown> };
  }).electronAPI;

  let selectedConflictRel = $state('');
  let loadedDetail = $state<CloudConflictDetail | null>(null);
  let busy = $state(false);
  let errorMsg = $state('');

  // Auto-select the first cloud conflict copy when there is no live conflict.
  $effect(() => {
    if (liveConflict) return;
    if (cloudConflicts.length === 0) {
      selectedConflictRel = '';
      loadedDetail = null;
      return;
    }
    if (!selectedConflictRel || !cloudConflicts.some((c) => c.conflictRel === selectedConflictRel)) {
      selectedConflictRel = cloudConflicts[0].conflictRel;
    }
  });

  $effect(() => {
    if (liveConflict || !selectedConflictRel) {
      loadedDetail = null;
      return;
    }
    const target = selectedConflictRel;
    errorMsg = '';
    void api.invoke('sync:readConflict', target).then((res) => {
      if (selectedConflictRel === target) {
        loadedDetail = (res as CloudConflictDetail | null) ?? null;
      }
    }).catch((err) => {
      if (selectedConflictRel === target) {
        errorMsg = err instanceof Error ? err.message : String(err);
      }
    });
  });

  let diff = $derived.by(() => {
    if (liveConflict) {
      return computeLineDiff(liveConflict.localContent, liveConflict.diskContent, 2);
    }
    if (loadedDetail) {
      return computeLineDiff(loadedDetail.originalContent, loadedDetail.conflictContent, 2);
    }
    return null;
  });

  async function resolveLive(action: 'use-disk' | 'keep-local' | 'save-both') {
    if (!liveConflict || busy) return;
    busy = true;
    errorMsg = '';
    try {
      const res = await api.invoke('sync:resolveLiveConflict', {
        action,
        diskContent: liveConflict.diskContent,
      }) as { ok?: boolean; archivedVersionRel?: string; error?: string };
      if (!res?.ok) {
        errorMsg = res?.error || 'Could not resolve conflict.';
        return;
      }
      onResolved(t().app.conflictResolvedSaved(res.archivedVersionRel));
    } catch (err) {
      errorMsg = err instanceof Error ? err.message : String(err);
    } finally {
      busy = false;
    }
  }

  async function resolveFile(action: 'keep-original' | 'use-conflict' | 'save-as-version') {
    if (!loadedDetail || busy) return;
    busy = true;
    errorMsg = '';
    try {
      const res = await api.invoke('sync:resolveConflict', {
        conflictRel: loadedDetail.info.conflictRel,
        action,
        saveBackupVersion: true,
      }) as { ok?: boolean; archivedVersionRel?: string; error?: string };
      if (!res?.ok) {
        errorMsg = res?.error || 'Could not resolve conflict.';
        return;
      }
      onResolved(t().app.conflictResolvedSaved(res.archivedVersionRel));
    } catch (err) {
      errorMsg = err instanceof Error ? err.message : String(err);
    } finally {
      busy = false;
    }
  }

  function onKeydown(e: KeyboardEvent) {
    if (e.key === 'Escape' && !busy) onClose();
  }
</script>

<svelte:window onkeydown={onKeydown} />

<div class="conflict-backdrop" role="presentation" onclick={(e) => { if (e.target === e.currentTarget && !busy) onClose(); }}>
  <div class="conflict-modal" role="dialog" aria-modal="true" aria-label={t().app.conflictDialogTitle}>
    <header class="conflict-head">
      <div>
        <h2>{t().app.conflictDialogTitle}</h2>
        {#if liveConflict}
          <p class="conflict-sub">{t().app.conflictLiveSubtitle(liveConflict.relPath)}</p>
        {:else if loadedDetail}
          <p class="conflict-sub">
            {t().app.conflictFileSubtitle(loadedDetail.info.originalRel, loadedDetail.info.conflictRel)}
          </p>
        {/if}
      </div>
      <button class="close-btn" type="button" onclick={onClose} disabled={busy} aria-label={t().common.close}>✕</button>
    </header>

    {#if !liveConflict && cloudConflicts.length > 1}
      <div class="conflict-tabs" role="tablist">
        {#each cloudConflicts as item (item.conflictRel)}
          <button
            type="button"
            class="conflict-tab"
            class:active={item.conflictRel === selectedConflictRel}
            onclick={() => { selectedConflictRel = item.conflictRel; }}
          >
            <span class="tab-name">{item.originalRel}</span>
            {#if item.deviceHint || item.dateHint}
              <span class="tab-meta">{[item.deviceHint, item.dateHint].filter(Boolean).join(' · ')}</span>
            {/if}
          </button>
        {/each}
      </div>
    {/if}

    {#if errorMsg}
      <div class="conflict-error">{errorMsg}</div>
    {/if}

    <div class="diff-legend">
      <span class="legend-item remove">− {t().app.conflictCurrentLabel}</span>
      <span class="legend-item add">+ {t().app.conflictIncomingLabel}</span>
      {#if diff && !diff.identical}
        <span class="legend-stats">{t().app.conflictDiffStats(diff.added, diff.removed)}</span>
      {/if}
    </div>

    <div class="diff-scroll">
      {#if diff?.identical}
        <div class="diff-empty">{t().app.conflictIdentical}</div>
      {:else if diff}
        {#each diff.hunks as hunk, hi (hi)}
          {#if hunk.collapsedBefore > 0}
            <div class="diff-collapsed">{t().app.conflictCollapsedLines(hunk.collapsedBefore)}</div>
          {/if}
          {#each hunk.lines as line, li (li)}
            <div class="diff-line {line.kind}">
              <span class="diff-gutter">{line.leftLine ?? ''}</span>
              <span class="diff-gutter">{line.rightLine ?? ''}</span>
              <span class="diff-sign">{line.kind === 'add' ? '+' : line.kind === 'remove' ? '−' : ' '}</span>
              <span class="diff-text">{line.text || ' '}</span>
            </div>
          {/each}
        {/each}
      {/if}
    </div>

    <footer class="conflict-foot">
      <span class="backup-hint">{t().app.conflictBackupHint}</span>
      <div class="conflict-actions">
        {#if liveConflict}
          <button type="button" class="btn-secondary" disabled={busy} onclick={() => resolveLive('keep-local')}>
            {t().app.conflictKeepLocal}
          </button>
          <button type="button" class="btn-secondary" disabled={busy} onclick={() => resolveLive('use-disk')}>
            {t().app.conflictUseExternal}
          </button>
          <button type="button" class="btn-primary" disabled={busy} onclick={() => resolveLive('save-both')}>
            {t().app.conflictSaveBoth}
          </button>
        {:else if loadedDetail}
          <button type="button" class="btn-secondary" disabled={busy} onclick={() => resolveFile('keep-original')}>
            {t().app.conflictKeepOriginal}
          </button>
          <button type="button" class="btn-secondary" disabled={busy} onclick={() => resolveFile('use-conflict')}>
            {t().app.conflictUseCopy}
          </button>
          <button type="button" class="btn-primary" disabled={busy} onclick={() => resolveFile('save-as-version')}>
            {t().app.conflictMoveToVersions}
          </button>
        {/if}
      </div>
    </footer>
  </div>
</div>

<style>
  .conflict-backdrop {
    position: fixed;
    inset: 0;
    background: rgba(15, 23, 42, 0.36);
    display: flex;
    align-items: center;
    justify-content: center;
    z-index: 1200;
    padding: 20px;
  }

  .conflict-modal {
    width: min(820px, 96vw);
    max-height: min(84vh, 720px);
    background: #fff;
    border: 1px solid #e4e4e7;
    border-radius: 12px;
    box-shadow: 0 20px 56px rgba(0, 0, 0, 0.22);
    display: flex;
    flex-direction: column;
    overflow: hidden;
  }

  .conflict-head {
    display: flex;
    align-items: flex-start;
    justify-content: space-between;
    gap: 12px;
    padding: 16px 20px 12px;
    border-bottom: 1px solid #f0f0f2;
  }

  .conflict-head h2 {
    margin: 0;
    font-size: 16px;
    font-weight: 600;
    color: #18181b;
  }

  .conflict-sub {
    margin: 4px 0 0;
    font-size: 12.5px;
    color: #52525b;
    line-height: 1.45;
  }

  .close-btn {
    border: none;
    background: transparent;
    color: #71717a;
    font-size: 15px;
    cursor: pointer;
    padding: 4px 8px;
    border-radius: 6px;
  }
  .close-btn:hover { background: #f4f4f5; color: #18181b; }

  .conflict-tabs {
    display: flex;
    gap: 6px;
    padding: 8px 20px;
    border-bottom: 1px solid #f0f0f2;
    overflow-x: auto;
    background: #fafafa;
  }

  .conflict-tab {
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    padding: 6px 10px;
    border: 1px solid #e4e4e7;
    border-radius: 8px;
    background: #fff;
    cursor: pointer;
    font: inherit;
    text-align: left;
    flex-shrink: 0;
  }
  .conflict-tab.active {
    border-color: var(--accent, #c2410c);
    background: var(--accent-soft, #fff7ed);
  }
  .tab-name { font-size: 12px; font-weight: 600; color: #18181b; }
  .tab-meta { font-size: 11px; color: #71717a; }

  .conflict-error {
    margin: 10px 20px 0;
    padding: 8px 12px;
    background: #fef2f2;
    border: 1px solid #fecaca;
    color: #b91c1c;
    border-radius: 8px;
    font-size: 12.5px;
  }

  .diff-legend {
    display: flex;
    align-items: center;
    gap: 14px;
    padding: 8px 20px;
    font-size: 11.5px;
    border-bottom: 1px solid #f0f0f2;
    background: #fafafa;
  }

  .legend-item.remove { color: #b91c1c; font-weight: 500; }
  .legend-item.add { color: #15803d; font-weight: 500; }
  .legend-stats { margin-left: auto; color: #71717a; font-variant-numeric: tabular-nums; }

  .diff-scroll {
    flex: 1;
    overflow: auto;
    font-family: ui-monospace, 'SF Mono', Menlo, Monaco, monospace;
    font-size: 12px;
    line-height: 1.5;
    background: #fff;
    min-height: 140px;
  }

  .diff-empty {
    padding: 32px 20px;
    text-align: center;
    color: #52525b;
    font-family: inherit;
    font-size: 13px;
  }

  .diff-collapsed {
    padding: 4px 14px;
    background: #f8f8fa;
    color: #71717a;
    font-size: 11px;
    border-top: 1px solid #f0f0f2;
    border-bottom: 1px solid #f0f0f2;
  }

  .diff-line {
    display: grid;
    grid-template-columns: 42px 42px 18px 1fr;
    padding: 1px 12px;
    white-space: pre-wrap;
    word-break: break-word;
  }

  .diff-line.add { background: #ecfdf5; color: #14532d; }
  .diff-line.remove { background: #fef2f2; color: #7f1d1d; }
  .diff-line.context { color: #52525b; }

  .diff-gutter {
    color: #a1a1aa;
    text-align: right;
    padding-right: 8px;
    user-select: none;
    font-variant-numeric: tabular-nums;
  }

  .diff-sign {
    user-select: none;
    font-weight: 600;
  }

  .conflict-foot {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 10px;
    padding: 12px 20px 16px;
    border-top: 1px solid #f0f0f2;
    background: #fafafa;
  }

  .backup-hint {
    font-size: 11.5px;
    color: #71717a;
  }

  .conflict-actions {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
    margin-left: auto;
  }

  .btn-secondary,
  .btn-primary {
    padding: 7px 13px;
    border-radius: 8px;
    font: inherit;
    font-size: 12.5px;
    font-weight: 500;
    cursor: pointer;
  }

  .btn-secondary {
    background: #fff;
    border: 1px solid #d4d4d8;
    color: #18181b;
  }
  .btn-secondary:hover:not(:disabled) { background: #f4f4f5; }

  .btn-primary {
    background: var(--accent, #c2410c);
    border: 1px solid var(--accent, #c2410c);
    color: #fff;
  }
  .btn-primary:hover:not(:disabled) { background: var(--accent-hover, #9a3412); }

  .btn-secondary:disabled,
  .btn-primary:disabled {
    opacity: 0.5;
    cursor: default;
  }
</style>
