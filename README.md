# Antigravity Periodic Splash

克制、精密、60fps 横屏 16:9 的 **Google Antigravity** 原生启动动画插件。总时长 **`9.60s`**，连贯镜头无跳切，内置 **Antigravity 原生 Sidecar 自动启动器**，安装并启用后每次启动客户端即可自动播放，同时支持可选的 Windows 桌面快捷方式零闪烁抢先启动模式。

## 快速安装与启用

### 方式 1：使用 Antigravity CLI 一键安装（推荐）

```bash
agy plugin install https://github.com/Shimoxi2008/antigravity-periodic-splash
agy plugin enable antigravity-periodic-splash
```

### 方式 2：克隆到全局插件目录（全平台通用）

**Windows (PowerShell)：**

```powershell
git clone https://github.com/Shimoxi2008/antigravity-periodic-splash.git "$env:USERPROFILE\.gemini\config\plugins\antigravity-periodic-splash"
```

**macOS / Linux：**

```bash
git clone https://github.com/Shimoxi2008/antigravity-periodic-splash.git ~/.gemini/config/plugins/antigravity-periodic-splash
```

或在本地源码目录运行一键安装脚本：

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File .\install-agy-plugin.ps1
```

### 启用与生效

1. 在 Antigravity 的 **Customizations / Plugins** 页面找到 **Antigravity Periodic Splash** 并保持启用状态（首次新增 Sidecar 需手动确认开启或重启一次生效）。
2. **重启 Antigravity 客户端**，原生 Sidecar（`sidecars/splash`）会随客户端启动自动检测主窗口，以**无边框、无任务栏额外图标（`WS_EX_TOOLWINDOW`）**的 DPI 自适应叠加层实时贴合客户端窗口尺寸播放 `9.60s` 启动动画（不强制全屏），支持按 **`Esc` / `Space` / `Enter`、点击画面或右上角 `ESC 退出` 按钮**随时秒退，播放完毕自动关闭并将焦点还给 Antigravity。

> **为什么使用无侵入叠加层而不篡改客户端本体？**
> Google Antigravity 不提供类似 DSH 的宿主首屏注入接口；直接修改 `Antigravity.exe` 或注入 CDP 会破坏签名并在更新后失效。本插件沿用零封号风险原则，通过 `WS_EX_TOOLWINDOW` 隐藏额外任务栏与 Alt-Tab 图标、`DwmGetWindowAttribute` + `ResizeObserver` 实时同步客户端窗口尺寸，以及 Win32 `GetAsyncKeyState(VK_ESCAPE)` 兜底监听 `Esc` 退出，兼顾原生一体化体验与安全性。

> **为什么旧版启用后重启不播放？**
> 旧版仅包含静态 `plugin.json` 与 `SKILL.md`，未注册任何运行入口。`v1.1.0` 新增原生 Sidecar（`sidecars/splash/sidecar.json` + `main.mjs`），无需篡改 `Antigravity.exe` 或注入 CDP，即可在启用插件后随客户端启动自动播放。

## 两种启动模式（自动去重，不会播放两次）

1. **原生 Sidecar 自动播放（默认）**：插件启用即生效。每次客户端冷启动（按主进程 `PID:startUtcMs` 唯一标识）自动播放一次；播放结束后 Sidecar 以 `0% CPU` 静默驻留等待下次重启。可通过 `splash-config.js` 中 `autoPlayOnStart: false` 关闭。
2. **Windows 桌面快捷方式零闪烁抢先启动（可选）**：如果你希望在 Electron 首帧出现之前就先铺满 `#080B12` 画布，可额外运行：
   ```powershell
   powershell -NoProfile -ExecutionPolicy Bypass -File .\install-shortcut.ps1
   ```
   快捷方式模式启动时会写入时间戳，Sidecar 检测到 `25s` 内已由快捷方式触发后会自动跳过，绝不重复播放。随时可通过 `restore-shortcut.ps1` 一键还原原始快捷方式。

## 阶段编排（`0.00–9.60s`）

| 时间 | 阶段 | 核心视觉 |
| :--- | :--- | :--- |
| `0.00–2.20s` | **慢速逐格显现** | `#080B12` 中心微亮；18 列、118 个真实 IUPAC 元素按独立序号逐格点亮淡入（间隔 `~15.6ms`），配合缓慢推近与微平移镜头，确保每格清晰可辨。 |
| `2.20–2.90s` | **Gemini 点亮** | `1 H`（Gemini Hydrogen）、`6 C`（Gemini Carbon）、`2 He`（Gemini Helium）、`10 Ne`（Gemini Neon）依次渗入 `#4285F4 → #9B72CB → #F28B82` 渐变并显示简洁标签，其余 114 格柔暗。 |
| `2.90–3.65s` | **全员失重漂浮** | 标签淡出，全部 118 个元素缓慢上浮微旋、网格边框溶解，4 个 Gemini 格拖出 `2.5px` 细彩色轨迹。 |
| `3.65–5.45s` | **汇聚成 Gemini 四角星（先成形、后上色）** | Wave A（74 普通格 + 4 Gemini 星尖）先堆叠出冷银单色 **Gemini 四角星**轮廓，Wave B（40 普通格）填充内部完成单色星体，随后平滑染上官方红/黄/绿/蓝四色。 |
| `5.45–7.80s` | **Gemini 星 → Antigravity 标志 3D 变形** | 平面 Gemini 四角星平滑后仰入 3D 透视平面 → 中心受反重力向上拉起为四足立体拱峰 → 镜头平顺回旋降至平视，四足两两流畅叠合锁定为锐利官方 Antigravity "A" 标志。 |
| `7.80–9.60s` | **7 层同心彩色拱形涟漪穿屏收尾** | 居中 Antigravity 标志柔光呼吸蓄势，随后轻柔缩退并由中心绽放 7 层官方彩色同心反重力拱形轮廓（金黄 → 珊瑚红 → 翠绿 → 天青 → 钴蓝 → 矢车菊蓝 → 冰蓝）带亮白核心线指数穿屏放大进入应用。 |

## 配置（`splash-config.js` 或可视化面板）

```js
window.ANTIGRAVITY_PERIODIC_SPLASH_CONFIG = {
  autoPlayOnStart: true,  // 启动 Antigravity 时自动播放（默认 true）
  sound: false,           // 默认静音；设为 true 启用克制气流与玻璃轻响
  speed: 1,               // 播放倍速 (0.5 .. 2.0)
  allowSkip: true,        // 点击画面、右上角 ESC 退出按钮，或按 Esc / Space / Enter 立即跳过
  logoFinish: 'official', // 'official'（官方四色）| 'gemini'（蓝紫暖粉渐变）
  holdDuration: 0.15      // 9.60s 结尾后停留时长（秒）
};
```

启动本地可视化调试与设置中心（支持多尺寸窗口模拟、9 阶段时间轴定格与直接写回配置）：

```powershell
node .\studio-server.mjs
```

## 常用命令与排障

```powershell
# 检查 Sidecar 状态、当前配置与宿主进程识别结果
node .\sidecars\splash\main.mjs --status

# 立即叠加播放一次启动动画（无需重启 Antigravity）
node .\sidecars\splash\main.mjs --play-now

# 仅测试窗口定位与参数（不弹窗）
powershell -NoProfile -ExecutionPolicy Bypass -File .\launch-antigravity.ps1 -OverlayOnly -DryRun

# 仅预览独立启动动画窗口（Windows）
powershell -NoProfile -ExecutionPolicy Bypass -File .\launch-antigravity.ps1 -SplashOnly

# 运行自动化断言与无头浏览器关键帧 QA
node .\test\verify-splash.mjs

# 官方插件规范校验
agy plugin validate . --strict
```

Sidecar 日志位置：
- Windows：`%USERPROFILE%\.gemini\antigravity\sidecar_data\antigravity-periodic-splash\splash\logs\sidecar.log`
- macOS / Linux：`~/.gemini/antigravity/sidecar_data/antigravity-periodic-splash/splash/logs/sidecar.log`

> **环境要求**：系统需安装 Chromium 系浏览器（Google Chrome / Microsoft Edge / Chromium）用于无边框 60fps Canvas 渲染，以及 Node.js（Antigravity Sidecar 运行环境已自带）。

## 目录结构

```text
antigravity-periodic-splash/
├── plugin.json                      # Antigravity 原生插件清单
├── assets/logo.svg                  # 官方 Antigravity 矢量图标
├── sidecars/splash/
│   ├── sidecar.json                 # 原生自动启动 Sidecar 声明
│   ├── main.mjs                     # Sidecar 入口（生命周期管理与状态去重）
│   ├── decision.mjs                 # 启动判定纯函数模块（含单测覆盖）
│   └── detect-host.ps1              # Windows 宿主主进程与启动时间检测
├── skills/periodic-splash/SKILL.md  # 插件内置技能说明
├── periodic-data.js                 # 118 个 IUPAC 元素与官方矢量轮廓采样（UMD）
├── splash-engine.js                 # 确定性 60fps Canvas 引擎与可选 Web Audio
├── splash-config.js                 # 默认配置文件（autoPlayOnStart: true, sound: false）
├── index.html                       # 纯净无 HUD 启动动画画布（支持 ?sid= 会话标识）
├── studio.html / studio-server.mjs  # 可视化多窗口预览与设置中心
├── launch-antigravity.ps1 / .vbs    # Per-Monitor DPI v2 自适应窗口定位与叠加启动器
├── install-agy-plugin.ps1           # 本机插件安装与升级脚本
├── install-shortcut.ps1             # 可选 Windows 桌面快捷方式零闪烁模式
├── restore-shortcut.ps1             # 一键还原原始桌面快捷方式
├── test/verify-splash.mjs           # 确定性断言、Sidecar 单测与无头截图 QA
├── .gitignore
├── LICENSE
└── README.md
```

## License

[MIT](./LICENSE)
