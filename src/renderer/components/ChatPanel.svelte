<script lang="ts">
  /**
   * In-app Cursor chat. Mounted at App.svelte level (not a sidebar tab) so
   * toggling visibility does not unmount the draft or the stream listener.
   * Renderer never imports `@cursor/sdk` — every call goes through IPC.
   */
  import { untrack } from 'svelte';
  import { t } from '@shared/i18n/store.svelte';
  import { chatUi } from '../appState.svelte';
  import {
    isFastParam,
    isThinkingParam,
    normalizeChatModel,
    paramsForModel,
    paramValue,
    sameChatParams,
    upsertParam,
  } from '../../shared/chatModels';
  import { chatLive } from '../chatLive.svelte';
  import ChatTranscript from './ChatTranscript.svelte';
  import type {
    ChatAnchor,
    ChatAttachment,
    ChatFileRef,
    ChatModelInfo,
    ChatModelParam,
    ChatSendResult,
    ChatSessionMeta,
    ChatSessionsSnapshot,
    ChatStatus,
    ChatTurn,
  } from '../../shared/chatTypes';

  let {
    hasProject,
    onOpenSettings,
    liveContent,
  }: {
    hasProject: boolean;
    onOpenSettings: () => void;
    liveContent: () => string | undefined;
  } = $props();

  let panelEl: HTMLElement | undefined = $state();
  let threadEl: HTMLDivElement | undefined = $state();
  let composerEl: HTMLTextAreaElement | undefined = $state();
  /** Follow new output only while the reader is already at the bottom. */
  let stickToBottom = true;
  let scrollingSelf = false;
  let menuRoot: HTMLDivElement | undefined = $state();
  let historyRoot: HTMLDivElement | undefined = $state();
  let loggingIn = $state(false);
  let menuOpen = $state(false);
  let historyOpen = $state(false);
  let elapsedSec = $state(0);
  let quietSec = $state(0);
  let sendTicket = 0;
  let projectFiles = $state<ChatFileRef[]>([]);
  let models = $state<ChatModelInfo[]>([]);
  let mentionIndex = $state(0);
  let queued = $state<QueuedChat[]>([]);
  let handledEpoch = 0;

  interface QueuedChat {
    id: string;
    text: string;
    label: string;
    anchors: ChatAnchor[];
    files: ChatFileRef[];
    attachments: ChatAttachment[];
  }

  const api = (window as unknown as {
    electronAPI: { invoke(channel: string, ...args: unknown[]): Promise<unknown> };
  }).electronAPI;

  async function refreshStatus(): Promise<void> {
    try {
      chatUi.status = await api.invoke('chat:status') as ChatStatus;
    } catch {
      chatUi.status = null;
    }
  }

  async function refreshModels(): Promise<void> {
    if (!chatUi.status?.loggedIn) {
      models = [];
      return;
    }
    try {
      const list = await api.invoke('chat:models') as ChatModelInfo[];
      models = Array.isArray(list) ? list : [];
      const selected = models.find(m => m.id === chatUi.status?.modelId);
      const stored = chatUi.status?.modelParams ?? [];
      if (selected) {
        const cleaned = paramsForModel(selected, stored);
        if (!sameChatParams(cleaned, stored)) await persistModel(selected.id, cleaned);
      }
    } catch {
      models = [];
    }
  }

  async function refreshHistory(): Promise<void> {
    try {
      const turns = await api.invoke('chat:history') as ChatTurn[];
      if (Array.isArray(turns)) chatUi.turns = turns;
    } catch {
      /* keep local */
    }
  }

  async function refreshSessions(): Promise<void> {
    if (!hasProject) {
      chatUi.sessions = { activeId: null, open: [], all: [] };
      return;
    }
    try {
      const snap = await api.invoke('chat:sessions') as ChatSessionsSnapshot;
      if (snap && Array.isArray(snap.open) && Array.isArray(snap.all)) {
        chatUi.sessions = snap;
      }
    } catch {
      /* keep local */
    }
  }

  function applySessionResult(res: {
    ok: boolean;
    error?: string;
    sessions?: ChatSessionsSnapshot;
    turns?: ChatTurn[];
  }): void {
    if (res.sessions) chatUi.sessions = res.sessions;
    if (Array.isArray(res.turns)) {
      stickToBottom = true;
      chatUi.turns = res.turns.map(turn => ({
        ...turn,
        tools: turn.tools?.map(c => ({ ...c })),
        log: turn.log?.map(item => ({ ...item })),
      }));
    }
    chatUi.draft = '';
    chatUi.pendingAnchors = [];
    chatUi.pendingFiles = [];
    chatUi.pendingAttachments = [];
    chatUi.usageLine = '';
    chatUi.lastError = res.ok ? '' : (res.error || t().chat.errorPrefix);
  }

  function sessionTitle(title: string): string {
    return title.trim() || t().chat.newChat;
  }

  type TreeEntry = { name: string; path: string; isDir: boolean; children?: TreeEntry[] };

  function flattenFiles(dir: string, entries: TreeEntry[]): ChatFileRef[] {
    const out: ChatFileRef[] = [];
    const walk = (items: TreeEntry[]) => {
      for (const e of items) {
        if (e.isDir && e.children) walk(e.children);
        else if (!e.isDir && /\.(typ|bib)$/i.test(e.name)) {
          const rel = e.path.startsWith(dir + '/')
            ? e.path.slice(dir.length + 1).replace(/\\/g, '/')
            : e.name;
          out.push({ file: rel, label: rel });
        }
      }
    };
    walk(entries);
    return out;
  }

  async function refreshFiles(): Promise<void> {
    if (!hasProject) {
      projectFiles = [];
      return;
    }
    try {
      const tree = await api.invoke('filetree:list') as { dir?: string; entries?: TreeEntry[] };
      projectFiles = flattenFiles(tree?.dir ?? '', tree?.entries ?? []);
    } catch {
      projectFiles = [];
    }
  }

  const mentionQuery = $derived.by(() => {
    const m = chatUi.draft.match(/(^|\s)@([^\s]*)$/);
    return m ? m[2].toLowerCase() : null;
  });

  const mentionHits = $derived.by(() => {
    if (mentionQuery === null) return [] as ChatFileRef[];
    const q = mentionQuery;
    return projectFiles
      .filter(f => !q || f.file.toLowerCase().includes(q) || f.label.toLowerCase().includes(q))
      .slice(0, 12);
  });

  $effect(() => {
    void hasProject;
    void refreshStatus().then(() => {
      void refreshModels();
    });
    if (!untrack(() => chatUi.streaming)) {
      void refreshHistory();
      void refreshSessions();
    }
    if (!hasProject) queued = [];
    void refreshFiles();
  });

  $effect(() => {
    const epoch = chatUi.runEpoch;
    if (epoch === handledEpoch) return;
    handledEpoch = epoch;
    if (untrack(() => chatUi.streaming) || !untrack(() => hasProject)) return;
    dropEmptyTrailingAssistant();
    const next = queued[0];
    if (!next) return;
    queued = queued.slice(1);
    void dispatch(next);
  });

  function syncComposerHeight(): void {
    const el = composerEl;
    if (!el) return;
    const prevScrollTop = el.scrollTop;
    el.style.height = '0px';
    const panelHeight = panelEl?.clientHeight ?? 0;
    const maxHeight = panelHeight > 0
      ? Math.max(76, Math.min(260, Math.floor(panelHeight * 0.52)))
      : 220;
    const scrollH = el.scrollHeight;
    const next = Math.max(36, Math.min(scrollH, maxHeight));
    el.style.height = `${next}px`;
    const overflows = scrollH > maxHeight;
    el.style.overflowY = overflows ? 'auto' : 'hidden';
    if (overflows) el.scrollTop = prevScrollTop;
    if (threadEl && untrack(() => stickToBottom)) {
      scrollingSelf = true;
      threadEl.scrollTop = threadEl.scrollHeight;
      scrollingSelf = false;
    }
  }

  $effect(() => {
    void chatUi.draft;
    void hasProject;
    void loggedIn;
    void expired;
    void composerEl;
    queueMicrotask(syncComposerHeight);
  });

  $effect(() => {
    const target = panelEl;
    if (!target || typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(() => syncComposerHeight());
    ro.observe(target);
    return () => ro.disconnect();
  });

  function onThreadScroll(): void {
    if (!threadEl || scrollingSelf) return;
    stickToBottom = threadEl.scrollHeight - threadEl.scrollTop - threadEl.clientHeight <= 48;
  }

  $effect(() => {
    void chatLive.frame;
    void chatUi.turns.length;
    void chatUi.streaming;
    void queued.length;
    if (!threadEl || !untrack(() => stickToBottom)) return;
    scrollingSelf = true;
    threadEl.scrollTop = threadEl.scrollHeight;
    scrollingSelf = false;
  });

  $effect(() => {
    if (!chatUi.streaming) {
      elapsedSec = 0;
      quietSec = 0;
      return;
    }
    const started = Date.now();
    const id = setInterval(() => {
      elapsedSec = Math.floor((Date.now() - started) / 1000);
      quietSec = chatUi.lastActivityAt
        ? Math.floor((Date.now() - chatUi.lastActivityAt) / 1000)
        : elapsedSec;
    }, 1000);
    return () => clearInterval(id);
  });

  async function signIn(): Promise<void> {
    loggingIn = true;
    chatUi.lastError = '';
    try {
      const res = await api.invoke('chat:login') as { ok: boolean; error?: string };
      if (!res?.ok) chatUi.lastError = res?.error || t().chat.loginFailed;
      await refreshStatus();
      await refreshModels();
    } finally {
      loggingIn = false;
    }
  }

  function chipPreview(text: string): string {
    const one = text.replace(/\s+/g, ' ').trim();
    return one.length > 72 ? `${one.slice(0, 72)}…` : one;
  }

  function removeChip(index: number): void {
    chatUi.pendingAnchors = chatUi.pendingAnchors.filter((_, i) => i !== index);
  }

  function removeFileChip(index: number): void {
    chatUi.pendingFiles = chatUi.pendingFiles.filter((_, i) => i !== index);
  }

  function removeAttachment(index: number): void {
    chatUi.pendingAttachments = chatUi.pendingAttachments.filter((_, i) => i !== index);
  }

  function pickMention(file: ChatFileRef): void {
    chatUi.draft = chatUi.draft.replace(/@([^\s]*)$/, `@${file.file} `);
    if (!chatUi.pendingFiles.some(f => f.file === file.file)) {
      chatUi.pendingFiles = [...chatUi.pendingFiles, file];
    }
    mentionIndex = 0;
    composerEl?.focus();
  }

  function mentionsFromDraft(): ChatFileRef[] {
    const names = new Set(projectFiles.map(f => f.file));
    const found: ChatFileRef[] = [];
    for (const m of chatUi.draft.matchAll(/(?:^|\s)@([^\s]+)/g)) {
      const name = m[1];
      if (names.has(name) && !found.some(f => f.file === name)) {
        found.push({ file: name, label: name });
      }
    }
    return found;
  }

  const canSend = $derived(
    !!(chatUi.draft.trim()
      || chatUi.pendingAttachments.length
      || chatUi.pendingFiles.length
      || chatUi.pendingAnchors.length),
  );

  function dropEmptyTrailingAssistant(): void {
    const last = chatUi.turns.at(-1);
    if (last?.role === 'assistant' && !last.text && !last.thinking && !(last.tools && last.tools.length) && !(last.log && last.log.length)) {
      chatUi.turns = chatUi.turns.slice(0, -1);
    }
  }

  function takeComposer(): QueuedChat | null {
    if (!canSend) return null;
    const text = chatUi.draft.trim();
    const anchors = chatUi.pendingAnchors.slice();
    const files = [
      ...chatUi.pendingFiles,
      ...mentionsFromDraft().filter(f => !chatUi.pendingFiles.some(p => p.file === f.file)),
    ];
    const attachments = chatUi.pendingAttachments.slice();
    const label = text || attachments.map(a => a.name).join(', ') || files.map(f => `@${f.label}`).join(' ');
    chatUi.draft = '';
    chatUi.pendingAnchors = [];
    chatUi.pendingFiles = [];
    chatUi.pendingAttachments = [];
    return { id: `q-${Date.now()}`, text, label, anchors, files, attachments };
  }

  function unqueue(id: string): void {
    queued = queued.filter(item => item.id !== id);
  }

  async function dispatch(item: QueuedChat): Promise<void> {
    chatUi.streaming = true;
    chatUi.lastActivityAt = Date.now();
    chatUi.lastError = '';
    await refreshStatus();
    if (!chatUi.status?.loggedIn || chatUi.status.expired || !hasProject) {
      chatUi.streaming = false;
      chatUi.lastError = chatUi.status?.expired ? t().chat.expired : t().chat.errorPrefix;
      chatUi.draft = item.text;
      chatUi.pendingAnchors = item.anchors;
      chatUi.pendingFiles = item.files;
      chatUi.pendingAttachments = item.attachments;
      return;
    }
    dropEmptyTrailingAssistant();
    chatUi.turns.push({ id: `u-${Date.now()}`, role: 'user', text: item.label });
    chatUi.turns.push({ id: `a-${Date.now()}`, role: 'assistant', text: '', log: [] });
    chatLive.begin();

    const ticket = ++sendTicket;
    try {
      const res = await api.invoke('chat:send', $state.snapshot({
        text: item.text,
        mode: chatUi.mode,
        anchors: item.anchors,
        files: item.files,
        attachments: item.attachments,
        liveContent: liveContent() ?? '',
      })) as ChatSendResult;
      if (ticket !== sendTicket) return;
      if (!res?.ok) {
        failSend(item, res?.error || t().chat.errorPrefix);
      } else {
        void refreshSessions();
      }
    } catch (err) {
      if (ticket !== sendTicket) return;
      failSend(item, err instanceof Error ? err.message : t().chat.errorPrefix);
    }
  }

  async function send(): Promise<void> {
    const item = takeComposer();
    if (!item) return;
    stickToBottom = true;
    if (chatUi.streaming) {
      queued = [...queued, item];
      return;
    }
    await dispatch(item);
  }

  function failSend(item: QueuedChat, message: string): void {
    chatUi.streaming = false;
    chatUi.lastError = message;
    chatUi.turns = chatUi.turns.slice(0, -2);
    chatLive.begin();
    chatUi.draft = item.text;
    chatUi.pendingAnchors = item.anchors;
    chatUi.pendingFiles = item.files;
    chatUi.pendingAttachments = item.attachments;
  }

  async function newSession(): Promise<void> {
    historyOpen = false;
    if (chatUi.streaming) {
      chatUi.lastError = t().chat.busySwitch;
      return;
    }
    const optimistic: ChatSessionMeta = {
      id: `pending-${Date.now()}`,
      title: '',
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };
    chatUi.turns = [];
    chatUi.lastError = '';
    queued = [];
    chatUi.sessions = {
      activeId: optimistic.id,
      open: [optimistic, ...chatUi.sessions.open.filter(s => s.id !== chatUi.sessions.activeId)].slice(0, 7),
      all: [optimistic, ...chatUi.sessions.all],
    };
    try {
      applySessionResult(await api.invoke('chat:new') as Parameters<typeof applySessionResult>[0]);
    } catch (err) {
      chatUi.lastError = err instanceof Error ? err.message : t().chat.errorPrefix;
      await refreshSessions();
      await refreshHistory();
    }
  }

  async function switchSession(id: string): Promise<void> {
    historyOpen = false;
    if (id === chatUi.sessions.activeId) return;
    if (chatUi.streaming) {
      chatUi.lastError = t().chat.busySwitch;
      return;
    }
    chatUi.turns = [];
    queued = [];
    try {
      applySessionResult(await api.invoke('chat:switch', id) as Parameters<typeof applySessionResult>[0]);
    } catch (err) {
      chatUi.lastError = err instanceof Error ? err.message : t().chat.errorPrefix;
    }
  }

  async function closeTab(id: string): Promise<void> {
    if (chatUi.streaming && id === chatUi.sessions.activeId) {
      chatUi.lastError = t().chat.busySwitch;
      return;
    }
    if (id === chatUi.sessions.activeId) queued = [];
    try {
      applySessionResult(await api.invoke('chat:closeTab', id) as Parameters<typeof applySessionResult>[0]);
    } catch (err) {
      chatUi.lastError = err instanceof Error ? err.message : t().chat.errorPrefix;
    }
  }

  async function deleteSession(id: string): Promise<void> {
    if (chatUi.streaming && id === chatUi.sessions.activeId) {
      chatUi.lastError = t().chat.busySwitch;
      return;
    }
    if (id === chatUi.sessions.activeId) queued = [];
    try {
      applySessionResult(await api.invoke('chat:delete', id) as Parameters<typeof applySessionResult>[0]);
    } catch (err) {
      chatUi.lastError = err instanceof Error ? err.message : t().chat.errorPrefix;
    }
  }

  async function cancel(): Promise<void> {
    sendTicket += 1;
    dropEmptyTrailingAssistant();
    chatUi.question = null;
    try {
      await api.invoke('chat:cancel');
    } catch {
      chatUi.streaming = false;
      chatUi.runEpoch += 1;
    }
  }

  let answerDraft = $state('');

  async function answerQuestion(text: string): Promise<void> {
    const question = chatUi.question;
    if (!question) return;
    const reply = text.trim();
    if (!reply) return;
    chatUi.question = null;
    answerDraft = '';
    await api.invoke('chat:answer', { id: question.id, text: reply });
  }

  async function summarize(): Promise<void> {
    if (chatUi.streaming) return;
    chatUi.streaming = true;
    try {
      await api.invoke('chat:summarize');
    } catch (err) {
      chatUi.streaming = false;
      chatUi.lastError = err instanceof Error ? err.message : t().chat.errorPrefix;
    }
  }

  function onComposerKey(e: KeyboardEvent): void {
    if (mentionQuery !== null && mentionHits.length > 0) {
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        mentionIndex = (mentionIndex + 1) % mentionHits.length;
        return;
      }
      if (e.key === 'ArrowUp') {
        e.preventDefault();
        mentionIndex = (mentionIndex - 1 + mentionHits.length) % mentionHits.length;
        return;
      }
      if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault();
        pickMention(mentionHits[mentionIndex] ?? mentionHits[0]);
        return;
      }
      if (e.key === 'Escape') {
        e.preventDefault();
        chatUi.draft = chatUi.draft.replace(/@([^\s]*)$/, '');
        return;
      }
    }
    if (e.key === 'Enter' && !e.shiftKey && !e.isComposing && !e.altKey && !e.metaKey && !e.ctrlKey) {
      e.preventDefault();
      void send();
    }
  }

  async function persistModel(id: string, params: ChatModelParam[]): Promise<void> {
    await api.invoke('chat:setModel', $state.snapshot({ modelId: id, params }));
    await refreshStatus();
  }

  async function onModelChange(e: Event): Promise<void> {
    const id = (e.target as HTMLSelectElement).value;
    const model = catalog.find(m => m.id === id);
    await persistModel(id, paramsForModel(model, []));
  }

  async function onParamChange(paramId: string, e: Event): Promise<void> {
    if (!chatUi.status) return;
    const value = (e.target as HTMLSelectElement).value;
    await persistModel(
      chatUi.status.modelId,
      paramsForModel(selectedModel ?? undefined, upsertParam(currentParams, paramId, value)),
    );
  }

  async function onVariantChange(e: Event): Promise<void> {
    const name = (e.target as HTMLSelectElement).value;
    const variant = selectedModel?.variants.find(v => v.displayName === name);
    if (!chatUi.status || !variant) return;
    await persistModel(chatUi.status.modelId, paramsForModel(selectedModel ?? undefined, variant.params));
  }

  async function attachFiles(): Promise<void> {
    const picked = await api.invoke('chat:pickFiles') as ChatAttachment[] | null;
    if (!picked?.length) return;
    const next = [...chatUi.pendingAttachments];
    for (const file of picked) {
      if (!next.some(p => p.path === file.path)) next.push(file);
    }
    chatUi.pendingAttachments = next.slice(0, 8);
    menuOpen = false;
  }

  function onWindowPointer(e: PointerEvent): void {
    if (menuOpen && !menuRoot?.contains(e.target as Node)) menuOpen = false;
    if (historyOpen && !historyRoot?.contains(e.target as Node)) historyOpen = false;
  }

  function paramsMatch(a: ChatModelParam[], b: ChatModelParam[]): boolean {
    if (a.length !== b.length) return false;
    const map = new Map(b.map(p => [p.id, p.value]));
    return a.every(p => map.get(p.id) === p.value);
  }

  const loggedIn = $derived(!!chatUi.status?.loggedIn);
  const expired = $derived(!!chatUi.status?.expired);
  const currentParams = $derived(chatUi.status?.modelParams ?? []);
  const catalog = $derived.by(() => {
    if (models.length > 0) return models;
    const id = chatUi.status?.modelId;
    return id ? [normalizeChatModel({ id, displayName: id })] : [];
  });
  const selectedModel = $derived(catalog.find(m => m.id === chatUi.status?.modelId) ?? catalog[0] ?? null);
  const activeVariantName = $derived.by(() => {
    const hit = selectedModel?.variants.find(v => paramsMatch(v.params, currentParams));
    return hit?.displayName ?? selectedModel?.variants.find(v => v.isDefault)?.displayName ?? '';
  });
  const showVariantSelect = $derived(
    !!selectedModel && selectedModel.variants.length > 0 && selectedModel.parameters.length === 0,
  );
  const modeLabel = $derived(chatUi.mode === 'plan' ? t().chat.modePlan : t().chat.modeAgent);
  const lastAssistant = $derived([...chatUi.turns].reverse().find(t => t.role === 'assistant') ?? null);
  const stalling = $derived(chatUi.streaming && quietSec >= 45);
</script>

<svelte:window onpointerdown={onWindowPointer} />

<aside class="chat-panel" bind:this={panelEl} aria-label={t().chat.title}>
  <header class="chat-header">
    <strong>{t().chat.title}</strong>
    {#if loggedIn && hasProject && !expired}
      <div class="chat-header-actions" bind:this={historyRoot}>
        <button
          type="button"
          class="chat-icon-btn"
          class:active={historyOpen}
          onclick={() => { historyOpen = !historyOpen; }}
          title={t().chat.chatHistory}
          aria-label={t().chat.chatHistory}
        >
          <svg width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden="true">
            <circle cx="8" cy="8" r="6" stroke="currentColor" stroke-width="1.3"/>
            <path d="M8 4.5V8l2.5 1.5" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round"/>
          </svg>
        </button>
        <button
          type="button"
          class="chat-icon-btn"
          onclick={() => void newSession()}
          title={t().chat.newChat}
          aria-label={t().chat.newChat}
        >+</button>
        {#if historyOpen}
          <div class="chat-history" role="listbox">
            {#if chatUi.sessions.all.length === 0}
              <p class="chat-history-empty">{t().chat.historyEmpty}</p>
            {:else}
              {#each chatUi.sessions.all as session (session.id)}
                <div class="chat-history-row" class:active={session.id === chatUi.sessions.activeId}>
                  <button
                    type="button"
                    class="chat-history-pick"
                    onclick={() => void switchSession(session.id)}
                  >{sessionTitle(session.title)}</button>
                  <button
                    type="button"
                    class="chat-history-delete"
                    onclick={() => void deleteSession(session.id)}
                    title={t().chat.deleteChat}
                    aria-label={t().chat.deleteChat}
                  >×</button>
                </div>
              {/each}
            {/if}
          </div>
        {/if}
      </div>
    {/if}
  </header>

  {#if !loggedIn}
    <div class="chat-empty">
      <h3>{t().chat.signInTitle}</h3>
      <p>{t().chat.signInBody}</p>
      <button class="chat-primary" onclick={() => void signIn()} disabled={loggingIn}>{t().chat.signIn}</button>
      <button class="chat-link" onclick={onOpenSettings}>{t().chat.openSettings}</button>
      {#if chatUi.lastError}<p class="chat-error">{chatUi.lastError}</p>{/if}
    </div>
  {:else if expired}
    <div class="chat-empty">
      <h3>{t().chat.expired}</h3>
      <button class="chat-primary" onclick={() => void signIn()} disabled={loggingIn}>{t().chat.signIn}</button>
      <button class="chat-link" onclick={onOpenSettings}>{t().chat.openSettings}</button>
    </div>
  {:else if !hasProject}
    <div class="chat-empty">
      <h3>{t().chat.noProjectTitle}</h3>
      <p>{t().chat.noProjectBody}</p>
      {#if chatUi.status?.email}<p class="chat-meta">{t().chat.signedInAs(chatUi.status.email)}</p>{/if}
    </div>
  {:else}
    {#key chatUi.sessions.activeId}
    <div class="chat-thread" bind:this={threadEl} onscroll={onThreadScroll}>
      {#if chatUi.turns.length === 0 && queued.length === 0}
        <p class="chat-empty-hint">{t().chat.emptyHint}</p>
      {/if}
      <ChatTranscript
        turns={chatUi.turns}
        streaming={chatUi.streaming}
        {elapsedSec}
        lastAssistantId={lastAssistant?.id ?? null}
        queued={queued.map(item => ({ id: item.id, label: item.label }))}
        onUnqueue={unqueue}
      />
      {#if stalling}<p class="chat-stall">{t().chat.stallHint}</p>{/if}
      {#if chatUi.lastError}<p class="chat-error">{chatUi.lastError}</p>{/if}
    </div>
    {/key}

    <div class="chat-composer">
      {#if mentionQuery !== null}
        <ul class="chat-mentions" role="listbox">
          {#if mentionHits.length === 0}
            <li class="chat-mentions-empty">{t().chat.mentionEmpty}</li>
          {:else}
            {#each mentionHits as hit, i (hit.file)}
              <li>
                <button
                  type="button"
                  class:active={i === mentionIndex}
                  onclick={() => pickMention(hit)}
                >{hit.label}</button>
              </li>
            {/each}
          {/if}
        </ul>
      {/if}
      {#if chatUi.connection.startsWith('reconnecting')}
        <p class="chat-connection">{t().chat.connectionReconnecting(Number(chatUi.connection.split(':')[1] ?? '1'))}</p>
      {/if}
      {#if chatUi.question}
        <div class="chat-question">
          <p class="chat-question-title">{t().chat.questionTitle}</p>
          <p>{chatUi.question.text}</p>
          {#if chatUi.question.options.length > 0}
            <div class="chat-question-options">
              {#each chatUi.question.options as option (option)}
                <button type="button" onclick={() => void answerQuestion(option)}>{option}</button>
              {/each}
            </div>
          {/if}
          <div class="chat-question-free">
            <input bind:value={answerDraft} placeholder={t().chat.questionPlaceholder} onkeydown={(e) => { if (e.key === 'Enter') void answerQuestion(answerDraft); }} />
            <button type="button" onclick={() => void answerQuestion(answerDraft)}>{t().chat.questionSend}</button>
          </div>
        </div>
      {/if}
      <div class="chat-composer-box">
        {#if chatUi.pendingAnchors.length || chatUi.pendingFiles.length || chatUi.pendingAttachments.length}
          <ul class="chat-chips">
            {#each chatUi.pendingAttachments as chip, i (chip.path)}
              <li>
                <span title={chip.path}>{chip.name}</span>
                <button type="button" onclick={() => removeAttachment(i)} aria-label={t().chat.removeChip}>×</button>
              </li>
            {/each}
            {#each chatUi.pendingFiles as chip, i (chip.file)}
              <li>
                <span title={chip.file}>@{chip.label}</span>
                <button type="button" onclick={() => removeFileChip(i)} aria-label={t().chat.removeChip}>×</button>
              </li>
            {/each}
            {#each chatUi.pendingAnchors as chip, i (i)}
              <li>
                <span title={chip.selectionText}>{chipPreview(chip.selectionText)}</span>
                <button type="button" onclick={() => removeChip(i)} aria-label={t().chat.removeChip}>×</button>
              </li>
            {/each}
          </ul>
        {/if}
        <textarea
          bind:this={composerEl}
          bind:value={chatUi.draft}
          class="chat-input"
          placeholder={chatUi.streaming ? t().chat.composerPlaceholderBusy : t().chat.composerPlaceholder}
          rows="1"
          oninput={syncComposerHeight}
          onkeydown={onComposerKey}
        ></textarea>
        <div class="chat-composer-bar">
          <div class="chat-bar-left">
            <button
              type="button"
              class="chat-tool-btn"
              onclick={() => void attachFiles()}
              title={t().chat.attachFiles}
              aria-label={t().chat.attachFiles}
            >
              <svg width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden="true">
                <path d="M8 3.25v9.5M3.25 8h9.5" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/>
              </svg>
            </button>
            <div class="chat-menu" bind:this={menuRoot}>
              <button
                type="button"
                class="chat-menu-toggle"
                class:open={menuOpen}
                aria-expanded={menuOpen}
                aria-haspopup="menu"
                onclick={() => {
                  menuOpen = !menuOpen;
                  if (menuOpen) {
                    void refreshStatus().then(() => refreshModels());
                  }
                }}
              >
                <span class="chat-menu-mode">{modeLabel}</span>
                {#if selectedModel}
                  <span class="chat-menu-sep" aria-hidden="true">·</span>
                  <span class="chat-menu-model">{selectedModel.displayName}</span>
                {/if}
                <svg class="chat-menu-chevron" width="11" height="11" viewBox="0 0 12 12" fill="none" aria-hidden="true">
                  <path d="M3 4.5 6 7.5 9 4.5" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"/>
                </svg>
              </button>
              {#if menuOpen}
                <div class="chat-menu-panel" role="menu">
                  <label class="chat-menu-field">
                    <span>{t().chat.modeLabel}</span>
                    <select bind:value={chatUi.mode}>
                      <option value="agent">{t().chat.modeAgent}</option>
                      <option value="plan">{t().chat.modePlan}</option>
                    </select>
                  </label>
                  <label class="chat-menu-field">
                    <span>{t().chat.cursorModel}</span>
                    <select value={chatUi.status?.modelId} onchange={e => void onModelChange(e)}>
                      {#each catalog as m (m.id)}
                        <option value={m.id}>{m.displayName}</option>
                      {/each}
                    </select>
                  </label>
                  {#if showVariantSelect && selectedModel}
                    <label class="chat-menu-field">
                      <span>{t().chat.cursorVariant}</span>
                      <select value={activeVariantName} onchange={e => void onVariantChange(e)}>
                        {#each selectedModel.variants as v (v.displayName)}
                          <option value={v.displayName}>{v.displayName}</option>
                        {/each}
                      </select>
                    </label>
                  {/if}
                  {#if selectedModel}
                    {#each selectedModel.parameters as p (p.id)}
                      {#if p.values.length > 0}
                        <label class="chat-menu-field">
                          <span>
                            {#if isFastParam(p)}{t().chat.fastLabel}
                            {:else if isThinkingParam(p)}{t().chat.cursorThinking}
                            {:else}{p.displayName}{/if}
                          </span>
                          <select
                            value={paramValue(currentParams, p.id, p.values[0].value)}
                            onchange={e => void onParamChange(p.id, e)}
                          >
                            {#each p.values as v (v.value)}
                              <option value={v.value}>{v.displayName}</option>
                            {/each}
                          </select>
                        </label>
                      {/if}
                    {/each}
                  {/if}
                  {#if chatUi.usageLine}
                    <p class="chat-menu-usage">{t().chat.contextUsed(chatUi.usageLine)}</p>
                  {/if}
                </div>
              {/if}
            </div>
          </div>
          <div class="chat-bar-right">
            {#if chatUi.streaming}
              {#if canSend}
                <button type="button" class="chat-queue-btn" onclick={() => void send()}>{t().chat.queueSend}</button>
              {/if}
              <button
                type="button"
                class="chat-send-btn stop"
                onclick={() => void cancel()}
                title={t().chat.cancel}
                aria-label={t().chat.cancel}
              >
                <svg width="11" height="11" viewBox="0 0 12 12" fill="none" aria-hidden="true">
                  <rect x="2" y="2" width="8" height="8" rx="1.5" fill="currentColor"/>
                </svg>
              </button>
            {:else}
              <button
                type="button"
                class="chat-tool-btn"
                title={t().chat.contextSummarize}
                aria-label={t().chat.contextSummarize}
                onclick={() => void summarize()}
              >
                <svg width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden="true">
                  <path d="M3 4.5h10M3 8h10M3 11.5h6" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/>
                  <path d="M11.2 10.2 13.5 12.5 11.2 14.8" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"/>
                </svg>
              </button>
              <button
                type="button"
                class="chat-send-btn"
                onclick={() => void send()}
                disabled={!canSend}
                title={t().chat.send}
                aria-label={t().chat.send}
              >
                <svg width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden="true">
                  <path d="M8 12.5V3.5M4.25 7.25 8 3.5l3.75 3.75" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/>
                </svg>
              </button>
            {/if}
          </div>
        </div>
      </div>
    </div>
    {#if chatUi.sessions.open.length > 0}
      <nav class="chat-tabs" aria-label={t().chat.chatHistory}>
        {#each chatUi.sessions.open as session (session.id)}
          <div class="chat-tab" class:active={session.id === chatUi.sessions.activeId}>
            <button
              type="button"
              class="chat-tab-label"
              onclick={() => void switchSession(session.id)}
              title={sessionTitle(session.title)}
            >{sessionTitle(session.title)}</button>
            {#if chatUi.sessions.open.length > 1}
              <button
                type="button"
                class="chat-tab-close"
                title={t().chat.closeTab}
                aria-label={t().chat.closeTab}
                onclick={() => void closeTab(session.id)}
              >×</button>
            {/if}
          </div>
        {/each}
      </nav>
    {/if}
  {/if}
</aside>

<style>
  .chat-panel {
    display: flex;
    flex-direction: column;
    height: 100%;
    min-height: 0;
    contain: layout paint;
    background: #fafafa;
    color: #1a1a1a;
    font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
    font-size: 13px;
  }
  .chat-header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    padding: 10px 12px;
    border-bottom: 1px solid #f0f0f0;
    flex-shrink: 0;
    position: relative;
  }
  .chat-header strong { font-size: 13px; }
  .chat-header-actions {
    position: relative;
    display: flex;
    gap: 2px;
  }
  .chat-icon-btn {
    width: 28px;
    height: 28px;
    border: none;
    background: transparent;
    border-radius: 6px;
    cursor: pointer;
    color: #444;
    font-size: 15px;
    line-height: 1;
    display: inline-flex;
    align-items: center;
    justify-content: center;
  }
  .chat-icon-btn:hover, .chat-icon-btn.active { background: #ececec; }
  .chat-history {
    position: absolute;
    top: calc(100% + 4px);
    right: 0;
    width: 240px;
    max-height: 280px;
    overflow: auto;
    background: #fff;
    border: 1px solid #e6e6e6;
    border-radius: 8px;
    box-shadow: 0 8px 24px rgba(0,0,0,.08);
    z-index: 20;
    padding: 4px;
  }
  .chat-history-empty { margin: 8px 10px; color: #888; font-size: 12px; }
  .chat-history-row {
    display: flex;
    align-items: center;
    gap: 2px;
    border-radius: 6px;
  }
  .chat-history-row.active { background: var(--accent-soft); }
  .chat-history-pick {
    flex: 1;
    text-align: left;
    border: none;
    background: transparent;
    padding: 7px 8px;
    cursor: pointer;
    font-size: 12px;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .chat-history-delete {
    width: 22px;
    height: 22px;
    border: none;
    background: transparent;
    color: #888;
    cursor: pointer;
    border-radius: 4px;
    flex-shrink: 0;
  }
  .chat-history-delete:hover { background: #f3f3f3; color: #111; }
  .chat-tabs {
    display: flex;
    gap: 2px;
    padding: 4px 8px 6px;
    border-top: 1px solid #f0f0f0;
    overflow-x: auto;
    flex-shrink: 0;
    background: #f6f6f6;
  }
  .chat-tab {
    display: flex;
    align-items: center;
    gap: 2px;
    max-width: 140px;
    padding: 2px 4px 2px 6px;
    border: 1px solid transparent;
    background: transparent;
    border-radius: 6px;
    font-size: 11px;
    color: #555;
    flex-shrink: 0;
  }
  .chat-tab:hover { background: #ececec; }
  .chat-tab.active {
    background: #fff;
    border-color: #e0e0e0;
    color: #111;
  }
  .chat-tab-label {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    border: none;
    background: transparent;
    padding: 2px 0;
    font: inherit;
    color: inherit;
    cursor: pointer;
    min-width: 0;
  }
  .chat-tab-close {
    font-size: 13px;
    color: #999;
    line-height: 1;
    padding: 0 4px;
    border: none;
    background: transparent;
    cursor: pointer;
    flex-shrink: 0;
  }
  .chat-tab-close:hover { color: #111; }
  .chat-empty, .chat-thread { flex: 1; min-height: 0; overflow: auto; padding: 16px 14px; }
  .chat-empty h3 { font-size: 15px; margin: 0 0 8px; }
  .chat-empty p, .chat-meta { color: #666; line-height: 1.45; margin: 0 0 12px; }
  .chat-thread { display: flex; flex-direction: column; gap: 12px; }
  .chat-empty-hint { color: #888; line-height: 1.45; margin: 0; font-size: 13px; }
  .chat-stall { color: #9a6700; font-size: 12px; margin: 0; }
  .chat-error { color: #b42318; font-size: 12px; }
  .chat-composer {
    position: relative;
    padding: 6px 10px 10px;
    background: transparent;
    flex-shrink: 0;
  }
  .chat-composer-box {
    display: flex;
    flex-direction: column;
    background: var(--paper-bg, #fff);
    border: 1px solid var(--paper-border, #e0e1e7);
    border-radius: 14px;
    box-shadow: 0 1px 3px rgba(0, 0, 0, 0.04);
    transition: border-color 0.15s ease, box-shadow 0.15s ease;
  }
  .chat-composer-box:focus-within {
    border-color: var(--accent, #c2410c);
    box-shadow: 0 0 0 3px var(--accent-ring, rgba(194, 65, 12, 0.16));
  }
  .chat-chips {
    list-style: none;
    margin: 0;
    padding: 8px 10px 0;
    display: flex;
    flex-wrap: wrap;
    gap: 5px;
  }
  .chat-chips li {
    display: inline-flex;
    align-items: center;
    gap: 4px;
    max-width: 100%;
    background: var(--accent-soft);
    border: 1px solid var(--accent-border);
    border-radius: 7px;
    padding: 2px 6px 2px 8px;
    font-size: 11.5px;
    line-height: 1.4;
  }
  .chat-chips span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .chat-chips button { border: none; background: none; cursor: pointer; color: #666; line-height: 1; padding: 0 1px; }
  .chat-chips button:hover { color: var(--ink-primary, #18181b); }
  .chat-mentions {
    position: absolute;
    left: 10px;
    right: 10px;
    bottom: calc(100% - 2px);
    list-style: none;
    margin: 0;
    padding: 4px;
    max-height: 160px;
    overflow: auto;
    border: 1px solid var(--paper-border, #e5e5e5);
    border-radius: 10px;
    background: var(--paper-bg, #fff);
    box-shadow: 0 8px 24px rgba(0, 0, 0, 0.1);
    z-index: 25;
  }
  .chat-mentions-empty { color: #888; font-size: 12px; padding: 6px 8px; }
  .chat-mentions button {
    display: block;
    width: 100%;
    text-align: left;
    border: none;
    background: none;
    padding: 5px 8px;
    border-radius: 6px;
    font: inherit;
    font-size: 12px;
    cursor: pointer;
  }
  .chat-mentions button.active,
  .chat-mentions button:hover { background: var(--accent-soft); }
  .chat-input {
    display: block;
    width: 100%;
    min-height: 36px;
    resize: none;
    border: none;
    outline: none;
    background: transparent;
    padding: 9px 12px 4px;
    font: inherit;
    font-size: 13px;
    line-height: 1.45;
    color: var(--ink-primary, #18181b);
    overflow-y: hidden;
  }
  .chat-input::placeholder {
    color: var(--ink-muted, #8e8e98);
  }
  .chat-composer-bar {
    display: flex;
    justify-content: space-between;
    align-items: center;
    padding: 4px 8px 7px;
    gap: 6px;
    cursor: default;
  }
  .chat-bar-left,
  .chat-bar-right {
    display: flex;
    align-items: center;
    gap: 4px;
    min-width: 0;
  }
  .chat-bar-left {
    flex: 1;
  }
  .chat-tool-btn {
    border: none;
    background: transparent;
    border-radius: 7px;
    width: 26px;
    min-width: 26px;
    height: 26px;
    padding: 0;
    flex-shrink: 0;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    color: var(--ink-secondary, #52525b);
    cursor: pointer;
    transition: background 0.12s ease, color 0.12s ease;
  }
  .chat-tool-btn:hover {
    background: var(--wash, #f1f2f5);
    color: var(--ink-primary, #18181b);
  }
  .chat-menu {
    position: relative;
    min-width: 0;
  }
  .chat-menu-toggle {
    display: inline-flex;
    align-items: center;
    gap: 4px;
    max-width: 100%;
    height: 26px;
    border: none;
    background: transparent;
    border-radius: 7px;
    padding: 0 7px;
    font: inherit;
    font-size: 12px;
    color: var(--ink-secondary, #52525b);
    cursor: pointer;
    transition: background 0.12s ease, color 0.12s ease;
  }
  .chat-menu-toggle:hover,
  .chat-menu-toggle.open {
    background: var(--wash, #f1f2f5);
    color: var(--ink-primary, #18181b);
  }
  .chat-menu-mode {
    font-weight: 500;
    flex-shrink: 0;
  }
  .chat-menu-sep {
    color: var(--ink-muted, #9ca3af);
    flex-shrink: 0;
  }
  .chat-menu-model {
    color: var(--ink-muted, #71717a);
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    min-width: 0;
  }
  .chat-menu-chevron {
    flex-shrink: 0;
    opacity: 0.7;
  }
  .chat-menu-panel {
    position: absolute;
    left: 0;
    bottom: calc(100% + 8px);
    width: 240px;
    max-height: 240px;
    overflow-y: auto;
    padding: 10px;
    background: var(--paper-bg, #fff);
    border: 1px solid var(--paper-border, #e5e5e5);
    border-radius: 10px;
    box-shadow: 0 8px 24px rgba(0, 0, 0, 0.1);
    display: flex;
    flex-direction: column;
    gap: 8px;
    z-index: 25;
  }
  .chat-menu-field { display: flex; flex-direction: column; gap: 4px; font-size: 11px; color: #666; }
  .chat-menu-field select {
    font: inherit;
    font-size: 12px;
    color: #1a1a1a;
    border: 1px solid #e5e5e5;
    border-radius: 6px;
    padding: 4px 6px;
    background: #fff;
  }
  .chat-menu-usage {
    margin: 2px 0 0;
    font-size: 11px;
    color: var(--ink-muted, #71717a);
  }
  .chat-queue-btn {
    border: 1px solid var(--accent-border);
    background: var(--accent-soft);
    color: var(--accent);
    border-radius: 999px;
    padding: 0 10px;
    height: 26px;
    font: inherit;
    font-size: 11.5px;
    font-weight: 500;
    cursor: pointer;
    white-space: nowrap;
  }
  .chat-queue-btn:hover {
    border-color: var(--accent);
  }
  .chat-send-btn {
    width: 28px;
    min-width: 28px;
    height: 28px;
    border: none;
    border-radius: 999px;
    background: var(--accent);
    color: #fff;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    padding: 0;
    flex-shrink: 0;
    cursor: pointer;
    transition: background 0.12s ease, transform 0.1s ease;
  }
  .chat-send-btn:hover:not(:disabled) {
    background: var(--accent-hover, #9a3412);
  }
  .chat-send-btn:disabled {
    background: var(--wash, #eceef2);
    color: #a1a1aa;
    cursor: default;
  }
  .chat-send-btn.stop {
    background: var(--ink-primary, #18181b);
    color: #fff;
  }
  .chat-send-btn.stop:hover {
    background: #3f3f46;
  }
  .chat-question {
    margin: 0 0 8px;
    padding: 8px 10px;
    border: 1px solid var(--accent-border);
    border-radius: 10px;
    background: var(--accent-soft);
    font-size: 13px;
  }
  .chat-question-title { margin: 0 0 4px; font-size: 11px; font-weight: 700; color: var(--accent); }
  .chat-question p { margin: 0 0 8px; }
  .chat-question-options, .chat-question-free { display: flex; flex-wrap: wrap; gap: 6px; }
  .chat-question-free input { flex: 1; min-width: 8rem; font: inherit; padding: 4px 8px; border: 1px solid var(--paper-border); border-radius: 6px; }
  .chat-connection { margin: 0 0 6px; font-size: 12px; color: var(--warn, #b45309); }
  .chat-primary {
    border: none;
    background: var(--accent);
    color: #fff;
    border-radius: 8px;
    padding: 7px 14px;
    font: inherit;
    font-weight: 500;
    cursor: pointer;
  }
  .chat-primary:disabled { opacity: 0.45; cursor: default; }
  .chat-link {
    display: block;
    margin-top: 10px;
    border: none;
    background: none;
    color: var(--accent);
    cursor: pointer;
    font: inherit;
    padding: 0;
  }
</style>
