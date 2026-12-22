<script lang="ts">
  /**
   * Settings — interface language and (when a project is open) document
   * language / bibliography / preview.
   *
   * Typography, layout and design live in the Design sidebar tab.
   */

  import { onMount } from 'svelte';
  import type { DocumentSettings } from '../lib/messages';
  import { t, i18nState, setLocale } from '@shared/i18n/store.svelte';

  let {
    settings,
    onSave,
    onClose,
    previewMode = 'auto',
    onPreviewModeChange,
    hasProject = true,
  }: {
    settings: DocumentSettings;
    onSave: (s: DocumentSettings) => void;
    onClose: () => void;
    previewMode?: 'auto' | 'manual';
    onPreviewModeChange?: (mode: 'auto' | 'manual') => void;
    hasProject?: boolean;
  } = $props();

  function onPreviewModeSelect(e: Event) {
    const v = (e.target as HTMLSelectElement).value === 'manual' ? 'manual' : 'auto';
    onPreviewModeChange?.(v);
  }

  let local: DocumentSettings = $state({
    lang: '',
    bibliographyStyle: '',
  });
  $effect(() => {
    local = { ...settings };
  });

  // Global auto-backup & AI-snapshot retention (same store as ProjectPanel).
  interface BackupConfig {
    intervalSec: number;
    maxCount: number;
    maxAiSnapshots: number;
  }
  let backupConfig = $state<BackupConfig>({ intervalSec: 30, maxCount: 30, maxAiSnapshots: 20 });
  let backupLoaded = $state(false);

  const api = (window as unknown as {
    electronAPI?: { invoke(channel: string, ...args: unknown[]): Promise<unknown> };
  }).electronAPI;

  onMount(() => {
    void api?.invoke('project:getBackupConfig').then((cfg) => {
      if (cfg && typeof cfg === 'object') {
        const c = cfg as Partial<BackupConfig>;
        backupConfig = {
          intervalSec: typeof c.intervalSec === 'number' ? c.intervalSec : 30,
          maxCount: typeof c.maxCount === 'number' ? c.maxCount : 30,
          maxAiSnapshots: typeof c.maxAiSnapshots === 'number' ? c.maxAiSnapshots : 20,
        };
      }
      backupLoaded = true;
    }).catch(() => { backupLoaded = true; });
  });

  function saveBackupConfig() {
    void api?.invoke('project:setBackupConfig', { ...backupConfig });
  }

  // App / interface language. Global (not part of the per-document settings) —
  // applied + persisted immediately via the i18n store.
  const uiLanguages = [
    { value: 'en', label: 'English' },
    { value: 'de', label: 'Deutsch' },
  ];
  function onUiLanguageChange(e: Event) {
    setLocale((e.target as HTMLSelectElement).value);
  }

  const languages = $derived([
    { value: '', label: t().common.default },
    { value: 'de', label: 'Deutsch' },
    { value: 'en', label: 'English' },
    { value: 'fr', label: 'Français' },
    { value: 'es', label: 'Español' },
    { value: 'it', label: 'Italiano' },
    { value: 'pt', label: 'Português' },
    { value: 'nl', label: 'Nederlands' },
    { value: 'pl', label: 'Polski' },
    { value: 'ru', label: 'Russian' },
    { value: 'zh', label: 'Chinese' },
    { value: 'ja', label: 'Japanese' },
    { value: 'ko', label: 'Korean' },
  ]);

  const citationStyles = $derived([
    { value: '', label: `${t().common.default} (Typst)` },
    { value: 'apa', label: 'APA' },
    { value: 'deutsche-gesellschaft-für-psychologie', label: 'DGPs (Psychologie, Deutsch)' },
    { value: 'ieee', label: 'IEEE' },
    { value: 'mla', label: 'MLA' },
    { value: 'chicago-author-date', label: 'Chicago (Author-Date)' },
    { value: 'chicago-notes', label: 'Chicago (Notes)' },
    { value: 'american-physics-society', label: 'APS (Physics)' },
    { value: 'american-chemical-society', label: 'ACS (Chemistry)' },
    { value: 'association-for-computing-machinery', label: 'ACM (Computing)' },
    { value: 'springer-basic-author-date', label: 'Springer (Author-Date)' },
    { value: 'elsevier-harvard', label: 'Elsevier Harvard' },
    { value: 'cell', label: 'Cell' },
    { value: 'nature', label: 'Nature' },
    { value: 'iso-690-author-date', label: 'ISO 690' },
  ]);

  function handleSave() {
    if (hasProject) onSave({ ...local });
    else onClose();
  }

  function handleKeydown(e: KeyboardEvent) {
    if (e.key === 'Escape') onClose();
  }
</script>

<svelte:window onkeydown={handleKeydown} />

<div class="settings-overlay" role="presentation" onclick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
  <div class="settings-modal" role="dialog" tabindex="-1">
    <div class="settings-header">
      <h2>{t().settings.title}</h2>
      <button class="settings-close" onclick={onClose}>&times;</button>
    </div>

    <div class="settings-body">
      <div class="settings-group-label">{t().settings.appGroup}</div>

      <div class="settings-section">
        <h3>{t().settings.interfaceSection}</h3>

        <label class="settings-field">
          <span>{t().settings.interfaceLanguage}</span>
          <select value={i18nState.locale} onchange={onUiLanguageChange}>
            {#each uiLanguages as l (l.value)}
              <option value={l.value}>{l.label}</option>
            {/each}
          </select>
        </label>
        <p class="settings-hint">{t().settings.interfaceLanguageHint}</p>
      </div>

      <div class="settings-section">
        <h3>{t().settings.previewSection}</h3>

        <label class="settings-field">
          <span>{t().settings.previewModeLabel}</span>
          <select value={previewMode} onchange={onPreviewModeSelect}>
            <option value="auto">{t().settings.previewModeAuto}</option>
            <option value="manual">{t().settings.previewModeManual}</option>
          </select>
        </label>
        <p class="settings-hint">{t().settings.previewModeHint}</p>
      </div>

      {#if backupLoaded}
      <div class="settings-section">
        <h3>{t().settings.backupSection}</h3>

        <label class="settings-field">
          <span>{t().backup.intervalLabel}</span>
          <select bind:value={backupConfig.intervalSec} onchange={saveBackupConfig}>
            <option value={10}>{t().backup.intervalEvery10Sec}</option>
            <option value={30}>{t().backup.intervalEvery30Sec}</option>
            <option value={60}>{t().backup.intervalEveryMinute}</option>
            <option value={300}>{t().backup.intervalEvery5Min}</option>
          </select>
        </label>

        <label class="settings-field">
          <span>{t().backup.maxCountLabel}</span>
          <select bind:value={backupConfig.maxCount} onchange={saveBackupConfig}>
            <option value={10}>{t().backup.maxCountOption(10)}</option>
            <option value={30}>{t().backup.maxCountOption(30)}</option>
            <option value={100}>{t().backup.maxCountOption(100)}</option>
            <option value={1000}>{t().backup.maxCountUnlimited}</option>
          </select>
        </label>

        <label class="settings-field">
          <span>{t().backup.maxAiSnapshotsLabel}</span>
          <select bind:value={backupConfig.maxAiSnapshots} onchange={saveBackupConfig}>
            <option value={10}>{t().backup.maxCountOption(10)}</option>
            <option value={20}>{t().backup.maxCountOption(20)}</option>
            <option value={50}>{t().backup.maxCountOption(50)}</option>
          </select>
        </label>
      </div>
      {/if}

      {#if hasProject}
      <div class="settings-group-label settings-group-doc">{t().settings.documentGroup}</div>
      <!-- eslint-disable-next-line svelte/no-at-html-tags -->
      <p class="settings-intro">{@html t().settings.intro}</p>

      <div class="settings-section">
        <h3>{t().settings.languageSection}</h3>

        <label class="settings-field">
          <span>{t().settings.documentLanguage}</span>
          <select bind:value={local.lang}>
            {#each languages as l (l.value)}
              <option value={l.value}>{l.label}</option>
            {/each}
          </select>
        </label>
      </div>

      <div class="settings-section">
        <h3>{t().settings.bibliographySection}</h3>

        <label class="settings-field">
          <span>{t().settings.citationStyle}</span>
          <select bind:value={local.bibliographyStyle}>
            {#each citationStyles as cs (cs.value)}
              <option value={cs.value}>{cs.label}</option>
            {/each}
          </select>
        </label>
      </div>
      {/if}
    </div>

    <div class="settings-footer">
      <button class="settings-btn settings-btn-secondary" onclick={onClose}>
        {t().common.cancel}
      </button>
      <button class="settings-btn settings-btn-primary" onclick={handleSave}>
        {t().common.apply}
      </button>
    </div>
  </div>
</div>

<style>
  .settings-group-label {
    font-size: 10.5px;
    font-weight: 700;
    letter-spacing: 0.06em;
    text-transform: uppercase;
    color: var(--accent, #c2410c);
    margin: 0 0 10px 0;
  }
  .settings-group-doc {
    margin-top: 18px;
    padding-top: 14px;
    border-top: 1px solid #e5e7eb;
  }
  .settings-intro {
    margin: 0 0 16px 0;
    padding: 10px 12px;
    background: #f9fafb;
    border-left: 3px solid var(--accent);
    border-radius: 4px;
    font-size: 12px;
    line-height: 1.5;
    color: #4b5563;
  }
  .settings-intro :global(strong) { color: var(--accent-hover); font-weight: 600; }
  .settings-hint {
    margin: 6px 0 0 0;
    font-size: 11px;
    line-height: 1.4;
    color: #6b7280;
  }
</style>
