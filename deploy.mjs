#!/usr/bin/env node
/**
 * deploy.mjs — 一键把本站发布到 GitHub Pages（不需要安装 git）
 *
 * 用法：
 *   node deploy.mjs --token ghp_xxx
 *   node deploy.mjs --token ghp_xxx --repo my-blog --name "云澈"
 *
 * 也支持环境变量：GITHUB_TOKEN / GH_TOKEN
 *
 * 它会：创建仓库（如果不存在）→ 上传全部文件 → 开启 Pages → 打印访问地址
 */

import { readFile, readdir, stat } from 'node:fs/promises';
import { join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('.', import.meta.url));
const API = 'https://api.github.com';

const IGNORE_DIRS = new Set(['.git', 'node_modules', '.dsh', 'dist', '.idea', '.vscode', 'tmp', '.preview', '.deploy']);
const IGNORE_FILES = new Set(['.DS_Store', 'Thumbs.db', '.env', 'deploy.local.json', 'auth-device.mjs']);
const isIgnoredFile = (name) => IGNORE_FILES.has(name) || name.endsWith('.zip') || name.endsWith('.log');

const C = {
  reset: '\x1b[0m', dim: '\x1b[2m', bold: '\x1b[1m',
  cyan: '\x1b[36m', green: '\x1b[32m', yellow: '\x1b[33m', red: '\x1b[31m', violet: '\x1b[35m',
};

/* ------------------------------ 参数解析 ------------------------------ */

function parseArgs(argv) {
  const out = {};
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (!a.startsWith('--')) continue;
    const key = a.slice(2);
    const next = argv[i + 1];
    if (!next || next.startsWith('--')) out[key] = true;
    else { out[key] = next; i++; }
  }
  return out;
}

const args = parseArgs(process.argv.slice(2));
const TOKEN = args.token || process.env.GITHUB_TOKEN || process.env.GH_TOKEN || '';
const BRANCH = args.branch || 'main';
const AUTHOR = typeof args.name === 'string' ? args.name : '';

if (!TOKEN) {
  console.error(`${C.red}缺少 GitHub token。${C.reset}

  1) 打开 https://github.com/settings/tokens/new
  2) Note 随便写，Expiration 选 7 天，勾选 ${C.bold}repo${C.reset} 这一个权限即可
  3) 生成后复制，运行：

     node deploy.mjs --token ghp_你的token

  ${C.dim}也可以先 export GITHUB_TOKEN=... 再运行。${C.reset}
`);
  process.exit(1);
}

/* ------------------------------ 小工具 ------------------------------ */

const log = (msg) => console.log(msg);
const step = (msg) => console.log(`\n${C.cyan}▸${C.reset} ${C.bold}${msg}${C.reset}`);
const ok = (msg) => console.log(`  ${C.green}✓${C.reset} ${msg}`);
const warn = (msg) => console.log(`  ${C.yellow}!${C.reset} ${msg}`);
const fail = (msg) => console.log(`  ${C.red}✗${C.reset} ${msg}`);

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function api(path, { method = 'GET', body, allowFail = false } = {}) {
  const res = await fetch(`${API}${path}`, {
    method,
    headers: {
      Accept: 'application/vnd.github+json',
      'X-GitHub-Api-Version': '2022-11-28',
      Authorization: `Bearer ${TOKEN}`,
      ...(body ? { 'Content-Type': 'application/json' } : {}),
      'User-Agent': 'nexus-blog-deployer',
    },
    body: body ? JSON.stringify(body) : undefined,
  });

  const text = await res.text();
  let data = null;
  try { data = text ? JSON.parse(text) : null; } catch { data = text; }

  if (!res.ok) {
    if (allowFail) return { ok: false, status: res.status, data };
    const msg = (data && data.message) || res.statusText;
    const err = new Error(`GitHub API ${method} ${path} → ${res.status} ${msg}`);
    err.status = res.status;
    err.data = data;
    throw err;
  }
  return { ok: true, status: res.status, data };
}

/* ------------------------------ 读取项目文件 ------------------------------ */

async function walk(dir) {
  const out = [];
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    if (entry.name.startsWith('.git')) continue;
    if (IGNORE_DIRS.has(entry.name)) continue;
    if (isIgnoredFile(entry.name)) continue;
    const full = join(dir, entry.name);
    if (entry.isDirectory()) out.push(...(await walk(full)));
    else {
      const s = await stat(full);
      if (s.isFile()) out.push(full);
    }
  }
  return out;
}

const toPosix = (p) => p.split(sep).join('/');

async function collectFiles({ login, repoName }) {
  const fullPaths = await walk(ROOT);
  const files = [];

  for (const full of fullPaths) {
    const path = toPosix(relative(ROOT, full));
    let buf = await readFile(full);

    // 让站点配置跟真实账号对齐
    if (path === 'assets/js/config.js') {
      let src = buf.toString('utf8');
      src = src.replace(/const GH_HANDLE = "yourname";/, `const GH_HANDLE = "${login}";`);
      src = src.replace(/name: GH_HANDLE \+ "\.github\.io",/, `name: "${repoName}",`);
      if (AUTHOR) {
        src = src.replace(/const AUTHOR_NAME = "云澈";/, `const AUTHOR_NAME = "${AUTHOR}";`);
        src = src.split('云澈').join(AUTHOR);
      }
      buf = Buffer.from(src, 'utf8');
    }

    // 静态 HTML 里也有几处占位名，一并替换（避免 JS 渲染前闪一下）
    if (AUTHOR && /^(index|post|admin|404)\.html$/.test(path)) {
      const src = buf.toString('utf8');
      if (src.includes('云澈')) buf = Buffer.from(src.split('云澈').join(AUTHOR), 'utf8');
    }

    files.push({ path, content: buf.toString('base64') });
  }

  // GitHub Pages 默认跑 Jekyll，会吞掉下划线开头的文件，必须关掉
  if (!files.some((f) => f.path === '.nojekyll')) {
    files.push({ path: '.nojekyll', content: Buffer.from('\n').toString('base64') });
  }
  return files;
}

/* ------------------------------ 主流程 ------------------------------ */

async function main() {
  log(`\n${C.violet}${C.bold}  NEXUS · 一键发布到 GitHub Pages${C.reset}`);
  log(`${C.dim}  来自 ${ROOT}${C.reset}`);

  /* 1. 身份 */
  step('验证 GitHub 身份');
  const me = (await api('/user')).data;
  ok(`已认证为 ${C.bold}@${me.login}${C.reset}${me.name ? ` (${me.name})` : ''}`);

  /* 2. 决定仓库名 */
  step('准备仓库');
  const userSiteRepo = `${me.login}.github.io`;
  let repoName = typeof args.repo === 'string' ? args.repo : '';

  if (!repoName) {
    // 默认用「用户站」仓库 <login>.github.io —— 访问地址最短
    repoName = userSiteRepo;
  }

  const repoPath = `/repos/${me.login}/${repoName}`;
  const probe = await api(repoPath, { allowFail: true });

  if (probe.ok) {
    ok(`仓库已存在：${probe.data.full_name}`);
  } else if (probe.status === 404) {
    try {
      await api('/user/repos', {
        method: 'POST',
        body: {
          name: repoName,
          description: 'A cyber-tech personal blog — static, markdown-driven, GitHub Pages hosted.',
          homepage: `https://${me.login}.github.io${repoName === userSiteRepo ? '' : `/${repoName}`}/`,
          private: false,
          has_issues: false,
          has_wiki: false,
          has_projects: false,
          auto_init: false,
        },
      });
      ok(`已创建仓库：${me.login}/${repoName}`);
    } catch (err) {
      if (err.status === 422) {
        fail(`仓库名 ${repoName} 不可用（可能已存在同名的组织仓库）`);
        log(`  ${C.dim}换一个名字重试：node deploy.mjs --token ... --repo my-tech-blog${C.reset}`);
        process.exit(1);
      }
      throw err;
    }
  } else {
    throw new Error(`无法访问仓库 ${me.login}/${repoName}（HTTP ${probe.status}）`);
  }

  /* 3. 上传文件 */
  step('上传站点文件');

  // GitHub 的 Git Data API 在全空仓库上会返回 409，先补一个初始化提交
  let head = await api(`${repoPath}/git/ref/heads/${BRANCH}`, { allowFail: true });
  if (!head.ok) {
    const info = await api(repoPath);
    const defaultBranch = info.data.default_branch || BRANCH;
    warn(`空仓库，先创建初始化提交（默认分支 ${defaultBranch}）`);

    const bootstrap = await api(`${repoPath}/contents/README.md`, {
      method: 'PUT',
      allowFail: true,
      body: {
        message: 'chore: init repository',
        content: Buffer.from('# init\n').toString('base64'),
      },
    });
    if (!bootstrap.ok && bootstrap.status !== 422) {
      throw new Error(`初始化仓库失败（HTTP ${bootstrap.status}）：${bootstrap.data?.message || ''}`);
    }

    const defaultRef = await api(`${repoPath}/git/ref/heads/${defaultBranch}`, { allowFail: true });
    if (!defaultRef.ok) throw new Error('初始化后仍读不到分支引用，请稍后重试');
    if (defaultBranch !== BRANCH) {
      await api(`${repoPath}/git/refs`, {
        method: 'POST',
        allowFail: true,
        body: { ref: `refs/heads/${BRANCH}`, sha: defaultRef.data.object.sha },
      });
    }
    head = await api(`${repoPath}/git/ref/heads/${BRANCH}`, { allowFail: true });
    if (!head.ok) throw new Error(`无法创建分支 ${BRANCH}`);
  }

  const files = await collectFiles({ login: me.login, repoName });
  log(`  ${C.dim}共 ${files.length} 个文件，正在创建 blob…${C.reset}`);

  const blobs = [];
  let done = 0;
  for (const f of files) {
    const res = await api(`${repoPath}/git/blobs`, {
      method: 'POST',
      body: { content: f.content, encoding: 'base64' },
    });
    blobs.push({ path: f.path, mode: '100644', type: 'blob', sha: res.data.sha });
    done++;
    if (done % 8 === 0 || done === files.length) {
      process.stdout.write(`\r  ${C.dim}blob ${done}/${files.length}${C.reset}   `);
    }
  }
  process.stdout.write('\n');

  let baseTree;
  let parents = [];
  if (head.ok) {
    const commit = await api(`${repoPath}/git/commits/${head.data.object.sha}`);
    baseTree = commit.data.tree.sha;
    parents = [head.data.object.sha];
    ok(`在已有历史之上提交（${head.data.object.sha.slice(0, 7)}）`);
  } else {
    ok('空仓库，创建首个提交');
  }

  const tree = await api(`${repoPath}/git/trees`, {
    method: 'POST',
    body: baseTree ? { base_tree: baseTree, tree: blobs } : { tree: blobs },
  });

  const commit = await api(`${repoPath}/git/commits`, {
    method: 'POST',
    body: {
      message: 'deploy: NEXUS blog',
      tree: tree.data.sha,
      parents,
    },
  });

  if (head.ok) {
    await api(`${repoPath}/git/refs/heads/${BRANCH}`, {
      method: 'PATCH',
      body: { sha: commit.data.sha, force: false },
    });
  } else {
    await api(`${repoPath}/git/refs`, {
      method: 'POST',
      body: { ref: `refs/heads/${BRANCH}`, sha: commit.data.sha },
    });
    await api(repoPath, { method: 'PATCH', body: { default_branch: BRANCH } });
  }
  ok(`commit ${commit.data.sha.slice(0, 7)} · ${files.length} 个文件已推送`);

  /* 4. 开启 Pages */
  step('开启 GitHub Pages');
  const pagesPath = `${repoPath}/pages`;
  let pages = await api(pagesPath, { allowFail: true });

  if (pages.ok) {
    ok(`Pages 已开启：${pages.data.html_url || ''}`);
  } else if (pages.status === 404) {
    for (let attempt = 1; attempt <= 3; attempt++) {
      const created = await api(pagesPath, {
        method: 'POST',
        allowFail: true,
        body: { source: { branch: BRANCH, path: '/' } },
      });
      if (created.ok) { pages = created; ok('Pages 已开启（main 分支根目录）'); break; }
      warn(`第 ${attempt} 次开启失败：${created.data?.message || created.status}`);
      if (attempt === 3) {
        log(`\n${C.yellow}需要手动开启一次：${C.reset}仓库 → Settings → Pages → Source 选 "${BRANCH}" / root`);
      }
      await sleep(2000);
    }
  } else {
    warn(`Pages 状态未知：${pages.status}`);
  }

  /* 5. 等构建 */
  const siteUrl = repoName === userSiteRepo
    ? `https://${me.login}.github.io/`
    : `https://${me.login}.github.io/${repoName}/`;

  step('等待首次构建');
  let built = false;
  for (let i = 0; i < 30; i++) {
    const s = await api(pagesPath, { allowFail: true });
    if (s.ok) {
      const status = s.data.status;
      const url = s.data.html_url || siteUrl;
      if (status === 'built') { ok(`构建完成：${url}`); built = true; break; }
      if (status === 'errored') { fail('构建失败，请到仓库 Actions 标签查看日志'); break; }
      process.stdout.write(`\r  ${C.dim}状态：${status || 'queued'}… (${i + 1}/30)${C.reset}   `);
    } else {
      process.stdout.write(`\r  ${C.dim}等待 Pages 就绪… (${i + 1}/30)${C.reset}   `);
    }
    await sleep(4000);
  }
  process.stdout.write('\n');
  if (!built) warn('构建还在进行，通常 1 分钟内会自动完成。');

  /* 6. 收尾 */
  log(`
${C.green}${C.bold}  发布完成${C.reset}

  ${C.bold}博客地址${C.reset}   ${C.cyan}${siteUrl}${C.reset}
  ${C.bold}仓库${C.reset}       https://github.com/${me.login}/${repoName}
  ${C.bold}写作后台${C.reset}   ${siteUrl}admin.html

${C.bold}  最后一步：开启「GitHub 网页授权」登录${C.reset}
  ${C.dim}没有它，后台只能用 token 发文章；配好之后点按钮就能授权。${C.reset}

  1. 打开 ${C.cyan}https://github.com/settings/applications/new${C.reset}
  2. Application name 填 ${C.bold}NEXUS Blog${C.reset}
     Homepage URL 填 ${C.cyan}${siteUrl}${C.reset}
     Authorization callback URL 也填 ${C.cyan}${siteUrl}${C.reset}
  3. 创建后，在页面里勾选 ${C.bold}Enable Device Flow${C.reset}，保存
  4. 复制 ${C.bold}Client ID${C.reset}，填到仓库的 ${C.yellow}assets/js/config.js${C.reset}：

       oauth: { clientId: "Ov23li...", scope: "repo read:user", ... }

  5. 提交这次修改（网页上直接编辑保存即可），等 30 秒，刷新博客右上角就是「登录」按钮了
`);
}

main().catch((err) => {
  console.error(`\n${C.red}部署失败：${err.message}${C.reset}`);
  if (err.status === 401) console.error(`${C.dim}token 无效或已过期，请重新生成。${C.reset}`);
  if (err.status === 403) {
    console.error(`${C.dim}token 权限不足：请确认勾选了 repo 权限；组织仓库还需 SSO 授权。${C.reset}`);
  }
  if (err.data?.errors) console.error(JSON.stringify(err.data.errors, null, 2));
  process.exit(1);
});
