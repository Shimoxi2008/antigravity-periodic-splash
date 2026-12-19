param(
  [switch]$SplashOnly,
  [switch]$OverlayOnly,
  [switch]$Sound,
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
$StateFile       = Join-Path $ProfileDir 'splash-state.json'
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

# Parse splash-config.js for speed, holdDuration, sound, and allowSkip
$cfgSound     = $false
$cfgAllowSkip = $true
$cfgSpeed     = 1.0
$cfgHold      = 0.15
$inv          = [System.Globalization.CultureInfo]::InvariantCulture

if (Test-Path -LiteralPath $ResolvedCfgPath) {
  try {
    $cfgRaw = Get-Content -LiteralPath $ResolvedCfgPath -Raw -Encoding UTF8
    if ($cfgRaw -match '"?sound"?\s*:\s*(true|false)') {
      $cfgSound = ($Matches[1] -eq 'true')
    }
    if ($cfgRaw -match '"?allowSkip"?\s*:\s*(true|false)') {
      $cfgAllowSkip = ($Matches[1] -eq 'true')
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

# Resolve target window bounds strictly matching Antigravity's actual window state
$workArea = New-Object PeriodicSplashRect
[PeriodicSplashWin32]::SystemParametersInfo([PeriodicSplashWin32]::SPI_GETWORKAREA, 0, [ref]$workArea, 0) | Out-Null
$waW = [Math]::Max(640, $workArea.Right - $workArea.Left)
$waH = [Math]::Max(400, $workArea.Bottom - $workArea.Top)

$targetX = $workArea.Left
$targetY = $workArea.Top
$targetW = $waW
$targetH = $waH
$isMaximized = $true
$isFullScreen = $false
$hasCustomSize = ($Width -ge 320 -and $Height -ge 240)
$liveAgyHwnd = Get-AntigravityMainHandle
$hasLiveAgyHwnd = $false

if ($hasCustomSize) {
  $isFullScreen = $false
  $isMaximized = $false
  $targetW = $Width
  $targetH = $Height
  $targetX = $workArea.Left + [int](($waW - $targetW) / 2)
  $targetY = $workArea.Top + [int](($waH - $targetH) / 2)
} elseif (
  $liveAgyHwnd -ne [IntPtr]::Zero -and
  [PeriodicSplashWin32]::IsWindowVisible($liveAgyHwnd) -and
  (-not [PeriodicSplashWin32]::IsIconic($liveAgyHwnd))
) {
  $liveRect = New-Object PeriodicSplashRect
  if ([PeriodicSplashWin32]::GetWindowBounds($liveAgyHwnd, [ref]$liveRect)) {
    $lw = $liveRect.Right - $liveRect.Left
    $lh = $liveRect.Bottom - $liveRect.Top
    if ($lw -ge 320 -and $lh -ge 240) {
      $hasLiveAgyHwnd = $true
      $targetX = $liveRect.Left
      $targetY = $liveRect.Top
      $targetW = $lw
      $targetH = $lh
      $isMaximized = [PeriodicSplashWin32]::IsZoomed($liveAgyHwnd)
      $isFullScreen = $false
    }
  }
} elseif (Test-Path -LiteralPath $WinStatePath) {
  try {
    $ws = Get-Content -LiteralPath $WinStatePath -Raw -Encoding UTF8 | ConvertFrom-Json
    if ($null -ne $ws.isFullScreen) { $isFullScreen = [bool]$ws.isFullScreen }
    if ($null -ne $ws.isMaximized)  { $isMaximized = [bool]$ws.isMaximized }
    if (-not $isFullScreen -and -not $isMaximized) {
      if ([int]$ws.width -ge 320 -and [int]$ws.height -ge 240) {
        $targetX = [int]$ws.x
        $targetY = [int]$ws.y
        $targetW = [int]$ws.width
        $targetH = [int]$ws.height
      }
    }
  } catch {}
}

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

$modeName = if ($OverlayOnly) { 'overlay' } elseif ($SplashOnly) { 'splash-only' } else { 'shortcut' }

if ($DryRun) {
  $dryObj = [ordered]@{
    mode                   = $modeName
    targetX                = $targetX
    targetY                = $targetY
    targetW                = $targetW
    targetH                = $targetH
    isMaximized            = [bool]$isMaximized
    isFullScreen           = [bool]$isFullScreen
    browserExe             = if ($browserExe) { $browserExe } else { '' }
    htmlPath               = $HtmlPath
    uri                    = $uri
    hardTimeoutSec         = $hardTimeoutSec
    hasLiveAntigravityHwnd = [bool]$hasLiveAgyHwnd
    sound                  = [bool]$useSound
    allowSkip              = [bool]$cfgAllowSkip
    hideFromTaskbar        = $true
  }
  Write-Output ($dryObj | ConvertTo-Json -Compress)
  exit 0
}

if (-not (Test-Path -LiteralPath $ProfileDir)) {
  New-Item -ItemType Directory -Path $ProfileDir -Force | Out-Null
}

# Terminate any stale splash browser left holding the profile lock
if (Test-Path -LiteralPath $PidFile) {
  try {
    $oldPidRaw = (Get-Content -LiteralPath $PidFile -Raw -Encoding UTF8).Trim()
    $oldPid = 0
    if ([int]::TryParse($oldPidRaw, [ref]$oldPid) -and $oldPid -gt 0) {
      $oldProc = Get-Process -Id $oldPid -ErrorAction SilentlyContinue
      if ($oldProc -and $oldProc.ProcessName -match '^(chrome|msedge)$') {
        Stop-Process -Id $oldPid -Force -ErrorAction SilentlyContinue
        Start-Sleep -Milliseconds 120
      }
    }
  } catch {}
  Remove-Item -LiteralPath $PidFile -Force -ErrorAction SilentlyContinue
}

# Record shortcut launch timestamp so the native sidecar never double-plays
if (-not $SplashOnly -and -not $OverlayOnly) {
  try {
    $epoch = New-Object DateTime(1970, 1, 1, 0, 0, 0, [DateTimeKind]::Utc)
    $nowMs = [int64][Math]::Floor(([DateTime]::UtcNow - $epoch).TotalMilliseconds)
    $statePayload = [ordered]@{
      lastHostKey    = ''
      lastPlayedAtMs = $nowMs
      lastSource     = 'shortcut'
    } | ConvertTo-Json -Depth 2
    $tmpState = "$StateFile.$PID.tmp"
    Set-Content -LiteralPath $tmpState -Value $statePayload -Encoding UTF8
    Move-Item -LiteralPath $tmpState -Destination $StateFile -Force
  } catch {}
}

$splashProc = $null
$splashHwnd = [IntPtr]::Zero
$titleToken = "[$sid]"
$lastX = $targetX
$lastY = $targetY
$lastW = $targetW
$lastH = $targetH

try {
  if ($browserExe -and (Test-Path -LiteralPath $HtmlPath)) {
    $browserArgs = @(
      "--app=$uri",
      "--window-position=$targetX,$targetY",
      "--window-size=$targetW,$targetH",
      "--no-first-run",
      "--no-default-browser-check",
      "--disable-extensions",
      "--disable-sync",
      "--disable-background-networking",
      "--disable-background-timer-throttling",
      "--disable-renderer-backgrounding",
      "--autoplay-policy=no-user-gesture-required",
      "--disable-features=msEdgeFRE,msEdgeSidebarV2",
      "--force-dark-mode",
      "--user-data-dir=`"$ProfileDir`""
    )
    if ($isFullScreen) {
      $browserArgs += '--start-fullscreen'
    }
    $splashProc = Start-Process -FilePath $browserExe -ArgumentList $browserArgs -PassThru
    if ($splashProc) {
      Set-Content -LiteralPath $PidFile -Value ([string]$splashProc.Id) -Encoding UTF8
    }

    # Locate splash HWND quickly, hide from taskbar (WS_EX_TOOLWINDOW), strip chrome & pin topmost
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
        [PeriodicSplashWin32]::ConfigureSeamlessOverlay($splashHwnd, $lastX, $lastY, $lastW, $lastH, $isFullScreen)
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

  # Launch real Antigravity behind the topmost splash window (shortcut mode only)
  if (-not $SplashOnly -and -not $OverlayOnly -and (Test-Path -LiteralPath $AntigravityExe)) {
    Start-Sleep -Milliseconds 450
    $agyArgs = @('--remote-debugging-port=0')
    if ($isMaximized) { $agyArgs += '--start-maximized' }
    Start-Process -FilePath $AntigravityExe -ArgumentList $agyArgs
  }

  # Monitor completion, ESC exit (foreground-independent), taskbar hide & live client bounds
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
      # 1. Instant ESC exit (works even if background-spawned Chrome lost focus)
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
          [PeriodicSplashWin32]::ConfigureSeamlessOverlay($splashHwnd, $lastX, $lastY, $lastW, $lastH, $isFullScreen)
          [PeriodicSplashWin32]::ForceForeground($splashHwnd)
        } else {
          $splashHwnd = [PeriodicSplashWin32]::FindWindowByTitleToken($titleToken)
          if ($splashHwnd -ne [IntPtr]::Zero) {
            [PeriodicSplashWin32]::ConfigureSeamlessOverlay($splashHwnd, $lastX, $lastY, $lastW, $lastH, $isFullScreen)
            [PeriodicSplashWin32]::ForceForeground($splashHwnd)
          }
        }
      }

      # 2. Live Antigravity client-window bounds tracking (zero forced fullscreen)
      if (-not $hasCustomSize -and -not $SplashOnly) {
        $liveAgyHwnd = Get-AntigravityMainHandle
        if ($OverlayOnly -and ($liveAgyHwnd -eq [IntPtr]::Zero -or (-not [PeriodicSplashWin32]::IsWindow($liveAgyHwnd)) -or [PeriodicSplashWin32]::IsIconic($liveAgyHwnd))) {
          break
        }
        if ($splashHwnd -ne [IntPtr]::Zero -and $liveAgyHwnd -ne [IntPtr]::Zero -and [PeriodicSplashWin32]::IsWindowVisible($liveAgyHwnd) -and (-not [PeriodicSplashWin32]::IsIconic($liveAgyHwnd))) {
          $curRect = New-Object PeriodicSplashRect
          if ([PeriodicSplashWin32]::GetWindowBounds($liveAgyHwnd, [ref]$curRect)) {
            $nx = $curRect.Left
            $ny = $curRect.Top
            $nw = $curRect.Right - $curRect.Left
            $nh = $curRect.Bottom - $curRect.Top
            if ($nw -ge 320 -and $nh -ge 240 -and ($nx -ne $lastX -or $ny -ne $lastY -or $nw -ne $lastW -or $nh -ne $lastH)) {
              $isFullScreen = $false
              $isMaximized = [PeriodicSplashWin32]::IsZoomed($liveAgyHwnd)
              [PeriodicSplashWin32]::SetWindowPos(
                $splashHwnd,
                [PeriodicSplashWin32]::HWND_TOPMOST,
                $nx, $ny, $nw, $nh,
                [PeriodicSplashWin32]::SWP_NOACTIVATE -bor [PeriodicSplashWin32]::SWP_SHOWWINDOW
              ) | Out-Null
              $lastX = $nx
              $lastY = $ny
              $lastW = $nw
              $lastH = $nh
            }
          }
        }
      }

      # 3. Post-paint re-sync & taskbar hide self-heal
      if ($splashHwnd -ne [IntPtr]::Zero) {
        $needsResync = ((-not $resyncDone) -and [DateTime]::UtcNow -ge $resyncAt)
        $needsHide = ($hideRetries -lt $maxHideRetry -and (-not [PeriodicSplashWin32]::IsHiddenFromTaskbar($splashHwnd)))
        if ($needsResync -or $needsHide) {
          [PeriodicSplashWin32]::ConfigureSeamlessOverlay($splashHwnd, $lastX, $lastY, $lastW, $lastH, $isFullScreen)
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

      if (-not $SplashOnly -and -not $OverlayOnly -and -not $prePositioned -and [DateTime]::UtcNow -ge $nextCheck) {
        $agyPre = Get-AntigravityMainHandle
        if ($agyPre -ne [IntPtr]::Zero) {
          if ($isMaximized) {
            [PeriodicSplashWin32]::ShowWindow($agyPre, [PeriodicSplashWin32]::SW_SHOWMAXIMIZED) | Out-Null
          }
          if ($splashHwnd -ne [IntPtr]::Zero) {
            [PeriodicSplashWin32]::SetWindowPos(
              $splashHwnd,
              [PeriodicSplashWin32]::HWND_TOPMOST,
              0, 0, 0, 0,
              [PeriodicSplashWin32]::SWP_NOMOVE -bor [PeriodicSplashWin32]::SWP_NOSIZE -bor [PeriodicSplashWin32]::SWP_SHOWWINDOW
            ) | Out-Null
            [PeriodicSplashWin32]::ForceForeground($splashHwnd)
          }
          $prePositioned = $true
        }
        $nextCheck = [DateTime]::UtcNow.AddMilliseconds(280)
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
  Remove-Item -LiteralPath $PidFile -Force -ErrorAction SilentlyContinue
}

# Reveal and focus the real Antigravity window cleanly
if (-not $SplashOnly) {
  $waitDeadline = [DateTime]::UtcNow.AddSeconds(4.0)
  $agyHwnd = [IntPtr]::Zero
  while ([DateTime]::UtcNow -lt $waitDeadline) {
    $agyHwnd = Get-AntigravityMainHandle
    if ($agyHwnd -ne [IntPtr]::Zero) { break }
    Start-Sleep -Milliseconds 100
  }
  if ($agyHwnd -ne [IntPtr]::Zero) {
    if ([PeriodicSplashWin32]::IsIconic($agyHwnd)) {
      if ($isMaximized) {
        [PeriodicSplashWin32]::ShowWindow($agyHwnd, [PeriodicSplashWin32]::SW_SHOWMAXIMIZED) | Out-Null
      } else {
        [PeriodicSplashWin32]::ShowWindow($agyHwnd, [PeriodicSplashWin32]::SW_RESTORE) | Out-Null
      }
    } elseif (-not $OverlayOnly -and $isMaximized -and (-not [PeriodicSplashWin32]::IsZoomed($agyHwnd))) {
      [PeriodicSplashWin32]::ShowWindow($agyHwnd, [PeriodicSplashWin32]::SW_SHOWMAXIMIZED) | Out-Null
    }
    [PeriodicSplashWin32]::ForceForeground($agyHwnd)
  }
}
