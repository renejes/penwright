/** Unified MCP Connection dialog — Antigravity, Claude Desktop, Claude Code, Cursor & generic JSON. */
export const mcpConnection = {
  title: 'Connect AI / MCP',
  intro: 'Penwright ships a standalone MCP server (65 tools). Connect it to whichever AI host you work in.',
  probing: 'Checking MCP hosts…',

  antigravity: {
    label: 'Antigravity',
    desc: 'Install as a local plugin under ~/.gemini/config/plugins/penwright/ so Antigravity sees all 65 Penwright tools automatically.',
  },
  claudeDesktop: {
    label: 'Claude Desktop',
    desc: 'Add Penwright to Claude Desktop’s MCP config so Claude can read, edit, compile and export your project.',
  },
  claude: {
    label: 'Claude Code',
    desc: 'Register with Claude Code at user scope (global, in ~/.claude.json).',
  },
  cursor: {
    label: 'Cursor',
    desc: 'Register in ~/.cursor/mcp.json so Penwright tools are available in every Cursor workspace on this machine.',
  },
  generic: {
    label: 'Other MCP host (Codex, …)',
    copyJson: 'Copy MCP JSON',
    copied: 'Copied!',
  },

  recommended: 'Recommended',
  current: 'Connected',
  connect: 'Connect',
  reconnect: 'Update',
  connecting: 'Connecting…',
  close: 'Close',
  freeForEveryone:
    'The MCP server is unlocked for everyone — all 65 tools, no key, no time limit.',

  done: {
    antigravityTitle: 'Connected to Antigravity',
    antigravityBody: 'Penwright is installed as a local Antigravity plugin. Restart or reload plugins in Antigravity if the tools do not appear yet.',
    claudeDesktopTitle: 'Connected to Claude Desktop',
    claudeDesktopBody: 'Penwright is added to Claude Desktop’s config. Restart Claude Desktop once so the tools appear.',
    cursorTitle: 'Connected to Cursor',
    cursorBody: 'Penwright is registered in ~/.cursor/mcp.json. Reload the Cursor window if the tools do not appear yet.',
    claudeTitle: 'Connected to Claude Code',
    claudeBody: 'Penwright is registered with Claude Code (user scope).',
    viaCli: 'Registered via the claude CLI.',
    viaFile: 'Wrote the entry to the config file directly.',
  },

  error: {
    generic: "Couldn't apply the connection:",
  },

  details: 'Config paths & JSON',
  antigravityConfigLabel: 'Antigravity plugin:',
  claudeDesktopConfigLabel: 'Claude Desktop config:',
  cursorConfigLabel: 'Cursor config:',
  claudeConfigLabel: 'Claude Code config:',
};

export type McpConnectionMessages = typeof mcpConnection;
