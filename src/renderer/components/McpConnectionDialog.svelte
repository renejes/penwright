<script lang="ts">
  /**
   * Unified MCP Connection dialog — register Penwright's standalone MCP server
   * (65 tools) with Antigravity, Claude Desktop, Claude Code, Cursor, or copy
   * the generic stdio JSON snippet for any other MCP host (Codex, …).
   */

  import { onMount } from 'svelte';
  import { t } from '@shared/i18n/store.svelte';

  let { onClose }: { onClose: () => void } = $props();

  type Host = 'antigravity' | 'claude-desktop' | 'claude' | 'cursor';
  type Step = 'loading' | 'choose' | 'connecting' | 'done' | 'error';

  interface ConnectionStatus {
    antigravityRegistered: boolean;
    claudeDesktopRegistered: boolean;
    cursorRegistered: boolean;
    claudeRegistered: boolean;
    antigravityConfigPath: string;
    claudeDesktopConfigPath: string;
    cursorConfigPath: string;
    claudeConfigPath: string;
    genericJson: string;
    supported: boolean;
  }
  interface HostResult {
    registered: boolean;
    method: 'cli' | 'file' | null;
    error: string | null;
  }

  let step = $state<Step>('loading');
  let status = $state<ConnectionStatus | null>(null);
  let lastHost = $state<Host>('antigravity');
  let lastResult = $state<HostResult | null>(null);
  let errorMsg = $state('');
  let copiedJson = $state(false);

  const api = (window as unknown as {
    electronAPI: { invoke(channel: string, ...args: unknown[]): Promise<unknown> };
  }).electronAPI;

  async function refreshStatus(): Promise<void> {
    status = await api.invoke('mcp:getConnectionStatus') as ConnectionStatus;
  }

  onMount(async () => {
    try {
      await refreshStatus();
      step = 'choose';
    } catch (err) {
      errorMsg = String((err as Error).message ?? err);
      step = 'error';
    }
  });

  async function connect(host: Host) {
    step = 'connecting';
    errorMsg = '';
    lastHost = host;
    try {
      const res = await api.invoke('mcp:registerHost', host) as HostResult;
      lastResult = res;
      if (res.registered) {
        await refreshStatus();
        step = 'done';
      } else {
        errorMsg = res.error ?? 'unknown error';
        step = 'error';
      }
    } catch (err) {
      errorMsg = String((err as Error).message ?? err);
      step = 'error';
    }
  }

  async function copyGenericJson() {
    if (!status?.genericJson) return;
    try {
      await api.invoke('crash:copyToClipboard', status.genericJson);
      copiedJson = true;
      setTimeout(() => { copiedJson = false; }, 1800);
    } catch {
      try {
        await navigator.clipboard.writeText(status.genericJson);
        copiedJson = true;
        setTimeout(() => { copiedJson = false; }, 1800);
      } catch { /* ignore */ }
    }
  }

  function backToChoose() {
    step = 'choose';
    errorMsg = '';
  }

  function doneTitle(host: Host): string {
    const d = t().mcpConnection.done;
    if (host === 'antigravity') return d.antigravityTitle;
    if (host === 'claude-desktop') return d.claudeDesktopTitle;
    if (host === 'cursor') return d.cursorTitle;
    return d.claudeTitle;
  }

  function doneBody(host: Host): string {
    const d = t().mcpConnection.done;
    if (host === 'antigravity') return d.antigravityBody;
    if (host === 'claude-desktop') return d.claudeDesktopBody;
    if (host === 'cursor') return d.cursorBody;
    return d.claudeBody;
  }
</script>

<div class="overlay" role="presentation" onclick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
  <div class="modal" role="dialog" aria-modal="true" aria-labelledby="mcp-conn-title" tabindex="-1">
    {#if step === 'loading'}
      <div class="centered-loader big">
        <div class="spinner big"></div>
        <p class="hint">{t().mcpConnection.probing}</p>
      </div>

    {:else if step === 'choose' && status}
      <h2 id="mcp-conn-title">{t().mcpConnection.title}</h2>
      <p>{t().mcpConnection.intro}</p>

      <div class="cards">
        <div class="card">
          <div class="card-head">
            <span class="card-title">{t().mcpConnection.antigravity.label}</span>
            {#if status.antigravityRegistered}
              <span class="tag cur">{t().mcpConnection.current}</span>
            {/if}
          </div>
          <p class="card-desc">{t().mcpConnection.antigravity.desc}</p>
          <button class="btn btn-primary" type="button" onclick={() => connect('antigravity')}>
            {status.antigravityRegistered ? t().mcpConnection.reconnect : t().mcpConnection.connect}
          </button>
        </div>

        <div class="card">
          <div class="card-head">
            <span class="card-title">{t().mcpConnection.claudeDesktop.label}</span>
            {#if status.claudeDesktopRegistered}
              <span class="tag cur">{t().mcpConnection.current}</span>
            {/if}
          </div>
          <p class="card-desc">{t().mcpConnection.claudeDesktop.desc}</p>
          <button class="btn btn-primary" type="button" onclick={() => connect('claude-desktop')}>
            {status.claudeDesktopRegistered ? t().mcpConnection.reconnect : t().mcpConnection.connect}
          </button>
        </div>

        <div class="card">
          <div class="card-head">
            <span class="card-title">{t().mcpConnection.claude.label}</span>
            {#if status.claudeRegistered}
              <span class="tag cur">{t().mcpConnection.current}</span>
            {/if}
          </div>
          <p class="card-desc">{t().mcpConnection.claude.desc}</p>
          <button class="btn btn-primary" type="button" onclick={() => connect('claude')}>
            {status.claudeRegistered ? t().mcpConnection.reconnect : t().mcpConnection.connect}
          </button>
        </div>

        <div class="card">
          <div class="card-head">
            <span class="card-title">{t().mcpConnection.cursor.label}</span>
            {#if status.cursorRegistered}
              <span class="tag cur">{t().mcpConnection.current}</span>
            {/if}
          </div>
          <p class="card-desc">{t().mcpConnection.cursor.desc}</p>
          <button class="btn btn-primary" type="button" onclick={() => connect('cursor')}>
            {status.cursorRegistered ? t().mcpConnection.reconnect : t().mcpConnection.connect}
          </button>
        </div>
      </div>

      <div class="generic-row">
        <span class="generic-label">{t().mcpConnection.generic.label}</span>
        <button class="btn btn-secondary btn-sm" type="button" onclick={copyGenericJson}>
          {copiedJson ? t().mcpConnection.generic.copied : t().mcpConnection.generic.copyJson}
        </button>
      </div>

      <div class="note green">{t().mcpConnection.freeForEveryone}</div>

      <details class="paths">
        <summary>{t().mcpConnection.details}</summary>
        <ul>
          <li>{t().mcpConnection.antigravityConfigLabel} <code>{status.antigravityConfigPath}</code></li>
          <li>{t().mcpConnection.claudeDesktopConfigLabel} <code>{status.claudeDesktopConfigPath}</code></li>
          <li>{t().mcpConnection.claudeConfigLabel} <code>{status.claudeConfigPath}</code></li>
          <li>{t().mcpConnection.cursorConfigLabel} <code>{status.cursorConfigPath}</code></li>
        </ul>
      </details>

      <div class="actions">
        <button class="btn btn-secondary" onclick={onClose}>{t().mcpConnection.close}</button>
      </div>

    {:else if step === 'connecting'}
      <div class="centered-loader big">
        <div class="spinner big"></div>
        <p class="hint">{t().mcpConnection.connecting}</p>
      </div>

    {:else if step === 'done' && lastResult}
      <div class="icon-circle green">
        <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg>
      </div>
      <h2 id="mcp-conn-title">{doneTitle(lastHost)}</h2>
      <p>{doneBody(lastHost)}</p>
      {#if lastHost === 'claude' && lastResult.method}
        <p class="hint">
          {lastResult.method === 'cli' ? t().mcpConnection.done.viaCli : t().mcpConnection.done.viaFile}
        </p>
      {/if}
      <div class="note green">{t().mcpConnection.freeForEveryone}</div>
      <div class="actions">
        <button class="btn btn-secondary" onclick={backToChoose}>{t().mcpConnection.connect}…</button>
        <button class="btn btn-primary" onclick={onClose}>{t().mcpConnection.close}</button>
      </div>

    {:else if step === 'error'}
      <div class="icon-circle amber">
        <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>
      </div>
      <h2 id="mcp-conn-title">{t().mcpConnection.error.generic}</h2>
      <pre class="error">{errorMsg}</pre>
      <div class="actions">
        <button class="btn btn-secondary" onclick={onClose}>{t().mcpConnection.close}</button>
        <button class="btn btn-primary" onclick={backToChoose}>{t().mcpConnection.connect}…</button>
      </div>
    {/if}
  </div>
</div>

<style>
  .overlay {
    position: fixed;
    inset: 0;
    background: rgba(15, 23, 42, 0.55);
    backdrop-filter: blur(2px);
    display: flex;
    align-items: center;
    justify-content: center;
    z-index: 1000;
    padding: 16px;
  }
  .modal {
    background: #fff;
    border-radius: 14px;
    max-width: 580px;
    width: 100%;
    max-height: 88vh;
    overflow: auto;
    padding: 24px 26px 22px;
    box-shadow: 0 24px 60px rgba(15, 23, 42, 0.28);
    text-align: center;
    font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
  }
  .icon-circle {
    width: 54px;
    height: 54px;
    border-radius: 50%;
    margin: 0 auto 14px;
    display: flex;
    align-items: center;
    justify-content: center;
  }
  .icon-circle.green { background: #ecfdf5; color: #059669; }
  .icon-circle.amber { background: #fffbeb; color: #d97706; }
  h2 {
    margin: 0 0 8px;
    font-size: 18px;
    font-weight: 650;
    color: #0f172a;
    letter-spacing: -0.01em;
  }
  p {
    margin: 0 0 12px;
    font-size: 13px;
    line-height: 1.5;
    color: #475569;
  }
  p.hint { font-size: 12px; color: #64748b; }

  .cards {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 10px;
    margin: 14px 0 12px;
    text-align: left;
  }
  .card {
    border: 1px solid #e2e8f0;
    border-radius: 10px;
    padding: 12px 13px;
    display: flex;
    flex-direction: column;
    gap: 8px;
    background: #f8fafc;
  }
  .card-head {
    display: flex;
    align-items: center;
    gap: 6px;
    flex-wrap: wrap;
  }
  .card-title { font-size: 13.5px; font-weight: 600; color: #0f172a; }
  .card-desc { font-size: 11.5px; color: #475569; margin: 0; flex: 1; line-height: 1.42; }
  .tag {
    font-size: 10px;
    font-weight: 600;
    padding: 2px 6px;
    border-radius: 999px;
  }
  .tag.cur { background: #ecfdf5; color: #047857; }

  .generic-row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 10px;
    padding: 8px 12px;
    border: 1px dashed #cbd5e1;
    border-radius: 8px;
    margin-bottom: 12px;
    text-align: left;
  }
  .generic-label {
    font-size: 12px;
    color: #475569;
    font-weight: 500;
  }

  .note {
    font-size: 12px;
    line-height: 1.45;
    padding: 9px 12px;
    border-radius: 8px;
    margin-bottom: 12px;
    text-align: left;
  }
  .note.green { background: #ecfdf5; color: #065f46; border: 1px solid #a7f3d0; }

  .paths {
    text-align: left;
    font-size: 11.5px;
    color: #475569;
    margin: 0 0 14px;
  }
  .paths summary { cursor: pointer; font-weight: 500; color: #334155; }
  .paths ul { margin: 8px 0 0; padding-left: 18px; }
  .paths li { margin-bottom: 4px; word-break: break-all; }
  .paths code {
    font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
    font-size: 10.5px;
    background: #f1f5f9;
    padding: 1px 4px;
    border-radius: 4px;
  }

  .error {
    background: #fef2f2;
    border: 1px solid #fecaca;
    color: #991b1b;
    padding: 10px 12px;
    border-radius: 8px;
    font-size: 11.5px;
    text-align: left;
    white-space: pre-wrap;
    word-break: break-word;
    margin-bottom: 14px;
  }

  .actions {
    display: flex;
    justify-content: center;
    gap: 10px;
  }
  .btn {
    border-radius: 8px;
    padding: 7px 14px;
    font-size: 12.5px;
    font-weight: 550;
    cursor: pointer;
    border: 1px solid transparent;
    transition: background 0.12s, border-color 0.12s;
  }
  .btn-sm { padding: 5px 10px; font-size: 11.5px; }
  .btn-primary { background: var(--accent, #c2410c); color: #fff; }
  .btn-primary:hover { background: var(--accent-hover, #9a3412); }
  .btn-secondary { background: #fff; color: #334155; border-color: #cbd5e1; }
  .btn-secondary:hover { background: #f8fafc; }

  .centered-loader.big {
    padding: 36px 0 24px;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 14px;
  }
  .spinner.big {
    width: 30px;
    height: 30px;
    border: 3px solid #e2e8f0;
    border-top-color: var(--accent, #c2410c);
    border-radius: 50%;
    animation: spin 0.7s linear infinite;
  }
  @keyframes spin { to { transform: rotate(360deg); } }
</style>
