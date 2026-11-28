# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### Added
- Comprehensive English README with detailed documentation
- Russian README (README.ru.md)
- MIT License
- Contributing guidelines (CONTRIBUTING.md)
- Code of Conduct (CODE_OF_CONDUCT.md)
- Security policy (SECURITY.md)
- Issue and PR templates
- CI workflow for automated testing and linting
- .editorconfig for consistent code style
- ESLint configuration

### Changed
- Renamed `isoMsk()` to `isoLocal()` to reflect timezone-neutral implementation
- Updated manifest description to English
- Settings UI now uses local timezone instead of hardcoded Moscow time
- Full resync confirmation modal clarifies that exported mapping is preserved

### Fixed
- `isoLocal(0)` now returns empty string correctly, so `baseline_local` is empty after full resync
- Improved handling of notes previously marked as existing during full resync

## [1.0.0] - 2026-11-28

### Added
- Initial public release
- Automatic synchronization from AINOTE to Obsidian
- One-way import (read-only, safe for AINOTE notes)
- Incremental updates (only new and modified notes)
- Conflict protection with sibling files for local edits
- Folder hierarchy preservation
- Full content import: summaries, transcriptions, handwriting
- Status bar indicator with last sync time
- Ribbon icon and command palette commands
- Configurable sync interval and auto-sync
- Folder include/exclude filters
- Customizable date format for filenames
- Full resync command to clear state and re-import
- State management with version tracking
- Comprehensive test suite
- Release automation via GitHub Actions

### Changed
- Migrated from standalone Python bridge to Obsidian plugin
- State storage moved from `state.json` to plugin `data.json`
- OpenModel API `/sync` endpoint call now optional (disabled by default)

### Technical Details
- Built with TypeScript and esbuild
- Uses Obsidian API 0.15.0+
- Desktop-only plugin (requires local AINOTE API)
- Automated testing with Jest
- Markdown conversion from HTML with Turndown

[Unreleased]: https://github.com/artemiyokulov/obsidian-ainote-sync/compare/v1.0.0...HEAD
[1.0.0]: https://github.com/artemiyokulov/obsidian-ainote-sync/releases/tag/1.0.0
