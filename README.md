# NEXUS · 赛博科技风个人博客

一个**零构建、零服务器、零数据库**的静态个人博客。文章是仓库里的 Markdown 文件，推送到 `main` 即发布；写作后台通过 **GitHub 官方网页授权（Device Flow）** 直接提交文章，不需要任何后端和密钥。

![tech](https://img.shields.io/badge/style-cyberpunk-22d3ee) ![static](https://img.shields.io/badge/build-none-34d399) ![pages](https://img.shields.io/badge/host-GitHub%20Pages-6366f1)

---

## 它长什么样

- **首页**：粒子星图背景 + 网格扫描线、终端打字卡片、身份循环打字、数字滚动统计、科技关键词跑马灯
- **文章**：卡片网格 + 标签筛选 + 实时搜索，Markdown 渲染带语法高亮、代码块语言标识、阅读进度条、上下篇导航
- **后台**：`admin.html`，填标题正文 → 点发布 → 一个 commit 写进仓库 → Pages 30 秒内自动更新
- **授权**：右上角「登录」走 GitHub 官方 Device Flow，登录后显示头像与用户名
- 全站响应式，支持 `prefers-reduced-motion`，无框架、无构建、无第三方 JS 依赖

---

## 快速开始

### 方式 A：一条命令自动发布（推荐）

需要 [Node.js](https://nodejs.org/) 18+，**不需要安装 git**。

1. 生成一个 Personal Access Token：<https://github.com/settings/tokens/new>
   - Note 随便写，Expiration 选 7 天
   - **只勾选 `repo` 这一个权限**
2. 在项目目录运行：

```bash
node deploy.mjs --token ghp_你的token
```

它会自动：创建仓库（默认 `<你的用户名>.github.io`）→ 上传全部文件 → 开启 GitHub Pages → 打印访问地址。

想换仓库名或作者名：

```bash
node deploy.mjs --token ghp_xxx --repo my-blog --name "你的名字"
```

> 用完之后记得去 <https://github.com/settings/tokens> 把 token 删掉。

### 方式 B：先本地看效果

```bash
node serve.mjs
# → http://localhost:5173
```

> 因为用了 ES Module，**不能直接双击 index.html**，必须走一个本地 HTTP 服务（脚本已经处理好了）。

### 方式 C：手动上传

在 GitHub 网页上新建仓库 → 上传文件 → Settings → Pages → Source 选 `main` / `/ (root)` → 保存。

---

## 登录与授权

写文章需要一次 GitHub 授权。下面两种方式**任选其一**，站点默认就能用第一种。

### A. 粘贴 Personal Access Token（30 秒，推荐先用）

1. 打开 <https://github.com/settings/tokens/new>
2. Note 随便写，Expiration 选 7 天，**只勾选 `repo`**
3. 生成后复制，粘贴到 `admin.html` 右上角的输入框 → 登录

token 只存在你自己浏览器的 `localStorage` 里，用完可以在 GitHub 上随时撤销。

### B. GitHub 官方网页授权（OAuth Device Flow）

这条路更优雅（不用手动管 token），但需要两个一次性配置：

**① 申请 OAuth App**（约 1 分钟）

1. 打开 <https://github.com/settings/applications/new>
2. Application name：`NEXUS Blog`
3. Homepage URL：你的博客地址，例如 `https://yourname.github.io/`
4. Authorization callback URL：填同一个地址即可（Device Flow 不用它）
5. 创建后点 **Enable Device Flow** 并保存，复制 **Client ID**

**② 部署转发器**（约 2 分钟，免费）

> 为什么需要？GitHub 的 `/login/device/code` 和 `/login/oauth/access_token` **不返回
> `Access-Control-Allow-Origin`**，浏览器的 `fetch` 会被 CORS 直接拦掉。
> 这是浏览器的同源策略，不是代码问题 —— 任何纯静态站点都绕不过去，除非中间加一层。

仓库里的 `oauth-worker.js` 就是这层，它只做转发、不保存任何密钥：

1. 打开 <https://dash.cloudflare.com/> → Workers & Pages → Create → Worker
2. 把 `oauth-worker.js` 的内容全部粘进去 → Deploy
3. 复制形如 `https://xxx.yyy.workers.dev` 的地址

**③ 填进 `assets/js/config.js`**

```js
oauth: {
  proxy: "https://xxx.yyy.workers.dev",  // ← ② 的地址
  clientId: "Ov23liXXXXXXXXXXXXXX",      // ← ① 的 Client ID
  scope: "repo read:user",
  repo: { owner: GH_HANDLE, name: GH_HANDLE + ".github.io", branch: "main" },
},
```

提交后等约 30 秒，博客右上角出现「登录」按钮，后台的 B 方案就能用了：

点「使用 GitHub 授权登录」→ 复制弹出的一次性授权码 → 在 GitHub 官方页面确认 → 自动回到博客。

> ⚠️ 安全边界：`localStorage` 里的 token 对同源脚本可见。本站不加载任何第三方 JS，风险可控；
> 请不要把 `admin.html` 挂到含不受信任脚本的域名下。

---

## 换成你自己的内容

**只需要改一个文件：`assets/js/config.js`**

| 字段 | 作用 |
| --- | --- |
| `GH_HANDLE` / `AUTHOR_NAME` | 你的 GitHub 用户名 / 显示名 |
| `brand` / `title` / `description` | 站点标题与 SEO |
| `author.roles` | 首屏循环打字的身份标签 |
| `author.bio` / `location` / `email` | 简介与联系方式 |
| `stats` | 首屏四个数字 |
| `ticker` | 滚动关键词 |
| `socials` | `github` / `x` / `email` / `rss`，留空则不显示 |
| `oauth.clientId` | 上面申请的 Client ID |

首屏之外，`index.html` 里的「关于 / 技能 / 经历」是普通 HTML，直接改文字即可。

---

## 写文章

### 用后台（推荐）

打开 `https://你的域名/admin.html` → 点「使用 GitHub 授权登录」→ 在 GitHub 页面输入一次性授权码 → 回到后台填表单 → 「发布到 GitHub」。

发布时会**一次提交**两个文件：

```
posts/<slug>.md     ← 你的正文
posts/index.json    ← 文章索引（自动更新）
```

### 手动写

1. 在 `posts/` 下新建 `my-post.md`
2. 在 `posts/index.json` 里加一条：

```json
{
  "slug": "my-post",
  "title": "文章标题",
  "date": "2026-12-01",
  "tags": ["前端", "随笔"],
  "excerpt": "列表页显示的一两句话摘要。",
  "kind": "NOTE",
  "readingTime": 5
}
```

3. 提交，等 30 秒。

**Markdown 支持**：标题、段落、粗体 / 斜体 / 删除线、行内代码、代码块（带高亮）、列表、引用、表格、链接、图片、分隔线。

---

## 目录结构

```
├── index.html                 首页
├── post.html                  文章页（?p=<slug>）
├── admin.html                 写作后台
├── 404.html                   404
├── assets/
│   ├── css/style.css          全部样式（含设计 token）
│   └── js/
│       ├── config.js          ★ 唯一需要改的配置
│       ├── github.js          OAuth Device Flow + Git Data API
│       ├── auth-ui.js         授权弹层
│       ├── markdown.js        Markdown 渲染 + 语法高亮
│       ├── site.js            首页逻辑（粒子、打字机、文章列表、登录态）
│       ├── post.js            文章页逻辑
│       └── admin.js           后台逻辑
├── posts/
│   ├── index.json             文章索引
│   └── *.md                   正文
├── deploy.mjs                 一键发布（不需要 git）
├── serve.mjs                  本地预览
└── .nojekyll                  关闭 Jekyll（重要）
```

---

## 常见问题

**Q：改了文件但网站没变？**
Pages 构建有 30–60 秒延迟。到仓库的 **Actions** 标签看 `pages build and deployment` 是否成功。

**Q：页面白屏 / 样式丢失？**
确认 `.nojekyll` 存在——GitHub Pages 默认跑 Jekyll，会吞掉 `_` 开头的文件并可能改写路径。

**Q：登录时提示「还没有配置 Client ID」？**
回到上面「开启 GitHub 网页授权」四步，把 `oauth.clientId` 填好并提交。

**Q：授权时报 `device_flow_disabled`？**
你忘了在 OAuth App 设置里勾选 **Enable Device Flow**。

**Q：发布报 403 / 404？**
403 = token 或授权没带 `repo` 权限；404 = 侧边栏的 owner / repository 写错了。

**Q：想用自定义域名？**
仓库 Settings → Pages → Custom domain，然后加一条 `CNAME` 记录指向 `你的用户名.github.io`。

---

## 许可

MIT —— 随便用，随手改。如果它帮你省下了一个下午，给个 star 就好。
