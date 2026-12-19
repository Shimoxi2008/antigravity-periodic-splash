# Antigravity Periodic Splash

克制、精密、60fps 横屏 16:9 的 **Google Antigravity** 原生启动动画插件（`v1.2.0`）。采用与 **`Antigravity Welcome Splash`** 完全一致的 **100% 无侵入式预启动包装器** 架构（零修改 `Antigravity.exe`、零 CDP 注入、零常驻后台 Sidecar）：双击桌面图标时**动画先于主窗口瞬间铺开**，后台静默拉起 `Antigravity.exe`，播完（或按 `Esc` 秒退）无缝露出已加载好的主界面。

## 快速安装与启用

### 方式 1：使用 Antigravity CLI 安装（推荐）

```bash
agy plugin install https://github.com/Shimoxi2008/antigravity-periodic-splash
```

安装完成后，在 Antigravity 对话中说 **「帮我安装并启用 Antigravity 元素周期表启动动画」**，或手动运行下方快捷方式安装脚本即可生效。

### 方式 2：克隆到全局插件目录 / 一键安装（Windows）

```powershell
git clone https://github.com/Shimoxi2008/antigravity-periodic-splash.git "$env:USERPROFILE\.gemini\config\plugins\antigravity-periodic-splash"
powershell -NoProfile -ExecutionPolicy Bypass -File "$env:USERPROFILE\.gemini\config\plugins\antigravity-periodic-splash\install-shortcut.ps1"
```

或在本地源码目录直接执行（自动安装插件并配置桌面/开始菜单快捷方式）：

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File .\install-agy-plugin.ps1 -WithShortcut
```

> **任务栏固定图标提醒**：如果你之前把 Antigravity 固定在了 Windows 任务栏，请先取消固定旧图标，再将更新后的桌面 **Antigravity** 快捷方式重新固定到任务栏。

## 启动规则与体验保证

- **100% 无侵入式预启动（零封号风险、零后台常驻）**：无 Sidecar 守护进程，不改动 `Antigravity.exe` 或安装目录任何文件，仅备份并更新桌面与开始菜单快捷方式指向 `launch-antigravity.vbs`（保留原始 `--remote-debugging-port=0` 参数），随时可用 `restore-shortcut.ps1` 一键还原。
- **不会“先开主界面再弹第二个窗口”**：`t = 0.0s` 先置顶启动动画，延迟 `900ms` 在动画背后静默拉起 `Antigravity.exe`，播放完毕立即关闭动画并聚焦主窗口。
- **任务栏零多余图标**：通过 Win32 `SW_HIDE → WS_POPUP + WS_EX_TOOLWINDOW（移除 WS_EX_APPWINDOW） → SW_SHOW` 彻底隐藏额外的任务栏按钮与 Alt-Tab 条目，并带有自愈校验。
- **自动适配客户端窗口尺寸（禁止强制全屏）**：启动前读取 `%APPDATA%\Antigravity\window_state.json`（Per-Monitor DPI v2），主窗口创建后通过 `DwmGetWindowAttribute` + `ResizeObserver` 实时贴合真实客户端边界（仅在用户自身为全屏或显式传入 `-TrueFullscreen` 时使用全屏）。
- **按 `Esc` 一键秒退（双保险）**：右上角提供克制的 `ESC 退出` 胶囊按钮，捕获阶段监听 `Esc` / `Space` / `Enter` 与点击并触发 `window.close()`；同时在 Win32 层使用 `AttachThreadInput` + `GetAsyncKeyState(VK_ESCAPE)` 兜底，确保随时秒退。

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

## 常用命令

```powershell
# 启用桌面 / 开始菜单预启动动画（自动备份原快捷方式）
powershell -NoProfile -ExecutionPolicy Bypass -File .\install-shortcut.ps1

# 仅预览启动动画（不拉起 Antigravity）
powershell -NoProfile -ExecutionPolicy Bypass -File .\launch-antigravity.ps1 -SplashOnly

# 仅测试窗口定位与参数（不弹窗）
powershell -NoProfile -ExecutionPolicy Bypass -File .\launch-antigravity.ps1 -SplashOnly -DryRun

# 一键还原原始 Antigravity 快捷方式
powershell -NoProfile -ExecutionPolicy Bypass -File .\restore-shortcut.ps1

# 运行自动化断言与无头浏览器关键帧 QA
node .\test\verify-splash.mjs

# 官方插件规范校验
agy plugin validate . --strict
```

> **环境要求**：Windows 系统需安装 Chromium 系浏览器（Google Chrome / Microsoft Edge）用于无边框 60fps Canvas 渲染。

## 目录结构

```text
antigravity-periodic-splash/
├── plugin.json                      # Antigravity 原生插件清单
├── assets/logo.svg                  # 官方 Antigravity 矢量图标
├── skills/periodic-splash/SKILL.md  # 插件内置技能说明
├── periodic-data.js                 # 118 个 IUPAC 元素与官方矢量轮廓采样（UMD）
├── splash-engine.js                 # 确定性 60fps Canvas 引擎与可选 Web Audio
├── splash-config.js                 # 默认配置文件（sound: false, allowSkip: true）
├── index.html                       # 纯净启动画布（ESC 退出胶囊 + ResizeObserver + favicon）
├── studio.html / studio-server.mjs  # 可视化多窗口预览与设置中心
├── launch-antigravity.ps1 / .vbs    # 无侵入预启动包装器（无任务栏图标 + 自适应尺寸 + ESC 兜底）
├── install-agy-plugin.ps1           # 本机插件安装与升级脚本
├── install-shortcut.ps1             # 备份并启用桌面/开始菜单预启动快捷方式
├── restore-shortcut.ps1             # 一键还原原始桌面/开始菜单快捷方式
├── test/verify-splash.mjs           # 确定性断言与无头 Chrome 截图 QA
├── .gitignore
├── LICENSE
└── README.md
```

## License

[MIT](./LICENSE)
