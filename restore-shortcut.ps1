$ErrorActionPreference = 'Stop'

$SplashDir  = Split-Path -Parent $MyInvocation.MyCommand.Path
$BackupPath = Join-Path $SplashDir 'backup-shortcuts.json'
$AgyExe     = "$env:LOCALAPPDATA\Programs\antigravity\Antigravity.exe"

$wsh = New-Object -ComObject WScript.Shell

if (Test-Path -LiteralPath $BackupPath) {
  $entries = Get-Content -LiteralPath $BackupPath -Raw -Encoding UTF8 | ConvertFrom-Json
  if ($entries -isnot [System.Array]) { $entries = @($entries) }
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
  foreach ($lnk in @(
    "$env:USERPROFILE\Desktop\Antigravity.lnk",
    "$env:APPDATA\Microsoft\Windows\Start Menu\Programs\Antigravity.lnk"
  )) {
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
