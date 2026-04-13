/**
 * write-ops.js — Write Engine: branch operations + commit report
 *
 * Extends App.Write with createBranch, deleteBranch, commitAnalysisReport.
 * Depends on write.js being loaded first.
 *
 * Blueprint reference: §3.8 — Write Engine
 */
(function () {
  'use strict';

  const W = window.App?.Write;
  if (!W) return;

  /**
   * Create a new branch from a ref (SHA or branch name).
   * @param {string} name     New branch name
   * @param {string} fromRef  Source SHA or branch name
   * @returns {Promise<object|null>}
   */
  async function createBranch(name, fromRef) {
    const ctx = W.repoCtx();
    if (!ctx) throw new Error('Not connected to a repository');

    const endpoint = `/repos/${ctx.owner}/${ctx.repo}/git/refs`;
    const summary = `Create branch: ${name} from ${fromRef}`;

    if (W.isDryRun()) { W.logDryRun('POST', endpoint, summary); return null; }
    if (!W.confirmWrite(summary)) {
      App.UI.showToast('Operation cancelled', 'warning');
      return null;
    }

    // Resolve branch name to SHA if needed
    let sha = fromRef;
    if (!/^[0-9a-f]{40}$/i.test(fromRef)) {
      const ref = await App.API.ghFetch(
        `/repos/${ctx.owner}/${ctx.repo}/git/ref/heads/${encodeURIComponent(fromRef)}`,
        { skipCache: true }
      );
      sha = ref?.object?.sha;
      if (!sha) throw new Error(`Could not resolve ref: ${fromRef}`);
    }

    const result = await App.API.ghFetch(endpoint, {
      method: 'POST',
      body: { ref: `refs/heads/${name}`, sha },
      skipCache: true
    });
    App.UI.showToast(`Branch created: ${name}`, 'success');
    return result;
  }

  /**
   * Delete a remote branch.
   * @param {string} name
   * @returns {Promise<null>}
   */
  async function deleteBranch(name) {
    const ctx = W.repoCtx();
    if (!ctx) throw new Error('Not connected to a repository');

    const endpoint = `/repos/${ctx.owner}/${ctx.repo}/git/refs/heads/${encodeURIComponent(name)}`;
    const summary = `Delete branch: ${name}`;

    if (W.isDryRun()) { W.logDryRun('DELETE', endpoint, summary); return null; }
    if (!W.confirmWrite(
      `Delete branch "${name}".\nThis cannot be undone. Make sure it is merged first.`
    )) {
      App.UI.showToast('Operation cancelled', 'warning');
      return null;
    }

    await App.API.ghFetch(endpoint, { method: 'DELETE', skipCache: true });
    App.UI.showToast(`Branch deleted: ${name}`, 'success');
    return null;
  }

  /**
   * Generate and commit analysis report + divergence JSON.
   * @param {string} [branch]  Target branch (defaults to repo default)
   */
  async function commitAnalysisReport(branch) {
    const ctx = W.repoCtx();
    if (!ctx) throw new Error('Not connected to a repository');
    if (!App.Export) throw new Error('Export module not loaded');

    const targetBranch = branch || ctx.defaultBranch;
    const txtReport  = App.Export.generateTxtReport();
    const jsonExport = App.Export.generateJsonExport();

    const txtB64  = btoa(unescape(encodeURIComponent(txtReport)));
    const jsonB64 = btoa(unescape(encodeURIComponent(
      JSON.stringify(jsonExport, null, 2)
    )));

    // Check for existing files to get SHA for updates
    let txtSha = null, jsonSha = null;
    try {
      const e = await App.API.getContents(ctx.owner, ctx.repo, 'analysis/report.txt');
      txtSha = e?.sha || null;
    } catch (_) {}
    try {
      const e = await App.API.getContents(ctx.owner, ctx.repo, 'analysis/divergence.json');
      jsonSha = e?.sha || null;
    } catch (_) {}

    await W.createOrUpdateFile(
      'analysis/report.txt', txtB64,
      'chore: update analysis report', targetBranch, txtSha
    );
    await W.createOrUpdateFile(
      'analysis/divergence.json', jsonB64,
      'chore: update divergence data', targetBranch, jsonSha
    );
  }

  // Extend App.Write
  W.createBranch = createBranch;
  W.deleteBranch = deleteBranch;
  W.commitAnalysisReport = commitAnalysisReport;

})();
