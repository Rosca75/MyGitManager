# ZIP Push Feature — Implementation Spec

## Context

MyGitManager is a zero-dependency static web app (HTML + vanilla JS + CSS, no build tools, no npm).
All GitHub API calls go through `ghFetch()` in `js/api.js`.
All state changes go through `State.set()` in `js/state.js`.
The app runs by opening `index.html` directly in a browser — no server, no bundler.

This spec describes the "ZIP Push" feature: a panel that lets the user drop a `.zip` file,
pick a target branch, enter a commit message, and push all files as a **single atomic commit**
via the GitHub Git Trees API — no `git` CLI required.

---

## Motivation

On locked-down corporate machines (e.g. PwC), `git push` over HTTPS is blocked by the
corporate proxy. The browser, however, can reach GitHub normally. This feature allows
pushing Claude Code session output directly from the browser using only the GitHub REST API.

**Typical workflow:**
1. Claude Code edits files locally on the corporate machine
2. User zips the changed files (see PowerShell command below)
3. User opens `index.html` in Firefox, loads the zip, selects a branch, and pushes
4. A single clean commit appears on GitHub

---

## Files to Create

| File | Purpose |
|---|---|
| `js/zippush.js` | All feature logic — IIFE, exposed on `window.App.zipPush` |
| `css/zippush.css` | Panel styles — BEM naming, CSS custom properties |

## Files to Modify

| File | Change |
|---|---|
| `index.html` | Add the ZIP Push panel section; add `<script>` tag for `js/zippush.js`; add `<link>` tag for `css/zippush.css` |
| `js/api.js` | Add 5 new API helper functions (see below) |

---

## API Helpers to Add in `js/api.js`

Add the following 5 functions to the existing public API object (`window.App.api`).
All must use the existing `ghFetch()` wrapper. Do not call `fetch()` directly.

### 1. `getRef(owner, repo, branch)`
```
GET /repos/{owner}/{repo}/git/ref/heads/{branch}
Returns: SHA string of the branch tip commit
```

### 2. `getCommit(owner, repo, commitSha)`
```
GET /repos/{owner}/{repo}/git/commits/{commitSha}
Returns: tree SHA of that commit (response.tree.sha)
```

### 3. `createTree(owner, repo, baseTreeSha, files)`
```
POST /repos/{owner}/{repo}/git/trees
Body: {
  base_tree: baseTreeSha,
  tree: [
    { path: "js/api.js", mode: "100644", type: "blob", content: "..." },
    ...
  ]
}
Returns: new tree SHA (response.sha)
```
`files` is an array of `{ path, content }` objects.
For text files, pass content as a UTF-8 string.
For binary files, pass content as a base64 string and add `encoding: "base64"` to the tree entry.

### 4. `createCommit(owner, repo, message, treeSha, parentSha)`
```
POST /repos/{owner}/{repo}/git/commits
Body: { message, tree: treeSha, parents: [parentSha] }
Returns: new commit SHA (response.sha)
```

### 5. `updateRef(owner, repo, branch, commitSha)`
```
PATCH /repos/{owner}/{repo}/git/refs/heads/{branch}
Body: { sha: commitSha, force: false }
Returns: nothing (just check for errors)
```

---

## Logic in `js/zippush.js`

### ZIP Parsing

Use the **native browser `DecompressionStream` API** — no external library.
Implement a minimal ZIP local file header parser:

- ZIP local file header signature: `0x04034b50`
- Parse entries from the central directory at the end of the file
- Handle both compression method `0` (stored) and `8` (deflate)
- For deflate entries, use `new DecompressionStream('deflate-raw')`
- Skip entries where path starts with `__MACOSX/` or ends with `.DS_Store`
- Skip entries where path ends with `/` (directories)
- Skip the `.git/` directory and all its contents entirely

### Binary Detection

After decompressing each entry, attempt to decode as UTF-8 using `TextDecoder` with `fatal: true`.
If it throws, the file is binary:
- Mark it visually in the file list with a warning icon
- Still include it in the push using base64 encoding (`encoding: "base64"` in the tree entry)
- Convert the raw bytes to base64 using `btoa(String.fromCharCode(...bytes))`

### Push Flow (in sequence)

```
1. User drops .zip → parse entries → display file list
2. User fills in branch + commit message → clicks Push
3. getRef()      → tipSha    (branch tip commit SHA)
4. getCommit()   → treeSha   (base tree SHA from that commit)
5. createTree()  → newTree   (new tree containing all files from zip)
6. createCommit()→ newCommit (commit pointing to newTree, parent = tipSha)
7. updateRef()              (advance branch HEAD to newCommit)
8. Show success banner with link to commit on GitHub
```

Show a live progress indicator updating after each step (see UI section).

### Repo Detection

On initialisation, read the currently connected repo from `State.get('repo')` (owner/name string).
Pre-fill the repo field with this value. If no repo is connected, leave the field empty and
show a hint: "Connect to a repo first using the main panel."

### Error Handling

- If any API step fails, stop immediately and display the error message
- Do not leave the branch in a partial state (steps 3–4 are read-only; steps 5–7 are write)
- If `updateRef` fails after `createCommit` succeeds, show the dangling commit SHA so the
  user can recover manually

---

## UI Layout

Add a new panel section to `index.html` following the existing panel structure of the app.

```
╔══════════════════════════════════════════════════╗
║  📦 ZIP Push                                     ║
╠══════════════════════════════════════════════════╣
║                                                  ║
║  ┌──────────────────────────────────────────┐   ║
║  │   Drop .zip here or click to browse      │   ║
║  └──────────────────────────────────────────┘   ║
║                                                  ║
║  Files to push:                                  ║
║    ✓  js/api.js              (2.1 KB)            ║
║    ✓  js/zippush.js          (3.4 KB)            ║
║    ⚠  assets/logo.png        (binary — base64)  ║
║    ✗  .git/config            (skipped)           ║
║                                                  ║
║  Target repo:    [ Rosca75/MyGitManager      ]  ║
║  Target branch:  [ main                      ]  ║
║  Commit message: [                           ]  ║
║                                                  ║
║  [ Push 3 files as 1 commit ]                   ║
║                                                  ║
║  ── Progress ──────────────────────────────────  ║
║    ✓ Fetching branch ref...                      ║
║    ✓ Creating tree (3 files)...                  ║
║    ✓ Creating commit...                          ║
║    ✓ Updating branch ref...                      ║
║    → abc1234  "feat: zip push from PwC"          ║
║      View on GitHub ↗                            ║
╚══════════════════════════════════════════════════╝
```

**Interaction rules:**
- Push button is disabled until: zip is loaded AND commit message is non-empty AND repo field is non-empty
- Branch field defaults to `main`
- Commit message field is a plain `<input type="text">` (not textarea)
- Drop zone accepts click-to-browse via a hidden `<input type="file" accept=".zip">`
- All DOM manipulation via DOM API or `textContent` — never `innerHTML` with dynamic data
- All event listeners attached via `addEventListener` — no inline handlers in HTML

---

## CSS (`css/zippush.css`)

Follow the existing BEM naming and CSS custom properties used in the rest of the app.
Key classes:

```
.zippush                        panel container
.zippush__dropzone              drop target area
.zippush__dropzone--active      drag-over highlight state
.zippush__filelist              ul of parsed zip entries
.zippush__file                  individual file row
.zippush__file--binary          warning style for binary files
.zippush__file--skipped         muted style for skipped entries
.zippush__progress              progress step list
.zippush__progress-step         individual step
.zippush__progress-step--done   green checkmark state
.zippush__progress-step--error  red error state
.zippush__result                success banner with commit link
```

---

## CLAUDE.md Constraints (must be respected)

- NO npm, NO bundlers, NO transpilers, NO build step
- NO ES module imports/exports — wrap `zippush.js` in an IIFE; expose as `window.App.zipPush = { ... }`
- NO external JS libraries
- NO `innerHTML` with dynamic data — use `textContent` or DOM API
- NO inline event handlers in HTML — use `addEventListener`
- NO storing tokens — auth is already handled by the existing `ghFetch()` wrapper
- Each JS file must stay under 150 lines — if `zippush.js` approaches this, split into `zippush.js` (UI) and `zippush-api.js` (push logic)
- Each function must stay under 50 lines — extract helpers freely
- Read each file before modifying it

---

## Testing Checklist

After implementation, verify in Firefox DevTools (console must show zero errors):

1. Open `index.html` — no console errors on load
2. Connect to a repo via the main panel
3. Go to the ZIP Push panel — repo field should be pre-filled
4. Zip a folder containing a few text files and one image
5. Drop the zip — file list should appear with correct icons (✓ text, ⚠ binary)
6. Entries under `.git/` should be marked as skipped (✗)
7. Leave commit message empty — Push button should remain disabled
8. Fill in branch and commit message — Push button should become enabled
9. Click Push — progress steps should appear one by one
10. On success — commit link should appear and open the correct GitHub URL
11. Verify on GitHub that exactly 1 commit was created with all expected files

---

## PowerShell Helper (for use on PwC)

After a Claude Code session, run this in PowerShell to zip only the relevant files
(excludes `.git` and common junk):

```powershell
# Run from inside your project folder
$projectPath = "C:\Users\oliber001\Documents\Projects\MyGitManager"
$outputZip   = "C:\Users\oliber001\Documents\session-push.zip"

Get-ChildItem -Path $projectPath -Recurse -File |
  Where-Object { $_.FullName -notmatch '\\.git\\' -and $_.Name -ne 'session-push.zip' } |
  Compress-Archive -DestinationPath $outputZip -Force

Write-Host "Zip ready: $outputZip"
```

Then open `index.html` in Firefox, drop `session-push.zip` into the ZIP Push panel, and push.
