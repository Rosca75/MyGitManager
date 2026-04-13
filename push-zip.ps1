<#
.SYNOPSIS
  Package repo files into a zip for manual push via MyGitManager.

.DESCRIPTION
  Collects files from a local git repo, respecting .gitignore,
  and creates a zip payload ready for upload to the Push via Zip panel.

.PARAMETER RepoPath
  Path to the git repository root. Defaults to current directory.

.PARAMETER OutputPath
  Where to write the zip. Defaults to repo root.

.PARAMETER AllTracked
  If set, includes ALL tracked files (full repo snapshot).
  By default, only committed-but-not-pushed changes are included.

.EXAMPLE
  .\push-zip.ps1
  .\push-zip.ps1 -RepoPath C:\code\MyProject -AllTracked
#>
param(
    [string]$RepoPath = ".",
    [string]$OutputPath = "",
    [switch]$AllTracked
)

Set-StrictMode -Version Latest
$ErrorActionPreference = "Stop"

Push-Location $RepoPath

# --- Determine which files to include ---
if ($AllTracked) {
    # All tracked files (full snapshot)
    $files = @(git ls-files | Where-Object { $_ -ne "" })
} else {
    # Files that differ between HEAD and the working tree + index
    $diffFiles = @()
    $diffFiles += @(git diff --name-only --diff-filter=d HEAD 2>$null)
    $diffFiles += @(git diff --cached --name-only --diff-filter=d 2>$null)
    # Also include untracked files that are not ignored
    $diffFiles += @(git ls-files --others --exclude-standard 2>$null)
    $files = @($diffFiles | Sort-Object -Unique | Where-Object { $_ -ne "" })

    if ($files.Count -eq 0) {
        Write-Host "[push-zip] No uncommitted changes found. Falling back to all tracked files." -ForegroundColor Yellow
        $files = @(git ls-files | Where-Object { $_ -ne "" })
    }
}

# --- Filter out .git and other junk ---
$files = @($files | Where-Object {
    -not ($_ -match "^\.git[/\\]") -and
    -not ($_ -match "^node_modules[/\\]") -and
    -not ($_ -match "(^|[/\\])push-payload-[^/\\]+\.zip$")
})

if ($files.Count -eq 0) {
    Write-Host "[push-zip] ERROR: No files to package." -ForegroundColor Red
    Pop-Location
    exit 1
}

# --- Build zip ---
$timestamp = Get-Date -Format "yyyyMMdd-HHmmss"
$zipName  = "push-payload-$timestamp.zip"
if ($OutputPath -eq "") { $OutputPath = $RepoPath }
$zipPath  = Join-Path (Resolve-Path $OutputPath) $zipName

# Use .NET compression (available in PowerShell 5.1+)
Add-Type -AssemblyName System.IO.Compression
Add-Type -AssemblyName System.IO.Compression.FileSystem

$zipStream  = [System.IO.File]::Create($zipPath)
$archive    = [System.IO.Compression.ZipArchive]::new($zipStream, [System.IO.Compression.ZipArchiveMode]::Create)

foreach ($f in $files) {
    $fullPath = Join-Path (Get-Location) $f
    if (-not (Test-Path $fullPath)) { continue }
    $entry = $archive.CreateEntry($f.Replace("\", "/"), 'Optimal')
    $entryStream = $entry.Open()
    $fileBytes = [System.IO.File]::ReadAllBytes($fullPath)
    $entryStream.Write($fileBytes, 0, $fileBytes.Length)
    $entryStream.Close()
}

$archive.Dispose()
$zipStream.Close()

$totalSize = (Get-Item $zipPath).Length
$sizeMB = [math]::Round($totalSize / 1MB, 2)

Write-Host ""
Write-Host "=== push-zip packaging complete ===" -ForegroundColor Cyan
Write-Host "  Files:  $($files.Count)" -ForegroundColor Cyan
Write-Host "  Size:   $sizeMB MB" -ForegroundColor Cyan
Write-Host "  Output: $zipPath" -ForegroundColor Cyan
Write-Host ""
Write-Host "Upload this zip in MyGitManager -> Push via Zip panel." -ForegroundColor Green

Pop-Location
