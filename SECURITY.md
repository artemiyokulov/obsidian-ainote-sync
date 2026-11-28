# Security Policy

## Reporting a Vulnerability

If you discover a security vulnerability in AINOTE Sync, please report it responsibly:

1. **Do NOT** open a public issue
2. **Email** the maintainer at the email address in the git commit history, or
3. **Open a private security advisory** on GitHub (if available for this repository)

Please include:

- Description of the vulnerability
- Steps to reproduce the issue
- Potential impact
- Suggested fix (if any)

We will acknowledge your report within 48 hours and provide a more detailed response within 7 days.

## Security Considerations

### Local-Only Plugin

AINOTE Sync is designed to be **local-only**:

- Connects only to \`127.0.0.1\` (localhost)
- No external network requests
- No data sent to third parties
- No telemetry or analytics

### Data Storage

The plugin stores sync state in Obsidian's plugin data folder:

- \`data.json\` contains sync metadata (note IDs, file paths, timestamps, hashes)
- No sensitive AINOTE credentials are stored
- No note content is stored (content is in vault files)

### AINOTE API Access

The plugin uses AINOTE's local OpenModel API:

- API runs on \`127.0.0.1\` (localhost only)
- Read-only access (never writes to AINOTE)
- No authentication required (API is local)

### Obsidian Security

The plugin follows Obsidian's security guidelines:

- No use of \`innerHTML\` with untrusted content
- Uses \`requestUrl\` for any HTTP requests (local API only)
- Proper error handling to prevent crashes
- Resource cleanup on plugin unload

## Supported Versions

Security updates will be provided for:

| Version | Supported          |
| ------- | ------------------ |
| 1.x.x   | :white_check_mark: |
| < 1.0   | :x:                |

## Known Limitations

1. **Local API Security**: The plugin trusts the local AINOTE API. If the AINOTE app is compromised, the plugin could import malicious content.

2. **File System Access**: The plugin has full access to your Obsidian vault (like all Obsidian plugins). Only install from trusted sources.

3. **No Content Validation**: HTML in AINOTE notes is converted to Markdown but not sanitized. Malicious HTML could be rendered in Obsidian if the note is opened in preview mode.

## Best Practices

For users:

- Only install the plugin from official sources (GitHub releases, Obsidian Community Plugins)
- Keep the plugin updated to receive security fixes
- Review the source code before building from source
- Use Obsidian's sandbox mode if concerned about plugin permissions

For developers:

- Follow secure coding practices
- Review all dependencies for vulnerabilities
- Test thoroughly before releasing
- Document security considerations

## Disclosure Policy

When a security issue is reported:

1. We will investigate and validate the issue
2. We will develop and test a fix
3. We will release a patched version
4. We will publicly disclose the vulnerability details after the fix is released

## Security Updates

Security updates will be announced:

- In the [CHANGELOG.md](CHANGELOG.md)
- As a GitHub release
- In the plugin's release notes

## Questions?

For non-security questions, please use [GitHub Issues](https://github.com/artemiyokulov/obsidian-ainote-sync/issues).

---

Thank you for helping keep AINOTE Sync secure!
