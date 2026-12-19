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

# Remove legacy nested folders left by earlier recursive Copy-Item calls
foreach ($legacy in @('assets\assets', 'skills\skills')) {
  $legacyPath = Join-Path $targetDir $legacy
  if (Test-Path -LiteralPath $legacyPath) {
    Remove-Item -LiteralPath $legacyPath -Recurse -Force
    Write-Host "[antigravity-periodic-splash] Cleaned legacy folder: $legacy"
  }
}

$items = @(
  'plugin.json',
  'assets',
  'skills',
  'sidecars',
  'periodic-data.js',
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
  # Preserve existing user splash-config.js on upgrade
  if ($item -eq 'splash-config.js' -and (Test-Path -LiteralPath $dstPath)) {
    Write-Host '[antigravity-periodic-splash] Keeping existing user splash-config.js'
    continue
  }

  $srcItem = Get-Item -LiteralPath $srcPath
  if ($srcItem.PSIsContainer) {
    # Sync file-by-file in-place so running sidecar cwd locks never break upgrades
    Sync-DirectoryInPlace -SourceDir $srcPath -TargetDir $dstPath
  } else {
    Copy-Item -LiteralPath $srcPath -Destination $dstPath -Force
  }
}

Write-Host '[antigravity-periodic-splash] Plugin installed cleanly!'

if ($WithShortcut) {
  Write-Host '[antigravity-periodic-splash] Updating Desktop & Start Menu shortcuts (optional zero-flash pre-launch)...'
  & powershell -NoProfile -ExecutionPolicy Bypass -File (Join-Path $targetDir 'install-shortcut.ps1')
  if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
} else {
  Write-Host 'Next steps:'
  Write-Host '  1) Enable "Antigravity Periodic Splash" in Antigravity Plugins (or run: agy plugin enable antigravity-periodic-splash).'
  Write-Host '  2) Restart Antigravity — the native sidecar (sidecars/splash) will auto-play the startup animation on every fresh launch.'
  Write-Host ('  3) Check sidecar status: node "' + (Join-Path $targetDir 'sidecars\splash\main.mjs') + '" --status')
  Write-Host ('  4) Preview now: node "' + (Join-Path $targetDir 'sidecars\splash\main.mjs') + '" --play-now')
  Write-Host ('  5) Open studio: node "' + (Join-Path $targetDir 'studio-server.mjs') + '"')
  Write-Host ('  6) Optional Windows zero-flash shortcut: powershell -NoProfile -ExecutionPolicy Bypass -File "' + (Join-Path $targetDir 'install-shortcut.ps1') + '"')
}
