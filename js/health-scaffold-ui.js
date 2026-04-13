/**
 * health-scaffold-ui.js — "Create from template" buttons on Health panel
 *
 * When healthReport updates, appends scaffold buttons for missing files
 * that have matching templates in App.Templates.
 *
 * Blueprint reference: §11, §14 Phase 4
 */
(function () {
  'use strict';

  if (!window.App?.State) return;

  App.State.subscribe('healthReport', (report) => {
    if (!report) return;
    // Defer to let health.js finish rendering first
    setTimeout(() => _addScaffoldButtons(report), 50);
  });

  function _addScaffoldButtons(report) {
    const body = document.querySelector('#panel-health .panel__body');
    if (!body) return;

    const existing = document.getElementById('health-scaffold-section');
    if (existing) existing.remove();

    const missing = (report.items || []).filter(
      i => !i.present && App.Templates?.has(i.path)
    );
    if (missing.length === 0) return;

    const section = document.createElement('div');
    section.id = 'health-scaffold-section';
    section.className = 'health-scaffold-section';

    const divider = document.createElement('div');
    divider.className   = 'section-divider';
    divider.textContent = 'Create Missing Files from Templates';
    section.appendChild(divider);

    missing.forEach(item => {
      const row = document.createElement('div');
      row.className = 'scaffold-row';

      const label = document.createElement('span');
      label.className   = 'scaffold-row__label';
      label.textContent = item.label;
      row.appendChild(label);

      const previewBtn = document.createElement('button');
      previewBtn.type      = 'button';
      previewBtn.className = 'btn btn--ghost btn--sm';
      previewBtn.textContent = 'Preview';
      previewBtn.addEventListener('click', () => _showPreview(item.path, section));
      row.appendChild(previewBtn);

      const createBtn = document.createElement('button');
      createBtn.type      = 'button';
      createBtn.className = 'btn btn--primary btn--sm';
      createBtn.textContent = 'Create from template';
      createBtn.addEventListener('click', () => _create(item.path, createBtn));
      row.appendChild(createBtn);

      section.appendChild(row);
    });

    body.appendChild(section);
  }

  function _showPreview(path, container) {
    const old = container.querySelector('.scaffold-preview');
    if (old) old.remove();

    const repo = App.State.get('repo');
    const content = App.Templates.get(path, {
      repo_name: repo?.repo || 'my-project',
      date: new Date().toISOString().slice(0, 10),
      license_type: 'MIT',
      contact: 'security@example.com'
    });
    if (!content) return;

    const pre = document.createElement('pre');
    pre.className   = 'scaffold-preview export-preview';
    pre.textContent = content;

    const closeBtn = document.createElement('button');
    closeBtn.type      = 'button';
    closeBtn.className = 'btn btn--ghost btn--sm';
    closeBtn.textContent = 'Close preview';
    closeBtn.addEventListener('click', () => pre.remove());
    pre.insertBefore(closeBtn, pre.firstChild);

    container.appendChild(pre);
  }

  async function _create(path, btn) {
    const repo = App.State.get('repo');
    if (!repo) return;

    const content = App.Templates.get(path, {
      repo_name: repo.repo,
      date: new Date().toISOString().slice(0, 10),
      license_type: repo.data?.license?.spdx_id || 'MIT',
      contact: 'security@example.com'
    });
    if (!content) return;

    const b64 = btoa(unescape(encodeURIComponent(content)));
    const branch = repo.data?.default_branch || 'main';

    try {
      btn.disabled = true;
      await App.Write.createOrUpdateFile(path, b64, `chore: scaffold ${path}`, branch);
    } catch (err) {
      App.UI.showToast('Failed: ' + err.message, 'error');
    } finally {
      btn.disabled = false;
    }
  }

})();
