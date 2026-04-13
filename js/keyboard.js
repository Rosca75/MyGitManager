/**
 * keyboard.js — Enhanced keyboard navigation for Phase 5
 *
 * Provides:
 *  - Escape key to close modals/overlays and expanded panels
 *  - Arrow key navigation within data tables
 *  - Tab order enforcement for interactive elements
 *
 * Blueprint reference: §14 Phase 5 — Keyboard navigation
 */
(function () {
  'use strict';

  window.App = window.App || {};

  // ─── Escape key: close topmost modal/overlay ────────────────────────────

  /**
   * Close the topmost open overlay or expanded panel.
   * Priority: confirm-overlay > op-log expanded > branch expand rows.
   */
  function handleEscape() {
    // 1. Confirmation dialogs (highest priority)
    const overlay = document.querySelector('.confirm-overlay');
    if (overlay) {
      // Look for Cancel button and click it
      const cancelBtn = overlay.querySelector('.btn--secondary, .btn--ghost');
      if (cancelBtn) {
        cancelBtn.click();
      } else {
        overlay.remove();
      }
      return;
    }

    // 2. Expanded operation log
    const opLog = document.querySelector('.op-log--expanded');
    if (opLog) {
      opLog.classList.remove('op-log--expanded');
      return;
    }

    // 3. Expanded branch rows
    const expandRow = document.querySelector('.branch-expand-row');
    if (expandRow) {
      const prevRow = expandRow.previousElementSibling;
      expandRow.remove();
      if (prevRow) {
        prevRow.classList.remove('branch-row--expanded');
        prevRow.focus();
      }
    }
  }

  // ─── Arrow key navigation in tables ─────────────────────────────────────

  /**
   * Navigate table rows with arrow keys. Up/Down move focus between rows.
   * Enter/Space activates the focused row (triggers click).
   * @param {KeyboardEvent} e
   */
  function handleTableArrowKeys(e) {
    const row = e.target.closest('tr');
    if (!row) return;
    const tbody = row.closest('tbody');
    if (!tbody) return;

    const rows = Array.from(tbody.querySelectorAll('tr:not(.branch-expand-row)'));
    const idx = rows.indexOf(row);
    if (idx === -1) return;

    if (e.key === 'ArrowDown' && idx < rows.length - 1) {
      e.preventDefault();
      rows[idx + 1].focus();
    } else if (e.key === 'ArrowUp' && idx > 0) {
      e.preventDefault();
      rows[idx - 1].focus();
    } else if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      row.click();
    }
  }

  // ─── Make table rows focusable ──────────────────────────────────────────

  /**
   * Observe DOM for new tables and add tabindex to rows.
   * Uses MutationObserver to catch dynamically rendered tables.
   */
  function initTableFocusability() {
    function makeRowsFocusable(container) {
      const rows = container.querySelectorAll('.data-table tbody tr');
      rows.forEach(row => {
        if (!row.hasAttribute('tabindex')) {
          row.setAttribute('tabindex', '0');
        }
      });
    }

    // Initial pass
    makeRowsFocusable(document);

    // Watch for dynamic content
    const observer = new MutationObserver((mutations) => {
      for (const m of mutations) {
        for (const node of m.addedNodes) {
          if (node.nodeType === 1) makeRowsFocusable(node);
        }
      }
    });

    const main = document.getElementById('main-content');
    if (main) {
      observer.observe(main, { childList: true, subtree: true });
    }
  }

  // ─── Init ───────────────────────────────────────────────────────────────

  function init() {
    // Global escape handler
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') handleEscape();
    });

    // Table arrow key delegation
    document.addEventListener('keydown', (e) => {
      if (['ArrowUp', 'ArrowDown', 'Enter', ' '].includes(e.key)) {
        if (e.target.closest('.data-table tbody')) {
          handleTableArrowKeys(e);
        }
      }
    });

    initTableFocusability();
  }

  // ─── Public API ─────────────────────────────────────────────────────────
  window.App.Keyboard = { init };

})();
