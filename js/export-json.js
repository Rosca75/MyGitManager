/**
 * export-json.js — JSON export, file download, and git command generation
 *
 * Extends App.Export (must be loaded after export.js).
 *
 * Blueprint reference: §3.7 — LLM Export Engine
 */
(function () {
  'use strict';

  const E = window.App?.Export;
  if (!E) return;

  /**
   * Generate a machine-readable JSON export.
   * @returns {object}
   */
  function generateJsonExport() {
    const repo     = App.State.get('repo');
    const tags     = App.State.get('tags') || [];
    const health   = App.State.get('healthReport');
    const metrics  = App.State.get('activityMetrics');
    const diverge  = App.State.get('divergenceMatrix');
    const enriched = App.Branches?.getEnriched?.() || [];

    return {
      generated:  new Date().toISOString(),
      repository: repo ? `${repo.owner}/${repo.repo}` : null,
      branchSummary: enriched.map(b => ({
        name: b.name, isDefault: b.isDefault,
        lastCommit: b.lastCommit?.date || null,
        daysSince: isFinite(b.daysSince) ? b.daysSince : null,
        badges: (b.badges || []).map(bg => bg.text),
        commitCount30d: b.commitCount30d
      })),
      divergenceMatrix: diverge || null,
      tagList: tags.map(t => ({
        name: t.name, sha: t.commit?.sha || null
      })),
      healthReport: health ? {
        score: health.score,
        items: (health.items || []).map(i => ({
          path: i.path, label: i.label,
          present: i.present, required: i.required
        }))
      } : null,
      activityMetrics: metrics || null
    };
  }

  /**
   * Trigger a browser file download.
   * @param {string} content
   * @param {string} filename
   * @param {string} mimeType
   */
  function downloadFile(content, filename, mimeType) {
    const blob = new Blob([content], { type: mimeType });
    const url  = URL.createObjectURL(blob);
    const a    = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }

  /**
   * Generate copyable git commands for suggested cleanup actions.
   * @returns {string}
   */
  function generateGitCommands() {
    const enriched = App.Branches?.getEnriched?.() || [];
    const tags     = App.State.get('tags') || [];
    const cmds     = [];

    const stale = enriched.filter(b => !b.isDefault && b.daysSince >= 90);
    if (stale.length > 0) {
      cmds.push('# Delete stale branches');
      stale.forEach(b => cmds.push(`git push origin --delete ${b.name}`));
      cmds.push('');
    }

    const merged = enriched.filter(
      b => (b.badges || []).some(bg => bg.text === 'merged')
    );
    if (merged.length > 0) {
      cmds.push('# Delete merged branches');
      merged.forEach(b => cmds.push(`git push origin --delete ${b.name}`));
      cmds.push('');
    }

    if (tags.length === 0) {
      cmds.push('# Create initial version tag');
      cmds.push('git tag -a v0.1.0 -m "Initial release"');
      cmds.push('git push origin v0.1.0');
      cmds.push('');
    }

    if (cmds.length === 0) {
      cmds.push('# No cleanup actions needed — repository looks good!');
    }

    return cmds.join('\n');
  }

  // Extend App.Export
  E.generateJsonExport = generateJsonExport;
  E.downloadFile       = downloadFile;
  E.generateGitCommands = generateGitCommands;

})();
