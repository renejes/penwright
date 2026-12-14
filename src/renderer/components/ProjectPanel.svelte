<script lang="ts">
  import { onMount, onDestroy } from 'svelte';
  import { t } from '@shared/i18n/store.svelte';
  import { isIpadHost } from '@shared/hostKind';
  import { sourceOfVersion, type VersionGroup } from '@shared/chapterVersions';
  import { closeTabByPath, openTab, retargetTab, tabState, uiState } from '../appState.svelte';

  interface ProjectInfo {
    projectDir: string | null;
    currentFilePath: string | null;
    projectName: string | null;
  }

  interface VersionResult {
    ok: boolean;
    path?: string;
    error?: string;
  }

  interface BackupSnapshot { timestamp: string; timestampMs: number; fileCount: number; totalBytes: number; }
  interface AiSnap { timestamp: number; filePath: string; bytes: number; }
  interface BackupConfig { intervalSec: number; maxCount: number; maxAiSnapshots: number; }

  let projectInfo: ProjectInfo = $state({ projectDir: null, currentFilePath: null, projectName: null });
  let activeView = $state<'versions' | 'autoAi'>('versions');
  let groups: VersionGroup[] = $state([]);
  let versionName = $state('');
  let nameTouched = $state(false);
  let saving = $state(false);
  let loading = $state(true);
  let openGroups: Record<string, boolean> = $state({});

  // Unified Auto & AI history state
  let backups = $state<BackupSnapshot[]>([]);
  let aiSnaps = $state<AiSnap[]>([]);
  let config = $state<BackupConfig>({ intervalSec: 30, maxCount: 30, maxAiSnapshots: 20 });
  let showBackupSettings = $state(false);
  let applyingBackup = $state(false);
  let undoingAi = $state(false);
  let historyNotice = $state('');
  let now = $state(Date.now());

  const api = (window as unknown as { electronAPI: {
    invoke(channel: string, ...args: unknown[]): Promise<unknown>;
    on(channel: string, callback: (data: unknown) => void): () => void;
  } }).electronAPI;

  let unsubscribe: (() => void) | null = null;
  let tick: ReturnType<typeof setInterval> | null = null;
  let filledFor = '';

  function openTypRel(): string | null {
    const tab = tabState.activeTabIndex >= 0 ? tabState.openTabs[tabState.activeTabIndex] : null;
    if (!tab || tab.type !== 'typ') return null;
    const rel = toRel(tab.path);
    if (!rel || (!rel.endsWith('.typ') && !rel.endsWith('.typst'))) return null;
    return rel;
  }

  /** Folder the new version is stored under: the chapter, even when a version of it is the open tab. */
  function chapterRel(): string | null {
    const rel = openTypRel();
    if (!rel) return null;
    return sourceOfVersion(rel) ?? rel;
  }

  function toRel(file: string): string | null {
    const norm = file.replace(/\\/g, '/');
    if (isIpadHost() || !norm.startsWith('/')) return norm.replace(/^\.\//, '');
    const dir = (projectInfo.projectDir ?? '').replace(/\\/g, '/').replace(/\/$/, '');
    if (!dir || (norm !== dir && !norm.startsWith(`${dir}/`))) return null;
    return norm.slice(dir.length + 1);
  }

  function toHost(rel: string): string {
    if (isIpadHost() || !projectInfo.projectDir) return rel;
    return `${projectInfo.projectDir.replace(/\\/g, '/').replace(/\/$/, '')}/${rel}`;
  }

  function readEditor(send: boolean): string {
    const detail = { content: tabState.currentContent, send };
    window.dispatchEvent(new CustomEvent('penwright:read-editor', { detail }));
    return detail.content;
  }

  onMount(async () => {
    await refreshAll();
    tick = setInterval(() => { now = Date.now(); }, 15_000);
    unsubscribe = api.on('penwright', (data: unknown) => {
      const msg = data as { type: string };
      if (msg.type === 'filetreeChanged' || msg.type === 'currentFile' || msg.type === 'projectOpened') {
        void refreshAll();
      } else if (msg.type === 'backupCreated') {
        void refreshBackups();
      }
    });
  });

  onDestroy(() => {
    unsubscribe?.();
    if (tick) clearInterval(tick);
  });

  async function refreshAll() {
    await Promise.all([refreshInfo(), refreshVersions(), refreshBackups(), refreshAi(), loadConfig()]);
    loading = false;
    const chapter = chapterRel();
    if (chapter && chapter !== filledFor) {
      filledFor = chapter;
      nameTouched = false;
      try {
        const suggested = await api.invoke('versions:suggest', { sourceRel: chapter }) as string;
        if (chapterRel() === chapter) versionName = suggested;
      } catch { /* the field stays as the user left it */ }
    }
  }

  async function refreshInfo() {
    try {
      projectInfo = await api.invoke('project:getInfo') as ProjectInfo;
    } catch { /* keep the last known project */ }
  }

  async function refreshVersions() {
    try {
      groups = await api.invoke('versions:list') as VersionGroup[];
    } catch {
      groups = [];
    }
  }

  async function refreshBackups() {
    try { backups = await api.invoke('project:listBackups') as BackupSnapshot[]; }
    catch { backups = []; }
  }

  async function refreshAi() {
    try { aiSnaps = await api.invoke('ai:list') as AiSnap[]; }
    catch { aiSnaps = []; }
  }

  async function loadConfig() {
    try { config = await api.invoke('project:getBackupConfig') as BackupConfig; }
    catch { /* keep defaults */ }
  }

  async function saveConfig() {
    try { config = await api.invoke('project:setBackupConfig', $state.snapshot(config)) as BackupConfig; }
    catch { /* ignore */ }
  }

  type PanelDialog =
    | { kind: 'rename'; path: string; name: string; draft: string }
    | { kind: 'delete'; path: string; name: string; groupSource: string }
    | { kind: 'swap'; path: string }
    | { kind: 'restoreBackup'; snap: BackupSnapshot };

  let dialog = $state<PanelDialog | null>(null);
  let actionMenu = $state<{ path: string; name: string; groupSource: string; top: number; left: number } | null>(null);

  function openActionMenu(event: MouseEvent, version: { path: string; name: string }, groupSource: string) {
    if (actionMenu?.path === version.path) {
      actionMenu = null;
      return;
    }
    const rect = (event.currentTarget as HTMLElement).getBoundingClientRect();
    const menuHeight = 240;
    const top = rect.bottom + 4 + menuHeight > window.innerHeight ? Math.max(8, rect.top - menuHeight - 4) : rect.bottom + 4;
    const left = Math.max(8, rect.right - 220);
    actionMenu = { path: version.path, name: version.name, groupSource, top, left };
  }

  function focusField(node: HTMLInputElement) {
    node.focus();
  }

  function fail(error: string | undefined) {
    const msg = error === 'exists' ? t().project.nameTaken : (error || '');
    uiState.banner = t().project.versionFailed(msg);
  }

  function startRename(path: string, name: string) {
    dialog = { kind: 'rename', path, name, draft: name };
  }

  async function createVersion() {
    const chapter = chapterRel();
    const name = versionName.trim();
    if (!chapter || !name || saving) return;
    saving = true;
    try {
      const content = readEditor(true);
      const result = await api.invoke('versions:create', { sourceRel: chapter, name, content }) as VersionResult;
      if (!result.ok) {
        fail(result.error);
        return;
      }
      nameTouched = false;
      filledFor = '';
      await refreshAll();
    } catch (err) {
      uiState.banner = t().project.versionFailed(err instanceof Error ? err.message : String(err));
    } finally {
      saving = false;
    }
  }

  async function openVersion(rel: string, mode: 'read' | 'edit') {
    const target = toHost(rel);
    openTab(target, 'typ', mode);
    await api.invoke('filetree:open', target);
  }

  async function makeMain(rel: string) {
    dialog = null;
    const open = chapterRel();
    const lookingAt = tabState.activeTabIndex >= 0 ? toRel(tabState.openTabs[tabState.activeTabIndex]?.path ?? '') : null;
    const content = readEditor(false);
    const liveContent = lookingAt === open ? content : undefined;
    const versionContent = lookingAt === rel ? content : undefined;
    try {
      const result = await api.invoke('versions:swap', { versionRel: rel, liveContent, versionContent }) as VersionResult;
      if (!result.ok) fail(result.error);
      await refreshVersions();
    } catch (err) {
      uiState.banner = t().project.versionFailed(err instanceof Error ? err.message : String(err));
    }
  }

  async function renameVersion(rel: string, current: string, nextName: string) {
    const name = nextName.trim();
    if (!name || name === current) return;
    dialog = null;
    const oldHost = toHost(rel);
    try {
      const result = await api.invoke('versions:rename', { versionRel: rel, name: name.trim() }) as VersionResult;
      if (!result.ok || !result.path) {
        fail(result.error);
        return;
      }
      retargetTab(oldHost, toHost(result.path));
      await refreshVersions();
    } catch (err) {
      uiState.banner = t().project.versionFailed(err instanceof Error ? err.message : String(err));
    }
  }

  async function deleteVersion(groupSource: string, rel: string) {
    dialog = null;
    const host = toHost(rel);
    const active = tabState.openTabs[tabState.activeTabIndex];
    if (active?.path === host) {
      openTab(toHost(groupSource), 'typ');
      await api.invoke('filetree:open', toHost(groupSource));
    }
    try {
      const result = await api.invoke('versions:delete', { versionRel: rel }) as VersionResult;
      if (!result.ok) {
        fail(result.error);
        return;
      }
      closeTabByPath(host);
      await refreshVersions();
    } catch (err) {
      uiState.banner = t().project.versionFailed(err instanceof Error ? err.message : String(err));
    }
  }

  async function confirmRestoreBackup(snap: BackupSnapshot) {
    if (applyingBackup) return;
    applyingBackup = true;
    historyNotice = '';
    try {
      const r = await api.invoke('project:applyBackup', snap.timestamp) as { ok: boolean };
      if (r.ok) {
        dialog = null;
        await refreshAll();
      } else {
        historyNotice = t().backup.applyFailed;
        dialog = null;
      }
    } catch (e) {
      historyNotice = t().backup.applyError(e instanceof Error ? e.message : String(e));
      dialog = null;
    } finally {
      applyingBackup = false;
    }
  }

  async function undoLastAi() {
    if (undoingAi) return;
    undoingAi = true;
    historyNotice = '';
    try {
      const result = await api.invoke('ai:undoLast') as { undone?: boolean };
      if (result?.undone === false) historyNotice = t().history.aiUndoFailed;
      await refreshAi();
    } catch {
      historyNotice = t().history.aiUndoFailed;
    } finally {
      undoingAi = false;
    }
  }

  async function openBackupFolder() {
    await api.invoke('project:openBackupFolder');
  }

  function relativeTime(ms: number): string {
    const diff = now - ms;
    if (diff < 0) return t().project.justNow;
    if (diff < 60_000) return t().project.secondsAgo(Math.floor(diff / 1000));
    if (diff < 3_600_000) return t().project.minutesAgo(Math.floor(diff / 60_000));
    if (diff < 86_400_000) return t().project.hoursAgo(Math.floor(diff / 3_600_000));
    return new Date(ms).toLocaleDateString();
  }

  function formatDate(ms: number): string { return new Date(ms).toLocaleString(); }
  function fileLabel(p: string): string { return p.split(/[\\/]/).pop() ?? p; }
  function formatSize(bytes: number): string {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  }

  function toggleGroup(source: string) {
    const chapter = chapterRel();
    const currently = openGroups[source] ?? source === chapter;
    openGroups = { ...openGroups, [source]: !currently };
  }

  function groupOpen(source: string): boolean {
    if (source in openGroups) return openGroups[source];
    return source === chapterRel();
  }

  const intervalChoices = $derived([
    { value: 10, label: t().backup.intervalEvery10Sec },
    { value: 30, label: t().backup.intervalEvery30Sec },
    { value: 60, label: t().backup.intervalEveryMinute },
    { value: 300, label: t().backup.intervalEvery5Min },
  ]);
  const maxCountChoices = $derived([
    { value: 10, label: t().backup.maxCountOption(10) },
    { value: 30, label: t().backup.maxCountOption(30) },
    { value: 100, label: t().backup.maxCountOption(100) },
    { value: 1000, label: t().backup.maxCountUnlimited },
  ]);

  const chapter = $derived(chapterRel());
  const openFile = $derived(openTypRel());
  const canSave = $derived(!!chapter && versionName.trim().length > 0 && !saving && !loading);
  const totalVersions = $derived(groups.reduce((sum, g) => sum + g.versions.length, 0));
</script>

<div class="project-panel">
  <div class="header">
    <div class="header-row">
      <div class="project-name" title={projectInfo.projectDir ?? ''}>
        {projectInfo.projectName ?? t().project.noProjectName}
      </div>
      {#if projectInfo.projectDir && !isIpadHost()}
        <button class="icon-btn" onclick={() => api.invoke('project:showInFinder')} title={t().project.showInFinder} aria-label={t().project.showInFinder}>
          <svg width="14" height="14" viewBox="0 0 16 16" fill="none">
            <path d="M2 4h4l1 1.5h7v7H2V4z" stroke="currentColor" stroke-width="1.2" fill="none"/>
          </svg>
        </button>
      {/if}
    </div>
  </div>

  {#if !projectInfo.projectDir && !projectInfo.projectName}
    <div class="empty-state">
      <p>{t().project.emptyStateTitle}</p>
      <p class="muted">{t().project.emptyStateHint}</p>
    </div>
  {:else}
    <!-- Unified History Switcher: Manual Chapter Versions vs Auto-Backups & AI Undo -->
    <div class="view-tabs" role="tablist" aria-label={t().history.title}>
      <button
        type="button"
        role="tab"
        class="view-tab"
        class:active={activeView === 'versions'}
        aria-selected={activeView === 'versions'}
        onclick={() => { activeView = 'versions'; }}
      >
        <span>{t().history.tabVersions}</span>
        {#if totalVersions > 0}<span class="tab-badge">{totalVersions}</span>{/if}
      </button>
      <button
        type="button"
        role="tab"
        class="view-tab"
        class:active={activeView === 'autoAi'}
        aria-selected={activeView === 'autoAi'}
        onclick={() => { activeView = 'autoAi'; void Promise.all([refreshBackups(), refreshAi()]); }}
      >
        <span>{t().history.tabAutoAi}</span>
        {#if aiSnaps.length > 0}<span class="tab-badge accent">{aiSnaps.length}</span>{/if}
      </button>
    </div>

    {#if activeView === 'versions'}
      <div class="save-card">
        {#if chapter}
          <p class="hint">{t().project.versionOf(openFile ?? chapter)}</p>
        {:else}
          <p class="hint">{t().project.noOpenChapter}</p>
        {/if}
        <input
          class="save-input"
          type="text"
          bind:value={versionName}
          placeholder={t().project.saveInputPlaceholder}
          oninput={() => { nameTouched = true; }}
          onkeydown={(e) => { if (e.key === 'Enter' && canSave) void createVersion(); }}
        />
        <button class="save-btn" onclick={() => void createVersion()} disabled={!canSave}>
          {saving ? t().project.saving : t().project.createVersion}
        </button>
      </div>

      <div class="scroll-area">
        <div class="section-header">
          <span class="section-title">{t().project.versionsTitle}</span>
        </div>
        {#if groups.length === 0}
          <div class="muted-block">{t().project.versionsEmpty}</div>
        {:else}
          {#each groups as group (group.source)}
            <section class="group">
              <button class="group-head" onclick={() => toggleGroup(group.source)}>
                <span class="chevron">{groupOpen(group.source) ? '▾' : '▸'}</span>
                <span class="group-path">{group.source}</span>
              </button>
              {#if groupOpen(group.source)}
                <ul class="file-list">
                  {#each group.versions as version (version.path)}
                    <li class="version-row">
                      <div class="version-name" title={version.name}>{version.name}</div>
                      <button
                        class="kebab"
                        type="button"
                        aria-label={t().project.versionMenu}
                        aria-expanded={actionMenu?.path === version.path}
                        onclick={(event) => openActionMenu(event, version, group.source)}
                      >⋮</button>
                    </li>
                  {/each}
                </ul>
              {/if}
            </section>
          {/each}
        {/if}
      </div>
    {:else}
      <div class="scroll-area history-body">
        {#if historyNotice}
          <p class="notice" role="status">{historyNotice}</p>
        {/if}

        <!-- AI snapshots -->
        <section class="hsec">
          <div class="hsec-head">
            <span class="section-title">{t().history.aiTitle}</span>
            {#if aiSnaps.length > 0}
              <button class="undo-btn" type="button" onclick={undoLastAi} disabled={undoingAi}>
                ↩ {t().history.aiUndoLast}
              </button>
            {/if}
          </div>
          <p class="hsec-desc">{t().history.aiDesc}</p>
          {#if aiSnaps.length === 0}
            <div class="hsec-empty">{t().history.aiEmpty}</div>
          {:else}
            <ul class="hrows">
              {#each aiSnaps as s, i (s.timestamp)}
                <li class="hrow">
                  <div class="hrow-info">
                    <div class="hrow-main" class:dim={i > 0}>{fileLabel(s.filePath)}</div>
                    <div class="hrow-meta">{t().history.aiEntryTitle} · {relativeTime(s.timestamp)}</div>
                  </div>
                </li>
              {/each}
            </ul>
          {/if}
        </section>

        <!-- Auto-backups -->
        <section class="hsec">
          <div class="hsec-head">
            <span class="section-title">{t().history.backupsTitle}</span>
            <div class="hsec-actions">
              {#if !isIpadHost()}
                <button class="icon-btn" type="button" onclick={openBackupFolder} title={t().common.openInFinder} aria-label={t().common.openInFinder}>
                  <svg width="13" height="13" viewBox="0 0 16 16" fill="none">
                    <path d="M2 4h4l1 1.5h7v7H2V4z" stroke="currentColor" stroke-width="1.2" fill="none"/>
                  </svg>
                </button>
              {/if}
              <button class="icon-btn" type="button" onclick={() => { showBackupSettings = !showBackupSettings; }} title={t().backup.settingsButton} aria-label={t().backup.settingsAria}>
                <svg width="13" height="13" viewBox="0 0 16 16" fill="none">
                  <circle cx="8" cy="8" r="2.5" stroke="currentColor" stroke-width="1.3"/>
                  <path d="M8 1v2M8 13v2M1 8h2M13 8h2M3 3l1.5 1.5M11.5 11.5L13 13M3 13l1.5-1.5M11.5 4.5L13 3" stroke="currentColor" stroke-width="1.3" stroke-linecap="round"/>
                </svg>
              </button>
            </div>
          </div>
          <p class="hsec-desc">{t().history.backupsDesc}</p>

          {#if showBackupSettings}
            <div class="settings-block">
              <label class="setting-row">
                <span>{t().backup.intervalLabel}</span>
                <select bind:value={config.intervalSec} onchange={saveConfig}>
                  {#each intervalChoices as choice (choice.value)}<option value={choice.value}>{choice.label}</option>{/each}
                </select>
              </label>
              <label class="setting-row">
                <span>{t().backup.maxCountLabel}</span>
                <select bind:value={config.maxCount} onchange={saveConfig}>
                  {#each maxCountChoices as choice (choice.value)}<option value={choice.value}>{choice.label}</option>{/each}
                </select>
              </label>
              <label class="setting-row">
                <span>{t().backup.maxAiSnapshotsLabel}</span>
                <input type="number" min="1" max="200" bind:value={config.maxAiSnapshots} onchange={saveConfig} />
              </label>
              <div class="settings-note">
                {t().backup.settingsNotePrefix}<code>.penwright/backups/</code>{t().backup.settingsNoteSuffix}
              </div>
            </div>
          {/if}

          {#if backups.length === 0}
            <div class="hsec-empty">{t().history.backupsEmpty}</div>
          {:else}
            <ul class="hrows">
              {#each backups as b (b.timestamp)}
                <li class="hrow">
                  <div class="hrow-info">
                    <div class="hrow-main">{formatDate(b.timestampMs)}</div>
                    <div class="hrow-meta">{t().backup.fileCount(b.fileCount)} · {formatSize(b.totalBytes)} · {relativeTime(b.timestampMs)}</div>
                  </div>
                  <button
                    class="restore-btn"
                    type="button"
                    onclick={() => { historyNotice = ''; dialog = { kind: 'restoreBackup', snap: b }; }}
                    disabled={applyingBackup}
                  >{t().history.restore}</button>
                </li>
              {/each}
            </ul>
          {/if}
        </section>
      </div>
    {/if}
  {/if}
</div>

{#if actionMenu}
  <button class="dialog-backdrop menu-backdrop" type="button" aria-label={t().common.close} onclick={() => { actionMenu = null; }}></button>
  <div class="action-menu" style="top: {actionMenu.top}px; left: {actionMenu.left}px" role="menu">
    <button type="button" role="menuitem" onclick={() => { const path = actionMenu?.path; actionMenu = null; if (path) void openVersion(path, 'read'); }}>{t().project.openRead}</button>
    <button type="button" role="menuitem" onclick={() => { const path = actionMenu?.path; actionMenu = null; if (path) void openVersion(path, 'edit'); }}>{t().project.openEdit}</button>
    <button type="button" role="menuitem" onclick={() => { const path = actionMenu?.path; actionMenu = null; if (path) dialog = { kind: 'swap', path }; }}>{t().project.makeMain}</button>
    <button type="button" role="menuitem" onclick={() => { const current = actionMenu; actionMenu = null; if (current) startRename(current.path, current.name); }}>{t().project.rename}</button>
    <button type="button" role="menuitem" onclick={() => { const current = actionMenu; actionMenu = null; if (current) dialog = { kind: 'delete', path: current.path, name: current.name, groupSource: current.groupSource }; }}>{t().project.deleteVersion}</button>
  </div>
{/if}

{#if dialog}
  <button class="dialog-backdrop" type="button" aria-label={t().common.close} onclick={() => { dialog = null; }}></button>
  <div class="dialog" role="dialog" aria-modal="true" tabindex="-1">
      {#if dialog.kind === 'rename'}
        <p class="dialog-title">{t().project.renamePrompt}</p>
        <input
          class="save-input"
          type="text"
          use:focusField
          bind:value={dialog.draft}
          onkeydown={(e) => {
            if (e.key === 'Enter' && dialog?.kind === 'rename') void renameVersion(dialog.path, dialog.name, dialog.draft);
            if (e.key === 'Escape') dialog = null;
          }}
        />
        <div class="dialog-actions">
          <button type="button" onclick={() => { dialog = null; }}>{t().common.cancel}</button>
          <button type="button" class="primary" onclick={() => { if (dialog?.kind === 'rename') void renameVersion(dialog.path, dialog.name, dialog.draft); }}>{t().project.rename}</button>
        </div>
      {:else if dialog.kind === 'delete'}
        <p class="dialog-title">{t().project.deleteConfirm(dialog.name)}</p>
        <div class="dialog-actions">
          <button type="button" onclick={() => { dialog = null; }}>{t().common.cancel}</button>
          <button type="button" class="primary" onclick={() => { if (dialog?.kind === 'delete') void deleteVersion(dialog.groupSource, dialog.path); }}>{t().project.deleteVersion}</button>
        </div>
      {:else if dialog.kind === 'swap'}
        <p class="dialog-title">{t().project.makeMainConfirm}</p>
        <div class="dialog-actions">
          <button type="button" onclick={() => { dialog = null; }}>{t().common.cancel}</button>
          <button type="button" class="primary" onclick={() => { if (dialog?.kind === 'swap') void makeMain(dialog.path); }}>{t().project.makeMain}</button>
        </div>
      {:else}
        <p class="dialog-title confirm-pre">{t().backup.applyConfirm(formatDate(dialog.snap.timestampMs))}</p>
        <div class="dialog-actions">
          <button type="button" onclick={() => { dialog = null; }}>{t().common.cancel}</button>
          <button type="button" class="primary" onclick={() => { if (dialog?.kind === 'restoreBackup') void confirmRestoreBackup(dialog.snap); }} disabled={applyingBackup}>{t().common.confirm}</button>
        </div>
      {/if}
  </div>
{/if}

<style>
  .project-panel {
    display: flex;
    flex-direction: column;
    height: 100%;
    font-size: 13px;
    color: #444;
    overflow: hidden;
  }
  .header {
    flex-shrink: 0;
    padding: 10px 12px 8px;
    border-bottom: 1px solid #f0f0f0;
  }
  .header-row { display: flex; align-items: center; gap: 6px; }
  .project-name {
    flex: 1;
    font-weight: 600;
    color: #222;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .empty-state { padding: 32px 16px; text-align: center; color: #888; }
  .empty-state .muted { font-size: 12px; color: #bbb; }

  .view-tabs {
    flex-shrink: 0;
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 4px;
    padding: 8px 12px;
    border-bottom: 1px solid #f0f0f0;
    background: #fafafa;
  }
  .view-tab {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 6px;
    padding: 6px 8px;
    border: 1px solid transparent;
    border-radius: 7px;
    background: transparent;
    color: #666;
    font-size: 12px;
    font-weight: 500;
    font-family: inherit;
    cursor: pointer;
    transition: background 0.12s ease, color 0.12s ease, border-color 0.12s ease;
  }
  .view-tab:hover { color: #222; background: #f0f0f2; }
  .view-tab.active {
    background: #fff;
    color: #18181b;
    border-color: #e4e4e7;
    font-weight: 600;
    box-shadow: 0 1px 2px rgba(0, 0, 0, 0.04);
  }
  .tab-badge {
    font-size: 10px;
    font-weight: 600;
    padding: 1px 5px;
    border-radius: 999px;
    background: #efefef;
    color: #666;
  }
  .tab-badge.accent {
    background: #fff7ed;
    color: var(--accent);
  }

  .save-card {
    flex-shrink: 0;
    display: flex;
    flex-direction: column;
    gap: 6px;
    padding: 10px 12px;
    border-bottom: 1px solid #f0f0f0;
  }
  .hint { margin: 0; font-size: 12px; color: #888; line-height: 1.4; }
  .save-input {
    padding: 8px 10px;
    border: 1px solid #e5e5e5;
    border-radius: 6px;
    font-size: 13px;
    font-family: inherit;
    outline: none;
    background: #fff;
    color: #222;
  }
  .save-input:focus { border-color: var(--accent); }
  .save-btn {
    padding: 8px 14px;
    border: none;
    border-radius: 6px;
    background: var(--accent);
    color: #fff;
    font-size: 13px;
    font-family: inherit;
    font-weight: 600;
    cursor: pointer;
  }
  .save-btn:disabled { opacity: 0.4; cursor: default; background: #ccc; }
  .section-header {
    display: flex;
    align-items: center;
    padding: 10px 12px 4px;
    font-size: 11px;
    font-weight: 600;
    text-transform: uppercase;
    letter-spacing: 0.5px;
    color: #aaa;
  }
  .section-title {
    font-size: 11px;
    font-weight: 600;
    text-transform: uppercase;
    letter-spacing: 0.5px;
    color: #888;
  }
  .group { border-bottom: 1px solid #f5f5f5; }
  .group-head {
    width: 100%;
    display: flex;
    align-items: center;
    gap: 6px;
    padding: 8px 12px;
    border: none;
    background: none;
    color: #333;
    font-size: 12px;
    font-family: inherit;
    text-align: left;
    cursor: pointer;
  }
  .group-path {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .chevron { width: 12px; color: #888; }
  .file-list { list-style: none; margin: 0; padding: 0 8px 8px; }
  .version-row {
    display: flex;
    align-items: center;
    gap: 4px;
    padding: 2px 4px;
  }
  .version-name {
    flex: 1;
    font-size: 13px;
    color: #333;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .kebab {
    flex-shrink: 0;
    width: 36px;
    height: 36px;
    border: none;
    border-radius: 8px;
    background: transparent;
    color: #666;
    font-size: 20px;
    line-height: 1;
    letter-spacing: 0;
    cursor: pointer;
  }
  .kebab:hover, .kebab[aria-expanded="true"] { background: #f0f3fa; color: #222; }
  .menu-backdrop { background: transparent; }
  .action-menu {
    position: fixed;
    z-index: 82;
    width: 220px;
    padding: 6px;
    background: #fff;
    border: 1px solid #e6e6e6;
    border-radius: 12px;
    box-shadow: 0 12px 40px rgba(0, 0, 0, 0.16);
    display: flex;
    flex-direction: column;
  }
  .action-menu button {
    min-height: 40px;
    padding: 8px 12px;
    border: none;
    border-radius: 8px;
    background: transparent;
    color: #222;
    font: inherit;
    font-size: 14px;
    text-align: left;
    cursor: pointer;
  }
  .action-menu button:hover { background: #f4f7ff; }
  .muted-block { padding: 16px 12px; color: #bbb; font-size: 12px; text-align: center; }
  .icon-btn {
    width: 24px;
    height: 24px;
    border: none;
    border-radius: 6px;
    background: transparent;
    color: #888;
    cursor: pointer;
    display: flex;
    align-items: center;
    justify-content: center;
  }
  .icon-btn:hover { background: #f0f0f2; color: #222; }
  .scroll-area { flex: 1; min-height: 0; overflow-y: auto; }

  .history-body {
    padding: 10px 12px 14px;
    display: flex;
    flex-direction: column;
    gap: 16px;
  }
  .notice {
    margin: 0;
    padding: 8px 10px;
    border-radius: 6px;
    background: #fef2f2;
    color: #b91c1c;
    font-size: 12px;
  }
  .hsec { display: flex; flex-direction: column; gap: 6px; }
  .hsec-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
  }
  .hsec-actions { display: flex; align-items: center; gap: 2px; }
  .hsec-desc { margin: 0; font-size: 11.5px; color: #888; line-height: 1.4; }
  .hsec-empty {
    font-size: 12px;
    color: #aaa;
    padding: 8px 0;
  }
  .hrows {
    list-style: none;
    margin: 2px 0 0;
    padding: 0;
    display: flex;
    flex-direction: column;
    gap: 4px;
  }
  .hrow {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    padding: 7px 8px;
    border: 1px solid #f0f0f2;
    border-radius: 7px;
    background: #fff;
  }
  .hrow-info { min-width: 0; flex: 1; }
  .hrow-main {
    font-size: 12px;
    font-weight: 500;
    color: #222;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .hrow-main.dim { color: #777; font-weight: 400; }
  .hrow-meta { font-size: 11px; color: #999; margin-top: 1px; }
  .restore-btn, .undo-btn {
    flex-shrink: 0;
    padding: 4px 8px;
    border: 1px solid #e4e4e7;
    border-radius: 6px;
    background: #fff;
    color: #333;
    font-size: 11.5px;
    font-weight: 500;
    font-family: inherit;
    cursor: pointer;
  }
  .restore-btn:hover, .undo-btn:hover { border-color: var(--accent); color: var(--accent); background: #fff7ed; }
  .restore-btn:disabled, .undo-btn:disabled { opacity: 0.45; cursor: default; }

  .settings-block {
    padding: 8px 10px;
    border: 1px solid #ececef;
    border-radius: 8px;
    background: #fafafa;
    display: flex;
    flex-direction: column;
    gap: 6px;
    font-size: 12px;
  }
  .setting-row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    color: #555;
  }
  .setting-row select, .setting-row input {
    padding: 3px 6px;
    border: 1px solid #ddd;
    border-radius: 5px;
    background: #fff;
    font: inherit;
    font-size: 11.5px;
    color: #222;
    max-width: 130px;
  }
  .settings-note { font-size: 11px; color: #888; line-height: 1.35; }
  .settings-note code { font-size: 10.5px; background: #eee; padding: 0 3px; border-radius: 3px; }

  .dialog-backdrop {
    position: fixed;
    inset: 0;
    z-index: 80;
    border: none;
    padding: 0;
    background: rgba(0, 0, 0, 0.35);
    cursor: default;
  }
  .dialog {
    position: fixed;
    z-index: 81;
    top: 50%;
    left: 50%;
    transform: translate(-50%, -50%);
    width: min(420px, calc(100% - 48px));
    background: #fff;
    border-radius: 12px;
    padding: 16px;
    display: flex;
    flex-direction: column;
    gap: 12px;
    box-shadow: 0 16px 48px rgba(0, 0, 0, 0.2);
  }
  .dialog-title { margin: 0; font-size: 14px; line-height: 1.45; color: #222; }
  .confirm-pre { white-space: pre-line; }
  .dialog-actions { display: flex; justify-content: flex-end; gap: 8px; }
  .dialog-actions button {
    min-height: 40px;
    padding: 8px 14px;
    border: 1px solid #e5e5e5;
    border-radius: 8px;
    background: #fff;
    font: inherit;
    font-size: 13.5px;
    cursor: pointer;
  }
  .dialog-actions .primary {
    background: var(--accent);
    border-color: var(--accent);
    color: #fff;
    font-weight: 600;
  }
</style>
