/**
 * push-zip.js — Git Database API multi-file commit engine
 *
 * Pushes files to a GitHub branch in a single commit via the
 * low-level Git Data API (blobs -> tree -> commit -> ref update).
 *
 * Depends on: api.js (ghFetch), write.js (isDryRun, logDryRun, repoCtx)
 */
(function () {
  'use strict';

  window.App = window.App || {};

  const MAX_BLOB_BYTES = 100_000_000; // GitHub 100 MB blob limit

  /** @returns {{ base: string, ctx: object }} */
  function repoBase() {
    const ctx = App.Write.repoCtx();
    if (!ctx) throw new Error('Not connected to a repository');
    return { base: `/repos/${ctx.owner}/${ctx.repo}`, ctx };
  }

  /** Simulate all steps when dry-run is active */
  function dryRun(base, files, commitMessage, branch, progress) {
    progress('Resolving branch ref (DRY RUN)');
    App.Write.logDryRun('GET', `${base}/git/refs/heads/${branch}`, 'Resolve branch ref');
    progress('Fetching base tree (DRY RUN)');
    App.Write.logDryRun('GET', `${base}/git/commits/{sha}`, 'Fetch base tree');
    for (const f of files) {
      progress(`Create blob: ${f.path} (DRY RUN)`);
      App.Write.logDryRun('POST', `${base}/git/blobs`, `Create blob for ${f.path}`);
    }
    progress(`Creating tree (DRY RUN)`);
    App.Write.logDryRun('POST', `${base}/git/trees`, `Create tree with ${files.length} entries`);
    progress('Creating commit (DRY RUN)');
    App.Write.logDryRun('POST', `${base}/git/commits`, `Create commit: ${commitMessage}`);
    progress('Updating branch ref (DRY RUN)');
    App.Write.logDryRun('PATCH', `${base}/git/refs/heads/${branch}`, 'Update branch ref');
    progress('Push complete (DRY RUN)');
    return { success: true, commitSha: '(dry-run)', errors: [] };
  }

  /**
   * Push an array of files to a branch as a single commit.
   * @param {Array<{path: string, contentBase64: string}>} files
   * @param {string} commitMessage
   * @param {string} branch
   * @param {Function} [onProgress] Called with (step, total, message)
   * @returns {Promise<{success: boolean, commitSha?: string, errors: string[]}>}
   */
  async function pushFiles(files, commitMessage, branch, onProgress) {
    const { base } = repoBase();
    const errors = [];
    const total = files.length + 6;
    let step = 0;
    const progress = (msg) => { step++; onProgress?.(step, total, msg); };

    if (App.Write.isDryRun()) return dryRun(base, files, commitMessage, branch, progress);

    try {
      // 1. Resolve branch ref
      progress(`Resolving HEAD of ${branch}...`);
      const refData = await App.API.ghFetch(
        `${base}/git/refs/heads/${encodeURIComponent(branch)}`, { skipCache: true }
      );
      const latestSha = refData?.object?.sha;
      if (!latestSha) return { success: false, errors: ['Cannot resolve branch ref — does it exist?'] };

      // 2. Get base tree
      progress('Fetching base tree...');
      const commitData = await App.API.ghFetch(`${base}/git/commits/${latestSha}`, { skipCache: true });
      const baseTree = commitData?.tree?.sha;
      if (!baseTree) return { success: false, errors: ['Cannot read base tree from latest commit.'] };

      // 3. Create blobs
      const treeEntries = [];
      for (const file of files) {
        progress(`Creating blob: ${file.path}`);
        try {
          const blob = await App.API.ghFetch(`${base}/git/blobs`, {
            method: 'POST', body: { content: file.contentBase64, encoding: 'base64' }, skipCache: true
          });
          treeEntries.push({ path: file.path, mode: '100644', type: 'blob', sha: blob.sha });
        } catch (err) {
          const msg = err.status === 422
            ? `File ${file.path} exceeds GitHub's 100 MB limit`
            : `Blob creation failed for ${file.path}: ${err.message}`;
          return { success: false, errors: [msg] };
        }
      }

      // 4. Create tree
      progress(`Creating tree (${treeEntries.length} files)...`);
      const newTree = await App.API.ghFetch(`${base}/git/trees`, {
        method: 'POST', body: { base_tree: baseTree, tree: treeEntries }, skipCache: true
      });

      // 5. Create commit
      progress('Creating commit...');
      const newCommit = await App.API.ghFetch(`${base}/git/commits`, {
        method: 'POST',
        body: { message: commitMessage, tree: newTree.sha, parents: [latestSha] },
        skipCache: true
      });

      // 6. Update ref
      progress('Updating branch ref...');
      await App.API.ghFetch(`${base}/git/refs/heads/${encodeURIComponent(branch)}`, {
        method: 'PATCH', body: { sha: newCommit.sha }, skipCache: true
      });

      progress('Push complete');
      App.UI.showToast(`Pushed ${files.length} file(s) to ${branch}`, 'success');
      return { success: true, commitSha: newCommit.sha, errors: [] };
    } catch (err) {
      const msg = err.status === 409
        ? 'Branch was updated since validation — re-validate and retry.'
        : (err.message || String(err));
      return { success: false, errors: [msg] };
    }
  }

  window.App.PushZip = { pushFiles, MAX_BLOB_BYTES };
})();
