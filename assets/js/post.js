/* ==========================================================================
   post.js — 文章页：读取 posts/<slug>.md → 渲染 → 进度条 / 上下篇
   ========================================================================== */

import { renderMarkdown, readingTime } from './markdown.js';

const $ = (sel) => document.querySelector(sel);
const params = new URLSearchParams(location.search);
const slug = (params.get('p') || params.get('post') || '').trim();

function fail(title, detail) {
  $('#post-title').textContent = title;
  $('#post-meta').innerHTML = '';
  $('#post-body').innerHTML = `<p style="color:var(--txt-mute);font-family:var(--mono)">${detail}</p>
    <p><a href="index.html#posts">← 回到文章列表</a></p>`;
}

async function getIndex() {
  try {
    const res = await fetch('posts/index.json', { cache: 'no-cache' });
    if (!res.ok) return [];
    const data = await res.json();
    const list = Array.isArray(data) ? data : data.posts || [];
    return list.sort((a, b) => String(b.date || '').localeCompare(String(a.date || '')));
  } catch {
    return [];
  }
}

function fmtDate(d) {
  if (!d) return '';
  return String(d).replace(/-/g, ' · ');
}

async function main() {
  if (!slug) {
    fail('没有指定文章', '// 缺少 ?p=<slug> 参数，可能是链接不完整。');
    return;
  }

  const index = await getIndex();
  const meta = index.find((p) => p.slug === slug) || {};

  let md = '';
  try {
    const res = await fetch(`posts/${slug}.md`, { cache: 'no-cache' });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    md = await res.text();
  } catch {
    fail('找不到这篇文章', `// posts/${slug}.md 不存在，或者还没有同步到 Pages。`);
    return;
  }

  const title = meta.title || slug;
  document.title = `${title} · NEXUS`;
  const desc = $('meta[name="description"]');
  if (desc && meta.excerpt) desc.setAttribute('content', meta.excerpt);

  $('#post-title').textContent = title;

  const minutes = meta.readingTime || readingTime(md);
  const tags = (meta.tags || []).map((t) => `<span class="tag">${t}</span>`).join('');
  $('#post-meta').innerHTML = `
    <span>${fmtDate(meta.date)}</span>
    <span class="dot"></span>
    <span>约 ${minutes} 分钟</span>
    ${tags ? '<span class="dot"></span>' : ''}
    <span class="card__tags">${tags}</span>`;

  $('#post-body').innerHTML = renderMarkdown(md);

  /* 上下篇 */
  const idx = index.findIndex((p) => p.slug === slug);
  const newer = idx > 0 ? index[idx - 1] : null;
  const older = idx >= 0 && idx < index.length - 1 ? index[idx + 1] : null;
  const pager = $('#post-pager');
  if (pager) {
    pager.innerHTML = [
      newer
        ? `<a class="pager" href="post.html?p=${encodeURIComponent(newer.slug)}">
             <div class="pager__k">← NEWER</div><div class="pager__t">${newer.title}</div></a>`
        : '<span style="flex:1"></span>',
      older
        ? `<a class="pager pager--next" href="post.html?p=${encodeURIComponent(older.slug)}">
             <div class="pager__k">OLDER →</div><div class="pager__t">${older.title}</div></a>`
        : '<span style="flex:1"></span>',
    ].join('');
  }

  /* 阅读进度条 */
  const bar = $('#progress');
  const onScroll = () => {
    if (!bar) return;
    const h = document.documentElement;
    const max = h.scrollHeight - h.clientHeight;
    const p = max > 0 ? Math.min(1, h.scrollTop / max) : 0;
    bar.style.width = `${p * 100}%`;
  };
  onScroll();
  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', onScroll, { passive: true });
}

main();
