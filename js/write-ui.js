/**
 * write-ui.js — Dry-run toggle and operation log enhancements
 *
 * Wires the header dry-run toggle, syncs the legacy Actions panel toggle,
 * and adds Clear/Copy buttons + enhanced rendering to the operation log.
 *
 * Blueprint reference: §3.8, §7, §14 Phase 4
 */
(function () {
  'use strict';

  window.App = window.App || {};

  // ─── Dry-run toggle ─────────────────────────────────────────────────────

  function initDryRunToggle() {
    App.State.set('dryRun', true);
    const toggle = document.getElementById('dry-run-header-toggle');
    const badge  = document.getElementById('dry-run-badge');
    if (!toggle) return;
    toggle.checked = true;
    _updateBadge(badge, true);
    toggle.addEventListener('change', () => {
      App.State.set('dryRun', toggle.checked);
      _updateBadge(badge, toggle.checked);
    });
  }

  function _updateBadge(badge, isDry) {
    if (!badge) return;
    badge.textContent = isDry ? 'DRY RUN' : 'LIVE';
    badge.className = isDry
      ? 'dry-run-badge dry-run-badge--dry'
      : 'dry-run-badge dry-run-badge--live';
  }

  function _syncLegacyToggle() {
    const legacy = document.getElementById('dry-run-toggle');
    if (!legacy) return;
    App.State.subscribe('dryRun', (val) => { legacy.checked = val !== false; });
    legacy.addEventListener('change', () => {
      App.State.set('dryRun', legacy.checked);
      const ht = document.getElementById('dry-run-header-toggle');
      if (ht) ht.checked = legacy.checked;
      _updateBadge(document.getElementById('dry-run-badge'), legacy.checked);
    });
  }

  // ─── Op-log buttons ─────────────────────────────────────────────────────

  function initOpLogButtons() {
    const header = document.querySelector('.op-log__header');
    if (!header) return;

    const group = document.createElement('span');
    group.className = 'op-log__btn-group';

    const clearBtn = document.createElement('button');
    clearBtn.type = 'button';
    clearBtn.className = 'btn btn--ghost btn--sm';
    clearBtn.textContent = 'Clear';
    clearBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      App.State.set('operationLog', []);
      const c = document.getElementById('op-log-entries');
      if (c) while (c.firstChild) c.removeChild(c.firstChild);
      const n = document.getElementById('op-log-count');
      if (n) n.textContent = '0';
    });

    const copyBtn = document.createElement('button');
    copyBtn.type = 'button';
    copyBtn.className = 'btn btn--ghost btn--sm';
    copyBtn.textContent = 'Copy';
    copyBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      const log = App.State.get('operationLog') || [];
      const text = log.map(en => {
        const pre = en.dryRun ? '[DRY RUN] ' : '';
        return `${en.time} ${pre}${en.method} ${en.status} ${en.url} ${en.ms ? en.ms + 'ms' : ''}`;
      }).join('\n');
      navigator.clipboard.writeText(text)
        .then(() => App.UI.showToast('Operation log copied', 'success'))
        .catch(() => App.UI.showToast('Copy failed', 'warning'));
    });

    group.appendChild(clearBtn);
    group.appendChild(copyBtn);
    const icon = header.querySelector('.op-log__toggle-icon');
    if (icon) header.insertBefore(group, icon);
    else header.appendChild(group);
  }

  // ─── Enhanced op-log renderer ───────────────────────────────────────────

  function initEnhancedRenderer() {
    if (!App.State) return;
    App.State.subscribe('operationLog', _renderEnhancedOpLog);
  }

  function _renderEnhancedOpLog(entries) {
    if (!entries?.length) return;
    const container = document.getElementById('op-log-entries');
    const countEl   = document.getElementById('op-log-count');
    if (!container) return;
    if (countEl) countEl.textContent = entries.length;
    while (container.firstChild) container.removeChild(container.firstChild);

    entries.forEach(entry => {
      const row = document.createElement('div');
      row.className = 'op-log__entry';
      if (entry.dryRun) row.classList.add('op-log__entry--dry-run');
      else if (entry.method !== 'GET') row.classList.add('op-log__entry--write');

      _addSpan(row, 'op-log__entry-time', entry.time);
      if (entry.dryRun) _addSpan(row, 'op-log__entry-prefix', '[DRY RUN] ');
      _addSpan(row, `op-log__entry-method op-log__entry-method--${entry.method.toLowerCase()}`, entry.method);
      const sc = entry.status === 'DRY' ? 'dry' : entry.status >= 400 ? 'err' : entry.status >= 300 ? 'warn' : 'ok';
      _addSpan(row, `op-log__entry-status op-log__entry-status--${sc}`, entry.status || 'ERR');
      const u = _addSpan(row, 'op-log__entry-url', entry.url.replace('https://api.github.com', ''));
      u.title = entry.url;
      _addSpan(row, 'op-log__entry-duration', entry.ms ? `${entry.ms}ms` : '');
      if (entry.summary) _addSpan(row, 'op-log__entry-summary', entry.summary);
      container.appendChild(row);
    });
  }

  function _addSpan(parent, cls, text) {
    const s = document.createElement('span');
    s.className = cls;
    s.textContent = text;
    parent.appendChild(s);
    return s;
  }

  // ─── Bootstrap ──────────────────────────────────────────────────────────

  function init() {
    initDryRunToggle();
    _syncLegacyToggle();
    initOpLogButtons();
    initEnhancedRenderer();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else { init(); }
  window.App.WriteUI = { init };
})();
