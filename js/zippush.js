/**
 * zippush.js — ZIP Push panel UI
 *
 * Handles drop zone, file list rendering, form state, and delegates
 * push flow to window.App.ZipPush.runPush().
 *
 * Depends on: zippush-zip.js (ZipParser), zippush-push.js (ZipPush)
 * Exposes: window.App.zipPush = { init }
 */
(function () {
  'use strict';
  window.App = window.App || {};

  let _dropzone, _fileInput, _filelist, _repoInput, _branchInput;
  let _msgInput, _pushBtn, _progressList, _resultArea;
  let _entries = []; // non-skipped parsed ZIP entries

  function repoOwnerName() {
    const parts = _repoInput.value.trim().split('/');
    return (parts.length === 2 && parts[0] && parts[1])
      ? { owner: parts[0], repo: parts[1] } : null;
  }

  function updateButtonState() {
    _pushBtn.disabled = !(_entries.length > 0 && _msgInput.value.trim() && repoOwnerName());
  }

  function makeFileRow(entry) {
    const li   = document.createElement('li');
    const icon = document.createElement('span');
    const text = document.createElement('span');
    li.className   = 'zippush__file';
    icon.className = 'zippush__file-icon';
    text.className = 'zippush__file-name';
    if (entry.skipped) {
      li.classList.add('zippush__file--skipped');
      icon.textContent = '\u2717'; // ✗
      text.textContent = entry.path + ' (skipped)';
    } else if (entry.binary) {
      li.classList.add('zippush__file--binary');
      icon.textContent = '\u26A0'; // ⚠
      text.textContent = entry.path + ' (binary \u2014 base64)';
    } else {
      icon.textContent = '\u2713'; // ✓
      text.textContent = entry.path + '  (' + (entry.content.length / 1024).toFixed(1) + ' KB)';
    }
    li.appendChild(icon);
    li.appendChild(document.createTextNode(' '));
    li.appendChild(text);
    return li;
  }

  function renderFileList(allEntries) {
    _filelist.textContent = '';
    _entries = allEntries.filter(e => !e.skipped);
    allEntries.forEach(e => _filelist.appendChild(makeFileRow(e)));
    updateButtonState();
  }

  async function loadZip(file) {
    _resultArea.textContent = '';
    try {
      const all = await window.App.ZipParser.parseZip(await file.arrayBuffer());
      renderFileList(all);
      _dropzone.querySelector('.zippush__dropzone-label').textContent = file.name;
    } catch (err) {
      const p = document.createElement('p');
      p.className = 'zippush__result zippush__result--error';
      p.textContent = 'ZIP parse failed: ' + err.message;
      _resultArea.appendChild(p);
    }
  }

  function onDragOver(e) { e.preventDefault(); _dropzone.classList.add('zippush__dropzone--active'); }
  function onDragLeave() { _dropzone.classList.remove('zippush__dropzone--active'); }
  function onDrop(e) {
    e.preventDefault();
    _dropzone.classList.remove('zippush__dropzone--active');
    const f = e.dataTransfer.files[0];
    if (f && f.name.endsWith('.zip')) loadZip(f);
  }

  function onPushClick() {
    const rr = repoOwnerName();
    if (!rr) return;
    _pushBtn.disabled = true;
    window.App.ZipPush.runPush({
      owner: rr.owner, repo: rr.repo,
      branch:       _branchInput.value.trim() || 'main',
      message:      _msgInput.value.trim(),
      entries:      _entries,
      progressList: _progressList,
      resultArea:   _resultArea,
      onDone:       updateButtonState
    });
  }

  function init() {
    _dropzone     = document.getElementById('zippush-dropzone');
    _fileInput    = document.getElementById('zippush-file-input');
    _filelist     = document.getElementById('zippush-filelist');
    _repoInput    = document.getElementById('zippush-repo');
    _branchInput  = document.getElementById('zippush-branch');
    _msgInput     = document.getElementById('zippush-message');
    _pushBtn      = document.getElementById('zippush-push-btn');
    _progressList = document.getElementById('zippush-progress');
    _resultArea   = document.getElementById('zippush-result');

    // Pre-fill repo from connected state; keep in sync on reconnect
    const stateRepo = window.App.State.get('repo');
    if (stateRepo) _repoInput.value = stateRepo.owner + '/' + stateRepo.repo;
    window.App.State.subscribe('repo', val => {
      if (val) _repoInput.value = val.owner + '/' + val.repo;
    });

    _dropzone.addEventListener('dragover',  onDragOver);
    _dropzone.addEventListener('dragleave', onDragLeave);
    _dropzone.addEventListener('drop',      onDrop);
    _dropzone.addEventListener('click',     () => _fileInput.click());
    _fileInput.addEventListener('change', e => { const f = e.target.files[0]; if (f) loadZip(f); });
    _pushBtn.addEventListener('click',   onPushClick);
    _msgInput.addEventListener('input',  updateButtonState);
    _repoInput.addEventListener('input', updateButtonState);
  }

  window.App.zipPush = { init };
})();
