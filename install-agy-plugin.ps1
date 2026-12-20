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

$resolvedTarget = [IO.Path]::GetFullPath($targetDir)
$rootPath = [IO.Path]::GetPathRoot($resolvedTarget)
if ($resolvedTarget.TrimEnd('\') -eq $rootPath.TrimEnd('\')) { throw 'Refusing to install into a drive root.' }
$existingEntries = @(Get-ChildItem -LiteralPath $resolvedTarget -Force -ErrorAction SilentlyContinue)
if ($existingEntries.Count -gt 0) {
  $existingManifest = Join-Path $resolvedTarget 'plugin.json'
  $owned = $false
  if (Test-Path -LiteralPath $existingManifest) {
    try { $owned = ((Get-Content -LiteralPath $existingManifest -Raw -Encoding UTF8 | ConvertFrom-Json).name -eq 'antigravity-periodic-splash') } catch {}
  }
  if (-not $owned) { throw "Refusing to modify a non-empty directory that is not an installed antigravity-periodic-splash plugin: $resolvedTarget" }
}

function Test-ReparseItem {
  param([string]$Path)
  try {
    $item = Get-Item -LiteralPath $Path -Force -ErrorAction Stop
    return (($item.Attributes -band [IO.FileAttributes]::ReparsePoint) -ne 0)
  } catch { return $false }
}

function Remove-SafeTree {
  param([string]$Path)
  if (-not (Test-Path -LiteralPath $Path)) { return }
  if (Test-ReparseItem $Path) {
    # Delete only the link/junction itself. Never walk into its target.
    try {
      if ([IO.Directory]::Exists($Path)) { [IO.Directory]::Delete($Path, $false) }
      elseif ([IO.File]::Exists($Path)) { [IO.File]::Delete($Path) }
    } catch {}
    return
  }
  $item = Get-Item -LiteralPath $Path -Force -ErrorAction SilentlyContinue
  if ($item -and $item.PSIsContainer) {
    foreach ($child in @(Get-ChildItem -LiteralPath $Path -Force -ErrorAction SilentlyContinue)) {
      Remove-SafeTree -Path $child.FullName
    }
  }
  Remove-Item -LiteralPath $Path -Force -ErrorAction SilentlyContinue
}

# Clean up legacy nested folders or removed sidecars directory from prior versions
foreach ($legacy in @('assets\assets', 'skills\skills')) {
  $legacyPath = Join-Path $targetDir $legacy
  if (Test-Path -LiteralPath $legacyPath) {
    Remove-SafeTree -Path $legacyPath
    Write-Host "[antigravity-periodic-splash] Cleaned legacy folder: $legacy"
  }
}

$legacySidecars = Join-Path $targetDir 'sidecars'
if (Test-Path -LiteralPath $legacySidecars) {
  # Remove files first so any running Language Server unloads old sidecar.json cleanly
  Remove-SafeTree -Path $legacySidecars
  Start-Sleep -Milliseconds 200
  Write-Host '[antigravity-periodic-splash] Cleaned legacy sidecars directory'
}

$items = @(
  'plugin.json',
  'assets',
  'previews',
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
  'LICENSE',
  'CHANGELOG.md',
  'install-agy-plugin.ps1'
)

function Sync-DirectoryInPlace {
  param([string]$SourceDir, [string]$TargetDir)
  if (Test-ReparseItem $TargetDir) { throw "Refusing to copy through reparse point: $TargetDir" }
  if (-not (Test-Path -LiteralPath $TargetDir)) {
    New-Item -ItemType Directory -Path $TargetDir -Force | Out-Null
  }
  $entries = Get-ChildItem -LiteralPath $SourceDir -Force
  foreach ($entry in $entries) {
    if (Test-ReparseItem $entry.FullName) { throw "Refusing to follow reparse point in plugin source: $($entry.FullName)" }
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
  if ([IO.Path]::GetFullPath($srcPath) -eq [IO.Path]::GetFullPath($dstPath)) { continue }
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
$allowAutoSync = $true
$cfgPath = Join-Path $targetDir 'splash-config.js'
if (Test-Path -LiteralPath $cfgPath) {
  try {
    $cfgRaw = Get-Content -LiteralPath $cfgPath -Raw -Encoding UTF8
    if ($cfgRaw -match '"?autoDetectModels"?\s*:\s*false' -or $cfgRaw -match '"?modelScope"?\s*:\s*[''"]manual[''"]') { $allowAutoSync = $false }
  } catch {}
}
if ($allowAutoSync -and $nodeCmd -and $nodeCmd.Source -and (Test-Path -LiteralPath $syncScriptPath)) {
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
