/**
 * write.js — Write Engine core
 *
 * Dry-run checking, confirmation dialogs, and createOrUpdateFile.
 * Additional write operations are in write-ops.js.
 *
 * Blueprint reference: §3.8 — Write Engine
 */
(function () {
  'use strict';

  window.App = window.App || {};

  /** @returns {boolean} true if dry-run mode is active */
  function isDryRun() {
    return App.State.get('dryRun') !== false; // default ON
  }

  /**
   * Log a dry-run operation to State.operationLog and show toast.
   * @param {string} method   HTTP verb that would have been used
   * @param {string} url      API endpoint
   * @param {string} summary  Human-readable description
   */
  function logDryRun(method, url, summary) {
    const log = App.State.get('operationLog') || [];
    const entry = {
      time: new Date().toLocaleTimeString(),
      method: method.toUpperCase(),
      url, status: 'DRY', ms: 0,
      ts: Date.now(), dryRun: true, summary
    };
    App.State.set('operationLog', [entry, ...log].slice(0, 200));
    App.UI.showToast(`[DRY RUN] ${summary}`, 'info');
  }

  /**
   * Show a confirmation dialog before a live write.
   * @param {string} message
   * @returns {boolean}
   */
  function confirmWrite(message) {
    return window.confirm(
      'LIVE MODE — This will make changes to the repository.\n\n'
      + message + '\n\nProceed?'
    );
  }

  /** @returns {{ owner, repo, defaultBranch }|null} */
  function repoCtx() {
    const r = App.State.get('repo');
    if (!r) return null;
    return {
      owner: r.owner, repo: r.repo,
      defaultBranch: r.data?.default_branch || 'main'
    };
  }

  /**
   * Create or update a file in the repository.
   * @param {string} path     File path in repo
   * @param {string} content  Base64-encoded content
   * @param {string} message  Commit message
   * @param {string} branch   Target branch
   * @param {string} [sha]    Existing file SHA (update) or omit (create)
   * @returns {Promise<object|null>}
   */
  async function createOrUpdateFile(path, content, message, branch, sha) {
    const ctx = repoCtx();
    if (!ctx) throw new Error('Not connected to a repository');

    const endpoint = `/repos/${ctx.owner}/${ctx.repo}/contents/${path}`;
    const verb = sha ? 'update' : 'create';
    const summary = `${verb} file: ${path} on branch ${branch}`;

    if (isDryRun()) { logDryRun('PUT', endpoint, summary); return null; }
    if (!confirmWrite(summary)) {
      App.UI.showToast('Operation cancelled', 'warning');
      return null;
    }

    const body = { message, content, branch };
    if (sha) body.sha = sha;

    try {
      const result = await App.API.ghFetch(endpoint, {
        method: 'PUT', body, skipCache: true
      });
      App.UI.showToast(`File ${verb}d: ${path}`, 'success');
      return result;
    } catch (err) {
      // 409 Conflict: SHA mismatch — offer to refresh and retry
      if (err.status === 409) {
        App.UI.showToast(
          'Write conflict — the file was modified. Refresh SHA and retry.',
          'warning', 0,
          { label: 'Retry', callback: async () => {
            try {
              const fresh = await App.API.ghFetch(endpoint, { skipCache: true });
              const newSha = fresh?.sha;
              if (newSha) {
                await createOrUpdateFile(path, content, message, branch, newSha);
              }
            } catch (retryErr) {
              App.UI.showToast('Retry failed: ' + retryErr.message, 'error');
            }
          }}
        );
        return null;
      }
      throw err;
    }
  }

  window.App.Write = {
    isDryRun, logDryRun, confirmWrite, repoCtx,
    createOrUpdateFile
  };

})();
