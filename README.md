# Antigravity Periodic Splash

克制、精密、以 60fps 为目标的横屏 16:9 **Google Antigravity** 原生启动动画插件（`v1.4.0`）。采用非侵入式预启动包装器架构（不修改 `Antigravity.exe`、不向应用注入 CDP、无常驻 Sidecar 守护进程）：双击桌面图标时**纯无边框动画先于主窗口铺开**，后台拉起 `Antigravity.exe`，播完（或按 `Esc` 跳过）露出主界面。

## 动画预演

以下画面由当前仓库 **v1.4.0 的真实 Canvas 动画引擎**直接渲染，分辨率为 **1920×1080**，均未后期绘制或合成。预演第 02 张使用 `1 H / 2 He / 6 C / 10 Ne / 18 Ar` 演示动态模型识别，其中 `18 Ar · Gemini Argon` 带新模型扩散环与微闪；实际高亮由本机检测结果决定。

![八阶段动画预演总览](previews/overview.jpg)

| 周期表逐格显现 | Gemini 元素模型点亮 |
| :---: | :---: |
| [![周期表逐格显现](previews/01-periodic-table-reveal.png)](previews/01-periodic-table-reveal.png) | [![Gemini 元素模型点亮与新模型微标](previews/02-gemini-models-highlight.png)](previews/02-gemini-models-highlight.png) |
| `0.00–2.20s` · 118 个真实 IUPAC 元素逐格点亮，镜头缓慢推近。 | `2.20–2.90s` · 已识别模型着色并展开标签，新模型带克制的细环与星芒。 |

| 元素汇聚成星形轮廓 | 单色 Gemini 星体 |
| :---: | :---: |
| [![元素汇聚成冷银四角星轮廓](previews/03-star-outline-convergence.png)](previews/03-star-outline-convergence.png) | [![单色 Gemini 四角星](previews/04-monochrome-gemini-star.png)](previews/04-monochrome-gemini-star.png) |
| `3.65–4.55s` · 普通元素与 Gemini 节点沿轨迹汇聚，先堆叠冷银轮廓。 | `4.88s` · 内部填充完成，单色星体成形。 |

| 四色 Gemini 四角星 | 反重力 3D 拱峰 |
| :---: | :---: |
| [![四色 Gemini 四角星](previews/05-gemini-four-color-star.png)](previews/05-gemini-four-color-star.png) | [![Antigravity 反重力 3D 拱峰](previews/06-antigravity-3d-peak.png)](previews/06-antigravity-3d-peak.png) |
| `5.38s` · 星体染上 Gemini 红、黄、绿、蓝渐变。 | `6.68s` · 星体后仰进入 3D，中心向上拉起为四足拱峰。 |

| 官方 Antigravity 标志 | 七层彩色拱形涟漪 |
| :---: | :---: |
| [![官方 Antigravity 彩色标志](previews/07-antigravity-official-logo.png)](previews/07-antigravity-official-logo.png) | [![七层同心彩色拱形涟漪收尾](previews/08-portal-ripple-outro.png)](previews/08-portal-ripple-outro.png) |
| `8.00s` · 四足叠合锁定为官方渐变标志，柔光呼吸。 | `8.85s` · 七层彩色拱形由中心扩散穿屏，随后显露已预热的主窗口。 |

点击任一图片可查看仓库内的 1920×1080 原图。全部素材位于 [`previews/`](./previews/)，可在本地执行 `launch-antigravity.ps1 -SplashOnly` 实时预览完整动画。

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

- **可还原的快捷方式预启动**：不改动 `Antigravity.exe` 或安装目录任何文件；备份并更新找到的桌面/开始菜单 Antigravity 快捷方式指向 `launch-antigravity.vbs`，随时可用 `restore-shortcut.ps1` 还原原始目标与完整参数。启动器仍会给主应用附加 `--remote-debugging-port=0`；它不常驻，但这是本机调试接口，是否保留取决于你对 Antigravity 的信任与使用场景。
- **不会“先开主界面再弹第二个窗口”**：`t = 0.0s` 先置顶启动动画，延迟 `900ms` 在动画背后静默拉起 `Antigravity.exe`，播放完毕立即关闭动画并聚焦主窗口。
- **100% 纯无边框无标题栏（与 `Antigravity Welcome Splash` 一致）**：启动画布采用 Chromium `--start-fullscreen` 置顶展示，彻底消除新版 Chromium `--app=` 自绘标题栏与窗口边框；同时 `Antigravity.exe` 本体仍保持你原本的窗口状态（仅在显式传入 `-TrueFullscreen` 时才会按 `F11`）。
- **屏幕与性能自适应**：`index.html` 基于 `ResizeObserver` 按逻辑 `1440×810` 等比缩放，优先跟随 Antigravity 保存窗口所在显示器；后备画布设 600 万像素预算，超高分辨率自动降低内部 DPR，兼顾 60fps 目标与内存峰值。极慢设备仍可能掉帧，60fps 是目标而非所有硬件的绝对保证。
- **按 `Esc` 一键秒退（双保险）**：右上角提供克制的 `ESC 退出` 胶囊按钮，捕获阶段监听 `Esc` / `Space` / `Enter` 与点击并触发 `window.close()`；同时在 Win32 层使用 `AttachThreadInput` + `GetAsyncKeyState(VK_ESCAPE)` 兜底。浏览器内绘制异常会立即标记完成并解除遮罩，不等待 PowerShell 硬超时。
- **自动识别官方 Google Gemini 元素模型（零启动网络阻塞）**：默认联合读取本机 `agy models` CLI 与官方公开目录（`antigravity.google/docs/models.md` 与 `/api/releases.json`），映射到 IUPAC 元素表并写入 schema 校验的本地缓存；启动秒读缓存，仅过期时在后台刷新。`account` 只查本机 CLI；`manual` 不联网。缓存写入/确认具备跨进程锁、往返校验和离线保留，部分来源失败不会删除已发现模型。
- **新模型高亮有时效**：`newModelHighlightDays` 在渲染时按 `firstSeenByZ` 判断，默认 7 天；确认后持久生效。星形高亮最多同时展示 **24** 个模型（4 个尖角 + 12 个对称锚点 + 远点采样的唯一轮廓槽位），超出部分在 Studio 明确提示并忽略。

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
  holdDuration: 0.15,     // 9.60s 后的终帧定格时长（秒）；渲染时间钳制在终帧，不再空等黑屏
  autoDetectModels: true, // 自动识别官方 Gemini 元素模型（启动秒读缓存，后台静默更新）
  modelScope: 'all',      // 'all'（官方全量，含 docs/releases）| 'account'（仅本机 agy models）| 'manual'（手动指定）
  modelSyncIntervalHours: 6, // 后台自动刷新冷却时间（小时）
  highlightNewModels: true,  // 给刚发现的新模型添加克制的扩散细环与四角星微闪
  newModelHighlightDays: 7,  // 新模型标记持续天数
  customModelZ: []        // manual 模式下的原子序数列表（最多24个，例如 [1, 2, 6, 10, 18]）
};
```

启动本地可视化调试与设置中心（支持多尺寸窗口模拟、9 阶段时间轴定格与直接写回配置）：

```powershell
node .\studio-server.mjs
```

> Studio 仅监听 `127.0.0.1`。API 要求 `X-Splash-Studio: 1` 自定义头、允许的回环 `Host`/`Origin`；配置写入只接受 `application/json`，静态服务只提供白名单 UI 文件。普通跨站页面无法直接改配置或读取备份。请勿将端口反向代理到外部网络。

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

# 模型缓存往返、并发确认、终帧定格、24 模型槽位、Studio 来源校验回归
node .\test\verify-hardening.mjs

# 官方插件规范校验
agy plugin validate . --strict
```

> **环境要求**：Windows 10/11、Windows PowerShell 5.1、Chrome 或 Edge（无边框 Canvas 渲染）。自动模型检测与 Studio 另需 Node.js 18+（推荐 20+）；缺少 Node 时启动动画仍可使用，缓存仅保持已有内容。

## 目录结构

```text
antigravity-periodic-splash/
├── plugin.json                      # Antigravity 原生插件清单
├── assets/logo.svg                  # 官方 Antigravity 矢量图标
├── previews/                        # 1920×1080 真实引擎预演图与八阶段总览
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
├── test/verify-hardening.mjs        # 缓存/并发/定格/槽位/Studio 安全回归
├── CHANGELOG.md
├── .gitignore
├── LICENSE
└── README.md
```

## License

[MIT](./LICENSE)
