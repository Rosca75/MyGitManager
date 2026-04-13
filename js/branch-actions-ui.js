/**
 * branch-actions-ui.js — Branch action toolbar
 *
 * Renders an action toolbar above the branch table when a branch
 * is selected. Buttons are context-aware (disabled when not applicable).
 * Errors produce a downloadable JSON log for debugging.
 *
 * Blueprint reference: §3.8 — Write Engine UI
 */
(function () {
  'use strict';

  window.App = window.App || {};

  const TOOLBAR_ID = 'branch-action-toolbar';

  /** Action definitions: id, label, icon hint, guard function */
  const ACTIONS = [
    { id: 'set-default',  label: 'Set as Default',         guard: b => !b.isDefault },
    { id: 'delete',       label: 'Delete Branch',          guard: b => !b.isDefault },
    { id: 'merge',        label: 'Merge to Default',       guard: b => !b.isDefault },
    { id: 'lock',         label: 'Lock Branch',            guard: () => true },
    { id: 'update',       label: 'Update with Default',    guard: b => !b.isDefault },
    { id: 'protect',      label: 'Protect Branch',         guard: () => true },
    { id: 'rename',       label: 'Rename Branch',          guard: () => true }
  ];

  /**
   * Render or update the toolbar for a selected branch.
   * @param {HTMLElement} container  Parent element (above the table)
   * @param {object|null} branch    Selected enriched branch, or null to hide
   */
  function renderToolbar(container, branch) {
    let toolbar = document.getElementById(TOOLBAR_ID);

    if (!branch) {
      if (toolbar) toolbar.remove();
      return;
    }

    if (!toolbar) {
      toolbar = document.createElement('div');
      toolbar.id = TOOLBAR_ID;
      toolbar.className = 'branch-toolbar';
      toolbar.setAttribute('role', 'toolbar');
      toolbar.setAttribute('aria-label', 'Branch actions');
      container.prepend(toolbar);
    }

    while (toolbar.firstChild) toolbar.removeChild(toolbar.firstChild);

    // Selected branch label
    const label = document.createElement('span');
    label.className = 'branch-toolbar__label';
    label.textContent = 'Selected: ';
    const nameSpan = document.createElement('strong');
    nameSpan.className = 'mono';
    nameSpan.textContent = branch.name;
    label.appendChild(nameSpan);
    toolbar.appendChild(label);

    // Action buttons
    const btnGroup = document.createElement('div');
    btnGroup.className = 'branch-toolbar__actions';

    ACTIONS.forEach(action => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'btn btn--sm branch-toolbar__btn';
      if (action.id === 'delete') btn.classList.add('branch-toolbar__btn--danger');
      btn.textContent = action.label;
      btn.disabled = !action.guard(branch);
      btn.addEventListener('click', () => _handleAction(action.id, branch));
      btnGroup.appendChild(btn);
    });

    toolbar.appendChild(btnGroup);
  }

  /**
   * Dispatch an action to the appropriate BranchActions method.
   * Wraps in try/catch; on failure shows toast with download button.
   */
  async function _handleAction(actionId, branch) {
    const BA = App.BranchActions;
    if (!BA) { App.UI.showToast('Branch actions module not loaded', 'error'); return; }

    try {
      if (actionId === 'rename') {
        const newName = prompt('Enter new branch name:', branch.name);
        if (!newName || newName === branch.name) return;
        await BA.renameBranch(branch.name, newName);
      } else {
        const fn = _actionMap()[actionId];
        if (fn) await fn(branch.name);
      }
      _refreshAfterAction();
    } catch (err) {
      _showErrorWithDownload(actionId, err, branch);
    }
  }

  /** Map action IDs to BranchActions functions. */
  function _actionMap() {
    const BA = App.BranchActions;
    return {
      'set-default': BA.setDefaultBranch,
      'delete':      BA.deleteBranch,
      'merge':       BA.mergeToDefault,
      'lock':        BA.lockBranch,
      'update':      BA.updateWithDefault,
      'protect':     BA.protectBranch
    };
  }

  /** Reload branch data after a successful write. */
  function _refreshAfterAction() {
    // Invalidate branch cache so the reload fetches fresh data from the API
    const r = App.State?.get('repo');
    if (r) {
      const C = App.Cache;
      C.invalidate(C.keyFor(`${r.owner}/${r.repo}`, 'branches'));
    }
    if (App.Branches?.loadBranches) {
      App.Branches.loadBranches();
    }
  }

  /** Show error toast with a "Download Error Log" action button. */
  function _showErrorWithDownload(actionId, err, branch) {
    const EL = App.BranchErrorLog;
    if (!EL) { App.UI.showToast(`Failed: ${err.message}`, 'error'); return; }

    const errorLog = EL.buildErrorLog(
      actionId, err,
      { branch: branch.name, repo: App.Write?.repoCtx() }
    );
    console.error('[BranchActions]', actionId, err);

    App.UI.showToast(
      `Failed: ${err.message}`, 'error', 0,
      { label: 'Download Error Log', callback: () => EL.downloadErrorLog(errorLog) }
    );
  }

  // ─── Expose ─────────────────────────────────────────────────────────────

  window.App.BranchActionsUI = { renderToolbar };
})();
