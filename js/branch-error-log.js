/**
 * branch-error-log.js — Error log helpers for branch actions
 *
 * Builds structured error objects with actionable hints and
 * triggers downloadable JSON logs for debugging with Codex/Claude.
 *
 * Blueprint reference: §3.8 — Write Engine (error handling)
 */
(function () {
  'use strict';

  window.App = window.App || {};

  /** Map common API error codes to actionable hints. */
  const ERROR_HINTS = {
    403: 'Token lacks required permissions. Check repo admin/write scopes.',
    404: 'Branch or repository not found. It may have been deleted.',
    409: 'Conflict — the branch may have diverged or already been modified.',
    422: 'Validation failed — check branch name or request body.'
  };

  /**
   * Build a structured error object suitable for download/debugging.
   * @param {string} action   Human-readable action name
   * @param {Error}  err      Caught error
   * @param {object} context  Extra context (branch, endpoint, etc.)
   * @returns {object}
   */
  function buildErrorLog(action, err, context) {
    let hint = ERROR_HINTS[err.status] ?? null;
    if (!hint && err.name === 'RateLimitError') {
      hint = 'Rate limit hit. Wait for reset and retry.';
    }
    if (!hint) {
      hint = 'Unexpected error during ' + action + '. See error details above.';
    }

    return {
      action,
      timestamp: new Date().toISOString(),
      error: {
        message: err.message,
        status: err.status ?? null,
        body: err.body ?? null,
        url: err.url ?? null
      },
      context,
      hint
    };
  }

  /**
   * Trigger a JSON file download of the error log.
   * @param {object} errorLog  Structured error object from buildErrorLog
   */
  function downloadErrorLog(errorLog) {
    const blob = new Blob(
      [JSON.stringify(errorLog, null, 2)],
      { type: 'application/json' }
    );
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `branch-error-${Date.now()}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }

  window.App.BranchErrorLog = { buildErrorLog, downloadErrorLog };
})();
