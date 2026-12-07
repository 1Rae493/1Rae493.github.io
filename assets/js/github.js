/* ==========================================================================
   github.js — GitHub 官方网页授权（Device Flow）+ REST API 封装
   全程在浏览器里完成，不需要后端，也不需要 client_secret。
   ========================================================================== */

import { SITE } from './config.js';

const TOKEN_KEY = 'nexus.github.token';
const USER_KEY = 'nexus.github.user';

/* ------------------------------ 本地凭证 ------------------------------ */

export function getToken() {
  try { return localStorage.getItem(TOKEN_KEY) || ''; } catch { return ''; }
}

function setToken(token) {
  try { localStorage.setItem(TOKEN_KEY, token); } catch { /* 隐私模式下忽略 */ }
}

export function getCachedUser() {
  try { return JSON.parse(localStorage.getItem(USER_KEY) || 'null'); } catch { return null; }
}

function setCachedUser(user) {
  try { localStorage.setItem(USER_KEY, JSON.stringify(user)); } catch { /* ignore */ }
}

export function signOut() {
  try {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(USER_KEY);
  } catch { /* ignore */ }
}

/** 站点是否已经配置了 OAuth App */
export function oauthReady() {
  return Boolean(SITE?.oauth?.clientId);
}

/* ------------------------------ 通用请求 ------------------------------ */

export class GitHubError extends Error {
  constructor(message, status, detail) {
    super(message);
    this.name = 'GitHubError';
    this.status = status;
    this.detail = detail;
  }
}

export async function api(path, { method = 'GET', body, token, raw = false } = {}) {
  const headers = {
    Accept: 'application/vnd.github+json',
    'X-GitHub-Api-Version': '2022-11-28',
  };
  if (token) headers.Authorization = `Bearer ${token}`;
  if (body !== undefined) headers['Content-Type'] = 'application/json';

  const res = await fetch(`https://api.github.com${path}`, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  });

  const text = await res.text();
  let data = null;
  try { data = text ? JSON.parse(text) : null; } catch { data = text; }

  if (!res.ok) {
    const msg = (data && data.message) || `GitHub API ${res.status}`;
    throw new GitHubError(msg, res.status, data);
  }
  return raw ? { data, headers: res.headers } : data;
}

/* ------------------------------ 授权登录 ------------------------------ */

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/**
 * GitHub 的 OAuth 端点不返回 CORS 头，浏览器直连会被拦截。
 * 配了 oauth.proxy（一个几十行的转发器）就走转发器，否则直连。
 */
function oauthUrl(path) {
  const proxy = String(SITE?.oauth?.proxy || '').replace(/\/+$/, '');
  return proxy ? `${proxy}${path}` : `https://github.com${path}`;
}

async function oauthPost(path, body) {
  let res;
  try {
    res = await fetch(oauthUrl(path), {
      method: 'POST',
      headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
  } catch {
    const err = new Error(
      '浏览器直连 GitHub 授权端点被 CORS 拦截。请配置 oauth.proxy 转发器（见 README），' +
      '或改用 Personal Access Token 登录。'
    );
    err.code = 'CORS';
    throw err;
  }
  const data = await res.json().catch(() => ({}));
  return data;
}

/** 用 Personal Access Token 直接登录（不需要任何后端） */
export async function loginWithToken(rawToken) {
  const token = String(rawToken || '').trim();
  if (!token) throw new Error('请先填入 token');
  if (!/^(gh[pousr]_|github_pat_)/.test(token)) {
    throw new Error('看起来不像 GitHub token（应以 ghp_ / github_pat_ 开头）');
  }
  const user = await api('/user', { token });
  setToken(token);
  setCachedUser(user);
  return { token, user };
}

/**
 * 启动 Device Flow。
 * @param {(info:{userCode:string, verificationUri:string, expiresIn:number}) => void} onCode
 * @returns {Promise<{token:string, user:object}>}
 */
export async function deviceLogin({ onCode, signal } = {}) {
  const clientId = SITE?.oauth?.clientId;
  if (!clientId) {
    throw new Error('还没有配置 OAuth App 的 Client ID，请先按 README 申请一个。');
  }

  const start = await oauthPost('/login/device/code', {
    client_id: clientId,
    scope: SITE?.oauth?.scope || 'repo read:user',
  });
  if (start.error) {
    throw new Error(start.error_description || start.error);
  }

  const userCode = start.user_code;
  const verificationUri = start.verification_uri || 'https://github.com/login/device';
  const expiresIn = Number(start.expires_in) || 900;
  let interval = (Number(start.interval) || 5) * 1000;

  onCode?.({ userCode, verificationUri, expiresIn });

  const deadline = Date.now() + expiresIn * 1000;

  while (Date.now() < deadline) {
    if (signal?.aborted) throw new Error('已取消');
    await sleep(interval);

    const payload = await oauthPost('/login/oauth/access_token', {
      client_id: clientId,
      device_code: start.device_code,
      grant_type: 'urn:ietf:params:oauth:grant-type:device_code',
    });

    if (payload.access_token) {
      setToken(payload.access_token);
      const user = await api('/user', { token: payload.access_token });
      setCachedUser(user);
      return { token: payload.access_token, user };
    }
    if (payload.error === 'authorization_pending') continue;
    if (payload.error === 'slow_down') { interval += 5000; continue; }
    if (payload.error === 'expired_token') throw new Error('授权码已过期，请重新登录。');
    if (payload.error === 'access_denied') throw new Error('你取消了授权。');
    throw new Error(payload.error_description || payload.error || '授权失败');
  }
  throw new Error('授权超时，请重新登录。');
}

/** 用已存的 token 拿最新用户信息 */
export async function fetchUser(token = getToken()) {
  if (!token) throw new Error('未登录');
  const user = await api('/user', { token });
  setCachedUser(user);
  return user;
}

/* ------------------------------ Git 数据写入 ------------------------------ */

function toBase64(str) {
  const bytes = new TextEncoder().encode(str);
  let bin = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    bin += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(bin);
}

async function currentHead({ owner, repo, branch, token }) {
  try {
    const ref = await api(`/repos/${owner}/${repo}/git/ref/heads/${branch}`, { token });
    return ref.object.sha;
  } catch (err) {
    if (err.status === 404 || err.status === 409) return null; // 空仓库
    throw err;
  }
}

/**
 * 一次提交写入/删除多个文件（走 Git Data API，只有一个 commit）
 * @param {{owner:string, repo:string, branch:string, message:string, token:string,
 *          files:Array<{path:string, content:string|null}>}} opts
 */
export async function commitFiles({ owner, repo, branch, message, token, files }) {
  if (!token) throw new Error('未登录，无法写入仓库');

  const headSha = await currentHead({ owner, repo, branch, token });

  const blobs = await Promise.all(
    files
      .filter((f) => f.content !== null)
      .map(async (f) => {
        const blob = await api(`/repos/${owner}/${repo}/git/blobs`, {
          method: 'POST',
          token,
          body: { content: toBase64(f.content), encoding: 'base64' },
        });
        return { path: f.path, mode: '100644', type: 'blob', sha: blob.sha };
      })
  );

  for (const f of files.filter((x) => x.content === null)) {
    blobs.push({ path: f.path, mode: '100644', type: 'blob', sha: null });
  }

  let baseTree;
  let parents = [];
  if (headSha) {
    const commit = await api(`/repos/${owner}/${repo}/git/commits/${headSha}`, { token });
    baseTree = commit.tree.sha;
    parents = [headSha];
  }

  const tree = await api(`/repos/${owner}/${repo}/git/trees`, {
    method: 'POST',
    token,
    body: baseTree ? { base_tree: baseTree, tree: blobs } : { tree: blobs },
  });

  const newCommit = await api(`/repos/${owner}/${repo}/git/commits`, {
    method: 'POST',
    token,
    body: { message, tree: tree.sha, parents },
  });

  if (headSha) {
    await api(`/repos/${owner}/${repo}/git/refs/heads/${branch}`, {
      method: 'PATCH',
      token,
      body: { sha: newCommit.sha, force: false },
    });
  } else {
    await api(`/repos/${owner}/${repo}/git/refs`, {
      method: 'POST',
      token,
      body: { ref: `refs/heads/${branch}`, sha: newCommit.sha },
    });
  }

  return newCommit;
}

/** 读取仓库里的文本文件（带 token 走 API，避免 CDN 缓存） */
export async function readRepoFile({ owner, repo, branch, path, token }) {
  const res = await api(`/repos/${owner}/${repo}/contents/${path}?ref=${encodeURIComponent(branch)}`, {
    token,
  });
  const bin = atob((res.content || '').replace(/\n/g, ''));
  const bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0));
  return new TextDecoder().decode(bytes);
}

/** 该 token 对仓库是否有写权限 */
export async function checkRepoAccess({ owner, repo, token }) {
  try {
    const data = await api(`/repos/${owner}/${repo}`, { token });
    return {
      ok: true,
      canPush: Boolean(data.permissions && data.permissions.push),
      defaultBranch: data.default_branch,
      private: data.private,
      htmlUrl: data.html_url,
    };
  } catch (err) {
    return { ok: false, status: err.status, message: err.message };
  }
}
