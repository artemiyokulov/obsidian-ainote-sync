# AINOTE Sync

An Obsidian plugin that synchronizes notes from the AINOTE desktop app into your vault via the local OpenModel API.

> [Русская версия / Russian version](README.ru.md)

## Features

- **Automatic synchronization** every N minutes (default: 15)
- **One-way import** from AINOTE to Obsidian (read-only, safe for your AINOTE notes)
- **Incremental updates** — only new and modified notes are imported
- **Conflict protection** — if you've edited a note in Obsidian, updates from AINOTE are written to a separate sibling file
- **Folder hierarchy** — AINOTE folder structure is reproduced in Obsidian
- **Full content**:
  - Note summary (the "Note" section)
  - Audio transcriptions (the "Transcription" section)
  - Handwritten text recognition (the "Handwriting" section)
- **Status bar indicator** showing last sync time
- **Quick sync command** via command palette and ribbon button

## Requirements

- **Obsidian** 0.15.0 or newer
- **AINOTE Desktop** running with OpenModel API enabled
- **Desktop only** — this plugin does not work on mobile devices

The plugin connects to AINOTE's local API (\`127.0.0.1:46588\` by default). It does **not** make any external network requests.

## Installation

### Manual Installation

1. Download the latest release from the [Releases page](https://github.com/artemiyokulov/obsidian-ainote-sync/releases)
2. Extract \`main.js\`, \`manifest.json\`, and \`styles.css\` to \`<your-vault>/.obsidian/plugins/ainote-sync/\`
3. Restart Obsidian or reload plugins
4. Enable the plugin in Settings → Community plugins

### BRAT (Beta Reviewers Auto-update Tool)

1. Install [BRAT](https://github.com/TfTHacker/obsidian42-brat)
2. Add this repository: \`artemiyokulov/obsidian-ainote-sync\`
3. Enable the plugin in Settings → Community plugins

### From Source

\`\`\`bash
git clone https://github.com/artemiyokulov/obsidian-ainote-sync.git
cd obsidian-ainote-sync
npm install
npm run build
# Copy main.js, manifest.json, styles.css to your vault's plugins folder
\`\`\`

## Configuration

After installation, open **Settings → AINOTE Sync**:

### Basic Settings

- **Target folder** — where to import notes (default: \`Inbox/AINOTE\`)
- **API host** — local API IP address (usually \`127.0.0.1\`)
- **API port** — API port (default: \`46588\`, auto-detected from AINOTE config)

### Auto-sync

- **Enable auto-sync** — automatically check for new notes
- **Sync interval** — how often to check (minutes)
- **Sync on startup** — run import when Obsidian loads
- **Call /open-model/sync** — request AINOTE to sync with cloud before importing

### Filters

- **Include folders** — import only from these AINOTE folders (empty = all)
- **Exclude folders** — do not import from these AINOTE folders

### Content

- **Overwrite local edits** — if disabled, AINOTE updates are written to a separate \`(AINOTE update).md\` file
- **Include transcriptions** — import audio transcriptions
- **Include handwriting** — import recognized handwritten text
- **Date format** — date prefix format for filenames (default: \`YYYYMMDD\`)

## Usage

### Manual Sync

1. Click the AINOTE icon in the left ribbon
2. Or open the command palette (Ctrl/Cmd+P) and select **"Sync AINOTE now"**

### Full Resync

If something goes wrong, run **"Full AINOTE resync"** via the command palette. This clears the sync state and re-checks all notes. Notes previously marked as existing will be imported.

### Status Bar

The bottom-right corner displays the last sync time. Hover for details.

## How Sync Works

### State Management

The plugin maintains a sync state in \`data.json\` that tracks:

- **Baseline timestamp** — when the last full resync was performed
- **Existing notes** — AINOTE notes that existed before the baseline (not imported)
- **Exported notes** — notes that have been imported, with metadata:
  - Obsidian file path
  - AINOTE note title
  - AINOTE update timestamp
  - File modification time and content hash
  - Export timestamp (in local timezone)
  - Previous note IDs (for tracking note ID changes)
  - Sibling file paths (for conflict tracking)

### Conflict Handling (Sibling Files)

When you edit an imported note in Obsidian, the plugin detects the change (by comparing file hash and modification time). If AINOTE has an update for that note:

1. The original file is **not overwritten**
2. A new sibling file is created: \`Original Title (AINOTE update).md\`
3. The sync state records both files
4. Future updates continue to the sibling file

This protects your edits while keeping AINOTE updates accessible.

### Full Resync Semantics

Running "Full AINOTE resync":

1. Clears the baseline timestamp
2. Clears the "existing notes" set
3. **Preserves** the exported notes mapping
4. Re-scans all AINOTE notes
5. Notes previously marked as existing will now be imported
6. Notes already exported are updated if changed

## Privacy & Security

- **All data stays local** — the plugin only connects to \`127.0.0.1\` (your computer)
- **No external network requests** — no data is sent to any third party
- **Read-only access** — the plugin only reads from AINOTE, it never modifies your AINOTE notes
- **No telemetry** — no usage data is collected

## Troubleshooting

### "AINOTE unavailable" error

1. Make sure AINOTE Desktop is running
2. Check that OpenModel API is enabled in AINOTE settings
3. Verify the API port in plugin settings (use "Auto-detect port" button)
4. Test connection with the "Check connection" button

### Notes not syncing

1. Check the status bar for error messages
2. Try "Full AINOTE resync" from the command palette
3. Check the Developer Console (Ctrl+Shift+I) for detailed error logs
4. Verify folder filters in settings

### Duplicate notes

If you see duplicates after a resync, check:

1. The sync state was properly preserved
2. No manual file renames broke the path tracking
3. Consider cleaning up and running a fresh full resync

## Differences from Python Bridge

If you previously used the cloud Python bridge (\`ainote_to_obsidian.py\`):

1. **Stop the old bridge** before enabling the plugin to avoid conflicts
2. The plugin uses the same sync logic and is compatible with already-imported notes
3. The sync state file (\`state.json\`) is stored in the plugin's \`data.json\`, not separately
4. The plugin does **not** call \`/open-model/sync\` by default (this is an option in settings)

## Development

\`\`\`bash
npm install          # Install dependencies
npm run dev          # Development mode with auto-rebuild
npm run build        # Production build
npm test             # Run tests
\`\`\`

### Project Structure

- \`src/main.ts\` — plugin entry point
- \`src/api.ts\` — AINOTE API client
- \`src/sync.ts\` — sync orchestration
- \`src/state.ts\` — state management
- \`src/markdown.ts\` — markdown conversion
- \`src/utils.ts\` — utility functions
- \`src/settings.ts\` — settings UI
- \`src/__tests__/\` — unit and integration tests

## Contributing

Contributions are welcome! Please see [CONTRIBUTING.md](CONTRIBUTING.md) for guidelines.

## Code of Conduct

This project follows the [Contributor Covenant](CODE_OF_CONDUCT.md). Please be respectful and inclusive.

## Security

For security issues, please see [SECURITY.md](SECURITY.md).

## Changelog

See [CHANGELOG.md](CHANGELOG.md) for version history.

## License

MIT License - see [LICENSE](LICENSE) for details.

Copyright (c) 2026 Artemiy Okulov

## Disclaimer

This is an **unofficial** plugin and is **not affiliated** with AINOTE. Use at your own risk.

## Questions & Issues

Please open an issue on [GitHub](https://github.com/artemiyokulov/obsidian-ainote-sync/issues).

---

Made with ❤️ for the Obsidian and AINOTE communities.
