/**
 * branch-actions.js — Branch management operations
 *
 * Provides: setDefault, deleteBranch, mergeBranch, lockBranch,
 *           updateBranch, protectBranch, renameBranch.
 * Each operation respects dry-run mode and logs to operationLog.
 * Error-log helpers live in branch-actions-ui.js.
 *
 * Blueprint reference: §3.8 — Write Engine (extended)
 */
(function () {
  'use strict';

  const W = window.App?.Write;
  if (!W) return;

  // ─── Helper: run an operation with dry-run / confirm / error handling ───

  /**
   * @param {string} method   HTTP verb
   * @param {string} endpoint API path
   * @param {string} summary  Human description
   * @param {object} [body]   Request body
   * @returns {Promise<object|null>}
   */
  async function _exec(method, endpoint, summary, body) {
    if (W.isDryRun()) { W.logDryRun(method, endpoint, summary); return null; }
    if (!W.confirmWrite(summary)) {
      App.UI.showToast('Operation cancelled', 'warning');
      return null;
    }
    const opts = { method, skipCache: true };
    if (body) opts.body = body;
    return App.API.ghFetch(endpoint, opts);
  }

  function _ctx() {
    const c = W.repoCtx();
    if (!c) throw new Error('Not connected to a repository');
    return c;
  }

  // ─── Operations ─────────────────────────────────────────────────────────

  async function setDefaultBranch(name) {
    const c = _ctx();
    const ep = `/repos/${c.owner}/${c.repo}`;
    await _exec('PATCH', ep, `Set default branch to "${name}"`, { default_branch: name });
    App.UI.showToast(`Default branch set to: ${name}`, 'success');
  }

  async function deleteBranch(name) {
    const c = _ctx();
    const ep = `/repos/${c.owner}/${c.repo}/git/refs/heads/${encodeURIComponent(name)}`;
    await _exec('DELETE', ep, `Delete branch "${name}". This cannot be undone.`);
    App.UI.showToast(`Branch deleted: ${name}`, 'success');
  }

  async function mergeToDefault(name) {
    const c = _ctx();
    const ep = `/repos/${c.owner}/${c.repo}/merges`;
    const body = { base: c.defaultBranch, head: name, commit_message: `Merge branch '${name}' into ${c.defaultBranch}` };
    await _exec('POST', ep, `Merge "${name}" into "${c.defaultBranch}"`, body);
    App.UI.showToast(`Merged ${name} into ${c.defaultBranch}`, 'success');
  }

  async function lockBranch(name) {
    const c = _ctx();
    const ep = `/repos/${c.owner}/${c.repo}/branches/${encodeURIComponent(name)}/protection`;
    const body = {
      lock_branch: { enabled: true },
      required_status_checks: null,
      enforce_admins: null,
      required_pull_request_reviews: null,
      restrictions: null
    };
    await _exec('PUT', ep, `Lock branch "${name}"`, body);
    App.UI.showToast(`Branch locked: ${name}`, 'success');
  }

  async function updateWithDefault(name) {
    const c = _ctx();
    const ep = `/repos/${c.owner}/${c.repo}/merges`;
    const body = { base: name, head: c.defaultBranch, commit_message: `Update '${name}' with ${c.defaultBranch}` };
    await _exec('POST', ep, `Update "${name}" with latest from "${c.defaultBranch}"`, body);
    App.UI.showToast(`Branch ${name} updated with ${c.defaultBranch}`, 'success');
  }

  async function protectBranch(name) {
    const c = _ctx();
    const ep = `/repos/${c.owner}/${c.repo}/branches/${encodeURIComponent(name)}/protection`;
    const body = {
      required_status_checks: null,
      enforce_admins: true,
      required_pull_request_reviews: { required_approving_review_count: 1 },
      restrictions: null
    };
    await _exec('PUT', ep, `Protect branch "${name}"`, body);
    App.UI.showToast(`Branch protected: ${name}`, 'success');
  }

  async function renameBranch(name, newName) {
    const c = _ctx();
    const ep = `/repos/${c.owner}/${c.repo}/branches/${encodeURIComponent(name)}/rename`;
    await _exec('POST', ep, `Rename branch "${name}" to "${newName}"`, { new_name: newName });
    App.UI.showToast(`Branch renamed: ${name} → ${newName}`, 'success');
  }

  // ─── Expose ─────────────────────────────────────────────────────────────

  window.App.BranchActions = {
    setDefaultBranch,
    deleteBranch,
    mergeToDefault,
    lockBranch,
    updateWithDefault,
    protectBranch,
    renameBranch
  };
})();
