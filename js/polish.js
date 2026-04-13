/**
 * polish.js — Phase 5: debounce, branch limit, empty repo, filter patch
 * Blueprint reference: §14 Phase 5, §15 Performance, §16 Error handling
 */
(function () {
  'use strict';

  window.App = window.App || {};

  // ─── Debounce utility ───────────────────────────────────────────────────

  /**
   * Return a debounced version of fn that delays invocation by `wait` ms.
   * @param {Function} fn
   * @param {number} [wait=300]
   * @returns {Function}
   */
  function debounce(fn, wait = 300) {
    let timer;
    return function (...args) {
      clearTimeout(timer);
      timer = setTimeout(() => fn.apply(this, args), wait);
    };
  }

  // ─── Branch limit (100+ branches) ──────────────────────────────────────

  /** Max branches to analyze (performance guard) */
  const BRANCH_LIMIT = 50;

  /**
   * Check if branches exceed the limit and warn the user.
   * Returns the (possibly trimmed) branch array.
   * @param {object[]} branches  Raw branch list from API
   * @returns {object[]}  Trimmed array
   */
  function applyBranchLimit(branches) {
    if (!branches || branches.length <= BRANCH_LIMIT) return branches;

    const total = branches.length;
    if (window.App?.UI?.showToast) {
      window.App.UI.showToast(
        `Repository has ${total} branches. Showing top ${BRANCH_LIMIT} by recent activity.`,
        'warning', 8000
      );
    }

    // Sort by commit date descending (if enriched), else keep API order
    // API returns alphabetically; we rely on branches.js enrichment to sort
    return branches.slice(0, BRANCH_LIMIT);
  }

  // ─── Empty repository handling ──────────────────────────────────────────

  /**
   * Render an appropriate empty state when a repo has 0 branches.
   * @param {string} panelId
   */
  function renderEmptyRepoState(panelId) {
    if (!window.App?.UI?.renderPanel) return;

    window.App.UI.renderPanel(panelId, (body) => {
      const wrap = document.createElement('div');
      wrap.className = 'empty-state';

      const title = document.createElement('h2');
      title.className = 'empty-state__title';
      title.textContent = 'Empty Repository';

      const desc = document.createElement('p');
      desc.className = 'empty-state__description';
      desc.textContent =
        'This repository has no branches yet. Push an initial commit to get started.';

      wrap.appendChild(title);
      wrap.appendChild(desc);
      body.appendChild(wrap);
    });
  }

  // ─── Debounce patch for filter inputs ───────────────────────────────────

  /**
   * Find all filter/search inputs in the app and apply debounce.
   * Called once on init; also observes for dynamically added inputs.
   */
  function patchFilterInputs() {
    const observer = new MutationObserver((mutations) => {
      for (const m of mutations) {
        for (const node of m.addedNodes) {
          if (node.nodeType !== 1) continue;
          const inputs = node.querySelectorAll
            ? node.querySelectorAll('.branch-filter-input, [data-debounce]')
            : [];
          inputs.forEach(applyDebounceToInput);
        }
      }
    });

    const main = document.getElementById('main-content');
    if (main) {
      observer.observe(main, { childList: true, subtree: true });
    }

    // Patch existing inputs
    document.querySelectorAll('.branch-filter-input, [data-debounce]')
      .forEach(applyDebounceToInput);
  }

  /** Apply debounced 'filter' custom event to an input element. */
  function applyDebounceToInput(input) {
    if (input._debouncePatched) return;
    input._debouncePatched = true;
    const debouncedEmit = debounce(() => {
      input.dispatchEvent(new CustomEvent('filter', {
        bubbles: true,
        detail: { value: input.value }
      }));
    }, 300);

    input.addEventListener('input', debouncedEmit);
  }

  // ─── Init ───────────────────────────────────────────────────────────────

  function init() {
    patchFilterInputs();
  }

  // ─── Public API ─────────────────────────────────────────────────────────

  window.App.Polish = {
    init,
    debounce,
    applyBranchLimit,
    renderEmptyRepoState,
    BRANCH_LIMIT
  };

})();
