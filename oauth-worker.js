/**
 * oauth-worker.js — 给 GitHub OAuth 端点补上 CORS 头的小转发器
 *
 * 为什么需要它：
 *   GitHub 的 https://github.com/login/device/code 和 /login/oauth/access_token
 *   不返回 Access-Control-Allow-Origin，浏览器直连会被 CORS 拦掉。
 *   这个 Worker 只做一件事：把请求原样转发给 github.com，再把响应加上 CORS 头返回。
 *   它不保存任何密钥、不存储任何数据 —— Device Flow 不需要 client_secret。
 *
 * 部署（免费，约 2 分钟）：
 *   1. 打开 https://dash.cloudflare.com/ → Workers & Pages → Create → Worker
 *   2. 把本文件的全部内容粘进去，Deploy
 *   3. 复制形如 https://xxx.yyy.workers.dev 的地址
 *   4. 填到 assets/js/config.js：
 *        oauth: { proxy: "https://xxx.yyy.workers.dev", clientId: "Ov23li…", … }
 *
 * 安全说明：
 *   - 只允许 POST 到两个白名单路径，其它请求一律 403；
 *   - 转发的是公开的 OAuth 协议端点，不含任何你的私密凭据；
 *   - 即使别人知道这个地址，也只能发起「让某个用户自己去 GitHub 授权」的流程。
 */

const ALLOWED_PATHS = new Set(['/login/device/code', '/login/oauth/access_token']);

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Accept',
  'Access-Control-Max-Age': '86400',
};

export default {
  async fetch(request) {
    const url = new URL(request.url);

    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: CORS });
    }

    if (request.method !== 'POST') {
      return json({ error: 'method_not_allowed' }, 405);
    }

    if (!ALLOWED_PATHS.has(url.pathname)) {
      return json({ error: 'path_not_allowed' }, 403);
    }

    const upstream = await fetch(`https://github.com${url.pathname}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
        'User-Agent': 'nexus-oauth-proxy',
      },
      body: await request.text(),
    });

    return new Response(await upstream.text(), {
      status: upstream.status,
      headers: {
        ...CORS,
        'Content-Type': 'application/json; charset=utf-8',
        'Cache-Control': 'no-store',
      },
    });
  },
};

function json(data, status) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { ...CORS, 'Content-Type': 'application/json' },
  });
}
