# 用 GitHub 当 CMS：这个博客的全部技术栈

这篇文章解释你正在看的这个站点是怎么搭起来的。结论先说：**没有数据库，没有构建步骤，没有服务器，也没有月费。**

## 整体结构

整套东西只有四层，每一层都可以单独替换：

| 层 | 用了什么 | 为什么 |
| --- | --- | --- |
| 内容 | 仓库里的 Markdown 文件 | 可移植、可 diff、可回滚 |
| 渲染 | 一个 6KB 的自写解析器 | 不需要 Node 构建，推送即生效 |
| 发布 | GitHub Pages | 免费、自带 HTTPS 与全球 CDN |
| 写入 | GitHub OAuth（Device Flow） | 不需要自建后端存密钥 |

## 为什么不用静态站点生成器

Hugo、Astro、Next 都很强，但它们都引入了一个「构建」环节：本地装依赖、跑命令、产出 `dist/`、再提交。对一个人的博客来说，这层复杂度换来的是**更快的构建**，而我不需要构建。

所以我选了运行时渲染：浏览器直接 `fetch` 一段 Markdown，在本地转成 HTML。代价是首屏多一次请求，收益是——

- 在 GitHub 网页上点「编辑」改一个错字，保存即发布；
- 手机上用 iPad 也能写文章，只要有浏览器；
- 十年后这套代码依然能跑，因为它只依赖 `fetch` 和 `Intl`。

## 一次发布到底发生了什么

后台页面不保存任何密钥。点「发布到 GitHub」时，它会：

1. 用你之前授权拿到的 token 生成两个 blob（`posts/<slug>.md` 和 `posts/index.json`）；
2. 建一棵新 tree，指定 `base_tree` 为当前 commit 的 tree；
3. 建一个 commit，然后 `PATCH /git/refs/heads/main` 把 HEAD 挪过去。

对应的核心代码大概是这样：

```js
const tree = await api(`/repos/${owner}/${repo}/git/trees`, {
  method: 'POST',
  token,
  body: { base_tree: baseTree, tree: blobs },
});

const commit = await api(`/repos/${owner}/${repo}/git/commits`, {
  method: 'POST',
  token,
  body: { message: `post: ${title}`, tree: tree.sha, parents: [headSha] },
});
```

用 Git Data API 而不是「一个文件一次 PUT」，是因为后者会产生 N 个 commit，而**一个 commit 对应一次发布**，回滚时干净得多。

> 一个隐藏好处：因为写入就是一个普通 commit，你随时可以在本地 `git revert` 掉一篇写坏的文章，不需要相信任何后台。

## 授权为什么是 Device Flow

静态站点没有地方藏 `client_secret`。传统 OAuth 的 authorization code 流程必须由后端用 secret 换 token，所以纯静态站点只有两条路：

- 自己搭一个 serverless 代理（多一个要维护的东西）；
- 用 GitHub 的 **Device Flow**：浏览器拿 `client_id` 换 `user_code`，用户在官方页面上确认，浏览器轮询换 `access_token`。

我选了后者。整个流程没有密钥落到前端，token 只存在你自己的 `localStorage` 里，退出就清掉。

```js
const res = await fetch('https://github.com/login/device/code', {
  method: 'POST',
  headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
  body: JSON.stringify({ client_id: clientId, scope: 'repo read:user' }),
});
```

## 目录长这样

```
├── index.html            首页
├── post.html             文章页
├── admin.html            写作后台
├── assets/
│   ├── css/style.css     全部样式，一个文件
│   └── js/
│       ├── config.js     ← 你唯一需要改的文件
│       ├── github.js     OAuth + Git API
│       ├── markdown.js   渲染器
│       └── site.js       首页逻辑
└── posts/
    ├── index.json        文章索引
    └── *.md              正文
```

## 最后

这套结构最舒服的地方不是省了多少钱，而是**它没有秘密**。你打开任何一个文件，都能在五分钟里看懂它在干什么，然后在十分钟里把它改成自己的。

如果你也想搭一个，直接 fork 这个仓库、把 `assets/js/config.js` 里的名字和链接换掉就行。
