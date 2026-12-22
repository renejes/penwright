<script lang="ts">
  import { onMount, onDestroy, untrack } from 'svelte';
  import Toolbar from '../editor/components/Toolbar.svelte';
  import ShortcutCheatsheet from '../editor/components/ShortcutCheatsheet.svelte';
  import SettingsPanel from '../editor/components/SettingsPanel.svelte';
  import SearchReplace from '../editor/components/SearchReplace.svelte';
  import ProjectSearchPanel from './components/ProjectSearchPanel.svelte';
  import WelcomeScreen from '../editor/components/WelcomeScreen.svelte';
  import DocumentPanel from './components/DocumentPanel.svelte';
  import ProjectPanel from './components/ProjectPanel.svelte';
  import CommentsPanel from './components/CommentsPanel.svelte';
  import DesignPanel from './components/DesignPanel.svelte';
  import PreviewPanel from './components/PreviewPanel.svelte';
  import TextFileViewer from './components/TextFileViewer.svelte';
  import PdfFileViewer from './components/PdfFileViewer.svelte';
  import NewProjectDialog from './components/NewProjectDialog.svelte';
  import SavePresetDialog from './components/SavePresetDialog.svelte';
  import AboutDialog from './components/AboutDialog.svelte';
  import HandbookViewer from './components/HandbookViewer.svelte';
  import ExportDialog from './components/ExportDialog.svelte';
  import CitationHoverCard from './components/CitationHoverCard.svelte';
  import ReferencePicker from './components/ReferencePicker.svelte';
  import CrashReportDialog from './components/CrashReportDialog.svelte';
  import McpConnectionDialog from './components/McpConnectionDialog.svelte';
  import OnboardingWizard from './components/OnboardingWizard.svelte';
  import LookStatus from './components/LookStatus.svelte';
  import SectionLookEditor from './components/SectionLookEditor.svelte';
  import ResizeHandle from './components/ResizeHandle.svelte';
  import StartScreen from './components/StartScreen.svelte';
  import IpadMenu from './components/IpadMenu.svelte';
  import ConflictDialog, {
    type CloudConflictEntry,
    type LiveSyncConflict,
  } from './components/ConflictDialog.svelte';
  import { isIpadHost } from '@shared/hostKind';
  import { t, applyLocale, i18nState, setLocale } from '@shared/i18n/store.svelte';
  import { createEditor } from '../editor/lib/editor';
  import { serializeTypstCached } from '../editor/lib/serializer';
  import { ipc } from '../editor/lib/ipcAdapter';
  import type { DocumentSettings } from '../editor/lib/messages';
  import {
    editorRef,
    editorVersion,
    isUpdatingFromExtension,
    uiState,
    panelState,
    previewState,
    tabState,
    projectState,
    contextMenu,
    newProjectState,
    savePresetState,
    exportDialogState,
    projectSearchPreset,
    zoomState,
    ZOOM_MIN,
    ZOOM_MAX,
    setEditorZoom,
    zoomEditorIn,
    zoomEditorOut,
    resetEditorZoom,
    openTab,
    closeTab,
    tabName,
    switchToTab,
    resizeBase,
    startSidebarResize,
    onSidebarResize,
    startPreviewResize,
    onPreviewResize,
  } from './appState.svelte';
  import { handleMessage } from './messageHandler';
  import { setCommentMarks, type CommentMark } from '../editor/lib/commentDecorations';
  import { setHeadingPageMarkers } from '../editor/lib/pageMarkers';
  import { extractPdfHeadingPages } from './lib/pdfHeadingPages';
  import type { HeadingPageEntry } from '../shared/headingPageMatch';
  import {
    buildBundledFontFaces,
    editorStyleToCssVars,
    type BundledFontEntry,
  } from '../shared/editorStyle';
  import type { ProjectStyle } from '../shared/styleTypes';
  import type { ProjectOverview } from '../shared/projectOverview';
  import type { PreflightIssue } from '../shared/exportPreflight';

  // ─── Local State ───────────────────────────────
  let editorElement: HTMLDivElement;
  let debounceTimer: ReturnType<typeof setTimeout>;
  let panelSaveTimer: ReturnType<typeof setTimeout>;

  // Citation hover preview — shown when the user dwells on an `@citekey`
  // badge. Position is captured at the moment the badge dispatches its hover
  // event (we don't track scroll, so the popover is intentionally short-lived).
  let citationHover = $state<{
    citekey: string;
    rect: { left: number; right: number; top: number; bottom: number; width: number; height: number };
  } | null>(null);

  // Cross-reference picker — shown via slash command (`/Reference`),
  // menu (`Edit → Insert Reference…` / `Cmd+Alt+L`), or window event.
  let showReferencePicker = $state(false);

  // Editor-zoom popover shown when the user clicks the "100%" badge in the
  // status bar. The popover is a sibling of the badge, positioned via flex.
  let showEditorZoomPopover = $state(false);

  // WYSIWYG design mirror: reflects the project's style.json (or inferred
  // style.typ) + active chapter section-style onto `.editor-container` via
  // `--ed-*` CSS variables. Supported on both Mac (default ON) and iPad
  // (default OFF, opt-in via status bar toggle); persisted per device.
  function loadDesignMirrorPref(): boolean {
    try {
      const saved = localStorage.getItem('penwright:designMirror');
      if (saved === '1') return true;
      if (saved === '0') return false;
    } catch { /* ignore */ }
    return !isIpadHost();
  }
  let editorDesignMirror = $state(loadDesignMirrorPref());
  let ipadFontsLoaded = false;
  let editorStyleVars = $state<Record<string, string>>({});
  let hasEditorDesign = $derived(Object.keys(editorStyleVars).length > 0);
  let editorContainerStyle = $derived.by(() => {
    const parts = [`--editor-zoom: ${zoomState.editor}`];
    if (editorDesignMirror && hasEditorDesign) {
      for (const [k, v] of Object.entries(editorStyleVars)) {
        parts.push(`${k}: ${v}`);
      }
    }
    return parts.join('; ');
  });

  function toggleDesignMirror() {
    editorDesignMirror = !editorDesignMirror;
    try {
      localStorage.setItem('penwright:designMirror', editorDesignMirror ? '1' : '0');
    } catch { /* ignore */ }
    if (editorDesignMirror && isIpadHost()) {
      void ensureIpadBundledFonts();
    }
  }

  async function ensureIpadBundledFonts(): Promise<void> {
    if (!isIpadHost() || ipadFontsLoaded) return;
    ipadFontsLoaded = true;
    try {
      const api = (window as unknown as {
        electronAPI?: { invoke(channel: string, ...args: unknown[]): Promise<unknown> };
      }).electronAPI;
      const css = await api?.invoke('app:getIpadFontsCss') as string | undefined;
      if (!css) return;
      let tag = document.getElementById('pw-bundled-fonts') as HTMLStyleElement | null;
      if (!tag) {
        tag = document.createElement('style');
        tag.id = 'pw-bundled-fonts';
        document.head.appendChild(tag);
      }
      tag.textContent = css;
    } catch { /* ignore */ }
  }

  async function refreshEditorDesignStyle(): Promise<void> {
    if (!hasFileOpen) {
      if (Object.keys(untrack(() => editorStyleVars)).length > 0) editorStyleVars = {};
      return;
    }
    const api = (window as unknown as {
      electronAPI?: { invoke(channel: string, ...args: unknown[]): Promise<unknown> };
    }).electronAPI;
    if (!api) return;
    if (isIpadHost() && editorDesignMirror) {
      void ensureIpadBundledFonts();
    }
    try {
      const res = await api.invoke('style:get') as
        { style?: ProjectStyle; visualStyle?: ProjectStyle | null; initialized?: boolean } | null;
      const visual = res?.visualStyle ?? (res?.initialized ? res?.style : null) ?? null;
      if (!visual) {
        if (Object.keys(untrack(() => editorStyleVars)).length > 0) editorStyleVars = {};
        return;
      }
      let sectionId: string | null = null;
      const chapterFile = activeTab?.type === 'typ' ? activeTab.path : tabState.currentFile;
      if (chapterFile && chapterFile.endsWith('.typ')) {
        try {
          const ctx = await api.invoke('section:context', chapterFile) as { styleId?: string | null } | null;
          sectionId = ctx?.styleId ?? null;
        } catch { /* ignore */ }
      }
      editorStyleVars = editorStyleToCssVars(visual, sectionId);
    } catch {
      /* keep previous mirror vars */
    }
  }

  function onEditorStyleRefresh(): void {
    void refreshEditorDesignStyle();
  }

  $effect(() => {
    void hasFileOpen;
    void tabState.currentFile;
    void activeTab?.path;
    void refreshEditorDesignStyle();
  });

  // Real Typst page markers (`S. 4` / `p. 4`) beside headings in the left
  // paper margin, extracted asynchronously from the compiled PDF's outline.
  let pdfHeadingPages = $state<HeadingPageEntry[]>([]);
  let pdfHeadingRunId = 0;

  $effect(() => {
    const data = previewState.pdfData;
    const open = hasFileOpen;
    const run = ++pdfHeadingRunId;
    if (!open || !data) {
      if (untrack(() => pdfHeadingPages).length > 0) pdfHeadingPages = [];
      return;
    }
    void extractPdfHeadingPages(data).then((entries) => {
      if (run === pdfHeadingRunId) pdfHeadingPages = entries;
    });
  });

  $effect(() => {
    const entries = editorDesignMirror ? pdfHeadingPages : [];
    const prefix = t().app.pageMarkerPrefix;
    const editor = editorRef.current;
    void i18nState.locale;
    // Untrack the ProseMirror dispatch: `onTransaction` increments
    // `editorVersion.value++` synchronously, which would otherwise register
    // `editorVersion.value` as both dependency and mutation of this effect
    // and trip Svelte 5's `effect_update_depth_exceeded` guard on boot.
    untrack(() => setHeadingPageMarkers(editor, entries, prefix));
  });

  // ─── Per-project preferences (zoom levels) ──────
  // Loaded when a project's first file opens; saved (debounced) whenever
  // either zoom level changes. Tracked by projectDir so reopening a project
  // restores its last-used zoom and switching files within a project doesn't
  // re-load.
  let loadedPrefsForProject = '';
  let prefsSaveTimer: ReturnType<typeof setTimeout>;

  async function loadProjectPreferences(projectDir: string) {
    if (!projectDir || projectDir === loadedPrefsForProject) return;
    loadedPrefsForProject = projectDir;
    loadWordGoal();
    try {
      const api = (window as unknown as { electronAPI: { invoke(channel: string, ...args: unknown[]): Promise<unknown> } }).electronAPI;
      const prefs = await api.invoke('project:getPreferences') as { editorZoom?: number; pdfZoom?: number; pdfSpread?: boolean } | null;
      if (prefs) {
        if (typeof prefs.editorZoom === 'number') zoomState.editor = prefs.editorZoom;
        if (typeof prefs.pdfZoom === 'number') zoomState.pdf = prefs.pdfZoom;
        zoomState.spread = prefs.pdfSpread === true;
      }
    } catch (err) {
      console.warn('[penwright] loadProjectPreferences failed:', err);
    }
  }

  // Debounced save: any change to either zoom persists to the current project.
  $effect(() => {
    const snapshot = { editorZoom: zoomState.editor, pdfZoom: zoomState.pdf, pdfSpread: zoomState.spread };
    if (!loadedPrefsForProject) return;
    clearTimeout(prefsSaveTimer);
    prefsSaveTimer = setTimeout(() => {
      const api = (window as unknown as { electronAPI?: { invoke(channel: string, ...args: unknown[]): Promise<unknown> } }).electronAPI;
      api?.invoke('project:setPreferences', snapshot);
    }, 400);
  });

  // Trigger preference load when the current file's project changes.
  $effect(() => {
    void tabState.currentFile;
    if (!tabState.currentFile) return;
    const api = (window as unknown as { electronAPI?: { invoke(channel: string, ...args: unknown[]): Promise<unknown> } }).electronAPI;
    api?.invoke('project:getInfo').then((info) => {
      const projectDir = (info as { projectDir?: string } | null)?.projectDir || '';
      if (projectDir) void loadProjectPreferences(projectDir);
    });
  });

  // Debounced panel state persistence
  $effect(() => {
    // Access all reactive fields to track them
    const snapshot = {
      showSidebar: panelState.showSidebar,
      showPreview: panelState.showPreview,
      sidebarTab: panelState.sidebarTab,
      sidebarWidth: panelState.sidebarWidth,
      previewWidth: panelState.previewWidth,
    };
    clearTimeout(panelSaveTimer);
    panelSaveTimer = setTimeout(() => {
      const api = (window as unknown as { electronAPI?: { invoke(channel: string, ...args: unknown[]): Promise<unknown> } }).electronAPI;
      api?.invoke('persist:savePanelState', snapshot);
    }, 500);
  });

  let activeTab = $derived(tabState.activeTabIndex >= 0 ? tabState.openTabs[tabState.activeTabIndex] : null);

  // A version opened to read must not accept keystrokes. Editing a version
  // writes that version file; the living chapter stays until "make main".
  $effect(() => {
    editorVersion.value;
    const mode = tabState.openTabs[tabState.activeTabIndex]?.versionMode;
    const editor = editorRef.current;
    if (!editor) return;
    const editable = mode !== 'read';
    if (editor.isEditable !== editable) editor.setEditable(editable);
  });
  let textViewerFile = $derived(activeTab?.type === 'text' || activeTab?.type === 'rawtyp' ? activeTab.path : '');
  let pdfViewerFile = $derived(activeTab?.type === 'pdf' ? activeTab.path : '');
  let designViewerFile = $derived(activeTab?.type === 'design' ? activeTab.path : '');
  let hasFileOpen = $derived(tabState.openTabs.length > 0 || !!tabState.currentFile || projectState.open);

  // Bumped only on transactions that change the document (not cursor moves),
  // so derivations that depend on content don't re-run on every selection.
  let docVersion = $state(0);

  // Word count + reading time. PERF: walk the live ProseMirror doc directly
  // (no `editor.getJSON()` — that clones the whole document into plain objects
  // on every call) and recompute only when the document actually changes
  // (`docVersion`, bumped on `docChanged` transactions — not on cursor moves),
  // debounced so a fast typist on a long doc doesn't recount per keystroke.
  let wordStats = $state({ words: 0, charsWithSpaces: 0, charsNoSpaces: 0, paragraphs: 0, minutes: 0 });
  let projectOverview = $state<ProjectOverview | null>(null);
  let overviewTimer: ReturnType<typeof setTimeout> | undefined;
  let wordStatsTimer: ReturnType<typeof setTimeout> | undefined;
  let showStatsPopover = $state(false);
  let wordGoal = $state(0);

  async function refreshProjectOverview() {
    if (!hasFileOpen) {
      projectOverview = null;
      return;
    }
    try {
      const api = (window as unknown as {
        electronAPI?: { invoke(channel: string, ...args: unknown[]): Promise<unknown> };
      }).electronAPI;
      if (!api) return;
      const ov = await api.invoke('project:getOverview') as ProjectOverview | null;
      projectOverview = ov ?? null;
    } catch {
      /* keep previous overview */
    }
  }

  $effect(() => {
    void docVersion;
    void hasFileOpen;
    void tabState.currentFile;
    clearTimeout(overviewTimer);
    overviewTimer = setTimeout(() => { void refreshProjectOverview(); }, 500);
    return () => clearTimeout(overviewTimer);
  });

  function wordGoalStorageKey(): string {
    if (loadedPrefsForProject) return `penwright:wordGoal:proj:${loadedPrefsForProject}`;
    return `penwright:wordGoal:${tabState.currentFile || 'default'}`;
  }

  function loadWordGoal() {
    try {
      const raw = localStorage.getItem(wordGoalStorageKey())
        ?? localStorage.getItem(`penwright:wordGoal:${tabState.currentFile || 'default'}`);
      const parsed = raw ? parseInt(raw, 10) : 0;
      wordGoal = Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
    } catch {
      wordGoal = 0;
    }
  }

  function saveWordGoal(next: number) {
    wordGoal = Number.isFinite(next) && next > 0 ? Math.min(1_000_000, Math.floor(next)) : 0;
    try {
      const key = wordGoalStorageKey();
      if (wordGoal > 0) localStorage.setItem(key, String(wordGoal));
      else localStorage.removeItem(key);
    } catch { /* ignore storage quota errors */ }
  }

  let effectiveGoalWords = $derived(
    projectOverview?.multiChapter ? projectOverview.totalWords : wordStats.words,
  );

  $effect(() => {
    void tabState.currentFile;
    loadWordGoal();
  });

  function recomputeWordStats() {
    const editor = editorRef.current;
    if (!editor || !hasFileOpen) {
      wordStats = { words: 0, charsWithSpaces: 0, charsNoSpaces: 0, paragraphs: 0, minutes: 0 };
      return;
    }
    let words = 0;
    let charsWithSpaces = 0;
    let charsNoSpaces = 0;
    let paragraphs = 0;
    editor.state.doc.descendants((node) => {
      const t = node.type.name;
      // Skip non-prose subtrees (their content isn't reading material).
      if (t === 'typstRawBlock' || t === 'codeBlock' || t === 'pagebreak' || t === 'outline' || t === 'bibliography') return false;
      if (node.isTextblock) {
        const txt = node.textContent;
        const trimmed = txt.trim();
        if (trimmed) {
          if (t === 'paragraph') paragraphs++;
          words += trimmed.split(/\s+/).length;
          charsWithSpaces += txt.length;
          charsNoSpaces += txt.replace(/\s+/g, '').length;
        }
        return false;
      }
      return true;
    });
    const minutes = words === 0 ? 0 : Math.max(1, Math.round(words / 200));
    wordStats = { words, charsWithSpaces, charsNoSpaces, paragraphs, minutes };
  }

  $effect(() => {
    void docVersion;      // re-run only on real document changes
    void hasFileOpen;
    clearTimeout(wordStatsTimer);
    wordStatsTimer = setTimeout(recomputeWordStats, 400);
    return () => clearTimeout(wordStatsTimer);
  });

  // What the AI is doing, if anything. The one thing that flows MCP → app, and
  // it is display-only: the app never waits for it, defers to it, or locks
  // anything because of it. Until now the user watched the file tree flicker
  // and the preview recompile with no way to tell their own work from Claude's.
  let agentActivity = $state<{ what: string; files: string[] } | null>(null);

  $effect(() => {
    if (!hasFileOpen) { agentActivity = null; return; }
    const api = (window as unknown as { electronAPI?: { invoke(channel: string, ...args: unknown[]): Promise<unknown> } }).electronAPI;
    if (!api) return;
    const read = async () => {
      try {
        agentActivity = await api.invoke('agent:activity') as { what: string; files: string[] } | null;
      } catch { agentActivity = null; }
    };
    void read();
    const poll = setInterval(read, 4000);
    return () => clearInterval(poll);
  });

  // IPC adapter exposed as window.penwrightApi — used by the editor node-views
  // (image picker, etc.) that postMessage through the legacy VS Code bridge.
  const vscodeBridge = {
    postMessage(msg: unknown) {
      ipc.send(msg as import('../editor/lib/messages').WebviewMessage);
    },
    getState(): unknown { return null; },
    setState(_state: unknown) {},
  };

  // ─── Crash-report dialog state ─────────────────────
  // On boot we ask main if there's a fresh, unshown crash report. If yes,
  // we display it once, then mark it shown so it won't reappear next boot.
  // Reports stay on disk in <userData>/crash-reports/ until the user
  // explicitly discards them via the dialog.
  type CrashReport = { content: string; filename: string; ts: number };
  let pendingCrash: CrashReport | null = $state(null);

  // Unified MCP connection dialog (Antigravity, Claude Desktop, Claude Code, Cursor, JSON).
  let showMcpConnection = $state(false);
  // First-run onboarding tour (shown once, tracked via `onboardingSeen`).
  let showOnboarding = $state(false);
  let macOnlyHint = $state('');
  // Chapter-look editor modal (opened by the "✎" in the status bar).
  let editChapterLook = $state<{ chapterPath: string; styleId: string } | null>(null);

  async function dismissCrashDialog() {
    pendingCrash = null;
    try {
      await (window as unknown as { electronAPI: { invoke: (c: string) => Promise<unknown> } })
        .electronAPI.invoke('crash:markShown');
    } catch {
      /* ignore */
    }
  }

  onMount(() => {
    (window as unknown as Record<string, unknown>).penwrightApi = vscodeBridge;

    // Check for a previous-session crash before doing anything else.
    (async () => {
      try {
        const api = (window as unknown as { electronAPI: { invoke: (c: string) => Promise<unknown> } }).electronAPI;
        const report = await api.invoke('crash:getLatest') as CrashReport | null;
        if (report) pendingCrash = report;
      } catch {
        /* ignore — never block boot on crash detection */
      }
    })();

    editorRef.current = createEditor(editorElement, {
      onTransaction({ docChanged }) {
        editorVersion.value++;
        if (docChanged) docVersion++;
        // Preview follows the cursor: as the caret moves across heading
        // boundaries, scroll the PDF to that section (debounced; skipped while
        // applying an external/AI edit, which already sets the scroll target).
        if (!isUpdatingFromExtension.value) scheduleHeadingFollow();
      },
      onUpdate() {
        if (isUpdatingFromExtension.value) return;
        // Mark the preview stale (used as a hint on the Refresh button, esp. in
        // manual mode where the preview won't recompile on its own).
        previewState.dirty = true;
        clearTimeout(debounceTimer);
        debounceTimer = setTimeout(sendUpdate, 300);
      },
    });

    ipc.onMessage(handleMessage);
    window.addEventListener('penwright:read-editor', readEditorForVersion);
    window.addEventListener('keydown', handleGlobalKeydown);
    window.addEventListener('penwright:project-search-jump', handleProjectSearchJump as EventListener);
    window.addEventListener('penwright:add-comment', addCommentFromSelection as EventListener);
    window.addEventListener('penwright:pin-selection-for-ai', pinSelectionForAi as EventListener);
    window.addEventListener('penwright:find-backlinks', handleFindBacklinks as EventListener);
    window.addEventListener('penwright:citation-hover', handleCitationHover as EventListener);
    window.addEventListener('penwright:open-reference-picker', handleOpenReferencePicker as EventListener);
    window.addEventListener('penwright:insert-design-element', handleInsertDesignElement as EventListener);
    window.addEventListener('penwright:comment-created', onCommentCreatedAtApp as EventListener);
    window.addEventListener('penwright:project-closed', onProjectClosed as EventListener);
    // Named handlers (not inline closures) so onDestroy can remove them.
    window.addEventListener('penwright:external-write-overwritten', onExternalWriteOverwritten as EventListener);
    window.addEventListener('penwright:sync-conflict', onSyncConflict as EventListener);
    window.addEventListener('penwright:cloud-conflicts-changed', onCloudConflictsChanged);
    window.addEventListener('penwright:show-mcp-connection', onShowMcpConnection);
    window.addEventListener('penwright:show-onboarding', onShowOnboarding);
    window.addEventListener('penwright:mac-only', onMacOnly);
    window.addEventListener('penwright:edit-chapter-look', onEditChapterLook as EventListener);
    window.addEventListener('penwright:preview-jump', handlePreviewJump as EventListener);
    window.addEventListener('penwright:design-changed', onEditorStyleRefresh);
    window.addEventListener('penwright:style-saved', onEditorStyleRefresh);

    // Load all 7 bundled OFL font families (every weight + italic) once so
    // the WYSIWYG editor renders project fonts immediately without waiting for
    // the Design panel to open.
    if (!isIpadHost()) {
      const fontApi = (window as unknown as {
        electronAPI?: { invoke(channel: string, ...args: unknown[]): Promise<unknown> };
      }).electronAPI;
      fontApi?.invoke('app:getBundleLicenses').then((bundle) => {
        const fonts = (bundle as { fonts?: BundledFontEntry[] } | null)?.fonts;
        if (!Array.isArray(fonts) || fonts.length === 0) return;
        const css = buildBundledFontFaces(fonts);
        if (!css) return;
        let tag = document.getElementById('pw-bundled-fonts') as HTMLStyleElement | null;
        if (!tag) {
          tag = document.createElement('style');
          tag.id = 'pw-bundled-fonts';
          document.head.appendChild(tag);
        }
        tag.textContent = css;
      }).catch(() => { /* ignore */ });
    }

    // Drag & Drop images into the editor
    document.addEventListener('dragover', onDocumentDragover);
    document.addEventListener('drop', onDocumentDrop);

    // Restore persisted panel state
    const electronAPI = (window as unknown as { electronAPI?: { invoke(channel: string, ...args: unknown[]): Promise<unknown> } }).electronAPI;
    if (electronAPI) {
      // Restore the persisted UI language (resolves OS locale on first launch).
      electronAPI.invoke('app:getLocale').then((loc) => {
        applyLocale(loc as string);
      }).catch(() => { /* keep navigator-based default */ });

      // Restore the preview-update mode (auto / manual).
      electronAPI.invoke('persist:getPreviewMode').then((m) => {
        if (m === 'manual' || m === 'auto') previewState.mode = m;
      }).catch(() => { /* keep default 'auto' */ });

      electronAPI.invoke('persist:getPanelState').then((stored) => {
        if (stored && typeof stored === 'object') {
          const s = stored as Record<string, unknown>;
          if (typeof s.showSidebar === 'boolean') panelState.showSidebar = s.showSidebar;
          if (typeof s.showPreview === 'boolean') panelState.showPreview = s.showPreview;
          if (typeof s.sidebarTab === 'string') {
            const raw = s.sidebarTab;
            panelState.sidebarTab = (raw === 'git' || raw === 'comments') ? raw : 'files';
          }
          if (typeof s.sidebarWidth === 'number') panelState.sidebarWidth = s.sidebarWidth;
          if (typeof s.previewWidth === 'number') panelState.previewWidth = s.previewWidth;
        }
      });

      // First-run onboarding tour. The Claude-Desktop MCP wizard is no longer
      // auto-shown — in-app chat is the offered path; Help → MCP Connection
      // still reaches the wizard. The iPad build does not open either.
      if (!isIpadHost()) {
        electronAPI.invoke('persist:isOnboardingSeen').then((seenVal) => {
          const seenAtBoot = !!seenVal;
          if (!seenAtBoot) {
            setTimeout(() => { if (!pendingCrash) showOnboarding = true; }, 700);
          }
        }).catch(() => { /* ignore */ });
      }
    }

    ipc.send({ type: 'ready' });
  });

  function readEditorForVersion(event: Event) {
    const detail = (event as CustomEvent<{ content: string; send: boolean }>).detail;
    if (!detail) return;
    clearTimeout(debounceTimer);
    const editor = editorRef.current;
    if (!editor) return;
    const typst = serializeTypstCached(editor.state.doc);
    tabState.currentContent = typst;
    detail.content = typst;
    const open = tabState.openTabs[tabState.activeTabIndex];
    if (detail.send && open?.versionMode !== 'read') ipc.send({ type: 'edit', content: typst });
  }

  function sendUpdate() {
    const open = tabState.openTabs[tabState.activeTabIndex];
    if (open?.versionMode === 'read') return;
    const editor = editorRef.current;
    if (!editor) return;
    const typst = serializeTypstCached(editor.state.doc);
    if (!typst && editor.state.doc.content.size > 2) {
      console.error('[penwright] Serializer produced empty output — skipping save');
      return;
    }
    tabState.currentContent = typst;
    ipc.send({ type: 'edit', content: typst });
  }

  function saveSettings(settings: DocumentSettings) {
    ipc.send({ type: 'updateSettings', settings });
    uiState.showSettings = false;
    uiState.currentSettings = null;
  }

  function dismissWelcome(dontShowAgain: boolean) {
    uiState.showWelcome = false;
    ipc.send({ type: 'dismissWelcome', dontShowAgain } as unknown as import('../editor/lib/messages').WebviewMessage);
  }

  // Persist the preview-update mode (global). Switching back to 'auto' while the
  // preview is stale triggers one catch-up compile so it syncs immediately.
  function handlePreviewModeChange(mode: 'auto' | 'manual') {
    previewState.mode = mode;
    (window as unknown as { electronAPI?: { invoke(channel: string, ...args: unknown[]): Promise<unknown> } })
      .electronAPI?.invoke('persist:setPreviewMode', mode);
    if (mode === 'auto' && previewState.dirty) refreshPreview();
  }

  // Manually recompile the preview (Refresh button + only path in manual mode).
  function refreshPreview() {
    previewState.compiling = true;
    (window as unknown as { electronAPI?: { invoke(channel: string, ...args: unknown[]): Promise<unknown> } })
      .electronAPI?.invoke('preview:compile');
  }

  // On iPad, opening the preview (or opening a project while preview is already
  // open) triggers an immediate in-process compile if no PDF has been rendered
  // yet or if edits accumulated while the panel was closed. Keystrokes while
  // preview is already open are debounced by IpadHost.
  let ipadPreviewWasOpen = false;
  $effect(() => {
    if (!isIpadHost()) return;
    const open = hasFileOpen && panelState.showPreview;
    if (!open) {
      ipadPreviewWasOpen = false;
      return;
    }
    const justOpened = !ipadPreviewWasOpen;
    ipadPreviewWasOpen = true;
    const needInitial = untrack(() => !previewState.compiling && (
      (!previewState.pdfData && !previewState.error)
      || (justOpened && previewState.dirty && previewState.mode === 'auto')
    ));
    if (needInitial) {
      untrack(() => refreshPreview());
    }
  });

  /**
   * A save overwrote somebody else's concurrent change. Main already preserved
   * their version as a snapshot; without a visible hint the user would never
   * know it happened, and "recoverable" would be recoverable in theory only.
   */
  let overwrittenFile = $state<string | null>(null);
  function onExternalWriteOverwritten(e: Event): void {
    const detail = (e as CustomEvent<{ file?: string }>).detail;
    overwrittenFile = detail?.file ? detail.file.split('/').pop() ?? detail.file : '';
  }

  let liveConflict = $state<LiveSyncConflict | null>(null);
  let cloudConflicts = $state<CloudConflictEntry[]>([]);
  let showConflictDialog = $state(false);
  let dismissedCloudConflictBanner = $state(false);

  async function refreshCloudConflicts(): Promise<void> {
    if (!hasFileOpen) {
      cloudConflicts = [];
      return;
    }
    try {
      const api = (window as unknown as {
        electronAPI?: { invoke(channel: string, ...args: unknown[]): Promise<unknown> };
      }).electronAPI;
      const list = await api?.invoke('sync:listConflicts');
      cloudConflicts = Array.isArray(list) ? (list as CloudConflictEntry[]) : [];
      if (cloudConflicts.length === 0) dismissedCloudConflictBanner = false;
    } catch {
      cloudConflicts = [];
    }
  }

  function onSyncConflict(e: Event): void {
    const detail = (e as CustomEvent<LiveSyncConflict>).detail;
    if (!detail) return;
    liveConflict = detail;
    showConflictDialog = true;
  }

  function onCloudConflictsChanged(): void {
    dismissedCloudConflictBanner = false;
    void refreshCloudConflicts();
  }

  $effect(() => {
    if (hasFileOpen) {
      void refreshCloudConflicts();
    } else {
      cloudConflicts = [];
      liveConflict = null;
      showConflictDialog = false;
    }
  });

  // Anchor the comment to the current selection (preferred) or the word
  // under the cursor (fallback). Computes a source-offset hint by walking
  // the document up to the selection, which the backend uses as a starting
  // point for re-locating the anchor on later opens.
  // ─── Selection→anchor helpers ───────────────────
  // Shared by comments + Design-with-AI (the capture logic used to exist as
  // two near-verbatim copies that could drift).

  /** The selected text, or — with a collapsed cursor — the surrounding word. */
  function selectionOrWord(editor: NonNullable<typeof editorRef.current>): string {
    const { state } = editor;
    const { from, to } = state.selection;
    const selected = state.doc.textBetween(from, to, ' ', ' ').trim();
    if (selected) return selected;
    const resolved = state.doc.resolve(from);
    const parent = resolved.parent;
    const text = parent.textBetween(0, parent.content.size, ' ', ' ');
    const offsetInParent = resolved.parentOffset;
    let start = offsetInParent;
    let end = offsetInParent;
    while (start > 0 && /\S/.test(text[start - 1])) start--;
    while (end < text.length && /\S/.test(text[end])) end++;
    return text.slice(start, end);
  }

  /** Project-relative path with forward slashes (basename as fallback). */
  function toProjectRelPath(absFile: string, projectDir: string): string {
    const rel = absFile.startsWith(projectDir + '/')
      ? absFile.slice(projectDir.length + 1)
      : absFile.replace(/^.*\//, '');
    return rel.replace(/\\/g, '/');
  }

  /** The open project's directory via project:getInfo, or null. */
  async function fetchProjectDir(): Promise<string | null> {
    const api = (window as unknown as {
      electronAPI: { invoke(channel: string, ...args: unknown[]): Promise<unknown> };
    }).electronAPI;
    const info = await api.invoke('project:getInfo') as { projectDir: string | null };
    return info.projectDir;
  }

  async function addCommentFromSelection() {
    const editor = editorRef.current;
    if (!editor || !tabState.currentFile) {
      alert(t().app.openFileFirst);
      return;
    }
    let anchorText = selectionOrWord(editor);
    if (!anchorText) {
      alert(t().app.selectTextToComment);
      return;
    }
    if (anchorText.length > 200) anchorText = anchorText.slice(0, 200);

    // Best-effort source-offset hint: the byte position in the live source.
    const rangeStart = Math.max(0, tabState.currentContent.indexOf(anchorText));
    const rangeEnd = rangeStart + anchorText.length;

    const projectDir = await fetchProjectDir();
    if (!projectDir) {
      alert(t().app.noProjectOpen);
      return;
    }

    const api = (window as unknown as {
      electronAPI: { invoke(channel: string, ...args: unknown[]): Promise<unknown> };
    }).electronAPI;
    const created = await api.invoke('comments:create', {
      file: toProjectRelPath(tabState.currentFile, projectDir),
      anchor: anchorText,
      rangeStart,
      rangeEnd,
      body: '',
    });

    if (!created) {
      alert(t().app.commentCreateFailed);
      return;
    }

    // Switch sidebar to Comments and let the panel scroll to the new entry
    panelState.showSidebar = true;
    panelState.sidebarTab = 'comments';
    window.dispatchEvent(new CustomEvent('penwright:comment-created', { detail: created }));
  }

  // ─── Pin Selection for External AI (MCP) ───────
  // Captures the selection (anchorText + occurrence) and persists
  // `.penwright/selection.json` immediately so external MCP hosts
  // (Antigravity, Claude Desktop, Claude Code, Cursor) read it via
  // `penwright_get_selection`.
  async function pinSelectionForAi() {
    const editor = editorRef.current;
    if (!editor || !tabState.currentFile) {
      alert(t().app.openFileFirst);
      return;
    }
    const { state } = editor;
    const { from } = state.selection;
    const selectionText = selectionOrWord(editor);
    if (!selectionText) {
      alert(t().app.selectTextToPin);
      return;
    }

    const anchorText = selectionText.length > 200 ? selectionText.slice(0, 200) : selectionText;
    const prefix = state.doc.textBetween(0, from, ' ', ' ');
    let occurrence = 1;
    if (anchorText) {
      let count = 0;
      let idx = prefix.indexOf(anchorText);
      while (idx !== -1) { count++; idx = prefix.indexOf(anchorText, idx + 1); }
      occurrence = count + 1;
    }
    const nodeType = state.selection.$from.parent.type.name;

    const projectDir = await fetchProjectDir();
    if (!projectDir) {
      alert(t().app.noProjectOpen);
      return;
    }

    const api = (window as unknown as {
      electronAPI?: { invoke(channel: string, ...args: unknown[]): Promise<unknown> };
    }).electronAPI;
    const res = await api?.invoke('selection:pin', {
      file: toProjectRelPath(tabState.currentFile, projectDir),
      selectionText,
      anchorText,
      occurrence,
      nodeType,
    }) as { ok?: boolean; error?: string } | undefined;
    if (res?.ok) {
      uiState.banner = t().app.selectionPinnedForAi;
      window.dispatchEvent(new CustomEvent('penwright:selection-changed'));
    }
  }

  // Backlinks trigger: OutlinePanel hover-button or citation right-click
  // dispatches `penwright:find-backlinks` with `{ query, wholeWord, caseSensitive }`.
  // We seed the project-search preset (consumed-once on panel mount) and
  // open the panel.
  let chapterSearchSeed = $state('');

  function switchSearchToProject(opts: { query: string; caseSensitive: boolean; wholeWord: boolean }) {
    uiState.showSearch = false;
    projectSearchPreset.query = opts.query;
    projectSearchPreset.caseSensitive = opts.caseSensitive;
    projectSearchPreset.wholeWord = opts.wholeWord;
    if (uiState.showProjectSearch) {
      uiState.showProjectSearch = false;
      requestAnimationFrame(() => { uiState.showProjectSearch = true; });
    } else {
      uiState.showProjectSearch = true;
    }
  }

  function switchSearchToChapter(query: string) {
    uiState.showProjectSearch = false;
    chapterSearchSeed = query;
    if (uiState.showSearch) {
      uiState.showSearch = false;
      requestAnimationFrame(() => { uiState.showSearch = true; });
    } else {
      uiState.showSearch = true;
    }
  }

  function handleFindBacklinks(e: Event) {
    const detail = (e as CustomEvent<{ query: string; wholeWord?: boolean; caseSensitive?: boolean }>).detail;
    if (!detail?.query) return;
    projectSearchPreset.query = detail.query;
    projectSearchPreset.wholeWord = !!detail.wholeWord;
    projectSearchPreset.caseSensitive = !!detail.caseSensitive;
    // If the panel is already open, force a remount so the preset is picked
    // up. Cheapest way: close + open via tick.
    if (uiState.showProjectSearch) {
      uiState.showProjectSearch = false;
      requestAnimationFrame(() => { uiState.showProjectSearch = true; });
    } else {
      uiState.showProjectSearch = true;
    }
  }

  // Citation hover trigger: a badge dwell-fired `penwright:citation-hover`.
  // We just store the citekey + viewport rect; CitationHoverCard owns the
  // close-with-grace-period logic so the user can move the mouse from badge
  // to card without it disappearing.
  function handleCitationHover(e: Event) {
    const detail = (e as CustomEvent<{
      citekey: string;
      rect: { left: number; right: number; top: number; bottom: number; width: number; height: number };
    }>).detail;
    if (!detail?.citekey || !detail.rect) return;
    citationHover = { citekey: detail.citekey, rect: detail.rect };
  }

  function closeCitationHover() {
    citationHover = null;
  }

  // Cross-reference picker — opened from `/Reference` slash command, the
  // `Edit → Insert Reference…` menu (Cmd+Alt+L), or the window event from
  // messageHandler. The picker calls back via `onPick` with the chosen
  // ProjectLabel; we then insert a `reference` node at the current cursor.
  /**
   * Insert a ready-made design element at the cursor.
   *
   * Dispatched by the Design panel's block library. Goes through the same
   * window-event path every other sidebar surface uses, so App.svelte keeps
   * the single editor reference.
   *
   * A `typstRawBlock` rather than parsed nodes: these are hand-tuned layout
   * macros, and re-emitting them from the AST would normalise the very spacing
   * they depend on. The deserializer relabels the block on reload.
   */
  function handleInsertDesignElement(e: Event) {
    const detail = (e as CustomEvent<{ snippet: string; name: string }>).detail;
    const editor = editorRef.current;
    if (!editor || !detail?.snippet) return;
    editor
      .chain()
      .focus()
      .insertContent({ type: 'typstRawBlock', attrs: { content: detail.snippet, blockType: 'code' } })
      .run();
  }

  function handleOpenReferencePicker() {
    if (!editorRef.current) return;
    showReferencePicker = true;
  }

  interface PickedLabel {
    label: string;
    type: 'figure' | 'table' | 'equation' | 'heading' | 'other';
    caption: string;
    relPath: string;
    line: number;
  }

  function insertReferenceFromPicker(picked: PickedLabel) {
    showReferencePicker = false;
    const editor = editorRef.current;
    if (!editor) return;
    editor
      .chain()
      .focus()
      .insertContent({
        type: 'reference',
        attrs: {
          label: picked.label,
          caption: picked.caption,
          refType: picked.type,
        },
      })
      .run();
  }

  // Comment-mark loading lives at the App level so highlights appear as soon
  // as a file opens, regardless of whether the Comments sidebar tab has ever
  // been mounted. Without this, marks only became visible after the user
  // clicked the Comments tab once — because that's where setCommentMarks was
  // first called. CommentsPanel still does its own push on CRUD, which is
  // idempotent (setCommentMarks just overwrites the plugin state).
  interface RawCommentEntry {
    id: string;
    file: string;
    anchor: string;
    resolved: boolean;
    orphaned?: boolean;
  }

  async function refreshCommentMarks() {
    const editor = editorRef.current;
    if (!editor) return;
    const apiRef = (window as unknown as {
      electronAPI?: { invoke(channel: string, ...args: unknown[]): Promise<unknown> };
    }).electronAPI;
    if (!apiRef) return;

    if (!tabState.currentFile) {
      setCommentMarks(editor, []);
      return;
    }

    try {
      const info = await apiRef.invoke('project:getInfo') as { projectDir: string | null };
      if (!info.projectDir || !tabState.currentFile.startsWith(info.projectDir + '/')) {
        setCommentMarks(editor, []);
        return;
      }
      const rel = toProjectRelPath(tabState.currentFile, info.projectDir);
      const list = await apiRef.invoke('comments:list', {
        forFile: rel,
        includeResolved: false,
      }) as RawCommentEntry[];
      const marks: CommentMark[] = list
        .filter((c) => c.file === rel)
        .map((c) => ({ id: c.id, anchor: c.anchor, resolved: c.resolved, orphaned: c.orphaned }));
      setCommentMarks(editor, marks);
    } catch (err) {
      console.warn('[penwright] refreshCommentMarks failed:', err);
    }
  }

  // Re-load and re-push marks whenever the current file changes. Editor mount
  // is async, so we delay one frame to let the new doc content settle before
  // computing decorations against it.
  $effect(() => {
    void tabState.currentFile;
    void editorRef.current;
    requestAnimationFrame(() => { void refreshCommentMarks(); });
  });

  function onCommentCreatedAtApp() {
    void refreshCommentMarks();
  }

  function onProjectClosed() {
    loadedPrefsForProject = '';
    liveConflict = null;
    cloudConflicts = [];
    showConflictDialog = false;
    dismissedCloudConflictBanner = false;
  }

  function openPdfTabFromHover(filePath: string) {
    const api = (window as unknown as {
      electronAPI: { invoke(channel: string, ...args: unknown[]): Promise<unknown> };
    }).electronAPI;
    api.invoke('filetree:open', filePath).then((result) => {
      if (result === 'pdfviewer') {
        openTab(filePath, 'pdf');
      }
    });
  }

  // ─── Source → Preview (cursor-follow) ─────────────────────────
  // The nearest heading at/above the caret, cleaned to match PDF bookmarks
  // (same cleanup as messageHandler.firstHeadingTitle). Empty if the caret is
  // before the first heading.
  function nearestHeadingTitle(editor: import('@tiptap/core').Editor): string {
    const pos = editor.state.selection.from;
    const doc = editor.state.doc;
    let title = '';
    let offset = 0;
    for (let i = 0; i < doc.childCount; i++) {
      if (offset > pos) break;
      const node = doc.child(i);
      if (node.type.name === 'heading') title = node.textContent;
      offset += node.nodeSize;
    }
    return title
      .replace(/\s*<[^>]*>\s*$/, '') // drop a trailing `<label>`
      .replace(/[*_`]/g, '')         // drop light inline markup
      .trim();
  }

  let headingFollowTimer: ReturnType<typeof setTimeout> | undefined;
  function scheduleHeadingFollow() {
    clearTimeout(headingFollowTimer);
    headingFollowTimer = setTimeout(() => {
      const editor = editorRef.current;
      if (!editor) return;
      const title = nearestHeadingTitle(editor);
      // PdfPreviewPanel only re-scrolls when the target actually changes, so
      // setting the same title while typing within a section is a no-op.
      if (title) previewState.scrollTarget = title;
    }, 200);
  }

  // Project Search → after the file opens, scroll the editor to the first
  // occurrence of the match text so the user can see context. Editor mount
  // is async, so we retry a few times before giving up.
  function handleProjectSearchJump(e: Event) {
    const detail = (e as CustomEvent<{ matchText: string }>).detail;
    if (!detail?.matchText) return;
    let attempts = 0;
    const tryScroll = () => {
      const editor = editorRef.current;
      const root = editor?.view.dom;
      if (!root) {
        if (attempts++ < 20) setTimeout(tryScroll, 100);
        return;
      }
      const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, null);
      const target = detail.matchText;
      let node: Node | null;
      while ((node = walker.nextNode())) {
        const text = node.textContent || '';
        const idx = text.indexOf(target);
        if (idx >= 0) {
          const range = document.createRange();
          range.setStart(node, idx);
          range.setEnd(node, idx + target.length);
          const rect = range.getBoundingClientRect();
          const container = root.closest('.editor-container');
          if (container) {
            const containerRect = container.getBoundingClientRect();
            const offset = rect.top - containerRect.top + container.scrollTop - containerRect.height / 3;
            container.scrollTo({ top: offset, behavior: 'smooth' });
          } else {
            (node.parentElement as HTMLElement | null)?.scrollIntoView({ behavior: 'smooth', block: 'center' });
          }
          return;
        }
      }
      if (attempts++ < 8) setTimeout(tryScroll, 120);
    };
    setTimeout(tryScroll, 80);
  }

  // ─── Preview → Source ─────────────────────────────────────────
  // A click on a word in the PDF preview (dispatched by PdfPreviewPanel as
  // `penwright:preview-jump`) opens the chapter file that contains it and jumps
  // the editor there. Uses project-wide search on the clicked phrase; falls
  // back to the section heading when the phrase isn't found verbatim (e.g.
  // macro-/design-generated text).
  type PreviewJumpFile = {
    filePath: string;
    matches: { line: number; col: number; matchText: string }[];
  };
  async function searchProjectFiles(
    api: { invoke(channel: string, ...args: unknown[]): Promise<unknown> },
    query: string,
  ): Promise<PreviewJumpFile[]> {
    const q = query.trim();
    if (q.length < 3) return [];
    try {
      const res = (await api.invoke('project:search', {
        query: q,
        caseSensitive: false,
        wholeWord: false,
        regex: false,
        includeBib: false,
      })) as { files?: PreviewJumpFile[] };
      return res?.files ?? [];
    } catch {
      return [];
    }
  }

  async function handlePreviewJump(e: Event) {
    const detail = (e as CustomEvent<{ text: string; heading: string }>).detail;
    const phrase = (detail?.text || '').trim();
    const heading = (detail?.heading || '').trim();
    const api = (window as unknown as {
      electronAPI: { invoke(channel: string, ...args: unknown[]): Promise<unknown> };
    }).electronAPI;

    let files = await searchProjectFiles(api, phrase);
    let usedQuery = phrase;

    // Disambiguate by the section heading when the phrase matches several files.
    if (files.length > 1 && heading) {
      const headingFiles = new Set((await searchProjectFiles(api, heading)).map((f) => f.filePath));
      const narrowed = files.filter((f) => headingFiles.has(f.filePath));
      if (narrowed.length) files = narrowed;
    }

    // Fallback: phrase not found verbatim (macro/design text) → jump to heading.
    if (files.length === 0 && heading) {
      files = await searchProjectFiles(api, heading);
      usedQuery = heading;
    }
    if (files.length === 0) return;

    const file = files[0];
    const match = file.matches[0];
    if (!match) return;

    // Open the chapter if it isn't the active file already, then scroll the
    // editor to the match (handleProjectSearchJump retries until the editor
    // mounts the freshly-loaded content).
    if (tabState.currentFile !== file.filePath) handleFileOpen(file.filePath);
    window.dispatchEvent(
      new CustomEvent('penwright:project-search-jump', {
        detail: { matchText: match.matchText ?? usedQuery },
      }),
    );
  }

  function handleGlobalKeydown(e: KeyboardEvent) {
    // Something closer to the target (ProseMirror keymaps, dialog inputs)
    // already claimed this key — never double-handle it here.
    if (e.defaultPrevented) return;
    const mod = e.metaKey || e.ctrlKey;
    if (mod && e.shiftKey && (e.key === 'f' || e.key === 'F')) {
      e.preventDefault();
      uiState.showProjectSearch = true;
      return;
    }
    if (mod && e.key === 'f') {
      e.preventDefault();
      uiState.showSearch = true;
    }
    if (mod && e.key === 'h') {
      e.preventDefault();
      uiState.showSearch = true;
    }
    // Cmd+Alt+B — plain Cmd+B is the editor's Bold, Cmd+Shift+B its Blockquote.
    if (mod && e.altKey && (e.key === 'b' || e.key === 'B' || e.code === 'KeyB')) {
      e.preventDefault();
      panelState.showSidebar = !panelState.showSidebar;
    }
    if (mod && e.shiftKey && e.key === 'p') {
      e.preventDefault();
      panelState.showPreview = !panelState.showPreview;
    }
    if (mod && e.altKey && (e.key === 'l' || e.key === 'L')) {
      e.preventDefault();
      handleOpenReferencePicker();
    }
  }

  // ─── Start Screen Handlers ─────────────────────

  function handleStartNewProject() {
    ipc.send({ type: 'newProject' });
  }

  function handleStartOpenProject() {
    const api = (window as unknown as { electronAPI: { invoke(channel: string, ...args: unknown[]): Promise<unknown> } }).electronAPI;
    api.invoke('project:open');
  }

  function handleStartOpenSample() {
    if (isIpadHost()) { macOnlyHint = t().app.macOnly; return; }
    const api = (window as unknown as { electronAPI: { invoke(channel: string, ...args: unknown[]): Promise<unknown> } }).electronAPI;
    api.invoke('project:openSample');
  }

  function handleStartOpenRecent(folderPath: string) {
    const api = (window as unknown as { electronAPI: { invoke(channel: string, ...args: unknown[]): Promise<unknown> } }).electronAPI;
    api.invoke('project:open', folderPath);
  }

  function handleFileOpen(filePath: string) {
    if ((filePath.split('/').pop() || '') === 'style.typ') {
      if (isIpadHost()) { macOnlyHint = t().app.macOnly; return; }
      openTab(filePath, 'design');
      return;
    }
    const api = (window as unknown as { electronAPI: { invoke(channel: string, ...args: unknown[]): Promise<unknown> } }).electronAPI;
    api.invoke('filetree:open', filePath).then((result) => {
      if (result === 'mac-only') { macOnlyHint = t().app.macOnly; return; }
      if (result === 'editor') {
        openTab(filePath, 'typ');
      } else if (result === 'textviewer') {
        openTab(filePath, 'text');
      } else if (result === 'pdfviewer') {
        openTab(filePath, 'pdf');
      }
    });
  }

  function handleFileOpenInNewTab(filePath: string) {
    handleFileOpen(filePath);
  }

  async function resolveProjectFilePath(relPath: string): Promise<string> {
    if (isIpadHost() || relPath.startsWith('/')) return relPath;
    const projectDir = await fetchProjectDir();
    if (!projectDir) return relPath;
    return `${projectDir.replace(/\/+$/, '')}/${relPath.replace(/^\/+/, '')}`;
  }

  async function handleOpenChapterHeading(relPath: string, title: string) {
    const absOrRel = await resolveProjectFilePath(relPath);
    const normCurrent = (tabState.currentFile || '').replace(/\\/g, '/');
    const normTarget = absOrRel.replace(/\\/g, '/');
    const alreadyOpen = normCurrent === normTarget || normCurrent.endsWith('/' + relPath.replace(/\\/g, '/'));
    if (!alreadyOpen) {
      handleFileOpen(absOrRel);
      if (title) {
        setTimeout(() => {
          window.dispatchEvent(new CustomEvent('penwright:project-search-jump', {
            detail: { matchText: title, filePath: absOrRel },
          }));
        }, 250);
      }
    } else if (title) {
      window.dispatchEvent(new CustomEvent('penwright:project-search-jump', {
        detail: { matchText: title, filePath: absOrRel },
      }));
    }
  }

  async function handleJumpToPreflightIssue(issue: PreflightIssue) {
    const absOrRel = await resolveProjectFilePath(issue.relPath);
    handleFileOpen(absOrRel);
    const needle = issue.kind === 'missing-ref'
      ? issue.target
      : issue.kind === 'missing-image'
        ? issue.target
        : issue.target;
    if (needle) {
      setTimeout(() => {
        window.dispatchEvent(new CustomEvent('penwright:project-search-jump', {
          detail: { matchText: needle, filePath: absOrRel },
        }));
      }, 250);
    }
  }

  // Nav tab (top bar): switch the sidebar to a panel; click the active one to
  // collapse the sidebar. Navigation/project panels are top-level (always
  // reachable) — distinct from "Look", which you set occasionally.
  function selectNavTab(tab: typeof panelState.sidebarTab) {
    if (panelState.showSidebar && panelState.sidebarTab === tab) {
      panelState.showSidebar = false;
    } else {
      panelState.sidebarTab = tab;
      panelState.showSidebar = true;
    }
  }

  // Opens the document's global Look (the visual designer on style.typ).
  async function openGlobalLook() {
    if (isIpadHost()) { macOnlyHint = t().app.macOnly; return; }
    const api = (window as unknown as { electronAPI?: { invoke(c: string, ...a: unknown[]): Promise<unknown> } }).electronAPI;
    try {
      const p = await api?.invoke('project:lookFile') as string | null;
      if (p) openTab(p, 'design');
    } catch { /* ignore */ }
  }

  function showContextMenu(e: MouseEvent, filePath: string) {
    e.preventDefault();
    contextMenu.x = e.clientX;
    contextMenu.y = e.clientY;
    contextMenu.path = filePath;
  }

  function closeContextMenu() {
    contextMenu.x = 0;
    contextMenu.y = 0;
    contextMenu.path = '';
  }

  // Hoisted (named) handlers for the listeners onDestroy must remove —
  // anonymous closures can't be passed to removeEventListener.
  function onShowMcpConnection() {
    if (isIpadHost()) { macOnlyHint = t().app.macOnly; return; }
    showMcpConnection = true;
  }
  function onShowOnboarding() {
    if (isIpadHost()) { macOnlyHint = t().app.macOnly; return; }
    showOnboarding = true;
  }
  function onEditChapterLook(e: CustomEvent) {
    if (isIpadHost()) { macOnlyHint = t().app.macOnly; return; }
    editChapterLook = e.detail;
  }
  function onMacOnly() { macOnlyHint = t().app.macOnly; }
  function onDocumentDragover(e: DragEvent) { e.preventDefault(); }
  function onDocumentDrop(e: DragEvent) {
    e.preventDefault();

    const sidebarImagePath = e.dataTransfer?.getData('application/penwright-image');
    if (sidebarImagePath) {
      ipc.send({ type: 'dropImagePath', path: sidebarImagePath } as unknown as import('../editor/lib/messages').WebviewMessage);
      return;
    }

    if (!e.dataTransfer?.files.length) return;
    for (const file of Array.from(e.dataTransfer.files)) {
      if (file.type.startsWith('image/')) {
        const filePath = (file as unknown as { path?: string }).path;
        if (filePath) {
          ipc.send({ type: 'dropImagePath', path: filePath } as unknown as import('../editor/lib/messages').WebviewMessage);
        } else {
          const reader = new FileReader();
          reader.onload = () => {
            ipc.send({ type: 'dropImage', name: file.name, data: reader.result as string } as unknown as import('../editor/lib/messages').WebviewMessage);
          };
          reader.readAsDataURL(file);
        }
      }
    }
  }

  onDestroy(() => {
    clearTimeout(debounceTimer);
    window.removeEventListener('keydown', handleGlobalKeydown);
    window.removeEventListener('penwright:read-editor', readEditorForVersion);
    window.removeEventListener('penwright:project-search-jump', handleProjectSearchJump as EventListener);
    window.removeEventListener('penwright:add-comment', addCommentFromSelection as EventListener);
    window.removeEventListener('penwright:pin-selection-for-ai', pinSelectionForAi as EventListener);
    window.removeEventListener('penwright:find-backlinks', handleFindBacklinks as EventListener);
    window.removeEventListener('penwright:citation-hover', handleCitationHover as EventListener);
    window.removeEventListener('penwright:open-reference-picker', handleOpenReferencePicker as EventListener);
    window.removeEventListener('penwright:insert-design-element', handleInsertDesignElement as EventListener);
    window.removeEventListener('penwright:comment-created', onCommentCreatedAtApp as EventListener);
    window.removeEventListener('penwright:external-write-overwritten', onExternalWriteOverwritten as EventListener);
    window.removeEventListener('penwright:sync-conflict', onSyncConflict as EventListener);
    window.removeEventListener('penwright:cloud-conflicts-changed', onCloudConflictsChanged);
    window.removeEventListener('penwright:project-closed', onProjectClosed as EventListener);
    window.removeEventListener('penwright:preview-jump', handlePreviewJump as EventListener);
    window.removeEventListener('penwright:show-mcp-connection', onShowMcpConnection);
    window.removeEventListener('penwright:show-onboarding', onShowOnboarding);
    window.removeEventListener('penwright:mac-only', onMacOnly);
    window.removeEventListener('penwright:edit-chapter-look', onEditChapterLook as EventListener);
    window.removeEventListener('penwright:design-changed', onEditorStyleRefresh);
    window.removeEventListener('penwright:style-saved', onEditorStyleRefresh);
    document.removeEventListener('dragover', onDocumentDragover);
    document.removeEventListener('drop', onDocumentDrop);
    editorRef.current?.destroy();
  });
</script>

<div class="penwright-app">
  <!-- Titlebar drag region (macOS hiddenInset) -->
  <div class="titlebar-drag-region"></div>

  {#if liveConflict !== null}
    <div class="conflict-banner" role="alert">
      <span>{t().app.liveSyncConflictBanner(liveConflict.relPath)}</span>
      <button class="conflict-dismiss" onclick={() => { showConflictDialog = true; }}>
        {t().app.conflictReviewBtn}
      </button>
    </div>
  {:else if cloudConflicts.length > 0 && !dismissedCloudConflictBanner}
    <div class="conflict-banner" role="status">
      <span>{t().app.cloudConflictsBanner(cloudConflicts.length)}</span>
      <button class="conflict-dismiss" onclick={() => { showConflictDialog = true; }}>
        {t().app.conflictReviewBtn}
      </button>
      <button class="conflict-dismiss" onclick={() => { dismissedCloudConflictBanner = true; }}>
        {t().common.close}
      </button>
    </div>
  {:else if overwrittenFile !== null}
    <div class="conflict-banner" role="status">
      <span>{t().app.overwroteExternalChange(overwrittenFile)}</span>
      <button class="conflict-dismiss" onclick={() => (overwrittenFile = null)}>
        {t().common.close}
      </button>
    </div>
  {:else if macOnlyHint || uiState.banner}
    <div class="conflict-banner" role="status">
      <span>{macOnlyHint || uiState.banner}</span>
      <button class="conflict-dismiss" onclick={() => { macOnlyHint = ''; uiState.banner = ''; }}>
        {t().common.close}
      </button>
    </div>
  {/if}

  <div class="penwright-container">
    <!-- Top bar: project-level navigation tabs (left) + formatting toolbar
         (over the editor). "Look" is occasional, so it lives at style.typ /
         the status bar — not up here. -->
    {#if isIpadHost() && !hasFileOpen}
      <div class="ipad-menu-bar">
        <IpadMenu />
      </div>
    {/if}
    {#if hasFileOpen}
      <div class="top-bar">
        {#if isIpadHost()}
          <IpadMenu />
        {/if}
        <div class="top-nav" role="tablist" aria-label={t().app.navAria}>
          <button class="nav-tab" class:active={panelState.showSidebar && panelState.sidebarTab === 'files'} onclick={() => selectNavTab('files')} role="tab" aria-selected={panelState.sidebarTab === 'files'} aria-label={t().app.navDocument}>{t().app.navDocument}</button>
          <button class="nav-tab" class:active={panelState.showSidebar && panelState.sidebarTab === 'comments'} onclick={() => selectNavTab('comments')} role="tab" aria-selected={panelState.sidebarTab === 'comments'} aria-label={t().app.navComments}>{t().app.navComments}</button>
          <button class="nav-tab" class:active={panelState.showSidebar && panelState.sidebarTab === 'git'} onclick={() => selectNavTab('git')} role="tab" aria-selected={panelState.sidebarTab === 'git'} aria-label={t().app.navProject}>{t().app.navProject}</button>
        </div>
        {#if editorRef.current && !designViewerFile && !pdfViewerFile && !textViewerFile}
          {@const _ = editorVersion.value}
          <div class="toolbar top-toolbar">
            <Toolbar editor={editorRef.current} />
          </div>
        {/if}
      </div>
    {/if}
    {#if editorRef.current && uiState.showSearch}
      <SearchReplace
        editor={editorRef.current}
        initialQuery={chapterSearchSeed}
        onSwitchToProject={switchSearchToProject}
        onClose={() => { uiState.showSearch = false; chapterSearchSeed = ''; }}
      />
    {/if}

    {#if uiState.showProjectSearch}
      <ProjectSearchPanel
        onSwitchToChapter={editorRef.current ? switchSearchToChapter : undefined}
        onClose={() => (uiState.showProjectSearch = false)}
      />
    {/if}

    <div class="workspace">
      {#if hasFileOpen && panelState.showSidebar}
        <div class="panel-sidebar" style="width: {panelState.sidebarWidth}px">
          <div class="sidebar-body">
            {#if panelState.sidebarTab === 'git'}
              <ProjectPanel />
            {:else if panelState.sidebarTab === 'comments'}
              <CommentsPanel />
            {:else}
              <DocumentPanel
                editor={editorRef.current}
                editorVersion={editorVersion.value}
                {docVersion}
                content={tabState.currentContent}
                currentFile={tabState.currentFile}
                overview={projectOverview}
                onFileOpen={handleFileOpen}
                onOpenChapterHeading={handleOpenChapterHeading}
                onOpenPdf={openPdfTabFromHover}
                onContextMenu={showContextMenu}
              />
            {/if}
          </div>
        </div>
        <ResizeHandle
          orientation="vertical"
          onResize={(delta) => {
            if (resizeBase.sidebarWidth === 0) startSidebarResize();
            onSidebarResize(delta);
          }}
        />
      {/if}

      <div class="workspace-center">
        {#if !hasFileOpen}
          <StartScreen
            onNewProject={handleStartNewProject}
            onOpenProject={handleStartOpenProject}
            onOpenSample={handleStartOpenSample}
            onOpenRecent={handleStartOpenRecent}
          />
        {/if}

        <!-- Always in DOM so TipTap's editor element is available at onMount. -->
        <div class="panel-editor" class:hidden={!hasFileOpen}>
          {#if tabState.openTabs.length > 0}
            <div class="tab-bar" role="tablist" aria-label={t().app.openFilesAria}>
              {#each tabState.openTabs as tab, i (tab.path + tab.type)}
                <div
                  class="editor-tab"
                  class:active={i === tabState.activeTabIndex}
                  onclick={() => switchToTab(i)}
                  onkeydown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); switchToTab(i); } }}
                  title={tab.path}
                  role="tab"
                  tabindex="0"
                  aria-selected={i === tabState.activeTabIndex}
                  aria-label={tabName(tab)}
                >
                  <span class="tab-label">{tabName(tab)}</span>
                  <span
                    class="tab-close"
                    onclick={(e) => { e.stopPropagation(); closeTab(i); }}
                    onkeydown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); e.stopPropagation(); closeTab(i); } }}
                    title={t().common.close}
                    role="button"
                    tabindex="0"
                    aria-label={t().app.closeTabAria(tabName(tab))}
                  >
                    <svg width="10" height="10" viewBox="0 0 16 16" fill="none"><path d="M4 4l8 8M12 4l-8 8" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg>
                  </span>
                </div>
              {/each}
            </div>
          {/if}

          {#if pdfViewerFile}
            <PdfFileViewer
              filePath={pdfViewerFile}
              onClose={() => {
                if (tabState.activeTabIndex >= 0) closeTab(tabState.activeTabIndex);
              }}
            />
          {:else if textViewerFile}
            <TextFileViewer
              filePath={textViewerFile}
              onClose={() => {
                if (tabState.activeTabIndex >= 0) closeTab(tabState.activeTabIndex);
              }}
            />
          {:else if designViewerFile && !isIpadHost()}
            <div class="design-main-view">
              <DesignPanel mainView />
            </div>
          {/if}
          <div
            class="editor-container"
            class:hidden={!!textViewerFile || !!pdfViewerFile || !!designViewerFile}
            class:pw-design-mirror={editorDesignMirror && !isIpadHost()}
            style={editorContainerStyle}
          >
            {#if activeTab?.versionMode === 'read'}
              <div class="version-banner">{t().app.versionReadOnly}</div>
            {:else if activeTab?.versionMode === 'edit'}
              <div class="version-banner">{t().app.versionEditing}</div>
            {/if}
            <div class="editor" bind:this={editorElement}></div>
          </div>
        </div>
      </div>

      {#if hasFileOpen && panelState.showPreview}
        <ResizeHandle
          orientation="vertical"
          onResize={(delta) => {
            if (resizeBase.previewWidth === 0) startPreviewResize();
            onPreviewResize(delta);
          }}
        />
        <div class="panel-preview" style="width: {panelState.previewWidth}px">
          <PreviewPanel
            pdfData={previewState.pdfData}
            error={previewState.error}
            compiling={previewState.compiling}
            mode={previewState.mode}
            dirty={previewState.dirty}
            scrollTarget={previewState.scrollTarget}
            onRefresh={refreshPreview}
          />
        </div>
      {/if}

      {#if contextMenu.path}
        <div class="context-overlay" role="presentation" onclick={closeContextMenu}>
          <div class="context-menu" style="left: {contextMenu.x}px; top: {contextMenu.y}px">
            <button class="context-item" onclick={() => { handleFileOpenInNewTab(contextMenu.path); closeContextMenu(); }}>
              Open in New Tab
            </button>
            {#if contextMenu.path.endsWith('.typ')}
              <button class="context-item" onclick={() => { openTab(contextMenu.path, 'rawtyp'); closeContextMenu(); }}>
                Open as Text
              </button>
            {/if}
          </div>
        </div>
      {/if}
    </div>

    <!-- Modals (always available, also from Start Screen) -->
    {#if uiState.showShortcuts}
      <ShortcutCheatsheet onClose={() => (uiState.showShortcuts = false)} />
    {/if}
    {#if uiState.showSettings}
      <SettingsPanel
        settings={uiState.currentSettings ?? { lang: '', bibliographyStyle: '' }}
        hasProject={hasFileOpen}
        onSave={saveSettings}
        previewMode={previewState.mode}
        onPreviewModeChange={handlePreviewModeChange}
        onClose={() => {
          uiState.showSettings = false;
          uiState.currentSettings = null;
        }}
      />
    {/if}
    {#if uiState.showWelcome}
      <WelcomeScreen
        typstInstalled={uiState.welcomeTypstInstalled}
        platform={uiState.welcomePlatform}
        onDismiss={dismissWelcome}
      />
    {/if}
    {#if newProjectState.show}
      <NewProjectDialog
        templates={newProjectState.templates}
        onClose={() => { newProjectState.show = false; }}
      />
    {/if}
    {#if savePresetState.show}
      <SavePresetDialog onClose={() => { savePresetState.show = false; }} />
    {/if}
    {#if uiState.showAbout}
      <AboutDialog
        onClose={() => { uiState.showAbout = false; }}
      />
    {/if}
    {#if uiState.showHandbook}
      <HandbookViewer onClose={() => { uiState.showHandbook = false; }} />
    {/if}
    {#if pendingCrash}
      <CrashReportDialog
        content={pendingCrash.content}
        filename={pendingCrash.filename}
        onClose={dismissCrashDialog}
      />
    {/if}
    {#if showMcpConnection}
      <McpConnectionDialog onClose={() => (showMcpConnection = false)} />
    {/if}
    {#if showOnboarding}
      <OnboardingWizard onClose={() => (showOnboarding = false)} />
    {/if}
    {#if editChapterLook}
      <SectionLookEditor chapterPath={editChapterLook.chapterPath} styleId={editChapterLook.styleId} onClose={() => (editChapterLook = null)} />
    {/if}
    {#if exportDialogState.show && exportDialogState.sections}
      <ExportDialog
        initialFormat={exportDialogState.format}
        sections={exportDialogState.sections}
        onClose={() => { exportDialogState.show = false; }}
        onJumpToIssue={handleJumpToPreflightIssue}
      />
    {/if}
    {#if citationHover}
      <CitationHoverCard
        citekey={citationHover.citekey}
        rect={citationHover.rect}
        onClose={closeCitationHover}
        onOpenPdf={openPdfTabFromHover}
      />
    {/if}
    {#if showReferencePicker}
      <ReferencePicker
        onClose={() => (showReferencePicker = false)}
        onPick={insertReferenceFromPicker}
      />
    {/if}
    {#if showConflictDialog && (liveConflict || cloudConflicts.length > 0)}
      <ConflictDialog
        {liveConflict}
        {cloudConflicts}
        onClose={() => { showConflictDialog = false; }}
        onResolved={(msg) => {
          if (liveConflict) {
            liveConflict = null;
          }
          void refreshCloudConflicts().then(() => {
            if (!liveConflict && cloudConflicts.length === 0) {
              showConflictDialog = false;
            }
          });
          if (msg) uiState.banner = msg;
        }}
      />
    {/if}
  </div>

  <!-- Status Bar with Panel Toggles -->
  <div class="status-bar">
    <div class="status-left">
      <button
        class="status-toggle"
        class:active={panelState.showSidebar}
        onclick={() => (panelState.showSidebar = !panelState.showSidebar)}
        title="Cmd+Alt+B"
        aria-label={t().app.toggleSidebar}
        aria-pressed={panelState.showSidebar}
      >
        {t().app.statusProject}
      </button>
      <button
        class="status-toggle"
        class:active={panelState.showPreview}
        onclick={() => { panelState.showPreview = !panelState.showPreview; }}
        title="Cmd+Shift+P"
        aria-label={t().app.togglePreview}
        aria-pressed={panelState.showPreview}
      >
        {t().app.statusPreview}
      </button>
    </div>
    {#if hasFileOpen}
      <div class="status-center">
        <LookStatus
          file={activeTab?.type === 'typ' ? activeTab.path : ''}
          isDesignView={!!designViewerFile}
          onOpenGlobalLook={openGlobalLook}
        />
      </div>
    {/if}
    <div class="status-right">
      {#if agentActivity}
        <span class="status-agent" title={agentActivity.files.join('\n')}>
          {t().app.agentWorking(agentActivity.what)}
        </span>
      {/if}
      {#if hasFileOpen && (wordStats.words > 0 || wordGoal > 0 || (projectOverview?.totalWords ?? 0) > 0)}
        <div class="zoom-status-wrapper">
          <button
            class="zoom-status-btn"
            class:active={showStatsPopover}
            class:goal-reached={wordGoal > 0 && effectiveGoalWords >= wordGoal}
            onclick={() => { showStatsPopover = !showStatsPopover; showEditorZoomPopover = false; }}
            title={t().app.readingTimeTitle}
            aria-label={t().app.statsTitle}
            aria-haspopup="true"
            aria-expanded={showStatsPopover}
          >
            {#if wordGoal > 0}
              {effectiveGoalWords.toLocaleString()} / {wordGoal.toLocaleString()} {t().app.wordsLabel(effectiveGoalWords)} ({Math.min(999, Math.round((effectiveGoalWords / wordGoal) * 100))}%)
            {:else if projectOverview?.multiChapter}
              {wordStats.words.toLocaleString()} / {projectOverview.totalWords.toLocaleString()} {t().app.wordsLabel(projectOverview.totalWords)}
            {:else}
              {wordStats.words.toLocaleString()} {t().app.wordsLabel(wordStats.words)} · {t().app.minRead(wordStats.minutes)}
            {/if}
          </button>
          {#if showStatsPopover}
            <div class="zoom-popover-overlay" role="presentation" onclick={() => (showStatsPopover = false)}></div>
            <div class="zoom-popover stats-popover" role="dialog" aria-label={t().app.statsTitle}>
              <div class="stats-title">{t().app.statsTitle}</div>
              {#if projectOverview?.multiChapter}
                <div class="stats-subhead">{t().app.statsChapterSection}</div>
              {/if}
              <div class="stats-grid">
                <span>{t().app.statsWords}</span><strong>{wordStats.words.toLocaleString()}</strong>
                <span>{t().app.statsCharsWithSpaces}</span><strong>{wordStats.charsWithSpaces.toLocaleString()}</strong>
                <span>{t().app.statsCharsNoSpaces}</span><strong>{wordStats.charsNoSpaces.toLocaleString()}</strong>
                <span>{t().app.statsParagraphs}</span><strong>{wordStats.paragraphs.toLocaleString()}</strong>
                <span>{t().app.statsReadingTime}</span><strong>{t().app.minRead(wordStats.minutes)}</strong>
              </div>
              {#if projectOverview?.multiChapter}
                <div class="stats-subhead stats-subhead-proj">{t().app.statsProjectSection(projectOverview.chapters.length)}</div>
                <div class="stats-grid">
                  <span>{t().app.statsWords}</span><strong>{projectOverview.totalWords.toLocaleString()}</strong>
                  <span>{t().app.statsCharsWithSpaces}</span><strong>{projectOverview.totalCharsWithSpaces.toLocaleString()}</strong>
                  <span>{t().app.statsParagraphs}</span><strong>{projectOverview.totalParagraphs.toLocaleString()}</strong>
                  <span>{t().app.statsReadingTime}</span><strong>{t().app.minRead(projectOverview.totalMinutes)}</strong>
                </div>
              {/if}
              <div class="stats-goal-section">
                <label class="stats-goal-row">
                  <span>{projectOverview?.multiChapter ? t().app.statsProjectWordGoal : t().app.statsWordGoal}</span>
                  <input
                    type="number"
                    min="0"
                    step="100"
                    placeholder={t().app.statsWordGoalPlaceholder}
                    value={wordGoal || ''}
                    oninput={(e) => saveWordGoal(parseInt((e.currentTarget as HTMLInputElement).value, 10) || 0)}
                  />
                  {#if wordGoal > 0}
                    <button type="button" class="zoom-reset-btn" onclick={() => saveWordGoal(0)}>{t().app.statsClearGoal}</button>
                  {/if}
                </label>
                {#if wordGoal > 0}
                  <div class="stats-goal-bar">
                    <div
                      class="stats-goal-fill"
                      class:complete={effectiveGoalWords >= wordGoal}
                      style="width: {Math.min(100, Math.round((effectiveGoalWords / wordGoal) * 100))}%"
                    ></div>
                  </div>
                {/if}
              </div>
            </div>
          {/if}
        </div>
      {/if}
      {#if hasFileOpen}
        <button
          class="status-toggle"
          class:active={editorDesignMirror}
          onclick={toggleDesignMirror}
          title={t().app.editorDesignTitle}
          aria-pressed={editorDesignMirror}
        >
          {editorDesignMirror ? t().app.editorDesignStyled : t().app.editorDesignPlain}
        </button>
      {/if}
      {#if hasFileOpen}
        <div class="zoom-status-wrapper">
          <button
            class="zoom-status-btn"
            class:active={showEditorZoomPopover}
            onclick={() => (showEditorZoomPopover = !showEditorZoomPopover)}
            title={t().app.editorZoomTitle}
            aria-label={t().app.editorZoom}
            aria-haspopup="true"
            aria-expanded={showEditorZoomPopover}
          >
            {Math.round(zoomState.editor * 100)}%
          </button>
          {#if showEditorZoomPopover}
            <div class="zoom-popover-overlay" role="presentation" onclick={() => (showEditorZoomPopover = false)}></div>
            <div class="zoom-popover" role="dialog" aria-label={t().app.editorZoom}>
              <div class="zoom-popover-row">
                <button class="zoom-btn-sq" onclick={zoomEditorOut} aria-label={t().app.zoomOut}>−</button>
                <input
                  type="range"
                  min={ZOOM_MIN}
                  max={ZOOM_MAX}
                  step="0.05"
                  value={zoomState.editor}
                  oninput={(e) => setEditorZoom(parseFloat((e.currentTarget as HTMLInputElement).value))}
                  aria-label={t().app.zoomSlider}
                />
                <button class="zoom-btn-sq" onclick={zoomEditorIn} aria-label={t().app.zoomIn}>+</button>
              </div>
              <div class="zoom-popover-footer">
                <span class="zoom-popover-value">{Math.round(zoomState.editor * 100)}%</span>
                <button class="zoom-reset-btn" onclick={resetEditorZoom}>{t().app.reset}</button>
              </div>
            </div>
          {/if}
        </div>
      {/if}
      {#if uiState.exporting}
        <span class="status-info status-exporting" aria-live="polite">{t().app.exporting(uiState.exportFormat.toUpperCase())}</span>
      {:else if !tabState.isSaved}
        <span class="status-info status-unsaved">{t().app.unsaved}</span>
      {:else if tabState.lastSaveTime}
        <span class="status-info">{t().app.saved(tabState.lastSaveTime)}</span>
      {/if}
      {#if tabState.currentFile}
        <span class="status-info">{tabState.currentFile.split('/').pop()}</span>
      {/if}
      <button
        class="status-toggle lang-status"
        onclick={() => setLocale(i18nState.locale === 'de' ? 'en' : 'de')}
        title={t().app.switchLanguage}
        aria-label={t().app.switchLanguage}
      >
        {i18nState.locale === 'de' ? 'DE' : 'EN'}
      </button>
    </div>
  </div>
</div>

<style>
  .penwright-app {
    display: flex;
    flex-direction: column;
    height: 100vh;
    background: var(--desk-bg);
    color: var(--ink-primary);
    font-family: var(--pw-ui-font, -apple-system, BlinkMacSystemFont, 'SF Pro Text', 'Inter', system-ui, sans-serif);
  }

  /* macOS: draggable titlebar area */
  .titlebar-drag-region {
    -webkit-app-region: drag;
    height: 40px;
    flex-shrink: 0;
    background: var(--sidebar-bg);
  }

  .penwright-container {
    flex: 1;
    display: flex;
    flex-direction: column;
    overflow: hidden;
  }

  /* Top bar: nav tabs (left) + formatting toolbar (over the editor). */
  .top-bar {
    display: flex;
    align-items: stretch;
    background: var(--paper-bg);
    border-bottom: 1px solid var(--sidebar-border);
    -webkit-app-region: no-drag;
    flex-shrink: 0;
    min-height: 38px;
    position: relative;
    z-index: 20;
  }

  .ipad-menu-bar {
    display: flex;
    align-items: center;
    background: var(--paper-bg);
    border-bottom: 1px solid var(--sidebar-border);
    position: relative;
    z-index: 20;
  }

  .top-nav {
    display: flex;
    align-items: center;
    padding: 0 6px;
    flex-shrink: 0;
    border-right: 1px solid var(--sidebar-border);
  }

  .nav-tab {
    padding: 7px 11px;
    border: none;
    background: transparent;
    color: var(--ink-muted);
    cursor: pointer;
    font-size: 11.5px;
    font-family: inherit;
    font-weight: 500;
    white-space: nowrap;
    border-bottom: 2px solid transparent;
    transition: all 0.15s;
  }
  .nav-tab:hover { color: var(--ink-secondary); background: rgba(24, 24, 27, 0.03); }
  .nav-tab.active { color: var(--ink-primary); border-bottom-color: var(--accent); }

  /* Toolbar */
  .penwright-container :global(.toolbar) {
    -webkit-app-region: no-drag;
    padding: 6px 20px;
    flex-wrap: wrap;
    background: var(--paper-bg);
    border-bottom: 1px solid var(--sidebar-border);
  }

  /* Inside the top bar the formatting toolbar takes the editor width and the
     border lives on .top-bar, not the toolbar itself. */
  .penwright-container :global(.top-toolbar) {
    flex: 1;
    min-width: 0;
    border-bottom: none;
  }

  /* ─── Main Content Area ─── */
  .workspace {
    flex: 1;
    display: flex;
    flex-direction: row;
    overflow: hidden;
    min-height: 0;
  }

  .workspace-center {
    flex: 1;
    display: flex;
    flex-direction: column;
    overflow: hidden;
    min-width: 0;
    min-height: 0;
  }

  .workspace-center :global(.start-screen) {
    flex: 1;
    min-height: 0;
  }

  /* ─── Sidebar ─── */
  .panel-sidebar {
    flex-shrink: 0;
    overflow: hidden;
    display: flex;
    flex-direction: column;
    background: var(--sidebar-bg);
    border-right: 1px solid var(--sidebar-border);
  }

  .sidebar-body {
    flex: 1;
    overflow: hidden;
    background: var(--sidebar-bg);
  }

  /* ─── Editor ─── */
  .panel-editor {
    flex: 1;
    min-width: 300px;
    overflow: hidden;
    display: flex;
    flex-direction: column;
    background: var(--paper-bg);
  }

  .panel-editor.hidden {
    display: none;
  }

  .panel-editor :global(.editor-container) {
    flex: 1;
    overflow: auto;
    padding: 56px 72px;
    scrollbar-gutter: stable;
  }

  .panel-editor :global(.editor-container.pw-design-mirror) {
    background: var(--desk-bg);
    padding: 28px 28px 64px;
  }

  .panel-editor :global(.editor-container.pw-design-mirror .editor) {
    width: 100%;
    max-width: var(--ed-page-width, 794px);
    min-height: calc(100% - 8px);
    padding: var(--ed-page-pad-y, 56px) var(--ed-page-pad-x, 76px);
    background: var(--ed-color-bg, var(--paper-bg));
    color: var(--ed-color-text, var(--text-color));
    border: 1px solid var(--paper-border);
    border-radius: 3px;
    box-shadow: 0 1px 3px rgba(0, 0, 0, 0.04), 0 8px 24px rgba(0, 0, 0, 0.035);
    transition: background-color 0.2s ease, max-width 0.2s ease, padding 0.2s ease;
  }

  .version-banner {
    margin: -28px 0 18px;
    padding: 8px 12px;
    border-radius: 8px;
    background: #f4f1e8;
    color: #6a5a32;
    font-size: 13px;
  }

  .editor-container.pw-design-mirror .version-banner {
    max-width: var(--ed-page-width, 794px);
    margin: 0 auto 14px;
  }

  .panel-editor :global(.editor-container.hidden) {
    display: none;
  }

  /* style.typ → the Look designer fills the editor pane. */
  .design-main-view {
    flex: 1;
    min-height: 0;
    overflow: hidden;
    background: var(--paper-bg);
  }

  .panel-editor :global(.editor-container::-webkit-scrollbar) {
    width: 12px;
    height: 12px;
  }

  .panel-editor :global(.editor-container::-webkit-scrollbar-track) {
    background: transparent;
  }

  .panel-editor :global(.editor-container::-webkit-scrollbar-thumb) {
    background: rgba(0, 0, 0, 0.15);
    border-radius: 6px;
    border: 3px solid transparent;
    background-clip: padding-box;
  }

  .panel-editor :global(.editor-container::-webkit-scrollbar-thumb:hover) {
    background: rgba(0, 0, 0, 0.28);
    background-clip: padding-box;
    border: 3px solid transparent;
  }

  .panel-editor :global(.editor-container::-webkit-scrollbar-corner) {
    background: transparent;
  }

  /* ─── Tab Bar ─── */
  .tab-bar {
    display: flex;
    background: var(--sidebar-bg);
    border-bottom: 1px solid var(--sidebar-border);
    flex-shrink: 0;
    overflow-x: auto;
    scrollbar-width: none;
  }

  .tab-bar::-webkit-scrollbar { display: none; }

  .editor-tab {
    display: flex;
    align-items: center;
    gap: 6px;
    padding: 6px 12px;
    border: none;
    background: transparent;
    color: var(--ink-muted);
    cursor: pointer;
    font-size: 12px;
    font-family: inherit;
    white-space: nowrap;
    border-bottom: 2px solid transparent;
    transition: all 0.1s;
    flex-shrink: 0;
  }

  .editor-tab:hover {
    color: var(--ink-secondary);
    background: rgba(24, 24, 27, 0.03);
  }

  .editor-tab.active {
    color: var(--ink-primary);
    border-bottom-color: var(--accent);
    background: var(--paper-bg);
  }

  .tab-close {
    width: 16px;
    height: 16px;
    border: none;
    border-radius: 4px;
    background: transparent;
    color: #ccc;
    cursor: pointer;
    display: flex;
    align-items: center;
    justify-content: center;
    padding: 0;
    opacity: 0;
    transition: all 0.1s;
  }

  .editor-tab:hover .tab-close { opacity: 1; }
  .tab-close:hover { background: var(--wash); color: var(--ink-secondary); }

  /* ─── Context Menu ─── */
  .context-overlay {
    position: fixed;
    inset: 0;
    z-index: 200;
  }

  .context-menu {
    position: absolute;
    background: var(--paper-bg);
    border: 1px solid var(--paper-border);
    border-radius: var(--radius-md);
    padding: 4px;
    box-shadow: 0 8px 28px rgba(24, 24, 27, 0.1);
    min-width: 160px;
    z-index: 201;
  }

  .context-item {
    display: block;
    width: 100%;
    padding: 6px 12px;
    border: none;
    border-radius: 4px;
    background: transparent;
    color: var(--ink-primary);
    cursor: pointer;
    font-size: 13px;
    font-family: inherit;
    text-align: left;
  }

  .context-item:hover {
    background: var(--accent);
    color: #fff;
  }

  .panel-editor :global(.editor) {
    max-width: 680px;
    margin: 0 auto;
    min-height: 100%;
    outline: none;
    /* CSS zoom triggers proper layout reflow in Chromium (unlike transform:
       scale), so the cursor and selection coordinates stay correct under
       ProseMirror. Defined as a custom property so the menu/status bar can
       update it without touching the editor itself. */
    zoom: var(--editor-zoom, 1);
  }

  /* ─── Preview ─── */
  .panel-preview {
    flex-shrink: 0;
    overflow: hidden;
    border-left: 1px solid var(--sidebar-border);
    align-self: stretch;
    min-height: 0;
    display: flex;
    flex-direction: column;
  }

  .panel-preview :global(.preview) {
    flex: 1;
    min-height: 0;
  }

  /* ─── Status Bar ─── */
  .status-bar {
    display: flex;
    align-items: center;
    justify-content: space-between;
    height: 32px;
    padding: 0 6px;
    background: var(--paper-bg);
    border-top: 1px solid var(--sidebar-border);
    font-size: 12px;
    color: var(--ink-muted);
    flex-shrink: 0;
  }

  .status-left {
    display: flex;
    align-items: center;
    gap: 2px;
  }

  .status-center {
    flex: 1;
    min-width: 0;
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 4px;
  }

  .status-right {
    display: flex;
    align-items: center;
    gap: 12px;
    padding-right: 12px;
  }

  .status-toggle {
    height: 26px;
    padding: 0 12px;
    border: none;
    border-radius: 6px;
    background: transparent;
    color: var(--ink-muted);
    cursor: pointer;
    font-size: 12px;
    font-family: inherit;
    font-weight: 500;
    transition: all 0.15s;
  }

  .status-toggle:hover {
    background: var(--wash);
    color: var(--ink-secondary);
  }

  .status-toggle.lang-status {
    padding: 0 9px;
    font-weight: 600;
    letter-spacing: 0.04em;
  }

  .status-toggle.active {
    background: var(--accent-soft);
    color: var(--accent);
  }

  .status-info {
    font-size: 11px;
    color: var(--ink-muted);
  }

  /* Advisory only — deliberately quiet. It reports, it never demands. */
  .status-agent {
    font-size: 11px;
    color: var(--accent);
    max-width: 320px;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .status-unsaved {
    color: var(--warn);
    font-weight: 500;
  }

  .status-exporting {
    color: var(--accent);
    font-weight: 500;
    animation: pulse 1.2s ease-in-out infinite;
  }

  @keyframes pulse {
    0%, 100% { opacity: 1; }
    50% { opacity: 0.5; }
  }

  /* ─── Conflict banner: a concurrent change was overwritten ─── */
  .conflict-banner {
    flex-shrink: 0;
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 14px;
    min-height: 30px;
    padding: 6px 16px;
    background: #fdf6e3;
    border-bottom: 1px solid #ecdfc0;
    font-size: 12.5px;
    color: #7a6432;
    -webkit-app-region: no-drag;
  }

  .conflict-dismiss {
    padding: 3px 10px;
    border: 1px solid #d9c68f;
    border-radius: 6px;
    background: transparent;
    color: #7a6432;
    cursor: pointer;
    font-size: 12px;
    font-family: inherit;
  }

  /* ─── Editor Zoom Indicator + Popover ─── */
  .zoom-status-wrapper {
    position: relative;
    display: flex;
    align-items: center;
  }

  .zoom-status-btn {
    height: 22px;
    padding: 0 8px;
    border: none;
    border-radius: 4px;
    background: transparent;
    color: var(--ink-muted);
    cursor: pointer;
    font-size: 11px;
    font-family: inherit;
    font-variant-numeric: tabular-nums;
    transition: all 0.15s;
  }

  .zoom-status-btn:hover { background: var(--wash); color: var(--ink-secondary); }
  .zoom-status-btn.active { background: var(--accent-soft); color: var(--accent); }

  .zoom-popover-overlay {
    position: fixed;
    inset: 0;
    z-index: 199;
  }

  .zoom-popover {
    position: absolute;
    bottom: calc(100% + 6px);
    right: 0;
    z-index: 200;
    background: var(--paper-bg);
    border: 1px solid var(--paper-border);
    border-radius: var(--radius-md);
    box-shadow: 0 8px 28px rgba(24, 24, 27, 0.1);
    padding: 10px 12px;
    min-width: 220px;
  }

  .zoom-popover-row {
    display: flex;
    align-items: center;
    gap: 6px;
  }

  .zoom-popover-row input[type='range'] {
    flex: 1;
    accent-color: var(--accent);
  }

  .zoom-btn-sq {
    width: 24px;
    height: 24px;
    border: 1px solid var(--paper-border);
    border-radius: 6px;
    background: var(--sidebar-bg);
    color: var(--ink-secondary);
    cursor: pointer;
    font-size: 14px;
    line-height: 1;
    padding: 0;
  }

  .zoom-btn-sq:hover { background: var(--wash); }

  .zoom-popover-footer {
    display: flex;
    align-items: center;
    justify-content: space-between;
    margin-top: 8px;
    font-size: 11px;
    color: var(--ink-muted);
  }

  .zoom-popover-value {
    font-variant-numeric: tabular-nums;
  }

  .zoom-reset-btn {
    height: 22px;
    padding: 0 10px;
    border: 1px solid var(--paper-border);
    border-radius: 6px;
    background: var(--sidebar-bg);
    color: var(--ink-secondary);
    cursor: pointer;
    font-size: 11px;
    font-family: inherit;
  }

  .zoom-reset-btn:hover { background: var(--wash); }

  .zoom-status-btn.goal-reached {
    color: #15803d;
    font-weight: 600;
  }

  .stats-popover {
    min-width: 260px;
  }

  .stats-title {
    font-size: 11px;
    font-weight: 600;
    text-transform: uppercase;
    letter-spacing: 0.04em;
    color: var(--ink-muted);
    margin-bottom: 8px;
  }

  .stats-subhead {
    font-size: 10.5px;
    font-weight: 600;
    color: var(--ink-muted);
    margin: 2px 0 5px;
  }

  .stats-subhead-proj {
    margin-top: 10px;
    padding-top: 8px;
    border-top: 1px solid var(--paper-border);
    color: var(--accent);
  }

  .stats-grid {
    display: grid;
    grid-template-columns: 1fr auto;
    gap: 5px 12px;
    font-size: 12px;
    color: var(--ink-secondary);
    font-variant-numeric: tabular-nums;
  }

  .stats-grid strong {
    font-weight: 600;
    color: var(--ink);
    text-align: right;
  }

  .stats-goal-section {
    margin-top: 10px;
    padding-top: 8px;
    border-top: 1px solid var(--paper-border);
  }

  .stats-goal-row {
    display: flex;
    align-items: center;
    gap: 6px;
    font-size: 11.5px;
    color: var(--ink-secondary);
  }

  .stats-goal-row span { flex: 1; }

  .stats-goal-row input {
    width: 78px;
    height: 22px;
    padding: 0 6px;
    border: 1px solid var(--paper-border);
    border-radius: 5px;
    background: #fff;
    color: var(--ink);
    font: inherit;
    font-size: 11.5px;
    font-variant-numeric: tabular-nums;
  }

  .stats-goal-bar {
    height: 5px;
    border-radius: 999px;
    background: var(--wash);
    margin-top: 7px;
    overflow: hidden;
  }

  .stats-goal-fill {
    height: 100%;
    border-radius: 999px;
    background: var(--accent);
    transition: width 0.2s ease;
  }

  .stats-goal-fill.complete {
    background: #16a34a;
  }
</style>
