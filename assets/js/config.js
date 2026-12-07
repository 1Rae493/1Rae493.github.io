/* ==========================================================================
   NEXUS · 站点配置
   --------------------------------------------------------------------------
   你只需要改这个文件，就能把整站换成自己的。
   部署脚本 deploy.mjs 会自动把 GH_HANDLE 换成你的 GitHub 用户名。

   GitHub 网页授权（可选）：把 oauth.clientId 填成你自己 OAuth App 的 Client ID，
   博客右上角就会出现「使用 GitHub 登录」。申请地址见 README。
   ========================================================================== */

const GH_HANDLE = "1Rae493";

const AUTHOR_NAME = "1Rae493";

export const SITE = {
  /** 左上角品牌名 */
  brand: "NEXUS",
  /** 站点标题（浏览器标签） */
  title: "1Rae493的技术空间 · NEXUS",
  /** SEO 描述 */
  description: "1Rae493的个人博客 —— 全栈开发、AI 应用、开源与硬件的赛博笔记。",

  author: {
    name: AUTHOR_NAME,
    handle: GH_HANDLE,
    /** 首屏标题下的小字 */
    kicker: "PERSONAL BLOG / 2026",
    /** 循环打字的身份标签 */
    roles: [
      "全栈开发工程师",
      "开源项目维护者",
      "AI 应用探索者",
      "机械键盘与硬件玩家",
    ],
    bio: "写代码、拆设备、记录思考。研究如何把复杂系统做得像呼吸一样自然，也喜欢把技术讲成人话。这个站点是我的数字花园，所有文章都用 Markdown 写在 GitHub 上。",
    location: "中国 · 杭州",
    email: "hello@example.com",
  },

  /** 首屏数字 */
  stats: [
    { num: 42, suffix: "+", label: "技术文章" },
    { num: 12, suffix: "", label: "开源项目" },
    { num: 6, suffix: "年", label: "开发经验" },
    { num: 1, suffix: "k+", label: "GitHub Star" },
  ],

  /** 滚动的关键词 */
  ticker: [
    "TypeScript",
    "React",
    "Node.js",
    "Rust",
    "PostgreSQL",
    "Docker",
    "Kubernetes",
    "LLM",
    "RAG",
    "GitHub Actions",
    "Figma",
    "Neovim",
  ],

  /** 第三方账号 —— 留空则不显示对应图标 */
  socials: {
    github: GH_HANDLE,
    x: "",
    email: "hello@example.com",
    rss: "",
  },

  /**
   * GitHub 网页授权（Device Flow）
   * clientId 为空时，登录按钮点击后会给出申请指引，不会报错。
   */
  oauth: {
    /**
     * 可选：OAuth 转发器（Cloudflare Worker 等）的地址，例如
     *   proxy: "https://nexus-oauth.your-name.workers.dev"
     * 不填也能用 —— 后台可以直接粘贴 Personal Access Token 登录。
     * 原因：GitHub 的 /login/device/code 不返回 CORS 头，
     * 浏览器无法直接调用，需要一个几十行的转发器（见 README / oauth-worker.js）。
     */
    proxy: "",
    clientId: "",
    scope: "repo read:user",
    /** 登录后用于写文章的目标仓库，默认与 Pages 仓库一致 */
    repo: {
      owner: GH_HANDLE,
      name: "1Rae493.github.io",
      branch: "main",
    },
  },
};

/** 供其他模块复用 */
export { GH_HANDLE, AUTHOR_NAME };
