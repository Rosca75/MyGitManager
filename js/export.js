/**
 * export.js — TXT Report Generator
 *
 * Generates the structured TXT report per blueprint §3.7.
 * JSON export, download, and git commands are in export-json.js.
 */
(function () {
  'use strict';

  window.App = window.App || {};

  /** Pad columns into a fixed-width row. */
  function _padRow(cols) {
    return cols.map(c => String(c).padEnd(24)).join('');
  }

  /**
   * Generate the full structured TXT report.
   * @returns {string}
   */
  function generateTxtReport() {
    const repo     = App.State.get('repo');
    const branches = App.State.get('branches') || [];
    const tags     = App.State.get('tags') || [];
    const health   = App.State.get('healthReport');
    const metrics  = App.State.get('activityMetrics');
    const diverge  = App.State.get('divergenceMatrix');
    const enriched = App.Branches?.getEnriched?.() || [];
    const owner = repo?.owner || '?';
    const name  = repo?.repo  || '?';
    const defBr = repo?.data?.default_branch || 'main';
    const hr = '='.repeat(50);
    const L = [];

    L.push('=== REPOSITORY ANALYSIS REPORT ===');
    L.push(`Generated: ${new Date().toISOString()}`);
    L.push(`Repository: ${owner}/${name}`);
    L.push(`Default Branch: ${defBr}`);
    L.push(`Total Branches: ${branches.length}`);
    L.push(`Total Tags: ${tags.length}`, '');

    // Branch summary
    L.push(hr, '=== BRANCH SUMMARY ===', '');
    if (enriched.length > 0) {
      L.push(_padRow(['Name', 'Last Commit', 'Status', 'Days Idle']));
      L.push('-'.repeat(80));
      enriched.forEach(b => {
        const status = (b.badges || []).map(bg => bg.text).join(', ') || '—';
        const date = b.lastCommit?.date
          ? new Date(b.lastCommit.date).toISOString().slice(0, 10) : '—';
        const days = isFinite(b.daysSince) ? String(b.daysSince) : '?';
        L.push(_padRow([b.name, date, status, days]));
      });
    } else { L.push('(No enriched branch data available)'); }
    L.push('');

    // Divergence matrix
    L.push(hr, '=== DIVERGENCE MATRIX ===', '');
    if (diverge && Object.keys(diverge).length > 0) {
      const names = Object.keys(diverge);
      L.push(_padRow(['', ...names]));
      names.forEach(base => {
        const row = [base];
        names.forEach(head => {
          if (base === head) { row.push('—'); }
          else {
            const c = diverge[base]?.[head];
            row.push(c ? `+${c.ahead}/-${c.behind}` : '?');
          }
        });
        L.push(_padRow(row));
      });
    } else { L.push('(Divergence matrix not computed)'); }
    L.push('');

    // Tags
    L.push(hr, '=== TAG / RELEASE HISTORY ===', '');
    if (tags.length > 0) {
      L.push(_padRow(['Tag', 'SHA (short)']));
      L.push('-'.repeat(50));
      tags.slice(0, 50).forEach(t => {
        L.push(_padRow([t.name, (t.commit?.sha || '').slice(0, 7)]));
      });
      if (tags.length > 50) L.push(`... and ${tags.length - 50} more`);
    } else { L.push('(No tags found)'); }
    L.push('');

    // Health
    L.push(hr, '=== REPOSITORY HEALTH ===', '');
    if (health) {
      (health.items || []).forEach(i => {
        const icon = i.present ? '[x]' : '[ ]';
        const req = i.required ? '(required)' : '(optional)';
        L.push(`${icon} ${i.label} ${req}${i.detail ? ' — ' + i.detail : ''}`);
      });
      L.push('', `Health Score: ${health.score}%`);
    } else { L.push('(Health check not run)'); }
    L.push('');

    // Activity + suggestions + LLM instructions (delegated)
    _appendActivity(L, metrics, enriched);
    _appendSuggestions(L, enriched, health, tags);
    _appendLLMInstructions(L, owner, name);

    return L.join('\n');
  }

  function _appendActivity(L, metrics, enriched) {
    L.push('='.repeat(50), '=== ACTIVITY ANALYSIS ===', '');
    if (!metrics) { L.push('(Activity metrics not available)', ''); return; }
    L.push(`Most active branch: ${metrics.mostActiveBranch || '—'}`);
    if (metrics.latestCommit) {
      L.push(`Most recent commit: ${(metrics.latestCommit.sha || '').slice(0, 7)}`
        + ` by ${metrics.latestCommit.author || '?'}`);
    }
    const stale = enriched.filter(b => !b.isDefault && b.daysSince >= 90);
    L.push(`Stale branches (>90d): ${stale.length > 0 ? stale.map(b => b.name).join(', ') : 'none'}`);
    const merged = enriched.filter(b => (b.badges || []).some(bg => bg.text === 'merged'));
    L.push(`Merged candidates: ${merged.length > 0 ? merged.map(b => b.name).join(', ') : 'none'}`, '');
  }

  function _appendSuggestions(L, enriched, health, tags) {
    L.push('='.repeat(50), '=== SUGGESTED ACTIONS ===', '');
    const stale = enriched.filter(b => !b.isDefault && b.daysSince >= 90);
    if (stale.length) L.push(`- Delete ${stale.length} stale branch(es)`);
    const merged = enriched.filter(b => (b.badges || []).some(bg => bg.text === 'merged'));
    if (merged.length) L.push(`- Clean up ${merged.length} merged branch(es)`);
    const missing = (health?.items || []).filter(i => i.required && !i.present);
    if (missing.length) L.push(`- Create missing files: ${missing.map(i => i.label).join(', ')}`);
    if (tags.length === 0) L.push('- Create an initial version tag (e.g. v0.1.0)');
    if (!stale.length && !merged.length && !missing.length && tags.length) {
      L.push('- No immediate actions — repository looks healthy!');
    }
    L.push('');
  }

  function _appendLLMInstructions(L, owner, name) {
    L.push('='.repeat(50), '=== INSTRUCTIONS FOR LLM ===', '');
    L.push(`You are analyzing the repository ${owner}/${name}.`);
    L.push('Based on the data above, provide:');
    L.push('1. A summary of repository health');
    L.push('2. Recommendations for branch cleanup');
    L.push('3. Suggested next version tag based on recent commits');
    L.push('4. Any structural improvements to the repository');
  }

  window.App.Export = { generateTxtReport };

})();
