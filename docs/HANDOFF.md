# 零点环线·私人版移交报告

交接日期为 2026-12-14（北京时间）。使用原有的 `E:\codex save\Midnight-Railway-Personal` 继续维护。换模型或新开对话后，以本报告、仓库代码和实测结果为依据。

## 2026-12-14 窗台互动与旅途书信

本次发布构建为 d6ccba62e38408d3，上一版为眠云谷精修 60ad4c4。信件仅保存在当前浏览器，不会寄出或跨设备同步。书本和八音盒为静态摆件。书信和笔可写信、保存、阅读、编辑、导出 TXT。相册由明信片打开，暂未加入真实照片。保留三种新花。已验证旧相框偏好切换、桌面及竖屏模拟、书信刷新读回、编辑、删除及空相册。尚未验证真机、实际照片翻页及 TXT 下载。

## 2026-12-14 眠云谷天空与云雾精修

本次发布构建为 18950b2d53c32996，上一版为东岸高架版本 2d673fe。入谷 22:53，谷心 22:56，竖屏约 22:56:19 可看守梦小屋，22:59 可看尾段。天空、山腰云与谷底雾的实现见 ARCHITECTURE.md。已检查本地构建主动更新、谷心和薄荷海画面，对比页检查了桌面双视角、390×844 竖屏模拟、原版切换和播放。尚未测试真机性能。对比控件仅用于仓库外的本地预览。

## 2026-12-14 后续更新

东岸高架「夜色与灯火」发布构建为 b76da91a38510be7。正式版通过时段体验选择 22:10，未加入试验版对比控件。railway.js 在 22:07–22:14 混合夜景光照，车窗背景画布绘制星月，WebGL 绘制山林和列车光照。已在本地浏览器检查桌面双视角、390×844 竖屏模拟及两端时刻，未验证真机性能。以下版本、存档和开场提示记录的是更新前的移交状态，后续以最新 main 和 Pages 部署为准。

## 原移交基线

| 项目 | 核对结果 |
| --- | --- |
| 项目目录 | `E:\codex save\Midnight-Railway-Personal` |
| GitHub 仓库 | [Colorful-white/midnight-railway](https://github.com/Colorful-white/midnight-railway) |
| 线上地址 | [零点环线·私人版](https://colorful-white.github.io/midnight-railway/) |
| 线上提交 | `53cb2f8ef6a1a3564edcebf88d2148bf01bd10d8` |
| 线上资源版本 | `a579d10965d38d44` |
| 部署 | [GitHub Pages 运行 45837001912](https://github.com/Colorful-white/midnight-railway/actions/runs/45837001912)，已完成且成功 |
| 工具链 | 本机 Node.js `v24.19.0`，CI 使用 Node.js 24 |
| 存档目录 | `E:\codex save\Midnight-Railway-Archive\2026-12-14` |

移交前本地 `main`、远程 `main` 与线上部署对应提交一致。移交报告作为独立的本地文档提交保存，运行文件沿用线上提交。新对话应核对工作区和最新提交后，再接收下一项需求。

## 已上线的体验

| 范围 | 当前状态 |
| --- | --- |
| 列车与时间 | 按设备本地时间走完每天一圈，00:00 回到零点小站。左下角「时段体验」跳到指定时刻，随后以正常时间推进。右上角的分数是当前景观章节序号和总数，旁边显示当前季节。 |
| 观景模式 | 车窗与俯视。俯视可选择分段取景、跟随车头与自由镜头。支持暂停和手机横竖屏。 |
| 车窗布置 | 车窗左侧「窗台」可独立换三处。左侧风铃花、郁金香、雏菊。中间书本、明信片、木质音乐盒、留空。右侧热茶、柠檬茶、西瓜汁、草莓蛋糕。默认风铃花、书本、热茶。选择按浏览器保存，暂停时也可更换。热气来自热茶。音乐盒是立体摆件。 |
| 薄荷海 | 22:42–22:48 为正式观景段，约 22:50 回到普通线路。透明海底长廊、珊瑚、水母、气泡、光纹和动态鳐鱼。147 条鱼，包含原来的 126 条和补足空窗的 21 条远景鱼。 |
| 眠云谷 | 薄荷海正式观景结束五分钟后入谷，22:53–23:00，约 22:56 见谷心。上线版保留谷底雾、山腰薄云、睡鹿山脊和守梦小屋。时刻调整时移动了地形和景物，采样核对了轨迹与时刻插值。 |
| 四季 | 春、夏、秋、冬按设备本地日期四天轮换。冬季以晴冷为主，约 23:57 在南岸原野飘少量雪。春季有低地薄雾和路边春花。相关代码随当前发布版本上线。 |
| PWA | 首次联网备齐资源后可离线观景，支持添加到主屏幕的引导。封面标题为「泉儿和果儿的开心小天地」。设备可检查并下载新版，用户点「新版已准备好 · 点此更新」后应用。 |

## 延续的决定

- 作品是睡前也能安静看的列车观景。保留原来的行驶节奏、车窗与俯视两套体验，控制遮挡，把常用功能收在左下角和窗台入口。花、书、饮品和景物使用立体网格。
- 私人版与原版分别维护。私人版固定使用上述 GitHub Pages 地址。当前默认先做本地预览，等用户明确说「上线吧」再从 `main` 推送发布。
- 眠云谷山口、额外灯光及调色试案已撤回，仅保留时刻提前。其本地历史在 `refs/stash`，目前是 2026-11-24 那一条。新需求从已上线的山谷继续。
- 《眠云谷》睡前故事单独保存在归档目录，用于创作参考。故事围绕守梦小屋、睡鹿山脊和醒来后记得的一点暖意。
- 当前没有已指定的下一项开发任务。接手后先概括核对结果，再等待用户提出下一步。

## 代码入口

| 文件 | 职责 |
| --- | --- |
| [AGENTS.md](../AGENTS.md) | 维护约定、产品边界、验证和发布要求 |
| [README.md](../README.md) | 项目入口与本地预览 |
| [PRODUCT.md](PRODUCT.md) | 世界设定、时刻和体验约定 |
| [ARCHITECTURE.md](ARCHITECTURE.md) | 代码结构、渲染和景观耦合 |
| [DEVELOPMENT.md](DEVELOPMENT.md) | 构建、验证、发布及回退 |
| [world.js](../world.js) | 路线、时刻插值、章节、地形和轨道净空 |
| [railway.js](../railway.js) | 渲染、相机、菜单与本机偏好 |
| [cabin.js](../cabin.js) | 车窗前景三处物件、模型和热茶蒸汽 |
| [mint-sea.js](../mint-sea.js)、[dream-valley.js](../dream-valley.js)、[seasons.js](../seasons.js) | 海底、眠云谷与四季 |
| [index.html](../index.html)、[railway.css](../railway.css) | 页面、控件与响应式布局 |
| [build.mjs](../build.mjs)、[sw.js](../sw.js)、[app-install.js](../app-install.js) | 构建白名单、离线缓存、安装与更新 |
| [pages.yml](../.github/workflows/pages.yml) | GitHub Pages 构建与部署 |

原生 HTML、CSS、JavaScript 与 WebGL 1，构建只需要 Node.js。新增运行文件时同步维护 HTML 的加载顺序、构建白名单和 Service Worker 缓存清单。车窗偏好键是 `midnight-railway.cabin`，旧预览的 `strawberry` 选择会读取为 `strawberry-cake`。每次只重建被更换物件的 GPU 缓冲。景观由现有模块分别处理，通用景观注册框架属于后续规划。

## 构建、验证与发布

在原仓库根目录执行：

```powershell
git status --short --branch
git log -4 --oneline
node build.mjs
py -3 -m http.server 4173 --bind 127.0.0.1 --directory dist
```

本地打开 [127.0.0.1:4173](http://127.0.0.1:4173/)。「时段体验」可跳到薄荷海或眠云谷。「车窗 → 窗台」可快速检查三处替换。改动源文件后再生成 `dist/`。构建按原始文件字节计算版本号，恢复快照时用 LF 保持与 Pages 一致。

- 本次移交重新核对了远程提交、部署状态、当前构建及线上关键文件散列。此前发布测试验证了桌面 Chrome、手机尺寸模拟、保存与断网重开。真实 iPhone/Safari、安卓设备的完整行为与帧率仍待实测。
- 视觉改动至少看实际浏览器画面，包含车窗、桌面与代表性手机尺寸。动到地形、轨迹或观景时刻时，连同进入与退出的切线、高度、几何净空与镜头一起验证。海底动画的连续相位和低精度兼容已有专门处理。
- 测离线前等 Service Worker 接管且版本缓存填齐。现有缓存会忽略 URL 查询参数，遇到旧版时使用应用里的更新入口或独立浏览器配置。线上核验以本次提交对应的 Pages 工作流成功及新文件散列为准。
- 临时浏览器脚本、端口、测试截图和凭证属于原会话环境，接手时使用当前机器核对，按新任务重建验证。部署目标是 `Colorful-white/midnight-railway` 的 Pages 工作流。

## 存档与恢复

归档目录中的 `Midnight-Railway-Personal.bundle` 保存 Git 历史、交接文档提交和旧试案的 stash 引用。另存移交报告副本、睡前故事草稿与 SHA-256 清单。继续在本机做项目时，直接打开原目录即可。原目录遗失时，在归档目录执行以下命令，恢复到一个新目录：

```powershell
git bundle list-heads .\Midnight-Railway-Personal.bundle
git clone -c core.autocrlf=false .\Midnight-Railway-Personal.bundle .\Midnight-Railway-Personal-restored
git -C .\Midnight-Railway-Personal-restored bundle verify ..\Midnight-Railway-Personal.bundle
git -C .\Midnight-Railway-Personal-restored remote set-url origin https://github.com/Colorful-white/midnight-railway.git
git -C .\Midnight-Railway-Personal-restored status --short --branch
```

如需让恢复仓库识别备用的历史试案，在归档目录运行 `git -C .\Midnight-Railway-Personal-restored fetch ..\Midnight-Railway-Personal.bundle refs/stash:refs/stash`。已撤回试案适合追溯设计过程，日常接手以恢复的主分支为准。

## 可直接粘贴到新对话

```text
请接手 E:\codex save\Midnight-Railway-Personal 的「零点环线·私人版」。
先读 AGENTS.md、README.md、docs/HANDOFF.md 和 docs/PRODUCT.md，核对 Git 状态、本地提交与线上版本。
继续从现有项目迭代。线上是窗台布置版，薄荷海 22:42 开始，眠云谷 22:53 入谷。
保留已确认的体验和发布地址。每项功能先做本地预览，收到我明确说「上线吧」后再推送发布。
先用中文概括你接手到的状态，然后等我给下一项任务。
```

## 本地预览 · 午夜邮局第一阶段
未发布，线上基线 fedc22d。构建 51873a2b2a8fa1b8。用 127.0.0.1 在 dist 上提供静态服务，访问 /?post-preview 可直达。post.js、post.css、rail-post.svg 已加入构建和离线缓存。果儿 001 和泉儿 002 为模拟身份，照片和多张回复便签只在当前浏览器的 IndexedDB 中，未接云端、身份验证及窗台提醒。欢迎卡不可回复。未改书信存储。
Chrome 桌面与 390×844 模拟截图已检查，使用测试图片验证试寄、切换身份、追加和翻阅便签、离线刷新读回。未测手机真机、跨设备或旧缓存更新。

## 午夜邮局 · 云端接入准备
本地工作树，未发布。配置和验证步骤见 [POST.md](POST.md)。未连接真实项目。权限脚本在 PGlite 模拟 auth 和 storage 表验证，双浏览器上下文使用模拟接口验证寄送、读回、未读、回复与离线副本。未验证真实 Supabase、设备间互通、真机或新旧服务工作线程切换。空配置仍为本地试寄。
## 午夜邮局 · 已接入真实项目的本地预览
本地构建 8679722f20f6c675，尚未发布。用户在 midnight-post 执行初始化脚本并提供结果，001 果儿、002 泉儿已绑定，勿重复初始化。post-config.js 已填公开配置，不含用户凭据。实际预览入口 http://127.0.0.1:8317/?post-preview 。真实 Auth 设置请求返回 200，公开注册关闭、邮箱登录开启。未登录查询四张表和未读视图均返回 401 / 42501。Chrome 390×844 已看登录页，服务工作线程激活。真实账号登录、私有照片收发和跨设备便签仍待验证。试寄记录不迁移，预览页登录后寄出即写入真实项目。
