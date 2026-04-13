/**
 * branch-graph.js — Layout engine for the visual branch graph
 * Computes swim lanes, timeline positions, and fork/merge connections.
 */
(function () {
  'use strict';

  window.App = window.App || {};

  // ─── Color palette per branch type ──────────────────────────────────────

  const PALETTE = {
    main:    '#2b3a4a',
    master:  '#2b3a4a',
    develop: '#47b8a0',
    dev:     '#47b8a0',
    hotfix:  '#e55b5b',
    release: '#9b7bbd',
    feature: '#5bc0de',
    bugfix:  '#e5a54b',
    _extra:  ['#4dc76f', '#6b8dd6', '#d66b9a', '#8bc34a', '#ff9800', '#78909c']
  };

  let _extraIdx = 0;

  /** Assign a color to a branch based on name pattern. */
  function colorFor(name) {
    const lower = name.toLowerCase();
    if (lower === 'main' || lower === 'master')    return PALETTE.main;
    if (lower === 'develop' || lower === 'dev')     return PALETTE.develop;
    if (lower.startsWith('hotfix'))                 return PALETTE.hotfix;
    if (lower.startsWith('release'))                return PALETTE.release;
    if (lower.startsWith('feature'))                return PALETTE.feature;
    if (lower.startsWith('bugfix'))                 return PALETTE.bugfix;
    return PALETTE._extra[(_extraIdx++) % PALETTE._extra.length];
  }

  // ─── Layout computation ─────────────────────────────────────────────────

  /** Lane height and padding constants */
  const LANE_H = 60;
  const PAD_TOP = 70;
  const PAD_LEFT = 30;
  const PAD_RIGHT = 40;
  const NODE_R = 6;

  /**
   * Build full layout from enriched branches and their commits.
   * @param {object[]} branches     Enriched branches from Branches module
   * @param {object}   commitMap    { branchName: [commit, ...] } newest-first
   * @param {object}   compareMap   { branchName: { ahead_by, behind_by } }
   * @param {number}   canvasWidth  Available width in pixels
   * @returns {object}  Layout descriptor
   */
  function computeLayout(branches, commitMap, compareMap, canvasWidth) {
    _extraIdx = 0;

    // Assign lanes: default branch first, then by last-commit date desc
    const sorted = [...branches].sort((a, b) => {
      if (a.isDefault) return -1;
      if (b.isDefault) return 1;
      const da = a.lastCommit?.date ? new Date(a.lastCommit.date) : new Date(0);
      const db = b.lastCommit?.date ? new Date(b.lastCommit.date) : new Date(0);
      return db - da;
    });

    // Collect all commit dates for the global timeline
    let allDates = [];
    Object.values(commitMap).forEach(arr => {
      arr.forEach(c => {
        const d = c.commit?.author?.date || c.commit?.committer?.date;
        if (d) allDates.push(new Date(d).getTime());
      });
    });

    if (allDates.length === 0) allDates = [Date.now()];
    const minT = Math.min(...allDates);
    const maxT = Math.max(...allDates);
    const timeSpan = maxT - minT || 1;
    const drawW = canvasWidth - PAD_LEFT - PAD_RIGHT;

    /** Map a timestamp to an X pixel coordinate */
    function xOf(ts) {
      return PAD_LEFT + ((ts - minT) / timeSpan) * drawW;
    }

    // Build lane objects
    const lanes = sorted.map((branch, i) => {
      const color = colorFor(branch.name);
      const y = PAD_TOP + i * LANE_H;
      const commits = (commitMap[branch.name] || []).map(c => {
        const d = c.commit?.author?.date || c.commit?.committer?.date;
        const ts = d ? new Date(d).getTime() : maxT;
        return {
          sha: c.sha, x: xOf(ts), ts,
          msg: (c.commit?.message || '').split('\n')[0],
          author: c.commit?.author?.name || c.author?.login || '—',
          date: d
        };
      }).sort((a, b) => a.ts - b.ts);

      return { name: branch.name, y, color, commits, isDefault: branch.isDefault,
               badges: branch.badges || [] };
    });

    // Build fork/merge connections
    const connections = [];
    const defaultLane = lanes.find(l => l.isDefault);

    lanes.forEach(lane => {
      if (lane.isDefault || !defaultLane) return;
      const cmp = compareMap[lane.name];
      if (!cmp) return;
      // Fork point: earliest commit on this branch (approximation)
      const firstCommit = lane.commits[0];
      if (!firstCommit) return;
      connections.push({
        fromY: defaultLane.y, toY: lane.y,
        x: firstCommit.x, color: lane.color, type: 'fork'
      });
      // Merge indicator if 0 ahead (branch fully merged)
      if (cmp.ahead_by === 0 && lane.commits.length > 0) {
        const last = lane.commits[lane.commits.length - 1];
        connections.push({
          fromY: lane.y, toY: defaultLane.y,
          x: last.x, color: lane.color, type: 'merge'
        });
      }
    });

    const height = PAD_TOP + sorted.length * LANE_H + 20;

    return { lanes, connections, height, canvasWidth, minT, maxT, xOf,
             LANE_H, PAD_TOP, PAD_LEFT, NODE_R };
  }

  window.App.BranchGraph = { computeLayout, colorFor, NODE_R, LANE_H, PAD_TOP };

})();
