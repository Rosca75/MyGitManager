/**
 * export-ui.js — Export panel rendering
 *
 * Provides the Export panel with:
 *  - TXT report preview area
 *  - Download TXT / JSON buttons
 *  - Commit Report to Repo button
 *  - Copy Git Commands button
 *
 * Blueprint reference: §3.7 / §14 Phase 4
 */
(function () {
  'use strict';

  window.App = window.App || {};

  // ─── Panel activation ───────────────────────────────────────────────────

  function onPanelActivate() {
    const repoState = App.State.get('repo');
    if (!repoState) {
      App.UI.renderPanel('panel-export', (body) => {
        const msg = document.createElement('p');
        msg.className   = 'empty-state__description';
        msg.textContent = 'Connect to a repository to generate an export.';
        body.appendChild(msg);
      });
      return;
    }

    _renderExportPanel();
  }

  // Auto-subscribe to panel navigation
  if (window.App.State) {
    App.State.subscribe('currentPanel', (panelId) => {
      if (panelId === 'panel-export') onPanelActivate();
    });
  }

  // ─── Rendering ──────────────────────────────────────────────────────────

  function _renderExportPanel() {
    App.UI.renderPanel('panel-export', (body) => {

      // ── Action buttons row ────────────────────────────────────────────
      const actions = document.createElement('div');
      actions.className = 'export-actions';

      const btnTxt = _createBtn('Download TXT Report', 'btn--primary', () => {
        const txt = App.Export.generateTxtReport();
        const repo = App.State.get('repo');
        const name = repo ? `${repo.owner}-${repo.repo}` : 'report';
        App.Export.downloadFile(txt, `${name}-report.txt`, 'text/plain');
        App.UI.showToast('TXT report downloaded', 'success');
      });

      const btnJson = _createBtn('Download JSON Data', 'btn--secondary', () => {
        const json = App.Export.generateJsonExport();
        const repo = App.State.get('repo');
        const name = repo ? `${repo.owner}-${repo.repo}` : 'export';
        App.Export.downloadFile(
          JSON.stringify(json, null, 2),
          `${name}-data.json`,
          'application/json'
        );
        App.UI.showToast('JSON data downloaded', 'success');
      });

      const btnCommit = _createBtn('Commit Report to Repo', 'btn--secondary', async () => {
        try {
          btnCommit.disabled = true;
          await App.Write.commitAnalysisReport();
          if (!App.Write.isDryRun()) {
            App.UI.showToast('Report committed to repository', 'success');
          }
        } catch (err) {
          App.UI.showToast('Commit failed: ' + err.message, 'error');
        } finally {
          btnCommit.disabled = false;
        }
      });

      const btnGit = _createBtn('Copy Git Commands', 'btn--secondary', () => {
        const cmds = App.Export.generateGitCommands();
        navigator.clipboard.writeText(cmds).then(() => {
          App.UI.showToast('Git commands copied to clipboard', 'success');
        }).catch(() => {
          App.UI.showToast('Copy failed — see preview below', 'warning');
        });
      });

      actions.appendChild(btnTxt);
      actions.appendChild(btnJson);
      actions.appendChild(btnCommit);
      actions.appendChild(btnGit);
      body.appendChild(actions);

      // ── Dry-run notice ────────────────────────────────────────────────
      if (App.Write.isDryRun()) {
        const notice = document.createElement('div');
        notice.className = 'export-notice';
        notice.textContent = 'Dry-run mode is ON — "Commit Report to Repo" will preview only.';
        body.appendChild(notice);
      }

      // ── Preview area ──────────────────────────────────────────────────
      const previewLabel = document.createElement('div');
      previewLabel.className   = 'section-divider';
      previewLabel.textContent = 'TXT Report Preview';
      body.appendChild(previewLabel);

      const pre = document.createElement('pre');
      pre.className = 'export-preview';
      pre.textContent = App.Export.generateTxtReport();
      body.appendChild(pre);
    });
  }

  /**
   * Create a styled button.
   * @param {string}   label
   * @param {string}   cls      Extra CSS class (e.g. 'btn--primary')
   * @param {Function} handler  Click handler
   * @returns {HTMLButtonElement}
   */
  function _createBtn(label, cls, handler) {
    const btn = document.createElement('button');
    btn.type      = 'button';
    btn.className = `btn ${cls}`;
    btn.textContent = label;
    btn.addEventListener('click', handler);
    return btn;
  }

  // ─── Expose ─────────────────────────────────────────────────────────────

  window.App.ExportUI = { onPanelActivate };

})();
