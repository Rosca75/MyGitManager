/**
 * branch-graph-draw.js — Canvas rendering for the visual branch graph
 * Draws swim lanes, bezier fork/merge curves, commit nodes, and legend.
 */
(function () {
  'use strict';

  window.App = window.App || {};

  const DPR = window.devicePixelRatio || 1;

  /** Set up a hi-DPI canvas and return its 2D context. */
  function setupCanvas(canvas, w, h) {
    canvas.width = w * DPR;
    canvas.height = h * DPR;
    canvas.style.width = w + 'px';
    canvas.style.height = h + 'px';
    const ctx = canvas.getContext('2d');
    ctx.scale(DPR, DPR);
    return ctx;
  }

  /** Draw the full graph onto a canvas from a layout descriptor. */
  function draw(canvas, layout) {
    const ctx = setupCanvas(canvas, layout.canvasWidth, layout.height);
    const isDark = document.documentElement.getAttribute('data-theme') === 'dark';

    // Background
    ctx.fillStyle = isDark ? '#0d1117' : '#ffffff';
    ctx.fillRect(0, 0, layout.canvasWidth, layout.height);

    drawLaneGuides(ctx, layout, isDark);
    drawConnections(ctx, layout);
    drawBranches(ctx, layout, isDark);
    drawLegend(ctx, layout, isDark);
    drawTimeAxis(ctx, layout, isDark);
  }

  // ─── Lane guide lines ──────────────────────────────────────────────────

  function drawLaneGuides(ctx, layout, isDark) {
    ctx.save();
    ctx.setLineDash([4, 4]);
    ctx.strokeStyle = isDark ? '#21262d' : '#e8ecf0';
    ctx.lineWidth = 1;
    layout.lanes.forEach(lane => {
      ctx.beginPath();
      ctx.moveTo(layout.PAD_LEFT - 10, lane.y);
      ctx.lineTo(layout.canvasWidth - 10, lane.y);
      ctx.stroke();
    });
    ctx.restore();
  }

  // ─── Fork / merge bezier curves ────────────────────────────────────────

  function drawConnections(ctx, layout) {
    layout.connections.forEach(conn => {
      ctx.save();
      ctx.strokeStyle = conn.color;
      ctx.lineWidth = 2;
      ctx.globalAlpha = 0.5;
      ctx.beginPath();
      const cp = Math.abs(conn.toY - conn.fromY) * 0.5;
      if (conn.type === 'fork') {
        // Curve from parent lane down to child lane
        ctx.moveTo(conn.x - 30, conn.fromY);
        ctx.bezierCurveTo(conn.x - 10, conn.fromY, conn.x - 10, conn.toY, conn.x, conn.toY);
      } else {
        // Merge: curve from child lane back up to parent
        ctx.moveTo(conn.x, conn.fromY);
        ctx.bezierCurveTo(conn.x + 10, conn.fromY, conn.x + 10, conn.toY, conn.x + 30, conn.toY);
      }
      ctx.stroke();
      ctx.restore();
    });
  }

  // ─── Branch lines and commit nodes ─────────────────────────────────────

  function drawBranches(ctx, layout, isDark) {
    layout.lanes.forEach(lane => {
      if (lane.commits.length === 0) return;

      // Draw the branch line
      ctx.save();
      ctx.strokeStyle = lane.color;
      ctx.lineWidth = 3;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      lane.commits.forEach((c, i) => {
        if (i === 0) ctx.moveTo(c.x, lane.y);
        else ctx.lineTo(c.x, lane.y);
      });
      ctx.stroke();
      ctx.restore();

      // Draw commit dots
      lane.commits.forEach(c => {
        // Outer circle
        ctx.beginPath();
        ctx.arc(c.x, lane.y, layout.NODE_R, 0, Math.PI * 2);
        ctx.fillStyle = lane.color;
        ctx.fill();
        // Inner highlight
        ctx.beginPath();
        ctx.arc(c.x, lane.y, layout.NODE_R - 2, 0, Math.PI * 2);
        ctx.fillStyle = isDark ? '#161b22' : '#ffffff';
        ctx.fill();
        // Center dot
        ctx.beginPath();
        ctx.arc(c.x, lane.y, 2.5, 0, Math.PI * 2);
        ctx.fillStyle = lane.color;
        ctx.fill();
      });
    });
  }

  // ─── Legend (top) ───────────────────────────────────────────────────────

  function drawLegend(ctx, layout, isDark) {
    let x = layout.PAD_LEFT;
    const y = 16;
    ctx.font = '600 11px -apple-system, BlinkMacSystemFont, sans-serif';

    layout.lanes.forEach(lane => {
      const label = lane.name.length > 20 ? lane.name.slice(0, 18) + '…' : lane.name;
      const tw = ctx.measureText(label).width + 16;
      // Badge background
      ctx.fillStyle = lane.color;
      _roundRect(ctx, x, y, tw, 22, 4);
      ctx.fill();
      // Badge text
      ctx.fillStyle = '#ffffff';
      ctx.fillText(label, x + 8, y + 15);
      x += tw + 8;
    });
  }

  // ─── Time axis (bottom of each lane area) ──────────────────────────────

  function drawTimeAxis(ctx, layout, isDark) {
    if (!layout.minT || !layout.maxT) return;
    ctx.save();
    ctx.font = '10px -apple-system, BlinkMacSystemFont, sans-serif';
    ctx.fillStyle = isDark ? '#6e7681' : '#848d97';
    ctx.textAlign = 'center';

    const steps = Math.min(6, Math.max(2, Math.floor(layout.canvasWidth / 150)));
    for (let i = 0; i <= steps; i++) {
      const t = layout.minT + (layout.maxT - layout.minT) * (i / steps);
      const x = layout.xOf(t);
      const d = new Date(t);
      const label = d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
      ctx.fillText(label, x, layout.height - 4);
    }
    ctx.restore();
  }

  /** Utility: draw a rounded rectangle path. */
  function _roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r);
    ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();
  }

  window.App.BranchGraphDraw = { draw, setupCanvas };

})();
