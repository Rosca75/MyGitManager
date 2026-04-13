/**
 * branch-tree-ui.js — Visual branch graph: orchestration + mouse interaction
 * Fetches commit data, delegates layout to BranchGraph and drawing to BranchGraphDraw.
 */
(function () {
  'use strict';

  window.App = window.App || {};

  let _layout = null;
  let _canvas = null;
  let _tooltip = null;

  // ─── Public: render the graph ───────────────────────────────────────────

  /**
   * Render the visual branch graph into a container.
   * @param {HTMLElement} container
   * @param {object[]} branches  Enriched branch array from Branches module
   */
  async function render(container, branches) {
    // Clean up any previously appended tooltip
    if (_tooltip && _tooltip.parentNode) {
      _tooltip.parentNode.removeChild(_tooltip);
      _tooltip = null;
    }
    while (container.firstChild) container.removeChild(container.firstChild);

    if (!branches || branches.length === 0) {
      const msg = document.createElement('p');
      msg.className = 'text-muted text-sm';
      msg.textContent = 'No branches to visualize.';
      container.appendChild(msg);
      return;
    }

    // Show loading state
    const loader = document.createElement('div');
    loader.className = 'branch-graph__loading';
    loader.textContent = 'Loading commit history for graph…';
    container.appendChild(loader);

    // Fetch data in parallel
    const repoState = App.State.get('repo');
    if (!repoState) return;
    const { owner, repo, data: repoData } = repoState;
    const defaultBranch = repoData?.default_branch || 'main';

    const [commitMap, compareMap] = await Promise.all([
      fetchCommits(branches, owner, repo),
      fetchCompares(branches, owner, repo, defaultBranch)
    ]);

    // Remove loader
    while (container.firstChild) container.removeChild(container.firstChild);

    // Create canvas wrapper
    const wrapper = document.createElement('div');
    wrapper.className = 'branch-graph__wrapper';
    container.appendChild(wrapper);

    _canvas = document.createElement('canvas');
    _canvas.className = 'branch-graph__canvas';
    wrapper.appendChild(_canvas);

    // Tooltip element
    _tooltip = document.createElement('div');
    _tooltip.className = 'branch-graph__tooltip';
    document.body.appendChild(_tooltip);

    // Compute layout and draw
    const canvasWidth = Math.max(wrapper.clientWidth, 600);
    _layout = App.BranchGraph.computeLayout(branches, commitMap, compareMap, canvasWidth);
    App.BranchGraphDraw.draw(_canvas, _layout);

    // Wire mouse events
    _canvas.addEventListener('mousemove', onMouseMove);
    _canvas.addEventListener('mouseleave', hideTooltip);
    _canvas.addEventListener('click', onCanvasClick);
  }

  // ─── Data fetching ──────────────────────────────────────────────────────

  async function fetchCommits(branches, owner, repo) {
    const map = {};
    await Promise.allSettled(branches.map(async b => {
      try {
        map[b.name] = await App.API.getCommits(owner, repo, b.name, 1, 15);
      } catch (_) { map[b.name] = []; }
    }));
    return map;
  }

  async function fetchCompares(branches, owner, repo, defaultBranch) {
    const map = {};
    await Promise.allSettled(branches.filter(b => !b.isDefault).map(async b => {
      try {
        map[b.name] = await App.API.compareBranches(owner, repo, defaultBranch, b.name);
      } catch (_) { map[b.name] = null; }
    }));
    return map;
  }

  // ─── Mouse interaction ──────────────────────────────────────────────────

  function onMouseMove(e) {
    if (!_layout || !_tooltip) return;
    const rect = _canvas.getBoundingClientRect();
    const mx = e.clientX - rect.left;
    const my = e.clientY - rect.top;
    const hit = findNearestNode(mx, my);

    if (hit) {
      _tooltip.style.left = (e.clientX + 12) + 'px';
      _tooltip.style.top = (e.clientY - 10) + 'px';
      _tooltip.textContent = '';

      const sha = document.createElement('div');
      sha.className = 'branch-graph__tooltip-sha';
      sha.textContent = hit.commit.sha.slice(0, 7) + ' on ' + hit.lane.name;
      _tooltip.appendChild(sha);

      const msg = document.createElement('div');
      msg.className = 'branch-graph__tooltip-msg';
      msg.textContent = hit.commit.msg || '(no message)';
      _tooltip.appendChild(msg);

      const meta = document.createElement('div');
      meta.className = 'branch-graph__tooltip-meta';
      meta.textContent = hit.commit.author + ' · '
        + (hit.commit.date ? App.UI.formatRelativeDate(hit.commit.date) : '');
      _tooltip.appendChild(meta);

      _tooltip.classList.add('branch-graph__tooltip--visible');
      _canvas.style.cursor = 'pointer';
    } else {
      hideTooltip();
      _canvas.style.cursor = 'crosshair';
    }
  }

  function onCanvasClick(e) {
    if (!_layout) return;
    const rect = _canvas.getBoundingClientRect();
    const hit = findNearestNode(e.clientX - rect.left, e.clientY - rect.top);
    if (!hit) return;
    App.UI.showToast(
      `${hit.commit.sha.slice(0, 7)}: ${hit.commit.msg.slice(0, 60)}`, 'info', 5000
    );
  }

  function hideTooltip() {
    if (_tooltip) {
      _tooltip.classList.remove('branch-graph__tooltip--visible');
      if (_canvas) _canvas.style.cursor = 'crosshair';
    }
  }

  /** Find the commit node closest to (mx, my) within a hit radius. */
  function findNearestNode(mx, my) {
    if (!_layout) return null;
    const HR = 12; // hit radius
    let best = null, bestDist = HR;
    _layout.lanes.forEach(lane => {
      lane.commits.forEach(c => {
        const dx = c.x - mx, dy = lane.y - my;
        const dist = Math.sqrt(dx * dx + dy * dy);
        if (dist < bestDist) { bestDist = dist; best = { lane, commit: c }; }
      });
    });
    return best;
  }

  window.App.BranchTreeUI = { render };

})();
