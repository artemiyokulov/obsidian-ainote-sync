# Contributing to AINOTE Sync

Thank you for your interest in contributing to AINOTE Sync! This document provides guidelines for contributing to this project.

## Code of Conduct

This project adheres to the [Contributor Covenant Code of Conduct](CODE_OF_CONDUCT.md). By participating, you are expected to uphold this code.

## How Can I Contribute?

### Reporting Bugs

Before creating bug reports, please check the [issue tracker](https://github.com/artemiyokulov/obsidian-ainote-sync/issues) to avoid duplicates.

When filing a bug report, include:

- **Clear title and description**
- **Steps to reproduce** the issue
- **Expected behavior** vs. **actual behavior**
- **Environment details**: Obsidian version, OS, AINOTE version
- **Console logs** if applicable (Ctrl+Shift+I → Console tab)
- **Screenshots** if relevant

### Suggesting Features

Feature suggestions are welcome! Please:

- Use a clear and descriptive title
- Explain the use case and why this feature would be useful
- Provide examples of how it would work

### Pull Requests

1. **Fork the repository** and create a branch from \`main\`
2. **Install dependencies**: \`npm install\`
3. **Make your changes**:
   - Follow the existing code style
   - Add tests for new functionality
   - Update documentation as needed
4. **Test thoroughly**:
   - Run tests: \`npm test\`
   - Build the plugin: \`npm run build\`
   - Test manually in Obsidian
5. **Commit with clear messages** following [Conventional Commits](https://www.conventionalcommits.org/):
   - \`feat: Add new feature\`
   - \`fix: Fix bug description\`
   - \`docs: Update documentation\`
   - \`test: Add tests\`
   - \`refactor: Refactor code\`
6. **Submit the PR** with a clear description of changes

## Development Setup

\`\`\`bash
# Clone your fork
git clone https://github.com/YOUR_USERNAME/obsidian-ainote-sync.git
cd obsidian-ainote-sync

# Install dependencies
npm install

# Run in development mode (auto-rebuild on changes)
npm run dev

# Run tests
npm test

# Build for production
npm run build
\`\`\`

### Testing in Obsidian

1. Build the plugin: \`npm run build\`
2. Copy \`main.js\`, \`manifest.json\`, and \`styles.css\` to your vault's plugin folder:
   \`\`\`
   <vault>/.obsidian/plugins/ainote-sync/
   \`\`\`
3. Reload Obsidian (Ctrl+R) or restart
4. Enable the plugin in Settings → Community plugins

### Hot Reload for Development

1. Install the [Hot Reload plugin](https://github.com/pjeby/hot-reload) in Obsidian
2. Run \`npm run dev\` to watch for changes
3. The plugin will auto-reload in Obsidian when you save files

## Project Structure

\`\`\`
obsidian-ainote-sync/
├── src/
│   ├── main.ts           # Plugin entry point
│   ├── api.ts            # AINOTE API client
│   ├── sync.ts           # Sync orchestration
│   ├── state.ts          # State management
│   ├── markdown.ts       # Markdown conversion
│   ├── utils.ts          # Utility functions
│   ├── settings.ts       # Settings UI
│   ├── types.ts          # TypeScript types
│   └── __tests__/        # Tests
├── manifest.json         # Plugin metadata
├── package.json          # NPM dependencies
├── tsconfig.json         # TypeScript config
├── esbuild.config.mjs    # Build config
└── README.md             # Documentation
\`\`\`

## Coding Guidelines

### TypeScript

- Use TypeScript for all code
- Provide type annotations for public APIs
- Avoid \`any\` types where possible

### Code Style

- Use tabs for indentation (follow Obsidian conventions)
- Use meaningful variable and function names
- Add JSDoc comments for complex functions
- Keep functions focused and small

### Error Handling

- Handle errors gracefully
- Show user-friendly error messages via \`Notice\`
- Log detailed errors to console for debugging
- Never expose sensitive data in error messages

### Testing

- Write tests for new features
- Maintain or improve code coverage
- Test both happy paths and error cases
- Use descriptive test names

## Documentation

- Update README.md if you change functionality
- Add JSDoc comments for public APIs
- Update CHANGELOG.md for notable changes
- Keep comments up to date with code changes

## Versioning

This project follows [Semantic Versioning](https://semver.org/):

- **MAJOR** version for incompatible API changes
- **MINOR** version for new functionality (backward-compatible)
- **PATCH** version for bug fixes (backward-compatible)

## Obsidian Plugin Guidelines

Please follow the [Obsidian Plugin Guidelines](https://docs.obsidian.md/Plugins/Releasing/Plugin+guidelines):

- No \`innerHTML\` with untrusted content
- Use \`requestUrl\` for HTTP requests
- Minimize console output (use in development only)
- Clean up resources on plugin unload
- Use sentence case for UI text
- No default hotkeys (users set them)

## Questions?

Feel free to open an issue for questions or discussion!

## License

By contributing, you agree that your contributions will be licensed under the MIT License.

---

Thank you for contributing! 🎉
