$ErrorActionPreference = 'Stop'

$SplashDir  = Split-Path -Parent $MyInvocation.MyCommand.Path
$BackupPath = Join-Path $SplashDir 'backup-shortcuts.json'
$AgyExe     = Join-Path $env:LOCALAPPDATA 'Programs\antigravity\Antigravity.exe'

$wsh = New-Object -ComObject WScript.Shell

if (Test-Path -LiteralPath $BackupPath) {
  $entries = Get-Content -LiteralPath $BackupPath -Raw -Encoding UTF8 | ConvertFrom-Json
  $entries = @($entries | Where-Object { $_ -and $_.Path })
  if ($entries.Count -eq 0) {
    Remove-Item -LiteralPath $BackupPath -Force -ErrorAction SilentlyContinue
    & $MyInvocation.MyCommand.Path
    exit $LASTEXITCODE
  }
  foreach ($e in $entries) {
    $sc = $wsh.CreateShortcut($e.Path)
    $sc.TargetPath       = if ($e.TargetPath -and ($e.TargetPath -notmatch 'wscript\.exe$')) { $e.TargetPath } else { $AgyExe }
    $sc.Arguments        = if ($e.Arguments) { $e.Arguments } else { '--remote-debugging-port=0' }
    $sc.WorkingDirectory = if ($e.WorkingDirectory) { $e.WorkingDirectory } else { Split-Path -Parent $AgyExe }
    $sc.IconLocation     = if ($e.IconLocation) { $e.IconLocation } else { "$AgyExe,0" }
    $sc.Description      = if ($e.Description) { $e.Description } else { 'Antigravity' }
    $sc.Save()
    Write-Output "Restored: $($e.Path) -> $($sc.TargetPath)"
  }
} else {
  $desktopDir = if ($env:ANTIGRAVITY_SPLASH_TEST_DESKTOP_DIR) { $env:ANTIGRAVITY_SPLASH_TEST_DESKTOP_DIR } else { [Environment]::GetFolderPath('DesktopDirectory') }
  if (-not $desktopDir) { $desktopDir = Join-Path $env:USERPROFILE 'Desktop' }
  $programsDir = if ($env:ANTIGRAVITY_SPLASH_TEST_PROGRAMS_DIR) { $env:ANTIGRAVITY_SPLASH_TEST_PROGRAMS_DIR } else { [Environment]::GetFolderPath('Programs') }
  if (-not $programsDir) { $programsDir = Join-Path $env:APPDATA 'Microsoft\Windows\Start Menu\Programs' }
  foreach ($lnk in @((Join-Path $desktopDir 'Antigravity.lnk'), (Join-Path $programsDir 'Antigravity.lnk'))) {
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
