/**
 * templates.js — Scaffolding template engine + README, CONTRIBUTING, CHANGELOG
 *
 * Provides best-practice starting templates for missing repo files.
 * Additional templates are registered by templates-extra.js.
 *
 * Blueprint reference: §11 — Repository Scaffolding Templates
 */
(function () {
  'use strict';

  window.App = window.App || {};

  /** @type {Object<string,string>} path → raw template content */
  const _store = {};

  /**
   * Replace {placeholder} tokens with actual values.
   * @param {string} tpl   Raw template string
   * @param {object} [vars] Replacement map
   * @returns {string}
   */
  function fillTemplate(tpl, vars = {}) {
    const defaults = {
      repo_name: 'my-project',
      date: new Date().toISOString().slice(0, 10),
      license_type: 'MIT',
      contact: 'security@example.com'
    };
    const merged = { ...defaults, ...vars };
    return tpl.replace(/\{(\w+)\}/g, (_, key) => merged[key] ?? _);
  }

  // ─── Core templates ─────────────────────────────────────────────────────

  _store['README.md'] = [
    '# {repo_name}', '',
    '> Brief description of what this project does.', '',
    '## Quick Start', '', '```bash',
    '# Installation / setup instructions', '```', '',
    '## Features', '', '- Feature 1', '- Feature 2', '',
    '## Usage', '', 'Describe how to use the project.', '',
    '## Development', '', '```bash',
    '# How to set up development environment',
    '# How to run tests', '```', '',
    '## Contributing', '',
    'See [CONTRIBUTING.md](CONTRIBUTING.md) for guidelines.', '',
    '## License', '',
    'This project is licensed under the {license_type} License — see [LICENSE](LICENSE).', '',
    '## Changelog', '',
    'See [CHANGELOG.md](CHANGELOG.md) for version history.'
  ].join('\n');

  _store['CONTRIBUTING.md'] = [
    '# Contributing to {repo_name}', '',
    '## How to Contribute', '',
    '1. Fork the repository',
    '2. Create a feature branch: `git checkout -b feature/your-feature`',
    '3. Commit using conventional commits: `feat: add new feature`',
    '4. Push to your fork: `git push origin feature/your-feature`',
    '5. Open a Pull Request', '',
    '## Commit Message Convention', '',
    'This project follows [Conventional Commits](https://www.conventionalcommits.org/):', '',
    '- `feat:` — New feature', '- `fix:` — Bug fix',
    '- `docs:` — Documentation change', '- `chore:` — Maintenance task',
    '- `refactor:` — Code refactoring', '- `test:` — Adding or updating tests',
    '- `ci:` — CI/CD changes', '',
    '## Code Review', '',
    'All changes require a Pull Request review before merging.'
  ].join('\n');

  _store['CHANGELOG.md'] = [
    '# Changelog', '',
    'All notable changes to this project will be documented in this file.', '',
    'The format is based on [Keep a Changelog](https://keepachangelog.com/),',
    'and this project adheres to [Semantic Versioning](https://semver.org/).', '',
    '## [Unreleased]', '', '### Added', '### Changed', '### Fixed', '### Removed', '',
    '## [0.1.0] - {date}', '', '### Added', '- Initial release'
  ].join('\n');

  // ─── Public API ─────────────────────────────────────────────────────────

  window.App.Templates = {
    /** Register a template (used by templates-extra.js) */
    register: (path, content) => { _store[path] = content; },
    list: () => Object.keys(_store),
    has: (path) => _store.hasOwnProperty(path),
    get: (path, vars) => {
      const raw = _store[path];
      return raw ? fillTemplate(raw, vars) : null;
    },
    fillTemplate
  };

})();
