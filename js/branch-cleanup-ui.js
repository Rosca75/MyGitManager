/**
 * branch-cleanup-ui.js — Branch delete buttons on Branches panel
 *
 * Adds "Delete" buttons for stale branches and a "Delete all merged"
 * button when the user navigates to the Branches panel.
 *
 * Blueprint reference: §3.8, §14 Phase 4
 */
(function () {
  'use strict';

  if (!window.App?.State) return;

  App.State.subscribe('currentPanel', (panelId) => {
    if (panelId === 'panel-branches') {
      // Defer so the branch table renders first
      setTimeout(_addCleanupUI, 100);
    }
  });

  function _addCleanupUI() {
    const body = document.querySelector('#panel-branches .panel__body');
    if (!body) return;

    const existing = document.getElementById('branch-cleanup-section');
    if (existing) existing.remove();

    const enriched = App.Branches?.getEnriched?.() || [];
    if (enriched.length === 0) return;

    const stale = enriched.filter(b => !b.isDefault && b.daysSince >= 90);
    const merged = enriched.filter(
      b => !b.isDefault && (b.badges || []).some(bg => bg.text === 'merged')
    );
    if (stale.length === 0 && merged.length === 0) return;

    const section = document.createElement('div');
    section.id = 'branch-cleanup-section';
    section.className = 'branch-cleanup-section';

    const divider = document.createElement('div');
    divider.className   = 'section-divider';
    divider.textContent = 'Branch Cleanup';
    section.appendChild(divider);

    // Delete all merged
    if (merged.length > 0) {
      const row = document.createElement('div');
      row.className = 'cleanup-action-row';
      const label = document.createElement('span');
      label.textContent = `${merged.length} merged branch(es): ${merged.map(b => b.name).join(', ')}`;
      row.appendChild(label);
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'btn btn--danger btn--sm';
      btn.textContent = 'Delete all merged';
      btn.addEventListener('click', () => _deleteMultiple(merged, btn));
      row.appendChild(btn);
      section.appendChild(row);
    }

    // Individual stale branches
    if (stale.length > 0) {
      const header = document.createElement('p');
      header.className   = 'text-sm text-muted';
      header.textContent = `${stale.length} stale branch(es) (no commits in 90+ days):`;
      section.appendChild(header);

      stale.forEach(b => {
        const row = document.createElement('div');
        row.className = 'cleanup-action-row';
        const nameSpan = document.createElement('span');
        nameSpan.className   = 'mono text-sm';
        nameSpan.textContent = b.name;
        row.appendChild(nameSpan);
        const days = document.createElement('span');
        days.className   = 'text-xs text-muted';
        days.textContent = `${b.daysSince}d idle`;
        row.appendChild(days);
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'btn btn--danger btn--sm';
        btn.textContent = 'Delete';
        btn.addEventListener('click', async () => {
          try {
            btn.disabled = true;
            await App.Write.deleteBranch(b.name);
          } catch (err) {
            App.UI.showToast('Delete failed: ' + err.message, 'error');
          } finally { btn.disabled = false; }
        });
        row.appendChild(btn);
        section.appendChild(row);
      });
    }

    body.appendChild(section);
  }

  async function _deleteMultiple(branches, btn) {
    btn.disabled = true;
    let deleted = 0;
    for (const b of branches) {
      try {
        await App.Write.deleteBranch(b.name);
        deleted++;
      } catch (err) {
        App.UI.showToast(`Failed to delete ${b.name}: ${err.message}`, 'error');
      }
    }
    if (deleted > 0 && !App.Write.isDryRun()) {
      App.UI.showToast(`Deleted ${deleted} branch(es)`, 'success');
    }
    btn.disabled = false;
  }

})();
