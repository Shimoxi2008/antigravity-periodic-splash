$ErrorActionPreference = 'Stop'

$SplashDir  = Split-Path -Parent $MyInvocation.MyCommand.Path
$VbsPath    = Join-Path $SplashDir 'launch-antigravity.vbs'
$BackupPath = Join-Path $SplashDir 'backup-shortcuts.json'
$AgyExe     = Join-Path $env:LOCALAPPDATA 'Programs\antigravity\Antigravity.exe'

if (-not (Test-Path -LiteralPath $VbsPath)) {
  throw "Missing launcher script: $VbsPath"
}

$wsh = New-Object -ComObject WScript.Shell
$desktopDir = if ($env:ANTIGRAVITY_SPLASH_TEST_DESKTOP_DIR) { $env:ANTIGRAVITY_SPLASH_TEST_DESKTOP_DIR } else { [Environment]::GetFolderPath('DesktopDirectory') }
if (-not $desktopDir) { $desktopDir = Join-Path $env:USERPROFILE 'Desktop' }
$programsDir = if ($env:ANTIGRAVITY_SPLASH_TEST_PROGRAMS_DIR) { $env:ANTIGRAVITY_SPLASH_TEST_PROGRAMS_DIR } else { [Environment]::GetFolderPath('Programs') }
if (-not $programsDir) { $programsDir = Join-Path $env:APPDATA 'Microsoft\Windows\Start Menu\Programs' }
$allTargets = @(
  (Join-Path $desktopDir 'Antigravity.lnk'),
  (Join-Path $programsDir 'Antigravity.lnk')
)
$targets = @($allTargets | Where-Object { Test-Path -LiteralPath $_ })
if ($targets.Count -eq 0) {
  throw "No Antigravity shortcuts found under DesktopDirectory or Programs. Create/launch Antigravity once, then rerun. Checked: $($allTargets -join '; ')"
}

function Test-SplashWrapper {
  param($Shortcut)
  return ([string]$Shortcut.TargetPath -match 'wscript\.exe$') -or ([string]$Shortcut.Arguments -match 'launch-antigravity\.vbs')
}

# Merge newly discovered original shortcuts into the backup; never overwrite a saved original with a wrapper.
$backups = @()
if (Test-Path -LiteralPath $BackupPath) {
  try {
    $loaded = Get-Content -LiteralPath $BackupPath -Raw -Encoding UTF8 | ConvertFrom-Json
    $backups = @($loaded | Where-Object { $_ -and $_.Path })
  } catch {
    throw "Existing shortcut backup is unreadable. Move it aside before reinstalling: $BackupPath"
  }
}
foreach ($lnk in $targets) {
  if (@($backups | Where-Object { $_.Path -eq $lnk }).Count -gt 0) { continue }
  $sc = $wsh.CreateShortcut($lnk)
  if (Test-SplashWrapper $sc) {
    $backups += [PSCustomObject]@{
      Path             = $lnk
      TargetPath       = $AgyExe
      Arguments        = '--remote-debugging-port=0'
      WorkingDirectory = Split-Path -Parent $AgyExe
      IconLocation     = "$AgyExe,0"
      Description      = 'Antigravity'
    }
  } else {
    $backups += [PSCustomObject]@{
      Path             = $lnk
      TargetPath       = $sc.TargetPath
      Arguments        = $sc.Arguments
      WorkingDirectory = $sc.WorkingDirectory
      IconLocation     = $sc.IconLocation
      Description      = $sc.Description
    }
  }
}
$backupJson = ConvertTo-Json -InputObject @($backups) -Depth 4
$tmpBackup = "$BackupPath.tmp"
[System.IO.File]::WriteAllText($tmpBackup, $backupJson, (New-Object System.Text.UTF8Encoding($false)))
Move-Item -LiteralPath $tmpBackup -Destination $BackupPath -Force
Write-Output "Backed up original Antigravity shortcut targets to $BackupPath"

$updated = @()
foreach ($lnk in $targets) {
  $sc = $wsh.CreateShortcut($lnk)
  $sc.TargetPath       = Join-Path $env:SystemRoot 'System32\wscript.exe'
  $sc.Arguments        = "`"$VbsPath`""
  $sc.WorkingDirectory = $SplashDir
  $sc.IconLocation     = "$AgyExe,0"
  $sc.Description      = 'Antigravity (Periodic Table Startup Splash)'
  $sc.Save()
  $updated += $lnk
}

if ($updated.Count -eq 0) { throw 'No shortcuts were updated.' }
Write-Output ("Updated shortcuts:`n" + ($updated -join "`n"))
