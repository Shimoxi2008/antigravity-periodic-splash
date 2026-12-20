$ErrorActionPreference = 'Stop'

$SplashDir  = Split-Path -Parent $MyInvocation.MyCommand.Path
$BackupPath = Join-Path $SplashDir 'backup-shortcuts.json'
$AgyExe     = Join-Path $env:LOCALAPPDATA 'Programs\antigravity\Antigravity.exe'

$wsh = New-Object -ComObject WScript.Shell
$desktopDir = if ($env:ANTIGRAVITY_SPLASH_TEST_DESKTOP_DIR) { $env:ANTIGRAVITY_SPLASH_TEST_DESKTOP_DIR } else { [Environment]::GetFolderPath('DesktopDirectory') }
if (-not $desktopDir) { $desktopDir = Join-Path $env:USERPROFILE 'Desktop' }
$programsDir = if ($env:ANTIGRAVITY_SPLASH_TEST_PROGRAMS_DIR) { $env:ANTIGRAVITY_SPLASH_TEST_PROGRAMS_DIR } else { [Environment]::GetFolderPath('Programs') }
if (-not $programsDir) { $programsDir = Join-Path $env:APPDATA 'Microsoft\Windows\Start Menu\Programs' }
$AllowedShortcuts = @(
  (Join-Path $desktopDir 'Antigravity.lnk'),
  (Join-Path $programsDir 'Antigravity.lnk')
)
$AllowedSet = @{}
foreach ($p in $AllowedShortcuts) {
  $AllowedSet[[System.IO.Path]::GetFullPath($p).ToLowerInvariant()] = $p
}

if (Test-Path -LiteralPath $BackupPath) {
  $entries = Get-Content -LiteralPath $BackupPath -Raw -Encoding UTF8 | ConvertFrom-Json
  $entries = @($entries | Where-Object { $_ -and $_.Path })
  if ($entries.Count -eq 0) {
    Remove-Item -LiteralPath $BackupPath -Force -ErrorAction SilentlyContinue
    & $MyInvocation.MyCommand.Path
    exit $LASTEXITCODE
  }
  foreach ($e in $entries) {
    $normPath = [System.IO.Path]::GetFullPath([string]$e.Path).ToLowerInvariant()
    if (-not $AllowedSet.ContainsKey($normPath)) {
      Write-Warning "Skipping unexpected shortcut path in backup: $($e.Path)"
      continue
    }
    $safeShortcutPath = $AllowedSet[$normPath]
    $safeTarget = $AgyExe
    if ($e.TargetPath) {
      $candTarget = [string]$e.TargetPath
      if (($candTarget -notmatch 'wscript\.exe$') -and ($candTarget -match 'Antigravity\.exe$') -and (Test-Path -LiteralPath $candTarget)) {
        $safeTarget = $candTarget
      }
    }
    $safeWorkDir = Split-Path -Parent $safeTarget
    if ($e.WorkingDirectory -and (Test-Path -LiteralPath ([string]$e.WorkingDirectory))) {
      $safeWorkDir = [string]$e.WorkingDirectory
    }
    $sc = $wsh.CreateShortcut($safeShortcutPath)
    $sc.TargetPath       = $safeTarget
    $sc.Arguments        = if ($e.Arguments) { [string]$e.Arguments } else { '--remote-debugging-port=0' }
    $sc.WorkingDirectory = $safeWorkDir
    $sc.IconLocation     = if ($e.IconLocation -and ([string]$e.IconLocation -match '^(\s*,0|.*Antigravity\.exe,\d+)$')) { [string]$e.IconLocation } else { "$safeTarget,0" }
    $sc.Description      = if ($e.Description) { [string]$e.Description } else { 'Antigravity' }
    $sc.Save()
    Write-Output "Restored: $safeShortcutPath -> $($sc.TargetPath)"
  }
} else {
  foreach ($lnk in $AllowedShortcuts) {
    if (Test-Path -LiteralPath $lnk) {
      $sc = $wsh.CreateShortcut($lnk)
      $sc.TargetPath       = $AgyExe
      $sc.Arguments        = '--remote-debugging-port=0'
      $sc.WorkingDirectory = Split-Path -Parent $AgyExe
      $sc.IconLocation     = "$AgyExe,0"
      $sc.Description      = 'Antigravity'
      $sc.Save()
      Write-Output "Restored default: $lnk"
    }
  }
}
