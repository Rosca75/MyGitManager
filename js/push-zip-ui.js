/**
 * push-zip-ui.js — Panel DOM builder for the Push via Zip feature
 *
 * Constructs #panel-push-zip contents on first activation.
 * Action logic lives in push-zip-actions.js.
 * Depends on: state.js, write.js, ui.js
 */
(function () {
  'use strict';
  window.App = window.App || {};

  /** Shared state — accessed by push-zip-actions.js via App.PushZipUI.refs */
  const _refs = {
    branchSelect: null, messageInput: null, fileInput: null,
    fileListEl: null, progressFill: null, progressText: null,
    logEl: null, validateBtn: null, pushBtn: null, dropzone: null,
    zipFiles: [], initialized: false, validated: false
  };

  function _el(tag, cls, text) {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text) e.textContent = text;
    return e;
  }

  function init() {
    if (_refs.initialized) { _refreshBranches(); return; }
    const body = document.querySelector('#panel-push-zip .panel__body');
    if (!body) return;
    body.textContent = '';
    const wrap = _el('div', 'push-zip');

    // Branch row
    const brRow = _el('div', 'push-zip__row');
    brRow.appendChild(_el('label', 'push-zip__label', 'Branch'));
    _refs.branchSelect = _el('select', 'push-zip__branch-select');
    brRow.appendChild(_refs.branchSelect);
    wrap.appendChild(brRow);

    // Commit message row
    const msgRow = _el('div', 'push-zip__row');
    msgRow.appendChild(_el('label', 'push-zip__label', 'Commit message'));
    _refs.messageInput = _el('input', 'push-zip__message-input');
    _refs.messageInput.type = 'text';
    _refs.messageInput.placeholder = 'feat: my changes';
    msgRow.appendChild(_refs.messageInput);
    wrap.appendChild(msgRow);

    // Dropzone
    _refs.dropzone = _el('div', 'push-zip__dropzone');
    _refs.dropzone.appendChild(_el('span', null, 'Drop zip here or click to browse'));
    _refs.fileInput = _el('input', 'push-zip__file-input');
    _refs.fileInput.type = 'file';
    _refs.fileInput.accept = '.zip';
    _refs.dropzone.appendChild(_refs.fileInput);
    _refs.fileInput.addEventListener('change', () => {
      if (_refs.fileInput.files[0]) App.PushZipActions?.handleZip(_refs.fileInput.files[0]);
    });
    _refs.dropzone.addEventListener('click', () => _refs.fileInput.click());
    _refs.dropzone.addEventListener('dragover', (e) => {
      e.preventDefault(); _refs.dropzone.classList.add('push-zip__dropzone--dragover');
    });
    _refs.dropzone.addEventListener('dragleave', () => {
      _refs.dropzone.classList.remove('push-zip__dropzone--dragover');
    });
    _refs.dropzone.addEventListener('drop', (e) => {
      e.preventDefault(); _refs.dropzone.classList.remove('push-zip__dropzone--dragover');
      const f = e.dataTransfer?.files?.[0];
      if (f) App.PushZipActions?.handleZip(f);
    });
    wrap.appendChild(_refs.dropzone);

    // File list
    _refs.fileListEl = _el('div', 'push-zip__file-list');
    wrap.appendChild(_refs.fileListEl);

    // Buttons
    const btnRow = _el('div', 'push-zip__btn-row');
    _refs.validateBtn = _el('button', 'btn btn--secondary', 'Validate');
    _refs.validateBtn.type = 'button';
    _refs.validateBtn.addEventListener('click', () => App.PushZipActions?.validate());
    btnRow.appendChild(_refs.validateBtn);
    _refs.pushBtn = _el('button', 'btn btn--primary', 'Push to GitHub');
    _refs.pushBtn.type = 'button';
    _refs.pushBtn.disabled = true;
    _refs.pushBtn.addEventListener('click', () => App.PushZipActions?.doPush());
    btnRow.appendChild(_refs.pushBtn);
    wrap.appendChild(btnRow);

    // Progress
    const pw = _el('div', 'push-zip__progress');
    const bar = _el('div', 'push-zip__progress-bar');
    _refs.progressFill = _el('div', 'push-zip__progress-fill');
    bar.appendChild(_refs.progressFill);
    pw.appendChild(bar);
    _refs.progressText = _el('span', 'push-zip__progress-text');
    pw.appendChild(_refs.progressText);
    wrap.appendChild(pw);

    // Log
    wrap.appendChild(_el('div', 'push-zip__log-label', 'Log'));
    _refs.logEl = _el('div', 'push-zip__log');
    wrap.appendChild(_refs.logEl);

    body.appendChild(wrap);
    _refreshBranches();
    _refs.initialized = true;
  }

  function _refreshBranches() {
    if (!_refs.branchSelect) return;
    const branches = App.State.get('branches') || [];
    const def = App.Write.repoCtx()?.defaultBranch || 'main';
    _refs.branchSelect.textContent = '';
    (branches.length > 0 ? branches : [{ name: def }]).forEach((b) => {
      const name = b.name || b;
      const opt = _el('option', null, name);
      opt.value = name;
      if (name === def) opt.selected = true;
      _refs.branchSelect.appendChild(opt);
    });
  }

  if (window.App.State) {
    App.State.subscribe('currentPanel', (id) => {
      if (id === 'panel-push-zip' && App.State.get('repo')) init();
    });
    App.State.subscribe('branches', () => { if (_refs.initialized) _refreshBranches(); });
  }

  window.App.PushZipUI = { init, refs: _refs };
})();
