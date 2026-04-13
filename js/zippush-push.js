/**
 * zippush-push.js — Push flow orchestration for ZIP Push
 *
 * Coordinates the 5-step GitHub Git Trees API sequence:
 *   getRef → getCommit → createTree → createCommit → updateRef
 *
 * Manages progress list DOM updates and result/error display.
 * Exposes: window.App.ZipPush = { runPush }
 */
(function () {
  'use strict';
  window.App = window.App || {};

  const STEPS = [
    'Fetching branch ref',
    'Fetching base tree',
    'Creating tree',
    'Creating commit',
    'Updating branch ref'
  ];

  /** Build the initial progress step list in the DOM. */
  function resetProgress(list) {
    list.textContent = '';
    STEPS.forEach(label => {
      const li = document.createElement('li');
      li.className = 'zippush__progress-step';
      li.textContent = '\u25CB ' + label + '...'; // ○
      list.appendChild(li);
    });
  }

  /** Update a single step to done or error state. */
  function setStep(list, i, status, msg) {
    const li = list.children[i];
    if (!li) return;
    li.className = 'zippush__progress-step zippush__progress-step--' + status;
    const icon = status === 'done' ? '\u2713 ' : '\u2717 '; // ✓ / ✗
    li.textContent = icon + (msg || STEPS[i]);
  }

  /** Show an error message in the result area. */
  function showError(el, msg) {
    el.textContent = '';
    const p = document.createElement('p');
    p.className = 'zippush__result zippush__result--error';
    p.textContent = '\u2717 ' + msg;
    el.appendChild(p);
  }

  /** Show the success banner with a link to the commit on GitHub. */
  function showResult(el, sha, owner, repo, message) {
    el.textContent = '';
    const div = document.createElement('div');
    div.className = 'zippush__result';
    const p = document.createElement('p');
    p.textContent = '\u2192 ' + sha.slice(0, 7) + '  \u201c' + message + '\u201d';
    const a = document.createElement('a');
    a.href   = 'https://github.com/' + owner + '/' + repo + '/commit/' + sha;
    a.target = '_blank';
    a.rel    = 'noopener noreferrer';
    a.textContent = 'View on GitHub \u2197';
    div.appendChild(p);
    div.appendChild(a);
    el.appendChild(div);
  }

  /**
   * Run the full push flow.
   * @param {object} params
   * @param {string}   params.owner
   * @param {string}   params.repo
   * @param {string}   params.branch
   * @param {string}   params.message
   * @param {Array}    params.entries    parsed zip entries (non-skipped)
   * @param {Element}  params.progressList  <ul> for step indicators
   * @param {Element}  params.resultArea    container for success/error
   * @param {Function} [params.onDone]  called on success
   */
  async function runPush(params) {
    const { owner, repo, branch, message, entries, progressList, resultArea, onDone } = params;
    resetProgress(progressList);
    const API = window.App.API;
    let tipSha, treeSha, newTree, newCommit;

    try {
      tipSha = await API.getRef(owner, repo, branch);
      setStep(progressList, 0, 'done');
    } catch (e) { setStep(progressList, 0, 'error', e.message); showError(resultArea, e.message); return; }

    try {
      treeSha = await API.getCommit(owner, repo, tipSha);
      setStep(progressList, 1, 'done');
    } catch (e) { setStep(progressList, 1, 'error', e.message); showError(resultArea, e.message); return; }

    const files = entries.map(e => {
      const f = { path: e.path, content: e.content };
      if (e.encoding === 'base64') f.encoding = 'base64';
      return f;
    });

    try {
      newTree = await API.createTree(owner, repo, treeSha, files);
      setStep(progressList, 2, 'done', 'Creating tree (' + files.length + ' files)');
    } catch (e) { setStep(progressList, 2, 'error', e.message); showError(resultArea, e.message); return; }

    try {
      newCommit = await API.createCommit(owner, repo, message, newTree, tipSha);
      setStep(progressList, 3, 'done');
    } catch (e) { setStep(progressList, 3, 'error', e.message); showError(resultArea, e.message); return; }

    try {
      await API.updateRef(owner, repo, branch, newCommit);
      setStep(progressList, 4, 'done');
    } catch (e) {
      setStep(progressList, 4, 'error', e.message);
      // Surface the dangling commit SHA so the user can recover manually
      showError(resultArea, e.message + '\nDangling commit SHA: ' + newCommit);
      return;
    }

    showResult(resultArea, newCommit, owner, repo, message);
    if (onDone) onDone();
  }

  window.App.ZipPush = { runPush };
})();
