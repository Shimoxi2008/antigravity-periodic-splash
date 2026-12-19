$ErrorActionPreference = 'SilentlyContinue'

$epoch = New-Object DateTime(1970, 1, 1, 0, 0, 0, [DateTimeKind]::Utc)
$rawProcs = @(Get-Process -Name 'Antigravity' -ErrorAction SilentlyContinue)

if ($rawProcs.Count -eq 0) {
  Write-Output '{"running":false}'
  exit 0
}

$infos = @()
foreach ($p in $rawProcs) {
  try {
    $st = $p.StartTime.ToUniversalTime()
    $infos += [pscustomobject]@{
      Pid        = [int]$p.Id
      StartUtc   = $st
      StartUtcMs = [int64][Math]::Floor(($st - $epoch).TotalMilliseconds)
      HasWindow  = ($p.MainWindowHandle -ne [IntPtr]::Zero)
    }
  } catch {}
}

if ($infos.Count -eq 0) {
  Write-Output '{"running":false}'
  exit 0
}

$mainProc = $infos |
  Where-Object { $_.HasWindow } |
  Sort-Object StartUtc, Pid |
  Select-Object -First 1

if (-not $mainProc) {
  $mainProc = $infos |
    Sort-Object StartUtc, Pid |
    Select-Object -First 1
}

$nowUtc = [DateTime]::UtcNow
$ageSec = [Math]::Round([Math]::Max(0.0, ($nowUtc - $mainProc.StartUtc).TotalSeconds), 2)

$result = [ordered]@{
  running    = $true
  pid        = $mainProc.Pid
  startUtcMs = $mainProc.StartUtcMs
  ageSec     = $ageSec
  hasWindow  = [bool]$mainProc.HasWindow
}

Write-Output ($result | ConvertTo-Json -Compress)
exit 0
