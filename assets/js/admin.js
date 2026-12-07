/* ==========================================================================
   admin.js — 通过 GitHub 官方网页授权（Device Flow）把文章提交到仓库
   ========================================================================== */

import { SITE } from './config.js';
import {
  getToken, getCachedUser, fetchUser, signOut, oauthReady,
  commitFiles, readRepoFile, checkRepoAccess, loginWithToken,
} from './github.js';
import { showDeviceFlow } from './auth-ui.js';
import { readingTime } from './markdown.js';

const $ = (sel) => document.querySelector(sel);
const REPO_KEY = 'nexus.repo';

const state = {
  token: getToken(),
  user: getCachedUser(),
  repo: loadRepo(),
  posts: [],
};

function loadRepo() {
  const fallback = {
    owner: SITE?.oauth?.repo?.owner || '',
    name: SITE?.oauth?.repo?.name || '',
    branch: SITE?.oauth?.repo?.branch || 'main',
  };
  try {
    const saved = JSON.parse(localStorage.getItem(REPO_KEY) || 'null');
    return saved ? { ...fallback, ...saved } : fallback;
  } catch {
    return fallback;
  }
}

function saveRepo() {
  try { localStorage.setItem(REPO_KEY, JSON.stringify(state.repo)); } catch { /* ignore */ }
}

/* ------------------------------ UI helpers ------------------------------ */

function log(message, kind = '') {
  const box = $('#log');
  if (!box) return;
  const line = document.createElement('div');
  line.textContent = message;
  if (kind === 'ok') line.style.color = '#86efac';
  if (kind === 'err') line.style.color = '#fca5a5';
  if (kind === 'dim') line.style.color = '#6f7d97';
  box.appendChild(line);
  box.scrollTop = box.scrollHeight;
}

function todayISO() {
  const d = new Date();
  const p = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

function slugifyTitle(title) {
  const base = String(title || '')
    .trim()
    .toLowerCase()
    .replace(/[\s_]+/g, '-')
    .replace(/[^a-z0-9\u4e00-\u9fa5-]/g, '')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');
  if (!base) {
    const d = new Date();
    const p = (n) => String(n).padStart(2, '0');
    return `note-${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}`;
  }
  return base.slice(0, 60);
}

/* ------------------------------ 授权状态 ------------------------------ */

function renderAuthState() {
  const box = $('#auth-state');
  const navLogin = $('#gh-login');
  const navUser = $('#gh-user');
  if (!box) return;

  if (!state.token) {
    navUser?.classList.remove('is-on');
    if (navLogin) navLogin.hidden = false;

    const hasProxy = Boolean(SITE?.oauth?.proxy);
    box.innerHTML = `
      <p style="margin:0 0 16px;font-size:13.5px;color:var(--txt-dim)">
        写文章需要一次授权。<strong>不需要密码</strong>，两种方式任选其一。
      </p>

      <label style="display:block;font-family:var(--mono);font-size:11px;letter-spacing:.14em;text-transform:uppercase;color:var(--txt-mute);margin-bottom:7px">
        A · 粘贴 Personal Access Token（最快，推荐）
      </label>
      <div style="display:flex;gap:8px">
        <input class="input" id="token-input" type="password" autocomplete="off"
               placeholder="ghp_… 或 github_pat_…" style="flex:1;min-width:0" />
        <button class="btn btn--primary btn--sm" id="token-login" type="button">登录</button>
      </div>
      <p style="margin:9px 0 0;font-size:12px;color:var(--txt-mute);line-height:1.6">
        在 <a href="https://github.com/settings/tokens/new" target="_blank" rel="noopener noreferrer">github.com/settings/tokens/new</a>
        创建，只需勾选 <span class="mono">repo</span>。用完随时可以在 GitHub 上撤销。
      </p>

      <div style="height:1px;background:var(--line);margin:18px 0"></div>

      <label style="display:block;font-family:var(--mono);font-size:11px;letter-spacing:.14em;text-transform:uppercase;color:var(--txt-mute);margin-bottom:7px">
        B · GitHub 网页授权（OAuth Device Flow）
      </label>
      <button class="btn btn--ghost btn--sm" id="auth-start" type="button" style="width:100%">
        使用 GitHub 授权登录
      </button>
      ${oauthReady() && hasProxy ? '' : `
        <div class="note" style="margin-top:12px">
          ${oauthReady() ? '' : '还没有配置 <span class="mono">oauth.clientId</span>；'}
          ${hasProxy ? '' : '还没有配置 <span class="mono">oauth.proxy</span>。'}
          <br />
          GitHub 的授权端点不带 CORS 头，纯静态站点必须经过一个几十行的转发器才能完成授权。
          仓库里的 <span class="mono">oauth-worker.js</span> 就是它，免费部署指南见 README。
        </div>`}`;

    $('#token-login')?.addEventListener('click', async () => {
      const input = $('#token-input');
      const raw = input?.value || '';
      const btn = $('#token-login');
      if (btn) { btn.disabled = true; btn.textContent = '验证中…'; }
      try {
        const { user } = await loginWithToken(raw);
        state.token = getToken();
        state.user = user;
        log(`token 验证通过：@${user.login}`, 'ok');
        renderAuthState();
        updatePublishButton();
        await loadIndex();
      } catch (err) {
        log(`登录失败：${err.message}`, 'err');
        if (input) input.select();
      } finally {
        if (btn) { btn.disabled = false; btn.textContent = '登录'; }
      }
    });
    $('#token-input')?.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') $('#token-login')?.click();
    });

    $('#auth-start')?.addEventListener('click', startLogin);
    return;
  }

  if (navLogin) navLogin.hidden = true;
  navUser?.classList.add('is-on');
  const avatar = $('#gh-avatar');
  const name = $('#gh-name');
  if (avatar && state.user) { avatar.src = state.user.avatar_url; avatar.alt = state.user.login; }
  if (name && state.user) name.textContent = `@${state.user.login}`;

  box.innerHTML = `
    <div style="display:flex;align-items:center;gap:12px;margin-bottom:16px">
      <img src="${state.user?.avatar_url || ''}" alt="" style="width:42px;height:42px;border-radius:50%;border:1px solid var(--line-strong)" />
      <div>
        <div style="font-weight:600">@${state.user?.login || 'github'}</div>
        <div class="mono" style="font-size:11.5px;color:var(--spring)">✓ 已授权</div>
      </div>
    </div>
    <div class="kv"><span>写权限</span><span id="perm-state">检查中…</span></div>
    <div class="kv"><span>写入分支</span><span>${state.repo.branch}</span></div>
    <button class="btn btn--ghost btn--sm" id="auth-out" type="button" style="width:100%;margin-top:16px">退出授权</button>`;

  $('#auth-out')?.addEventListener('click', () => {
    signOut();
    state.token = '';
    state.user = null;
    log('已退出授权，本地 token 已清除。', 'dim');
    renderAuthState();
    updatePublishButton();
  });

  verifyAccess();
}

async function verifyAccess() {
  const el = $('#perm-state');
  if (!el) return;
  const { owner, name } = state.repo;
  if (!owner || !name) { el.textContent = '未填写仓库'; el.style.color = '#fca5a5'; return; }

  const res = await checkRepoAccess({ owner, repo: name, token: state.token });
  if (!res.ok) {
    el.textContent = res.status === 404 ? '仓库不存在 / 无权限' : res.message;
    el.style.color = '#fca5a5';
    return;
  }
  el.textContent = res.canPush ? '✓ 可写入' : '✗ 只读';
  el.style.color = res.canPush ? 'var(--spring)' : '#fca5a5';
  if (res.defaultBranch && !state.repo.branch) {
    state.repo.branch = res.defaultBranch;
    const b = $('#f-branch');
    if (b) b.value = res.defaultBranch;
  }
}

function startLogin() {
  if (!oauthReady()) {
    document.querySelector('#oauth-setup')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    log('请先配置 OAuth App 的 Client ID（见右侧说明）。', 'err');
    return;
  }
  if (!SITE?.oauth?.proxy) {
    log('OAuth 登录还需要 oauth.proxy 转发器：GitHub 授权端点没有 CORS 头，浏览器无法直连。', 'err');
    log('  部署方法见 README「开启 GitHub 网页授权」；也可以用上面的 token 方式登录。', 'dim');
    return;
  }
  showDeviceFlow({
    onSuccess: async (user) => {
      state.token = getToken();
      state.user = user;
      log(`授权成功：@${user.login}`, 'ok');
      renderAuthState();
      updatePublishButton();
      await loadIndex();
    },
    onError: (err) => log(`授权失败：${err.message}`, 'err'),
  });
}

/* ------------------------------ 文章索引 ------------------------------ */

async function loadIndex() {
  const { owner, name, branch } = state.repo;
  if (!owner || !name) return;
  const select = $('#f-existing');
  try {
    const raw = await readRepoFile({ owner, repo: name, branch, path: 'posts/index.json', token: state.token });
    const data = JSON.parse(raw);
    state.posts = Array.isArray(data) ? data : data.posts || [];
    log(`已从仓库读取 ${state.posts.length} 篇历史文章。`, 'dim');
  } catch {
    state.posts = [];
    log('仓库里还没有 posts/index.json，将新建。', 'dim');
  }
  if (select) {
    select.innerHTML = '<option value="">— 选择一篇文章 —</option>' +
      [...state.posts]
        .sort((a, b) => String(b.date || '').localeCompare(String(a.date || '')))
        .map((p) => `<option value="${p.slug}">${p.title || p.slug}</option>`)
        .join('');
  }
}

async function loadExisting(slug) {
  if (!slug) return;
  const post = state.posts.find((p) => p.slug === slug);
  const { owner, name, branch } = state.repo;
  try {
    const md = await readRepoFile({ owner, repo: name, branch, path: `posts/${slug}.md`, token: state.token });
    $('#f-title').value = post?.title || slug;
    $('#f-slug').value = slug;
    $('#f-date').value = post?.date || todayISO();
    $('#f-tags').value = (post?.tags || []).join(', ');
    $('#f-excerpt').value = post?.excerpt || '';
    $('#f-body').value = md;
    log(`已载入 posts/${slug}.md（${md.length} 字符）`, 'dim');
    updatePublishButton();
    $('#f-body').scrollIntoView({ behavior: 'smooth', block: 'center' });
  } catch (err) {
    log(`载入失败：${err.message}`, 'err');
  }
}

/* ------------------------------ 发布 ------------------------------ */

function updatePublishButton() {
  const btn = $('#btn-publish');
  const hint = $('#publish-hint');
  if (!btn) return;
  const ready = Boolean(state.token);
  btn.disabled = !ready;
  if (hint) {
    hint.textContent = ready
      ? '提交后约 30 秒生效'
      : '先完成右上角的 GitHub 授权 →';
  }
}

async function publish() {
  const btn = $('#btn-publish');
  const title = $('#f-title').value.trim();
  const slug = ($('#f-slug').value.trim() || slugifyTitle(title)).replace(/[^\w\u4e00-\u9fa5-]/g, '-');
  const date = $('#f-date').value || todayISO();
  const tags = $('#f-tags').value.split(',').map((t) => t.trim()).filter(Boolean);
  const excerpt = $('#f-excerpt').value.trim();
  const body = $('#f-body').value;

  if (!state.token) { log('请先完成 GitHub 授权。', 'err'); return; }
  if (!title) { log('标题不能为空。', 'err'); $('#f-title').focus(); return; }
  if (!body.trim()) { log('正文不能为空。', 'err'); $('#f-body').focus(); return; }
  if (!state.repo.owner || !state.repo.name) { log('请先填写目标仓库 owner / name。', 'err'); return; }

  const { owner, name, branch } = state.repo;
  const exists = state.posts.some((p) => p.slug === slug);
  if (exists && !confirm(`posts/${slug}.md 已存在，继续发布会覆盖它。确定吗？`)) return;

  btn.disabled = true;
  const original = btn.innerHTML;
  btn.innerHTML = '<span class="spinner"></span> 正在提交…';
  log(`→ 提交 ${exists ? '更新' : '新建'}：posts/${slug}.md`, '');

  try {
    const entry = {
      slug,
      title,
      date,
      tags,
      excerpt,
      kind: 'POST',
      readingTime: readingTime(body),
    };

    const nextIndex = [...state.posts.filter((p) => p.slug !== slug), entry]
      .sort((a, b) => String(b.date || '').localeCompare(String(a.date || '')));

    const md = `${body.trim()}\n`;
    const idx = `${JSON.stringify(nextIndex, null, 2)}\n`;

    await commitFiles({
      owner,
      repo: name,
      branch,
      token: state.token,
      message: `post: ${title}`,
      files: [
        { path: `posts/${slug}.md`, content: md },
        { path: 'posts/index.json', content: idx },
      ],
    });

    state.posts = nextIndex;
    log('✓ 已提交到 GitHub，Pages 正在重新发布。', 'ok');
    log(`→ 文章地址：post.html?p=${slug}`, 'dim');

    const link = document.createElement('div');
    link.style.marginTop = '8px';
    link.innerHTML = `<a class="btn btn--ghost btn--sm" href="post.html?p=${encodeURIComponent(slug)}">查看这篇文章</a>`;
    $('#log').appendChild(link);

    $('#f-slug').value = slug;
  } catch (err) {
    log(`✗ 发布失败：${err.message}`, 'err');
    if (err.status === 401) log('   token 可能已失效，请退出后重新授权。', 'dim');
    if (err.status === 403) log('   权限不足：授权时请勾选 repo 范围。', 'dim');
    if (err.status === 404) log('   仓库或分支不存在，检查右侧 TARGET REPO 配置。', 'dim');
  } finally {
    btn.innerHTML = original;
    btn.disabled = false;
    updatePublishButton();
  }
}

/* ------------------------------ 初始化 ------------------------------ */

function boot() {
  const d = $('#f-date');
  if (d) d.value = todayISO();

  const owner = $('#f-owner');
  const repo = $('#f-repo');
  const branch = $('#f-branch');
  if (owner) owner.value = state.repo.owner || '';
  if (repo) repo.value = state.repo.name || '';
  if (branch) branch.value = state.repo.branch || 'main';

  const sync = () => {
    state.repo = {
      owner: ($('#f-owner')?.value || '').trim(),
      name: ($('#f-repo')?.value || '').trim(),
      branch: ($('#f-branch')?.value || 'main').trim() || 'main',
    };
    saveRepo();
  };
  ['#f-owner', '#f-repo', '#f-branch'].forEach((sel) => {
    $(sel)?.addEventListener('change', () => { sync(); verifyAccess(); loadIndex(); });
  });

  $('#f-title')?.addEventListener('input', () => {
    const slugEl = $('#f-slug');
    if (slugEl && !slugEl.dataset.touched) slugEl.value = slugifyTitle($('#f-title').value);
  });
  $('#f-slug')?.addEventListener('input', (e) => {
    e.target.dataset.touched = '1';
  });

  $('#btn-publish')?.addEventListener('click', publish);
  $('#btn-reset')?.addEventListener('click', () => {
    ['#f-title', '#f-slug', '#f-excerpt', '#f-tags', '#f-body'].forEach((s) => {
      const el = $(s);
      if (el) { el.value = ''; delete el.dataset.touched; }
    });
    $('#f-date').value = todayISO();
    updatePublishButton();
  });

  $('#f-existing')?.addEventListener('change', (e) => loadExisting(e.target.value));
  $('#gh-login')?.addEventListener('click', startLogin);
  $('#gh-user')?.addEventListener('click', () => {
    if (!confirm('退出 GitHub 授权？')) return;
    signOut();
    state.token = '';
    state.user = null;
    renderAuthState();
    updatePublishButton();
  });

  renderAuthState();
  updatePublishButton();

  if (state.token) {
    fetchUser(state.token)
      .then((user) => { state.user = user; renderAuthState(); loadIndex(); })
      .catch(() => {
        log('本地 token 已失效，请重新授权。', 'err');
        signOut();
        state.token = '';
        state.user = null;
        renderAuthState();
        updatePublishButton();
      });
  }
}

boot();
