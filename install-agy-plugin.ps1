param(
  [switch]$WithShortcut,
  [string]$PluginDir = ''
)

$ErrorActionPreference = 'Stop'

$targetDir = if ($PluginDir) {
  $PluginDir
} else {
  Join-Path $env:USERPROFILE '.gemini\config\plugins\antigravity-periodic-splash'
}

Write-Host "[antigravity-periodic-splash] Installing to: $targetDir"
if (-not (Test-Path -LiteralPath $targetDir)) {
  New-Item -ItemType Directory -Path $targetDir -Force | Out-Null
}

# Clean up legacy nested folders or removed sidecars directory from prior versions
foreach ($legacy in @('assets\assets', 'skills\skills')) {
  $legacyPath = Join-Path $targetDir $legacy
  if (Test-Path -LiteralPath $legacyPath) {
    Remove-Item -LiteralPath $legacyPath -Recurse -Force -ErrorAction SilentlyContinue
    Write-Host "[antigravity-periodic-splash] Cleaned legacy folder: $legacy"
  }
}

$legacySidecars = Join-Path $targetDir 'sidecars'
if (Test-Path -LiteralPath $legacySidecars) {
  # Remove files first so any running Language Server unloads old sidecar.json cleanly
  Get-ChildItem -LiteralPath $legacySidecars -Recurse -File -Force -ErrorAction SilentlyContinue | ForEach-Object {
    Remove-Item -LiteralPath $_.FullName -Force -ErrorAction SilentlyContinue
  }
  Start-Sleep -Milliseconds 200
  Remove-Item -LiteralPath $legacySidecars -Recurse -Force -ErrorAction SilentlyContinue
  Write-Host '[antigravity-periodic-splash] Cleaned legacy sidecars directory'
}

$items = @(
  'plugin.json',
  'assets',
  'skills',
  'periodic-data.js',
  'detected-models.js',
  'model-sync.mjs',
  'splash-engine.js',
  'splash-config.js',
  'index.html',
  'studio.html',
  'studio-server.mjs',
  'launch-antigravity.ps1',
  'launch-antigravity.vbs',
  'install-shortcut.ps1',
  'restore-shortcut.ps1',
  'README.md',
  'LICENSE'
)

function Sync-DirectoryInPlace {
  param([string]$SourceDir, [string]$TargetDir)
  if (-not (Test-Path -LiteralPath $TargetDir)) {
    New-Item -ItemType Directory -Path $TargetDir -Force | Out-Null
  }
  $entries = Get-ChildItem -LiteralPath $SourceDir -Force
  foreach ($entry in $entries) {
    $dstEntry = Join-Path $TargetDir $entry.Name
    if ($entry.PSIsContainer) {
      Sync-DirectoryInPlace -SourceDir $entry.FullName -TargetDir $dstEntry
    } else {
      Copy-Item -LiteralPath $entry.FullName -Destination $dstEntry -Force
    }
  }
}

foreach ($item in $items) {
  $srcPath = Join-Path $PSScriptRoot $item
  if (-not (Test-Path -LiteralPath $srcPath)) { continue }

  $dstPath = Join-Path $targetDir $item
  # Preserve existing user splash-config.js and detected-models.js on upgrade
  if (($item -eq 'splash-config.js' -or $item -eq 'detected-models.js') -and (Test-Path -LiteralPath $dstPath)) {
    Write-Host "[antigravity-periodic-splash] Keeping existing user $item"
    continue
  }

  $srcItem = Get-Item -LiteralPath $srcPath
  if ($srcItem.PSIsContainer) {
    Sync-DirectoryInPlace -SourceDir $srcPath -TargetDir $dstPath
  } else {
    Copy-Item -LiteralPath $srcPath -Destination $dstPath -Force
  }
}

Write-Host '[antigravity-periodic-splash] Plugin installed cleanly!'

# Best-effort initial live sync of published Google Antigravity element models
$syncScriptPath = Join-Path $targetDir 'model-sync.mjs'
$nodeCmd = Get-Command node -ErrorAction SilentlyContinue
if ($nodeCmd -and $nodeCmd.Source -and (Test-Path -LiteralPath $syncScriptPath)) {
  try {
    & $nodeCmd.Source $syncScriptPath --force --quiet
    if ($LASTEXITCODE -eq 0) {
      Write-Host '[antigravity-periodic-splash] Synced official Google Gemini element models'
    }
  } catch {}
}

if ($WithShortcut) {
  Write-Host '[antigravity-periodic-splash] Updating Desktop & Start Menu shortcuts (non-invasive pre-launch)...'
  & powershell -NoProfile -ExecutionPolicy Bypass -File (Join-Path $targetDir 'install-shortcut.ps1')
  if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
} else {
  Write-Host 'Next steps:'
  Write-Host ('  1) Enable startup shortcut: powershell -NoProfile -ExecutionPolicy Bypass -File "' + (Join-Path $targetDir 'install-shortcut.ps1') + '"')
  Write-Host ('  2) Preview only: powershell -NoProfile -ExecutionPolicy Bypass -File "' + (Join-Path $targetDir 'launch-antigravity.ps1') + '" -SplashOnly')
  Write-Host ('  3) Open studio: node "' + (Join-Path $targetDir 'studio-server.mjs') + '"')
  Write-Host ('  4) Restore original shortcut: powershell -NoProfile -ExecutionPolicy Bypass -File "' + (Join-Path $targetDir 'restore-shortcut.ps1') + '"')
}
