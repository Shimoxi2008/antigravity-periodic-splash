$ErrorActionPreference = 'Stop'

$SplashDir  = Split-Path -Parent $MyInvocation.MyCommand.Path
$VbsPath    = Join-Path $SplashDir 'launch-antigravity.vbs'
$BackupPath = Join-Path $SplashDir 'backup-shortcuts.json'
$AgyExe     = "$env:LOCALAPPDATA\Programs\antigravity\Antigravity.exe"

if (-not (Test-Path -LiteralPath $VbsPath)) {
  throw "Missing launcher script: $VbsPath"
}

$wsh = New-Object -ComObject WScript.Shell
$targets = @(
  "$env:USERPROFILE\Desktop\Antigravity.lnk",
  "$env:APPDATA\Microsoft\Windows\Start Menu\Programs\Antigravity.lnk"
)

# Back up real Antigravity.exe target once (never store a previous splash wrapper as original target)
if (-not (Test-Path -LiteralPath $BackupPath)) {
  $backups = @()
  foreach ($lnk in $targets) {
    if (Test-Path -LiteralPath $lnk) {
      $sc = $wsh.CreateShortcut($lnk)
      $isWrapper = ($sc.TargetPath -match 'wscript\.exe$') -or ($sc.Arguments -match 'launch-antigravity\.vbs')
      if ($isWrapper) {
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
  }
  $backups | ConvertTo-Json -Depth 4 | Set-Content -Path $BackupPath -Encoding UTF8
  Write-Output "Backed up original Antigravity shortcut targets to $BackupPath"
}

$updated = @()
foreach ($lnk in $targets) {
  if (Test-Path -LiteralPath $lnk) {
    $sc = $wsh.CreateShortcut($lnk)
    $sc.TargetPath       = "$env:SystemRoot\System32\wscript.exe"
    $sc.Arguments        = "`"$VbsPath`""
    $sc.WorkingDirectory = $SplashDir
    $sc.IconLocation     = "$AgyExe,0"
    $sc.Description      = 'Antigravity (Periodic Table Startup Splash)'
    $sc.Save()
    $updated += $lnk
  }
}

Write-Output ("Updated shortcuts:`n" + ($updated -join "`n"))
