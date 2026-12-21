# 绝地跳棋 · Checker Battlegrounds

> **第一人称 · 战术跳棋 · 大逃杀**  
> 空降 K-97 军事训练基地，把 10 枚棋子全部送进对面的目标营地。  
> 不是坐在棋盘旁边——而是端着战术扫描器，站在黄昏的基地里，用走位和准星下完这盘棋。

[![在线试玩](https://img.shields.io/badge/PLAY-ONLINE-f5b91a?style=for-the-badge)](https://comic-xedxhgn91s.brewpage.app/)
[![纯静态](https://img.shields.io/badge/BUILD-NONE-111111?style=for-the-badge)](#本地运行)
[![Three.js](https://img.shields.io/badge/THREE.JS-r160-61e6ff?style=for-the-badge)](https://threejs.org/)

![绝地跳棋游戏截图](assets/screenshots/gameplay.jpg)

## 在线试玩

**临时在线地址（BrewPage 托管，有效期至 2027-01-19）：<https://comic-xedxhgn91s.brewpage.app/>**

> 这个地址是无需登录的临时公网预览，页面右侧会带一个小小的 BrewPage 徽标。长期、正式的地址请用下方的[一键部署脚本](#方式-a一键上传脚本推荐)发布到 GitHub Pages；在用户站点仓库 `1Rae493/1Rae493.github.io` 中预期地址为 `https://1rae493.github.io/checker-battlegrounds/`。

进入大厅后选择模式与难度 → 开始匹配 → 进入战场。第一次进入请用键盘和鼠标（建议 Chrome / Edge 桌面版），点击“进入战场”后浏览器会锁定鼠标；按 `Esc` 释放鼠标并暂停。

> 游戏完全由静态文件组成，Three.js 已本地化到 `vendor/`，运行时不依赖任何 CDN 或外部接口。

## 截图

| 大厅 | 六人乱斗 |
| --- | --- |
| ![大厅](assets/screenshots/lobby.jpg) | ![六人乱斗](assets/screenshots/battle-6p.jpg) |
| **第一人称选子与落点** | **战术地图（按住 Tab）** |
| ![第一人称](assets/screenshots/gameplay.jpg) | ![战术地图](assets/screenshots/tactical.jpg) |
| **作战手册** | **胜利结算** |
| ![规则](assets/screenshots/rules.jpg) | ![结算](assets/screenshots/result.jpg) |

## 游戏特色

- **真正能走动的第一人称战场**：WASD 移动、鼠标视角、Shift 冲刺、Space 跳跃；上下棋盘、绕过沙袋、集装箱、吉普、空投箱和燃烧的铁桶，都有真实碰撞。
- **经典六角跳棋规则**：121 个点位、六个 10 点营地；平步 + 任意连跳；10 枚棋子全部进入正对面的营地即获胜。
- **第一人称选子**：准星对准己方棋子 → 左键 / `E` 选中 → 瞄准发光落点（平步青色、连跳金色）→ 再按一次左键 / `E` 落子。落点光柱可以直接瞄准，被棋子挡住也能打。
- **PUBG 风格氛围**：黄昏天空与体积感云层、六角星训练场、K-97 营房、哨塔探照灯、空投信号烟、蓝色信号区、经典 HUD（罗盘、存活人数、信号值、战术小地图）、“大吉大利，今晚吃棋！”结算。
- **两种模式、三档 AI**：
  - **单挑对决 1v1**：玩家红队 vs 黄队“沙暴”。
  - **六人乱斗 6P**：红、蓝、绿、黄、紫、橙六支小队同场竞速；即使对手先完成，你仍可继续下完争取更高名次。
  - 新兵 / 老兵 / 王牌三档难度。
- **有压迫感的回合机制**：每个回合 30 秒安全思考时间，之后信号值开始衰减；归零即淘汰。暂停时计时冻结。
- **完整的大厅与对局流程**：匹配动画、暂停、设置（灵敏度 / 主音量 / 三档画质 / 静音）、作战手册、复盘查看棋盘、再来一局、返回大厅；设置保存在 `localStorage`。
- **零外部资源**：所有场景、贴图、天空、界面图标、音效均由代码生成。

## 操作方式

| 操作 | 按键 |
| --- | --- |
| 移动 | `W` `A` `S` `D` |
| 转动视角 | 鼠标（需要先点击“进入战场”触发指针锁定） |
| 冲刺 / 跳跃 | `Shift` / `Space` |
| 选择己方棋子 / 确认落点 | 鼠标左键 或 `E` |
| 取消当前选择 | 鼠标右键 或 `R` |
| 视角快速聚焦回棋盘中心 | `F` |
| 按住查看平面战术地图 | `Tab` |
| 暂停 / 释放鼠标 | `Esc` |
| 结算页再来一局 | `Enter`（或点击“再来一局”） |

**指针锁定失败时也能玩**：如果浏览器没有成功锁定鼠标，画面底部会出现提示条。此时可用**方向键**转动视角、`E` 选子 / 落子、`R` 取消，点击游戏画面可以再次尝试锁定鼠标。

## 规则说明

1. **目标**：将自己阵营的 10 枚棋子全部送进正对面的目标营地（南侧红队 → 北侧黄队营地；其余队伍的目标营地为各自对面的营地）。
2. **平步**：把一枚棋子移动到相邻的空点位，走 1 格。
3. **连跳**：跳过紧邻的一枚棋子（任意阵营），落到它正后方的空位；只要满足条件，可以连续跳。每一步只能在“平步”和“连跳”中选择一种。
4. **被跳过的棋子不动**；目标营地的棋子可以被移出来打通路线。堵死营地是六角跳棋的经典残局，要记得给最后一枚棋子留门。
5. **信号值**：你的回合前 30 秒安全，之后信号值按每秒 7.5 点衰减，归零即淘汰；完成落子后下一回合恢复。
6. **决胜时刻（本作避免死锁的规则）**：若连续多轮无人刷新目标营地进驻数，且已有玩家达到 8 枚以上棋子，信号区会强制疏散所有仍滞留在他方营地内的棋子，把它们空投到最近的中央空位；随后对局继续。画面与播报都会明确提示。
7. **名次**：
   - 1v1：对手率先完成，你立刻获得第 2 名。
   - 6P：AI 先完成只记为“已撤离”，不会直接结束你的对局；你完成时按完成顺序结算名次，信号值耗尽则固定排在最后。

## 本地运行

需要 Node.js 18+。游戏是纯静态站点，不需要构建。

```bash
node tools/serve.mjs
# 或 npm start
# → http://127.0.0.1:4173/
```

> 请通过 HTTP 服务器访问，不要直接双击 `index.html`：页面使用了 ES Module 和 import map，`file://` 协议会被浏览器的模块安全策略拦截。

其他静态服务器也可以，例如 `npx serve`、`python -m http.server`，只要把项目根目录作为站点根目录即可。

## 测试

规则与 AI 的单元测试（Node 内置测试运行器，零依赖）：

```bash
node --test tests/rules.test.mjs
# 或 npm test
```

覆盖内容：棋盘拓扑、平步 / 连跳 / 多段连跳生成、占位与统计更新、1v1 与 6P 回合轮转、胜利 / 名次 / 信号淘汰、调度距离、AI 走法合法性与 AI 自我对弈完成率。

端到端测试使用 `playwright-core` + 本机 Microsoft Edge（见 `tools/package.json`）：

```bash
cd tools
npm install            # 安装 playwright-core
cd ..
node tools/e2e.mjs         # 1v1：匹配 → 部署 → 移动/跳跃 → 选子 → 落子 → AI 回应 → 暂停 → 战术图 → 结算 → 复盘 → 回大厅
node tools/e2e-modes.mjs   # 弹窗 / 设置持久化 / 六人局 / 信号值淘汰
node tools/e2e-extra.mjs   # 再来一局 / 暂停页重新开始 / 暂停页返回大厅
```

- 测试默认启动无头 Edge，并使用 SwiftShader 软件 WebGL；首次编译着色器可能较慢。
- 非 Windows 或 Edge 安装路径不同，可设置环境变量 `EDGE_PATH` 指向本机 Chromium 内核浏览器。
- 测试脚本会通过 `?debug=1` 暴露的 `window.__checkerDebug` 来做瞄准/加速验证；正式页面不会暴露该调试接口。
- 原始截图与测试日志输出在 `tests/output/`（不参与部署）。

## 部署到 GitHub Pages

### 方式 A：一键上传脚本（推荐）

项目自带 `tools/deploy.mjs`，只需要 Node.js 18+，**不需要安装 git**。它会通过 GitHub REST API 把站点文件提交到指定仓库，并在需要时开启 Pages。

1. 生成一个 Personal Access Token（classic 或 fine-grained 均可）：
   - Classic：勾选 `repo`。
   - Fine-grained：目标仓库的 `Contents: Read and write`；如果要让脚本自动开启 Pages，再给 `Pages: Read and write`。
2. 运行：

```bash
node tools/deploy.mjs --token ghp_你的Token \
  --repo 1Rae493/1Rae493.github.io \
  --prefix checker-battlegrounds
```

或先设置环境变量 `GITHUB_TOKEN`，再执行 `node tools/deploy.mjs`。

- 默认把 `index.html`、`css/`、`js/`、`vendor/`、`assets/`、README、LICENSE 发布到目标仓库的 `checker-battlegrounds/` 子目录，不会动仓库里已有的其他文件。
- 目标仓库不存在时，脚本可加 `--create-repo` 创建公开仓库；这时请把 `--prefix` 设为空字符串，例如 `--create-repo --prefix ""`。
- 可用 `--branch` 指定分支（默认 `main`），`--dry-run` 查看将要上传的文件清单。
- 上传后脚本会轮询线上地址，直到新版本可访问。也可以直接在 GitHub 仓库的 Actions 页面查看 Pages 构建进度。

**使用自己的仓库时：** 把 `--repo` 换成 `你的用户名/仓库名`，并按需要调整 `--prefix`；如果仓库名就是 `你的用户名.github.io`，站点地址是 `https://你的用户名.github.io/前缀/`，否则是 `https://你的用户名.github.io/仓库名/前缀/`。

### 方式 B：手动上传

在 GitHub 仓库中新建 `checker-battlegrounds/` 目录，把以下内容上传进去即可：

```
index.html
css/
js/
vendor/
assets/
```

GitHub Pages 从仓库的 `main` 根目录构建，因此子目录会自动映射成 `https://<用户名>.github.io/<仓库名>/checker-battlegrounds/`（用户站点仓库则是 `https://<用户名>.github.io/checker-battlegrounds/`）。

## 项目结构

```
.
├─ index.html                 页面结构与所有界面（加载 / 大厅 / HUD / 各种弹窗）
├─ css/style.css              全部界面样式、动效与响应式规则
├─ js/
│  ├─ rules.js                纯规则模块：棋盘拓扑、走法生成、匈牙利评估、AI、Match 状态机
│  ├─ world.js                Three.js 场景：天空、基地、棋盘、棋子、动画、第一人称武器
│  ├─ main.js                 主控制器：界面流程、第一人称物理、指针锁定、回合与输入
│  ├─ hud.js                  罗盘、小地图、战术俯视图、播报
│  └─ audio.js                Web Audio 程序化音效（无音频文件）
├─ vendor/three/              Three.js r160.1 本地副本 + LICENSE
├─ assets/                    favicon、分享图、README 截图
├─ tests/rules.test.mjs       规则 / AI 单元测试
├─ tools/                     本地服务器、E2E 脚本、部署脚本、开发辅助脚本
├─ README.md
└─ LICENSE
```

## 技术设计

- **棋盘拓扑**：用轴向坐标 `(q, r)` 描述六角星，中央六边形半径 4（61 点）+ 六个边长为 4 的三角营地（60 点）= 121 点。点位世界坐标由同一套坐标换算，规则与渲染完全对齐。
- **走法生成**：平步直接枚举六个轴向；连跳用 BFS 在落点之间搜索，按“每个终点保留最短路径”去重，因此支持任意长度连跳，也避免循环。
- **AI 评估**：用匈牙利算法求“己方 10 枚棋子到目标营地 10 个空位”的最小总步数，再结合进入目标营地数、连跳奖励与中心度。难度通过候选数量、softmax 温度与噪声调节（新兵会犯错、老兵稳健、王牌几乎不失误）。
- **反死锁**：AI 有“终局解堵”计数器；对局还有“决胜时刻强制疏散”规则，保证双方 9/10 互相堵门时仍能收束。
- **第一人称**：自行实现速度阻尼、重力、跳跃、棋盘高差平滑、OBB/圆形碰撞与棋子碰撞；帧率骤降时对 `dt` 做上限保护；视点/武器带走路晃动、冲刺 FOV 与后坐力弹性动画。
- **准星拾取**：先用相机中心发射 Raycaster 命中棋子/落点；选中棋子后落点优先，且每个落点除了地面圆环还有一条不可见光柱参与拾取（所以瞄准棋子后面的落点光柱也能落子），并确保被选中的棋子本身不会遮挡自己的落点。
- **无外部资源**：所有贴图在 Canvas 2D 中生成；天空是程序化等距柱状投影纹理并用于环境反射；音效与环境声由 Web Audio 合成；小地图和战术图由 Canvas 2D 实时绘制。

## 兼容性与性能

- 需要支持 **WebGL 2** 和 ES Modules 的现代桌面浏览器。推荐 Microsoft Edge / Google Chrome / Firefox 最新版。
- 指针锁定需要页面由用户点击触发；若失败会自动切到方向键 + `E`/`R` 的备用操作方式。
- 设置里有 **流畅 / 均衡 / 电影** 三档画质：流畅档降低渲染分辨率并关闭阴影，电影档使用更高的像素比上限。
- 在集成显卡/软件渲染环境下首次编译着色器可能需要几秒；真实 GPU 下应当流畅。游戏本身不联网、无跟踪脚本。
- 手机/平板可以查看响应式大厅，但第一人称键鼠操作并未适配触屏；移动端会显示键鼠提示。

## 已知限制

- 单人 vs AI，不含联机对战、账号或云端存档。
- AI 是启发式评估而非完全求解器；在极少数复杂残局中会进入“决胜时刻”疏散或需要玩家主动腾挪，这是六角跳棋本身的特点。
- 没有触屏虚拟摇杆；移动端仅建议浏览大厅。
- 游戏内保存的设置只存在当前浏览器的 `localStorage` 中。

## 致谢与声明

- 渲染：[Three.js](https://threejs.org/) r160.1，MIT License（见 `vendor/three/LICENSE`）。
- 本项目为非商业性的**非官方致敬作品**，与 PUBG、Krafton、Microsoft Edge 均无关联；游戏内未使用任何来自 PUBG 的素材、模型或商标。
- 设计、代码、程序化贴图与界面均为本项目原创；如果喜欢，欢迎点个 Star。

## License

[MIT](LICENSE)
