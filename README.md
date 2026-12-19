# Antigravity Periodic Splash

克制、精密、60fps 横屏 16:9 的 **Google Antigravity** 原生启动动画插件（`v1.3.0`）。采用与 **`Antigravity Welcome Splash`** 完全一致的 **100% 无侵入式预启动包装器** 架构（零修改 `Antigravity.exe`、零 CDP 注入、零常驻后台 Sidecar）：双击桌面图标时**纯无边框动画先于主窗口瞬间铺开**，后台静默拉起 `Antigravity.exe`，播完（或按 `Esc` 秒退）无缝露出已加载好的主界面。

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
- **100% 纯无边框无标题栏（与 `Antigravity Welcome Splash` 一致）**：启动画布采用 Chromium `--start-fullscreen` 置顶展示，彻底消除新版 Chromium `--app=` 自绘标题栏与窗口边框；同时 `Antigravity.exe` 本体仍保持你原本的窗口状态（仅在显式传入 `-TrueFullscreen` 时才会按 `F11`）。
- **画面自适应任意屏幕比例**：`index.html` 基于 `ResizeObserver` 按逻辑 `1440×810` 等比缩放，在任意分辨率与显示缩放下元素格保持方正、官方标志不变形不裁切。
- **按 `Esc` 一键秒退（双保险）**：右上角提供克制的 `ESC 退出` 胶囊按钮，捕获阶段监听 `Esc` / `Space` / `Enter` 与点击并触发 `window.close()`；同时在 Win32 层使用 `AttachThreadInput` + `GetAsyncKeyState(VK_ESCAPE)` 兜底，确保随时秒退。
- **自动识别官方 Google Gemini 元素模型（零延迟缓存）**：默认联合读取本机 `agy models` CLI 与官方公开模型目录（`antigravity.google/docs/models.md` 与 `/api/releases.json`），精确映射到全部 118 个 IUPAC 元素并写入 `detected-models.js`；启动瞬间秒读缓存（零网络阻塞），缓存过期后才在后台静默刷新；刚发现的新模型（如企业版 `18 Ar · Gemini Argon`）会叠加克制的扩散细环与四角星微闪标记，无多余文字。

## 阶段编排（`0.00–9.60s`）

| 时间 | 阶段 | 核心视觉 |
| :--- | :--- | :--- |
| `0.00–2.20s` | **慢速逐格显现** | `#080B12` 中心微亮；18 列、118 个真实 IUPAC 元素按独立序号逐格点亮淡入（间隔 `~15.6ms`），配合缓慢推近与微平移镜头，确保每格清晰可辨。 |
| `2.20–2.90s` | **Gemini 点亮（自动识别）** | 自动点亮已识别的官方 Gemini 元素模型（基线为 `1 H`、`6 C`、`2 He`、`10 Ne`，官方全量模式可自动识别如 `18 Ar · Gemini Argon` 等新发布模型），渗入 `#4285F4 → #9B72CB → #F28B82` 渐变并防重叠排布简洁标签；新模型附加克制的单次细线扩散环与右上微闪，其余格柔暗。 |
| `2.90–3.65s` | **全员失重漂浮** | 标签淡出，全部 118 个元素缓慢上浮微旋、网格边框溶解，已识别的 Gemini 格拖出 `2.5px` 细彩色轨迹。 |
| `3.65–5.45s` | **汇聚成 Gemini 四角星（先成形、后上色）** | Wave A（普通外轮廓格 + 全部 Gemini 关键节点）先堆叠出冷银单色 **Gemini 四角星**轮廓，Wave B（内部填充格）完成单色星体，随后平滑染上官方红/黄/绿/蓝四色。 |
| `5.45–7.80s` | **Gemini 星 → Antigravity 标志 3D 变形** | 平面 Gemini 四角星平滑后仰入 3D 透视平面 → 中心受反重力向上拉起为四足立体拱峰 → 镜头平顺回旋降至平视，四足两两流畅叠合锁定为锐利官方 Antigravity "A" 标志。 |
| `7.80–9.60s` | **7 层同心彩色拱形涟漪穿屏收尾** | 居中 Antigravity 标志柔光呼吸蓄势，随后轻柔缩退并由中心绽放 7 层官方彩色同心反重力拱形轮廓（金黄 → 珊瑚红 → 翠绿 → 天青 → 钴蓝 → 矢车菊蓝 → 冰蓝）带亮白核心线指数穿屏放大进入应用。 |

## 配置（`splash-config.js` 或可视化面板）

```js
window.ANTIGRAVITY_PERIODIC_SPLASH_CONFIG = {
  sound: false,           // 默认静音；设为 true 启用克制气流与玻璃轻响
  speed: 1,               // 播放倍速 (0.5 .. 2.0)
  allowSkip: true,        // 点击画面、右上角 ESC 退出按钮，或按 Esc / Space / Enter 立即跳过
  logoFinish: 'official', // 'official'（官方四色）| 'gemini'（蓝紫暖粉渐变）
  holdDuration: 0.15,     // 9.60s 结尾后停留时长（秒）
  autoDetectModels: true, // 自动识别官方 Gemini 元素模型（启动秒读缓存，后台静默更新）
  modelScope: 'all',      // 'all'（官方全量，含 docs/releases）| 'account'（仅本机 agy models）| 'manual'（手动指定）
  modelSyncIntervalHours: 6, // 后台自动刷新冷却时间（小时）
  highlightNewModels: true,  // 给刚发现的新模型添加克制的扩散细环与四角星微闪
  newModelHighlightDays: 7,  // 新模型标记持续天数
  customModelZ: []        // manual 模式下的原子序数列表（例如 [1, 2, 6, 10, 18]）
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

# 手动强制刷新官方 Google 模型识别缓存
node .\model-sync.mjs --force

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
├── periodic-data.js                 # 118 个 IUPAC 元素与英文名映射、官方矢量轮廓采样（UMD）
├── detected-models.js               # 已识别 Google Gemini 元素模型本地缓存（零延迟启动）
├── model-sync.mjs                   # 零依赖模型发现器（agy models + 官方 docs/releases API）
├── splash-engine.js                 # 确定性 60fps Canvas 引擎（动态多模型 + 防重叠标签 + 新模型微标）
├── splash-config.js                 # 默认配置文件（sound: false, modelScope: 'all'）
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
