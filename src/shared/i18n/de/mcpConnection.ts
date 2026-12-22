import type { McpConnectionMessages } from '../en/mcpConnection';

/** Einheitlicher MCP-Verbindungsdialog — Antigravity, Claude Desktop, Claude Code, Cursor & JSON. */
export const mcpConnection: McpConnectionMessages = {
  title: 'KI / MCP verbinden',
  intro: 'Penwright bringt einen eigenen MCP-Server (65 Werkzeuge) mit. Verbinde ihn mit dem KI-Host, in dem du arbeitest.',
  probing: 'MCP-Hosts werden geprüft…',

  antigravity: {
    label: 'Antigravity',
    desc: 'Als lokales Plugin unter ~/.gemini/config/plugins/penwright/ installieren, damit Antigravity alle 65 Penwright-Tools automatisch sieht.',
  },
  claudeDesktop: {
    label: 'Claude Desktop',
    desc: 'Penwright in die MCP-Konfiguration von Claude Desktop eintragen, damit Claude direkt an deinem Projekt arbeiten kann.',
  },
  claude: {
    label: 'Claude Code',
    desc: 'Direkt bei Claude Code im User-Scope registrieren (global, in ~/.claude.json).',
  },
  cursor: {
    label: 'Cursor',
    desc: 'In ~/.cursor/mcp.json eintragen, damit die Penwright-Tools in jedem Cursor-Workspace verfügbar sind.',
  },
  generic: {
    label: 'Anderer MCP-Host (Codex, …)',
    copyJson: 'MCP-JSON kopieren',
    copied: 'Kopiert!',
  },

  recommended: 'Empfohlen',
  current: 'Verbunden',
  connect: 'Verbinden',
  reconnect: 'Aktualisieren',
  connecting: 'Wird verbunden…',
  close: 'Schließen',
  freeForEveryone:
    'Der MCP-Server ist für alle freigeschaltet — alle 65 Tools, ohne Schlüssel, ohne Zeitlimit.',

  done: {
    antigravityTitle: 'Mit Antigravity verbunden',
    antigravityBody: 'Penwright ist als lokales Antigravity-Plugin installiert. Lade die Plugins in Antigravity neu, falls die Tools noch nicht erscheinen.',
    claudeDesktopTitle: 'Mit Claude Desktop verbunden',
    claudeDesktopBody: 'Penwright wurde in Claude Desktop eingetragen. Starte Claude Desktop einmal neu, damit die Tools sichtbar sind.',
    cursorTitle: 'Mit Cursor verbunden',
    cursorBody: 'Penwright steht in ~/.cursor/mcp.json. Lade das Cursor-Fenster neu, falls die Tools noch nicht erscheinen.',
    claudeTitle: 'Mit Claude Code verbunden',
    claudeBody: 'Penwright ist bei Claude Code (User-Scope) registriert.',
    viaCli: 'Über die claude-CLI registriert.',
    viaFile: 'Eintrag direkt in die Konfigurationsdatei geschrieben.',
  },

  error: {
    generic: 'Verbindung konnte nicht übernommen werden:',
  },

  details: 'Konfigurationspfade & JSON',
  antigravityConfigLabel: 'Antigravity-Plugin:',
  claudeDesktopConfigLabel: 'Claude-Desktop-Konfiguration:',
  cursorConfigLabel: 'Cursor-Konfiguration:',
  claudeConfigLabel: 'Claude-Code-Konfiguration:',
};
