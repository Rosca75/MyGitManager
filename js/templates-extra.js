/**
 * templates-extra.js — Additional scaffolding templates
 *
 * Registers SECURITY.md, .gitignore, and LICENSE templates
 * into App.Templates (which must be loaded first).
 *
 * Blueprint reference: §11.4, §11.5
 */
(function () {
  'use strict';

  const T = window.App?.Templates;
  if (!T) return;

  T.register('SECURITY.md', [
    '# Security Policy', '',
    '## Reporting a Vulnerability', '',
    'If you discover a security vulnerability, please report it responsibly:', '',
    '1. **Do not** open a public issue',
    '2. Email: {contact} or use GitHub\'s private vulnerability reporting',
    '3. Include: description, steps to reproduce, potential impact', '',
    '## Supported Versions', '',
    '| Version | Supported |',
    '|---------|-----------|',
    '| latest  | Yes       |'
  ].join('\n'));

  T.register('.gitignore', [
    '# Dependencies', 'node_modules/', '',
    '# OS files', '.DS_Store', 'Thumbs.db', '',
    '# IDE', '.idea/', '.vscode/', '*.swp', '*.swo', '',
    '# Build output', 'dist/', 'build/', '',
    '# Environment', '.env', '.env.local', '',
    '# Logs', '*.log', 'npm-debug.log*'
  ].join('\n'));

  T.register('LICENSE', [
    'MIT License', '',
    'Copyright (c) {date} {repo_name}', '',
    'Permission is hereby granted, free of charge, to any person obtaining a copy',
    'of this software and associated documentation files (the "Software"), to deal',
    'in the Software without restriction, including without limitation the rights',
    'to use, copy, modify, merge, publish, distribute, sublicense, and/or sell',
    'copies of the Software, and to permit persons to whom the Software is',
    'furnished to do so, subject to the following conditions:', '',
    'The above copyright notice and this permission notice shall be included in all',
    'copies or substantial portions of the Software.', '',
    'THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR',
    'IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,',
    'FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE',
    'AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER',
    'LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,',
    'OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE',
    'SOFTWARE.'
  ].join('\n'));

})();
