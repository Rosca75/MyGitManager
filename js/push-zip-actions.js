/**
 * push-zip-actions.js — Validation, zip handling, and push logic
 *
 * Accesses shared DOM refs via App.PushZipUI.refs.
 * Depends on: push-zip-ui.js, push-zip.js, api.js, write.js, ui.js
 */
(function () {
  'use strict';
  window.App = window.App || {};

  function R() { return App.PushZipUI.refs; }

  function addLog(msg, ok) {
    const el = R().logEl;
    if (!el) return;
    const line = document.createElement('div');
    line.className = ok === false
      ? 'push-zip__log-entry push-zip__log-entry--err'
      : 'push-zip__log-entry push-zip__log-entry--ok';
    line.textContent = `${new Date().toLocaleTimeString()} ${ok === false ? '\u2717' : '\u2713'} ${msg}`;
    el.appendChild(line);
    el.scrollTop = el.scrollHeight;
  }

  function clearLog() { const el = R().logEl; if (el) el.textContent = ''; }

  function setButtons(validating, pushing) {
    const r = R();
    if (r.validateBtn) r.validateBtn.disabled = validating || pushing;
    if (r.pushBtn) r.pushBtn.disabled = !r.validated || pushing;
  }

  function resetProgress() {
    const r = R();
    if (r.progressFill) r.progressFill.style.width = '0%';
    if (r.progressText) r.progressText.textContent = '';
  }

  async function handleZip(file) {
    const r = R();
    clearLog(); r.validated = false; setButtons(false, false);
    r.zipFiles = []; renderFileList(); resetProgress();
    if (typeof JSZip === 'undefined') { App.UI.showToast('JSZip library not loaded', 'error'); return; }
    try {
      const zip = await JSZip.loadAsync(file);
      for (const [path, entry] of Object.entries(zip.files)) {
        if (entry.dir) continue;
        r.zipFiles.push({ path, contentBase64: await entry.async('base64') });
      }
      if (r.zipFiles.length === 0) { App.UI.showToast('Zip contains no files', 'warning'); return; }
      addLog(`Loaded ${r.zipFiles.length} file(s) from ${file.name}`, true);
      renderFileList();
    } catch (err) {
      App.UI.showToast('Invalid zip file', 'error');
      addLog('Failed to read zip: ' + err.message, false);
    }
  }

  function renderFileList() {
    const el = R().fileListEl, files = R().zipFiles;
    if (!el) return;
    el.textContent = '';
    if (files.length === 0) return;
    const h = document.createElement('div');
    h.className = 'push-zip__file-header';
    h.textContent = `Files in zip: ${files.length}`;
    el.appendChild(h);
    files.forEach((f) => {
      const row = document.createElement('div');
      row.className = 'push-zip__file-item';
      const p = document.createElement('span');
      p.className = 'push-zip__file-path'; p.textContent = f.path;
      const s = document.createElement('span');
      s.className = 'push-zip__file-size';
      s.textContent = (f.contentBase64.length * 0.75 / 1024).toFixed(1) + ' KB';
      row.append(p, s);
      el.appendChild(row);
    });
  }

  async function validate() {
    const r = R();
    clearLog(); r.validated = false; setButtons(true, false);
    let ok = true;
    const fail = (m) => { addLog(m, false); ok = false; };
    const pass = (m) => { addLog(m, true); };
    App.API.getToken() ? pass('PAT is loaded') : fail('No PAT loaded');
    App.Write.repoCtx() ? pass('Repository connected') : fail('Not connected');
    r.zipFiles.length > 0 ? pass(`${r.zipFiles.length} file(s) loaded`) : fail('No files in zip');
    (r.messageInput?.value || '').trim() ? pass('Commit message set') : fail('Commit message is empty');
    const big = r.zipFiles.filter(f => f.contentBase64.length * 0.75 > 100_000_000);
    big.length === 0 ? pass('All files under 100 MB') : fail(`${big.length} file(s) exceed 100 MB`);
    if (ok) {
      const branch = r.branchSelect?.value;
      try {
        const ctx = App.Write.repoCtx();
        await App.API.ghFetch(
          `/repos/${ctx.owner}/${ctx.repo}/git/refs/heads/${encodeURIComponent(branch)}`,
          { skipCache: true }
        );
        pass(`Branch "${branch}" exists`);
      } catch { fail(`Branch "${branch}" not found`); }
    }
    if (App.Write.isDryRun()) addLog('Dry-run is ON — push will be simulated only', null);
    r.validated = ok; setButtons(false, false);
    addLog(ok ? 'All checks passed' : 'Validation failed — fix issues above', ok);
  }

  async function doPush() {
    const r = R(), branch = r.branchSelect?.value;
    const msg = (r.messageInput?.value || '').trim();
    if (!msg || r.zipFiles.length === 0) { App.UI.showToast('Missing commit message or files', 'warning'); return; }
    if (!App.Write.isDryRun()) {
      if (!App.Write.confirmWrite(`Push ${r.zipFiles.length} file(s) to "${branch}"\nCommit: ${msg}`)) {
        App.UI.showToast('Push cancelled', 'warning'); return;
      }
    }
    clearLog(); setButtons(false, true); resetProgress();
    const onProgress = (step, total, m) => {
      if (r.progressFill) r.progressFill.style.width = Math.round((step / total) * 100) + '%';
      if (r.progressText) r.progressText.textContent = `${step} / ${total}`;
      addLog(m, true);
    };
    const result = await App.PushZip.pushFiles(r.zipFiles, msg, branch, onProgress);
    setButtons(false, false);
    if (result.success) addLog(`Push succeeded — commit ${result.commitSha}`, true);
    else result.errors.forEach(e => addLog(e, false));
  }

  window.App.PushZipActions = { handleZip, validate, doPush };
})();
