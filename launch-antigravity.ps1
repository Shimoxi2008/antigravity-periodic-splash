param(
  [switch]$SplashOnly,
  [switch]$Sound,
  [switch]$TrueFullscreen,
  [switch]$DryRun,
  [string]$ConfigPath = '',
  [int]$Width = 0,
  [int]$Height = 0
)

$ErrorActionPreference = 'SilentlyContinue'

$SplashDir       = Split-Path -Parent $MyInvocation.MyCommand.Path
$HtmlPath        = Join-Path $SplashDir 'index.html'
$ResolvedCfgPath = if ($ConfigPath) { $ConfigPath } else { Join-Path $SplashDir 'splash-config.js' }
$ProfileDir      = Join-Path $env:LOCALAPPDATA 'AntigravityPeriodicSplashProfile'
$PidFile         = Join-Path $ProfileDir 'splash-proc.pid'
$AntigravityExe  = "$env:LOCALAPPDATA\Programs\antigravity\Antigravity.exe"
$WinStatePath    = "$env:APPDATA\Antigravity\window_state.json"

Add-Type @"
using System;
using System.Text;
using System.Runtime.InteropServices;

[StructLayout(LayoutKind.Sequential)]
public struct PeriodicSplashRect {
  public int Left;
  public int Top;
  public int Right;
  public int Bottom;
}

[StructLayout(LayoutKind.Sequential)]
public struct PeriodicSplashPoint {
  public int X;
  public int Y;
}

[StructLayout(LayoutKind.Sequential)]
public struct PeriodicSplashMonitorInfo {
  public int cbSize;
  public PeriodicSplashRect rcMonitor;
  public PeriodicSplashRect rcWork;
  public uint dwFlags;
}

public static class PeriodicSplashWin32 {
  public static readonly IntPtr HWND_TOPMOST = new IntPtr(-1);
  public const uint SWP_NOSIZE = 0x0001;
  public const uint SWP_NOMOVE = 0x0002;
  public const uint SWP_NOACTIVATE = 0x0010;
  public const uint SWP_FRAMECHANGED = 0x0020;
  public const uint SWP_SHOWWINDOW = 0x0040;
  public const int SW_HIDE = 0;
  public const int SW_SHOWMAXIMIZED = 3;
  public const int SW_SHOW = 5;
  public const int SW_RESTORE = 9;
  public const int GWL_STYLE = -16;
  public const int GWL_EXSTYLE = -20;
  public const long WS_POPUP = 0x80000000L;
  public const long WS_CAPTION = 0x00C00000L;
  public const long WS_BORDER = 0x00800000L;
  public const long WS_DLGFRAME = 0x00400000L;
  public const long WS_THICKFRAME = 0x00040000L;
  public const long WS_MINIMIZEBOX = 0x00020000L;
  public const long WS_MAXIMIZEBOX = 0x00010000L;
  public const long WS_SYSMENU = 0x00080000L;
  public const long WS_EX_TOOLWINDOW = 0x00000080L;
  public const long WS_EX_APPWINDOW = 0x00040000L;
  public const uint SPI_GETWORKAREA = 0x0030;
  public const uint WM_CLOSE = 0x0010;
  public const int DWMWA_EXTENDED_FRAME_BOUNDS = 9;
  public const int VK_ESCAPE = 0x1B;

  public delegate bool EnumWindowsProc(IntPtr hWnd, IntPtr lParam);

  [DllImport("kernel32.dll")]
  public static extern uint GetCurrentThreadId();

  [DllImport("user32.dll")]
  public static extern bool SetProcessDpiAwarenessContext(IntPtr dpiContext);

  [DllImport("user32.dll")]
  public static extern bool SetProcessDPIAware();

  [DllImport("user32.dll")]
  public static extern bool SetWindowPos(IntPtr hWnd, IntPtr hWndInsertAfter, int X, int Y, int cx, int cy, uint uFlags);

  [DllImport("user32.dll")]
  public static extern bool SetForegroundWindow(IntPtr hWnd);

  [DllImport("user32.dll")]
  public static extern IntPtr GetForegroundWindow();

  [DllImport("user32.dll")]
  public static extern bool AttachThreadInput(uint idAttach, uint idAttachTo, bool fAttach);

  [DllImport("user32.dll")]
  public static extern short GetAsyncKeyState(int vKey);

  [DllImport("user32.dll")]
  public static extern bool BringWindowToTop(IntPtr hWnd);

  [DllImport("user32.dll")]
  public static extern bool ShowWindow(IntPtr hWnd, int nCmdShow);

  [DllImport("user32.dll")]
  public static extern bool SystemParametersInfo(uint uiAction, uint uiParam, out PeriodicSplashRect pvParam, uint fWinIni);

  [DllImport("user32.dll")]
  private static extern IntPtr MonitorFromPoint(PeriodicSplashPoint pt, uint dwFlags);

  [DllImport("user32.dll")]
  private static extern bool GetMonitorInfo(IntPtr hMonitor, ref PeriodicSplashMonitorInfo lpmi);

  public static PeriodicSplashRect GetMonitorRect(int x, int y, bool workArea) {
    PeriodicSplashPoint pt;
    pt.X = x;
    pt.Y = y;
    IntPtr mon = MonitorFromPoint(pt, 2); // MONITOR_DEFAULTTONEAREST
    PeriodicSplashMonitorInfo info = new PeriodicSplashMonitorInfo();
    info.cbSize = Marshal.SizeOf(typeof(PeriodicSplashMonitorInfo));
    if (mon != IntPtr.Zero && GetMonitorInfo(mon, ref info)) return workArea ? info.rcWork : info.rcMonitor;
    PeriodicSplashRect fallback = new PeriodicSplashRect();
    fallback.Left = 0; fallback.Top = 0; fallback.Right = 1920; fallback.Bottom = 1080;
    return fallback;
  }

  [DllImport("user32.dll")]
  public static extern bool GetWindowRect(IntPtr hWnd, out PeriodicSplashRect lpRect);

  [DllImport("dwmapi.dll")]
  public static extern int DwmGetWindowAttribute(IntPtr hwnd, int dwAttribute, out PeriodicSplashRect pvAttribute, int cbAttribute);

  [DllImport("user32.dll")]
  public static extern bool IsWindow(IntPtr hWnd);

  [DllImport("user32.dll")]
  public static extern bool IsWindowVisible(IntPtr hWnd);

  [DllImport("user32.dll")]
  public static extern bool IsIconic(IntPtr hWnd);

  [DllImport("user32.dll")]
  public static extern bool IsZoomed(IntPtr hWnd);

  [DllImport("user32.dll")]
  public static extern bool EnumWindows(EnumWindowsProc lpEnumFunc, IntPtr lParam);

  [DllImport("user32.dll", CharSet = CharSet.Unicode)]
  public static extern int GetWindowText(IntPtr hWnd, StringBuilder lpString, int nMaxCount);

  [DllImport("user32.dll")]
  public static extern int GetWindowTextLength(IntPtr hWnd);

  [DllImport("user32.dll")]
  public static extern uint GetWindowThreadProcessId(IntPtr hWnd, out uint lpdwProcessId);

  [DllImport("user32.dll")]
  public static extern bool PostMessage(IntPtr hWnd, uint Msg, IntPtr wParam, IntPtr lParam);

  [DllImport("user32.dll", EntryPoint = "GetWindowLong")]
  private static extern int GetWindowLong32(IntPtr hWnd, int nIndex);

  [DllImport("user32.dll", EntryPoint = "GetWindowLongPtr")]
  private static extern IntPtr GetWindowLongPtr64(IntPtr hWnd, int nIndex);

  [DllImport("user32.dll", EntryPoint = "SetWindowLong")]
  private static extern int SetWindowLong32(IntPtr hWnd, int nIndex, int dwNewLong);

  [DllImport("user32.dll", EntryPoint = "SetWindowLongPtr")]
  private static extern IntPtr SetWindowLongPtr64(IntPtr hWnd, int nIndex, IntPtr dwNewLong);

  public static void EnableDpiAwareness() {
    try {
      // DPI_AWARENESS_CONTEXT_PER_MONITOR_AWARE_V2 = -4
      if (SetProcessDpiAwarenessContext(new IntPtr(-4))) return;
    } catch {}
    try {
      SetProcessDPIAware();
    } catch {}
  }

  public static bool GetWindowBounds(IntPtr hWnd, out PeriodicSplashRect rect) {
    rect = new PeriodicSplashRect();
    if (hWnd == IntPtr.Zero) return false;
    try {
      if (DwmGetWindowAttribute(hWnd, DWMWA_EXTENDED_FRAME_BOUNDS, out rect, Marshal.SizeOf(typeof(PeriodicSplashRect))) == 0) {
        if ((rect.Right - rect.Left) >= 100 && (rect.Bottom - rect.Top) >= 100) return true;
      }
    } catch {}
    return GetWindowRect(hWnd, out rect);
  }

  public static string GetWindowTitleText(IntPtr hWnd) {
    if (hWnd == IntPtr.Zero) return string.Empty;
    int len = GetWindowTextLength(hWnd);
    if (len <= 0) return string.Empty;
    var sb = new StringBuilder(len + 2);
    GetWindowText(hWnd, sb, sb.Capacity);
    return sb.ToString();
  }

  public static IntPtr FindWindowByTitleToken(string token) {
    if (string.IsNullOrEmpty(token)) return IntPtr.Zero;
    IntPtr found = IntPtr.Zero;
    EnumWindows((hWnd, lParam) => {
      if (!IsWindowVisible(hWnd)) return true;
      string title = GetWindowTitleText(hWnd);
      if (!string.IsNullOrEmpty(title) && title.IndexOf(token, StringComparison.Ordinal) >= 0) {
        found = hWnd;
        return false;
      }
      return true;
    }, IntPtr.Zero);
    return found;
  }

  public static uint GetWindowProcessId(IntPtr hWnd) {
    if (hWnd == IntPtr.Zero) return 0;
    uint pid = 0;
    GetWindowThreadProcessId(hWnd, out pid);
    return pid;
  }

  private static long GetLong(IntPtr hWnd, int idx) {
    if (IntPtr.Size == 8) return GetWindowLongPtr64(hWnd, idx).ToInt64();
    return GetWindowLong32(hWnd, idx);
  }

  private static void SetLong(IntPtr hWnd, int idx, long value) {
    if (IntPtr.Size == 8) {
      SetWindowLongPtr64(hWnd, idx, new IntPtr(value));
    } else {
      SetWindowLong32(hWnd, idx, (int)value);
    }
  }

  public static long GetStyle(IntPtr hWnd) { return GetLong(hWnd, GWL_STYLE); }
  public static void SetStyle(IntPtr hWnd, long value) { SetLong(hWnd, GWL_STYLE, value); }
  public static long GetExStyle(IntPtr hWnd) { return GetLong(hWnd, GWL_EXSTYLE); }
  public static void SetExStyle(IntPtr hWnd, long value) { SetLong(hWnd, GWL_EXSTYLE, value); }

  public static bool IsHiddenFromTaskbar(IntPtr hWnd) {
    if (hWnd == IntPtr.Zero) return false;
    long ex = GetExStyle(hWnd);
    return (ex & WS_EX_TOOLWINDOW) != 0 && (ex & WS_EX_APPWINDOW) == 0;
  }

  public static void ConfigureSeamlessOverlay(IntPtr hWnd, int x, int y, int w, int h, bool isFullScreen) {
    if (hWnd == IntPtr.Zero) return;
    // Hide before changing ex-style so Windows Shell drops the taskbar button immediately
    ShowWindow(hWnd, SW_HIDE);
    if (!isFullScreen) {
      long style = GetStyle(hWnd);
      long strip = WS_CAPTION | WS_THICKFRAME | WS_MINIMIZEBOX | WS_MAXIMIZEBOX | WS_SYSMENU | WS_BORDER | WS_DLGFRAME;
      SetStyle(hWnd, (style & (~strip)) | WS_POPUP);
    }
    // Never assign cross-process GWLP_HWNDPARENT; WS_EX_TOOLWINDOW safely hides taskbar/Alt-Tab entry
    long ex = GetExStyle(hWnd);
    SetExStyle(hWnd, (ex & (~WS_EX_APPWINDOW)) | WS_EX_TOOLWINDOW);
    if (!isFullScreen) {
      SetWindowPos(hWnd, HWND_TOPMOST, x, y, w, h, SWP_FRAMECHANGED | SWP_SHOWWINDOW);
    } else {
      SetWindowPos(hWnd, HWND_TOPMOST, 0, 0, 0, 0, SWP_NOMOVE | SWP_NOSIZE | SWP_FRAMECHANGED | SWP_SHOWWINDOW);
    }
    ShowWindow(hWnd, SW_SHOW);
  }

  public static void ForceForeground(IntPtr targetHwnd) {
    if (targetHwnd == IntPtr.Zero) return;
    IntPtr fg = GetForegroundWindow();
    uint curTid = GetCurrentThreadId();
    uint dummy = 0;
    uint fgTid = fg != IntPtr.Zero ? GetWindowThreadProcessId(fg, out dummy) : 0;
    bool attached = false;
    try {
      if (fgTid != 0 && fgTid != curTid) {
        attached = AttachThreadInput(curTid, fgTid, true);
      }
      BringWindowToTop(targetHwnd);
      SetForegroundWindow(targetHwnd);
    } finally {
      if (attached) {
        AttachThreadInput(curTid, fgTid, false);
      }
    }
  }

  public static bool IsEscapePressed() {
    return (GetAsyncKeyState(VK_ESCAPE) & 0x8000) != 0;
  }
}
"@

# Enable Per-Monitor DPI v2 awareness before reading monitor/window coordinates
[PeriodicSplashWin32]::EnableDpiAwareness()

function Get-AntigravityMainHandle {
  $p = Get-Process -Name 'Antigravity' -ErrorAction SilentlyContinue |
    Where-Object { $_.MainWindowHandle -ne [IntPtr]::Zero } |
    Sort-Object StartTime, Id |
    Select-Object -First 1
  if ($p) { return $p.MainWindowHandle }
  return [IntPtr]::Zero
}

# Parse splash-config.js for speed, holdDuration, sound, allowSkip, and model auto-detection
$cfgSound      = $false
$cfgAllowSkip  = $true
$cfgSpeed      = 1.0
$cfgHold       = 0.15
$cfgAutoDetect = $true
$cfgModelScope = 'all'
$cfgSyncHours  = 6.0
$inv           = [System.Globalization.CultureInfo]::InvariantCulture

if (Test-Path -LiteralPath $ResolvedCfgPath) {
  try {
    $cfgRaw = Get-Content -LiteralPath $ResolvedCfgPath -Raw -Encoding UTF8
    if ($cfgRaw -match '"?sound"?\s*:\s*(true|false)') {
      $cfgSound = ($Matches[1] -eq 'true')
    }
    if ($cfgRaw -match '"?allowSkip"?\s*:\s*(true|false)') {
      $cfgAllowSkip = ($Matches[1] -eq 'true')
    }
    if ($cfgRaw -match '"?autoDetectModels"?\s*:\s*(true|false)') {
      $cfgAutoDetect = ($Matches[1] -eq 'true')
    }
    if ($cfgRaw -match '"?modelScope"?\s*:\s*[''"](all|account|manual)[''"]') {
      $cfgModelScope = $Matches[1]
    }
    if ($cfgRaw -match '"?modelSyncIntervalHours"?\s*:\s*([0-9]+(?:\.[0-9]+)?)') {
      $parsedSync = [double]::Parse($Matches[1], $inv)
      if ($parsedSync -ge 0.0 -and $parsedSync -le 168.0) { $cfgSyncHours = $parsedSync }
    }
    if ($cfgRaw -match '"?speed"?\s*:\s*([0-9]+(?:\.[0-9]+)?)') {
      $parsedSpeed = [double]::Parse($Matches[1], $inv)
      if ($parsedSpeed -ge 0.5 -and $parsedSpeed -le 2.0) { $cfgSpeed = $parsedSpeed }
    }
    if ($cfgRaw -match '"?holdDuration"?\s*:\s*([0-9]+(?:\.[0-9]+)?)') {
      $parsedHold = [double]::Parse($Matches[1], $inv)
      if ($parsedHold -ge 0.0 -and $parsedHold -le 2.0) { $cfgHold = $parsedHold }
    }
  } catch {}
}

$useSound = if ($PSBoundParameters.ContainsKey('Sound')) { [bool]$Sound } else { $cfgSound }
$hardTimeoutSec = [Math]::Max(16.0, [Math]::Ceiling((9.60 + $cfgHold) / $cfgSpeed) + 8.0)

# Resolve initial target window bounds matching Antigravity's saved window state (no forced fullscreen)
$workArea = New-Object PeriodicSplashRect
[PeriodicSplashWin32]::SystemParametersInfo([PeriodicSplashWin32]::SPI_GETWORKAREA, 0, [ref]$workArea, 0) | Out-Null
$monitorArea = [PeriodicSplashWin32]::GetMonitorRect($workArea.Left + 1, $workArea.Top + 1, $false)

# Saved window bounds select the target monitor even when the previous window was maximized/fullscreen.
$savedWindowState = $null
if (Test-Path -LiteralPath $WinStatePath) {
  try { $savedWindowState = Get-Content -LiteralPath $WinStatePath -Raw -Encoding UTF8 | ConvertFrom-Json } catch {}
}
if ($savedWindowState) {
  $savedProps = @($savedWindowState.PSObject.Properties.Name)
  if (($savedProps -contains 'x') -and ($savedProps -contains 'y')) {
    try {
      $savedX = [int]$savedWindowState.x
      $savedY = [int]$savedWindowState.y
      $savedW = if (($savedProps -contains 'width') -and ([int]$savedWindowState.width -ge 1)) { [int]$savedWindowState.width } else { 1 }
      $savedH = if (($savedProps -contains 'height') -and ([int]$savedWindowState.height -ge 1)) { [int]$savedWindowState.height } else { 1 }
      $probeX = $savedX + [int]($savedW / 2)
      $probeY = $savedY + [int]($savedH / 2)
      $monitorArea = [PeriodicSplashWin32]::GetMonitorRect($probeX, $probeY, $false)
      $workArea = [PeriodicSplashWin32]::GetMonitorRect($probeX, $probeY, $true)
    } catch {}
  }
}
$waW = [Math]::Max(640, $workArea.Right - $workArea.Left)
$waH = [Math]::Max(400, $workArea.Bottom - $workArea.Top)

$targetX = $workArea.Left
$targetY = $workArea.Top
$targetW = $waW
$targetH = $waH
$isMaximized = $true
$isFullScreen = [bool]$TrueFullscreen
$hasCustomSize = ($Width -ge 320 -and $Height -ge 240)
$splashFullscreen = (-not $hasCustomSize)

if ($hasCustomSize) {
  $isFullScreen = $false
  $isMaximized = $false
  $targetW = $Width
  $targetH = $Height
  $targetX = $workArea.Left + [int](($waW - $targetW) / 2)
  $targetY = $workArea.Top + [int](($waH - $targetH) / 2)
} elseif ($savedWindowState) {
  try {
    $ws = $savedWindowState
    if ($null -ne $ws.isFullScreen -and [bool]$ws.isFullScreen) { $isFullScreen = $true }
    if ($null -ne $ws.isMaximized)  { $isMaximized = [bool]$ws.isMaximized }
    if ([int]$ws.width -ge 320 -and [int]$ws.height -ge 240) {
      $targetX = [int]$ws.x
      $targetY = [int]$ws.y
      $targetW = [int]$ws.width
      $targetH = [int]$ws.height
    } elseif (-not $isFullScreen -and -not $isMaximized) {
      $targetX = $workArea.Left
      $targetY = $workArea.Top
      $targetW = $waW
      $targetH = $waH
    }
  } catch {}
}
$splashBoundsX = [int]$monitorArea.Left
$splashBoundsY = [int]$monitorArea.Top
$splashBoundsW = [Math]::Max(320, [int]($monitorArea.Right - $monitorArea.Left))
$splashBoundsH = [Math]::Max(240, [int]($monitorArea.Bottom - $monitorArea.Top))

# Prefer Chrome for crisp Chromium --app rendering, fallback to Edge
$browserCandidates = @(
  "$env:ProgramFiles\Google\Chrome\Application\chrome.exe",
  "${env:ProgramFiles(x86)}\Google\Chrome\Application\chrome.exe",
  "${env:ProgramFiles(x86)}\Microsoft\Edge\Application\msedge.exe",
  "$env:ProgramFiles\Microsoft\Edge\Application\msedge.exe"
)
$browserExe = $browserCandidates | Where-Object { Test-Path $_ } | Select-Object -First 1

$sid = [Guid]::NewGuid().ToString('N').Substring(0, 8)
$uri = ([System.Uri]$HtmlPath).AbsoluteUri + '?mode=splash&sid=' + $sid
if ($useSound) {
  $uri += '&sound=1'
}

$modeName = if ($SplashOnly) { 'splash-only' } else { 'shortcut' }

if ($DryRun) {
  $dryObj = [ordered]@{
    mode                      = $modeName
    targetX                   = $targetX
    targetY                   = $targetY
    targetW                   = $targetW
    targetH                   = $targetH
    isMaximized               = [bool]$isMaximized
    isFullScreen              = [bool]$isFullScreen
    splashFramelessFullscreen = [bool]$splashFullscreen
    browserExe                = if ($browserExe) { $browserExe } else { '' }
    htmlPath                  = $HtmlPath
    uri                       = $uri
    hardTimeoutSec            = $hardTimeoutSec
    sound                     = [bool]$useSound
    allowSkip                 = [bool]$cfgAllowSkip
    disableTranslate          = $true
    autoDetectModels          = [bool]$cfgAutoDetect
    modelScope                = $cfgModelScope
    modelSyncIntervalHours    = $cfgSyncHours
    hideFromTaskbar           = (-not $splashFullscreen)
  }
  Write-Output ($dryObj | ConvertTo-Json -Compress)
  exit 0
}

function Write-OwnedPidFile {
  param($Process)
  if (-not $Process) { return }
  try {
    $record = [ordered]@{
      pid = $Process.Id
      startTimeUtc = $Process.StartTime.ToUniversalTime().ToString('o')
      executablePath = $browserExe
      profileDir = $ProfileDir
    }
    $tmp = "$PidFile.$($Process.Id).tmp"
    [System.IO.File]::WriteAllText($tmp, ($record | ConvertTo-Json -Compress), (New-Object System.Text.UTF8Encoding($false)))
    Move-Item -LiteralPath $tmp -Destination $PidFile -Force -ErrorAction SilentlyContinue
  } catch {}
}

function Remove-OwnedPidFile {
  param([int]$ExpectedPid)
  try {
    if (-not (Test-Path -LiteralPath $PidFile)) { return }
    $raw = Get-Content -LiteralPath $PidFile -Raw -Encoding UTF8
    $record = $raw | ConvertFrom-Json
    if ($ExpectedPid -gt 0 -and [int]$record.pid -eq $ExpectedPid) {
      Remove-Item -LiteralPath $PidFile -Force -ErrorAction SilentlyContinue
    }
  } catch {}
}

# One launcher per interactive Windows session: double-clicks do not fight over the profile.
$launcherMutex = New-Object System.Threading.Mutex($false, 'Local\AntigravityPeriodicSplashLauncher')
$mutexOwned = $false
try { $mutexOwned = $launcherMutex.WaitOne(0) }
catch [System.Threading.AbandonedMutexException] { $mutexOwned = $true }
if (-not $mutexOwned) {
  $launcherMutex.Dispose()
  exit 0
}

try {
if (-not (Test-Path -LiteralPath $ProfileDir)) {
  New-Item -ItemType Directory -Path $ProfileDir -Force | Out-Null
}

# Terminate only a verified splash browser from this isolated profile. Legacy/plain PID files and reused PIDs are ignored.
if (Test-Path -LiteralPath $PidFile) {
  try {
    $oldRecord = (Get-Content -LiteralPath $PidFile -Raw -Encoding UTF8) | ConvertFrom-Json
    $oldPid = [int]$oldRecord.pid
    if ($oldPid -gt 0 -and $oldRecord.startTimeUtc -and $oldRecord.executablePath -and $oldRecord.profileDir) {
      $oldProc = Get-Process -Id $oldPid -ErrorAction SilentlyContinue
      $cimOld = Get-CimInstance Win32_Process -Filter "ProcessId=$oldPid" -ErrorAction SilentlyContinue
      $expectedStart = [DateTime]::Parse([string]$oldRecord.startTimeUtc).ToUniversalTime()
      $actualStart = if ($oldProc) { $oldProc.StartTime.ToUniversalTime() } else { [DateTime]::MinValue }
      $startMatches = ([Math]::Abs(($actualStart - $expectedStart).TotalSeconds) -lt 1.5)
      $pathMatches = $false
      if ($cimOld -and $cimOld.ExecutablePath -and $oldRecord.executablePath) {
        try { $pathMatches = [string]::Equals([IO.Path]::GetFullPath([string]$cimOld.ExecutablePath), [IO.Path]::GetFullPath([string]$oldRecord.executablePath), [StringComparison]::OrdinalIgnoreCase) } catch {}
      }
      $profileMatches = ($cimOld -and $cimOld.CommandLine -and ([string]$oldRecord.profileDir -eq $ProfileDir) -and ($cimOld.CommandLine.IndexOf($ProfileDir, [StringComparison]::OrdinalIgnoreCase) -ge 0))
      if ($oldProc -and $startMatches -and $pathMatches -and $profileMatches) {
        Stop-Process -Id $oldPid -Force -ErrorAction SilentlyContinue
        Start-Sleep -Milliseconds 120
      }
    }
  } catch {}
  Remove-Item -LiteralPath $PidFile -Force -ErrorAction SilentlyContinue
}

# Disable Chromium/Edge built-in page translation inside the isolated splash profile
try {
  $defaultProfileDir = Join-Path $ProfileDir 'Default'
  if (-not (Test-Path -LiteralPath $defaultProfileDir)) {
    New-Item -ItemType Directory -Path $defaultProfileDir -Force | Out-Null
  }
  $prefsPath = Join-Path $defaultProfileDir 'Preferences'
  $prefsObj = $null
  if (Test-Path -LiteralPath $prefsPath) {
    $prefsObj = Get-Content -LiteralPath $prefsPath -Raw -Encoding UTF8 | ConvertFrom-Json
  }
  if ($null -eq $prefsObj) {
    $prefsObj = New-Object PSObject
  }
  $prefsObj | Add-Member -NotePropertyName 'translate' -NotePropertyValue ([pscustomobject]@{ enabled = $false }) -Force
  $prefsObj | Add-Member -NotePropertyName 'translate_allowlists' -NotePropertyValue (New-Object PSObject) -Force
  $prefsObj | Add-Member -NotePropertyName 'translate_whitelists' -NotePropertyValue (New-Object PSObject) -Force
  $jsonOut = $prefsObj | ConvertTo-Json -Depth 32 -Compress
  [System.IO.File]::WriteAllText($prefsPath, $jsonOut, (New-Object System.Text.UTF8Encoding($false)))
} catch {}

$splashProc = $null
$splashHwnd = [IntPtr]::Zero
$liveAgyHwnd = [IntPtr]::Zero
$titleToken = "[$sid]"
$lastX = $targetX
$lastY = $targetY
$lastW = $targetW
$lastH = $targetH

try {
  # 1. Start the splash animation FIRST at t = 0.0s (exact frameless parity with Antigravity Welcome Splash)
  if ($browserExe -and (Test-Path -LiteralPath $HtmlPath)) {
    $browserArgs = @(
      "--app=$uri",
      "--no-first-run",
      "--no-default-browser-check",
      "--disable-extensions",
      "--disable-sync",
      "--disable-background-networking",
      "--disable-background-timer-throttling",
      "--disable-renderer-backgrounding",
      "--autoplay-policy=no-user-gesture-required",
      "--disable-translate",
      "--disable-features=Translate,msEdgeFRE,msEdgeSidebarV2,msEdgeTranslate",
      "--force-dark-mode",
      "--user-data-dir=`"$ProfileDir`""
    )
    if ($splashFullscreen) {
      # Modern Chromium --app draws a Views titlebar unless launched via --start-fullscreen
      $browserArgs += '--start-fullscreen'
    } else {
      $browserArgs += "--window-position=$targetX,$targetY"
      $browserArgs += "--window-size=$targetW,$targetH"
    }
    $splashProc = Start-Process -FilePath $browserExe -ArgumentList $browserArgs -PassThru
    if ($splashProc) {
      Write-OwnedPidFile $splashProc
    }

    # Locate splash HWND quickly and pin it topmost (never SW_HIDE/resize frameless fullscreen!)
    $pinDeadline = [DateTime]::UtcNow.AddSeconds(8.0)
    while ([DateTime]::UtcNow -lt $pinDeadline) {
      if ($splashProc -and -not $splashProc.HasExited) {
        $splashProc.Refresh()
        if ($splashProc.MainWindowHandle -ne [IntPtr]::Zero) {
          $splashHwnd = $splashProc.MainWindowHandle
        }
      }
      if ($splashHwnd -eq [IntPtr]::Zero) {
        $splashHwnd = [PeriodicSplashWin32]::FindWindowByTitleToken($titleToken)
      }
      if ($splashHwnd -ne [IntPtr]::Zero) {
        if ($splashFullscreen) {
          [PeriodicSplashWin32]::SetWindowPos(
            $splashHwnd,
            [PeriodicSplashWin32]::HWND_TOPMOST,
            $splashBoundsX, $splashBoundsY, $splashBoundsW, $splashBoundsH,
            [PeriodicSplashWin32]::SWP_FRAMECHANGED -bor [PeriodicSplashWin32]::SWP_SHOWWINDOW
          ) | Out-Null
        } else {
          [PeriodicSplashWin32]::ConfigureSeamlessOverlay($splashHwnd, $lastX, $lastY, $lastW, $lastH, $false)
        }
        [PeriodicSplashWin32]::ForceForeground($splashHwnd)
        break
      }
      if ($splashProc -and $splashProc.HasExited -and $splashHwnd -eq [IntPtr]::Zero) {
        Start-Sleep -Milliseconds 120
        $splashHwnd = [PeriodicSplashWin32]::FindWindowByTitleToken($titleToken)
        if ($splashHwnd -eq [IntPtr]::Zero) { break }
      }
      Start-Sleep -Milliseconds 15
    }
  }

  # 2. Launch real Antigravity silently behind the topmost splash (exact 900ms pre-warm)
  if (-not $SplashOnly -and (Test-Path -LiteralPath $AntigravityExe)) {
    Start-Sleep -Milliseconds 900
    $agyArgs = @('--remote-debugging-port=0')
    if ($isMaximized) { $agyArgs += '--start-maximized' }
    Start-Process -FilePath $AntigravityExe -ArgumentList $agyArgs
  }

  # 2b. Detached background model discovery when cache is missing/stale (zero splash latency)
  if ($cfgAutoDetect -and $cfgSyncHours -gt 0 -and $cfgModelScope -ne 'manual') {
    $syncScript = Join-Path $SplashDir 'model-sync.mjs'
    $cacheFile  = Join-Path $SplashDir 'detected-models.js'
    if (Test-Path -LiteralPath $syncScript) {
      $isStale = $true
      if (Test-Path -LiteralPath $cacheFile) {
        try {
          $ageHours = ([DateTime]::UtcNow - (Get-Item -LiteralPath $cacheFile).LastWriteTimeUtc).TotalHours
          $cacheRaw = Get-Content -LiteralPath $cacheFile -Raw -Encoding UTF8
          if ($ageHours -lt $cfgSyncHours -and $cacheRaw -notmatch '"updatedAt"\s*:\s*""') {
            $isStale = $false
          }
        } catch {}
      }
      if ($isStale) {
        $nodeCmd = Get-Command node -ErrorAction SilentlyContinue
        if ($nodeCmd -and $nodeCmd.Source) {
          try {
            Start-Process -FilePath $nodeCmd.Source -ArgumentList @("`"$syncScript`"", '--if-stale', '--quiet') -WindowStyle Hidden | Out-Null
          } catch {}
        }
      }
    }
  }

  # 3. Monitor completion, ESC exit (foreground-independent), taskbar hide & live client bounds
  $prePositioned = $false
  $resyncDone    = $false
  $hideRetries   = 0
  $maxHideRetry  = 6
  $resyncAt      = [DateTime]::UtcNow.AddMilliseconds(140)
  $escWasDown    = [PeriodicSplashWin32]::IsEscapePressed()

  if ($splashProc -or $splashHwnd -ne [IntPtr]::Zero) {
    $hardDeadline = [DateTime]::UtcNow.AddSeconds($hardTimeoutSec)
    $nextCheck = [DateTime]::UtcNow.AddMilliseconds(350)
    while ([DateTime]::UtcNow -lt $hardDeadline) {
      # Instant ESC exit (works even if focus temporarily stayed on host)
      if ($cfgAllowSkip) {
        $escNow = [PeriodicSplashWin32]::IsEscapePressed()
        if ($escNow -and (-not $escWasDown)) {
          $fg = [PeriodicSplashWin32]::GetForegroundWindow()
          if ($fg -eq $splashHwnd -or $fg -eq $liveAgyHwnd -or $fg -eq [IntPtr]::Zero) {
            break
          }
        }
        $escWasDown = $escNow
      }

      if ($splashProc -and -not $splashProc.HasExited) {
        $splashProc.Refresh()
      }
      if ($splashHwnd -eq [IntPtr]::Zero) {
        if ($splashProc -and -not $splashProc.HasExited -and $splashProc.MainWindowHandle -ne [IntPtr]::Zero) {
          $splashHwnd = $splashProc.MainWindowHandle
        } else {
          $splashHwnd = [PeriodicSplashWin32]::FindWindowByTitleToken($titleToken)
        }
        if ($splashHwnd -ne [IntPtr]::Zero) {
          if ($splashFullscreen) {
            [PeriodicSplashWin32]::SetWindowPos(
              $splashHwnd,
              [PeriodicSplashWin32]::HWND_TOPMOST,
              $splashBoundsX, $splashBoundsY, $splashBoundsW, $splashBoundsH,
              [PeriodicSplashWin32]::SWP_FRAMECHANGED -bor [PeriodicSplashWin32]::SWP_SHOWWINDOW
            ) | Out-Null
          } else {
            [PeriodicSplashWin32]::ConfigureSeamlessOverlay($splashHwnd, $lastX, $lastY, $lastW, $lastH, $false)
          }
          [PeriodicSplashWin32]::ForceForeground($splashHwnd)
        }
      }

      # Pre-position Antigravity behind splash once ready (keep frameless fullscreen untouched)
      if (-not $SplashOnly) {
        if (-not $prePositioned -and [DateTime]::UtcNow -ge $nextCheck) {
          $agyPre = Get-AntigravityMainHandle
          if ($agyPre -ne [IntPtr]::Zero) {
            $liveAgyHwnd = $agyPre
            if ($isMaximized) {
              [PeriodicSplashWin32]::ShowWindow($agyPre, [PeriodicSplashWin32]::SW_SHOWMAXIMIZED) | Out-Null
            }
            if ($splashHwnd -ne [IntPtr]::Zero) {
              [PeriodicSplashWin32]::SetWindowPos(
                $splashHwnd,
                [PeriodicSplashWin32]::HWND_TOPMOST,
                $splashBoundsX, $splashBoundsY, $splashBoundsW, $splashBoundsH,
                [PeriodicSplashWin32]::SWP_FRAMECHANGED -bor [PeriodicSplashWin32]::SWP_SHOWWINDOW
              ) | Out-Null
              [PeriodicSplashWin32]::ForceForeground($splashHwnd)
            }
            $prePositioned = $true
          }
          $nextCheck = [DateTime]::UtcNow.AddMilliseconds(350)
        }
      }

      # Post-paint re-sync & taskbar hide self-heal (windowed custom-size mode only)
      if (-not $splashFullscreen -and $splashHwnd -ne [IntPtr]::Zero) {
        $needsResync = ((-not $resyncDone) -and [DateTime]::UtcNow -ge $resyncAt)
        $needsHide = ($hideRetries -lt $maxHideRetry -and (-not [PeriodicSplashWin32]::IsHiddenFromTaskbar($splashHwnd)))
        if ($needsResync -or $needsHide) {
          [PeriodicSplashWin32]::ConfigureSeamlessOverlay($splashHwnd, $lastX, $lastY, $lastW, $lastH, $false)
          if ($needsResync) {
            [PeriodicSplashWin32]::ForceForeground($splashHwnd)
            $resyncDone = $true
          }
          if ($needsHide) { $hideRetries++ }
        }
      }

      $procTitle = if ($splashProc -and -not $splashProc.HasExited) { [string]$splashProc.MainWindowTitle } else { '' }
      $hwndTitle = if ($splashHwnd -ne [IntPtr]::Zero) { [PeriodicSplashWin32]::GetWindowTitleText($splashHwnd) } else { '' }
      if ($procTitle -like '*__SPLASH_DONE__*' -or $hwndTitle -like '*__SPLASH_DONE__*') {
        break
      }

      $hwndAlive = ($splashHwnd -ne [IntPtr]::Zero -and [PeriodicSplashWin32]::IsWindow($splashHwnd) -and [PeriodicSplashWin32]::IsWindowVisible($splashHwnd))
      if ($splashProc -and $splashProc.HasExited -and -not $hwndAlive) {
        break
      }

      Start-Sleep -Milliseconds 30
    }

    # Close splash window gracefully, falling back to targeted Stop-Process
    $hwndPid = 0
    if ($splashHwnd -ne [IntPtr]::Zero) {
      $hwndPid = [int][PeriodicSplashWin32]::GetWindowProcessId($splashHwnd)
      [PeriodicSplashWin32]::PostMessage($splashHwnd, [PeriodicSplashWin32]::WM_CLOSE, [IntPtr]::Zero, [IntPtr]::Zero) | Out-Null
    }
    if ($splashProc -and -not $splashProc.HasExited) {
      $splashProc.CloseMainWindow() | Out-Null
    }
    Start-Sleep -Milliseconds 180
    if ($splashProc -and -not $splashProc.HasExited) {
      Stop-Process -Id $splashProc.Id -Force -ErrorAction SilentlyContinue
    }
    if ($hwndPid -gt 0 -and (-not $splashProc -or $hwndPid -ne $splashProc.Id)) {
      $hwndProc = Get-Process -Id $hwndPid -ErrorAction SilentlyContinue
      if ($hwndProc -and $hwndProc.ProcessName -match '^(chrome|msedge)$') {
        Stop-Process -Id $hwndPid -Force -ErrorAction SilentlyContinue
      }
    }
  }
} finally {
  $ownedPid = if ($splashProc) { [int]$splashProc.Id } else { 0 }
  Remove-OwnedPidFile $ownedPid
}

# 4. Reveal and focus the already-loaded Antigravity window cleanly
if (-not $SplashOnly) {
  $waitDeadline = [DateTime]::UtcNow.AddSeconds(4.5)
  $agyHwnd = [IntPtr]::Zero
  while ([DateTime]::UtcNow -lt $waitDeadline) {
    $agyHwnd = Get-AntigravityMainHandle
    if ($agyHwnd -ne [IntPtr]::Zero) { break }
    Start-Sleep -Milliseconds 120
  }
  if ($agyHwnd -ne [IntPtr]::Zero) {
    if ($isMaximized) {
      [PeriodicSplashWin32]::ShowWindow($agyHwnd, [PeriodicSplashWin32]::SW_SHOWMAXIMIZED) | Out-Null
    } elseif ([PeriodicSplashWin32]::IsIconic($agyHwnd)) {
      [PeriodicSplashWin32]::ShowWindow($agyHwnd, [PeriodicSplashWin32]::SW_RESTORE) | Out-Null
    }
    [PeriodicSplashWin32]::ForceForeground($agyHwnd)

    if ($TrueFullscreen) {
      Start-Sleep -Milliseconds 220
      $rect = New-Object PeriodicSplashRect
      if ([PeriodicSplashWin32]::GetWindowBounds($agyHwnd, [ref]$rect)) {
        $monW = $workArea.Right - $workArea.Left
        $monH = $workArea.Bottom - $workArea.Top
        $fgNow = [PeriodicSplashWin32]::GetForegroundWindow()
        if ($fgNow -eq $agyHwnd -and (($rect.Right - $rect.Left) -lt $monW -or ($rect.Bottom - $rect.Top) -lt $monH)) {
          $wshell = New-Object -ComObject WScript.Shell
          $wshell.SendKeys('{F11}')
        }
      }
    }
  }
}
} finally {
  if ($mutexOwned) { try { $launcherMutex.ReleaseMutex() } catch {} }
  try { $launcherMutex.Dispose() } catch {}
}
