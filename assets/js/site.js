/* ==========================================================================
   site.js — 首页逻辑：配置注入 / 粒子背景 / 打字机 / 文章列表 / GitHub 登录
   ========================================================================== */

import { SITE } from './config.js';
import { getToken, getCachedUser, fetchUser, signOut, oauthReady } from './github.js';
import { showDeviceFlow } from './auth-ui.js';

const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];

/* ------------------------------ 配置注入 ------------------------------ */

function applyConfig() {
  const a = SITE.author;
  document.title = SITE.title || document.title;
  const desc = $('meta[name="description"]');
  if (desc) desc.setAttribute('content', SITE.description || '');

  const set = (sel, text) => { const el = $(sel); if (el) el.textContent = text; };
  set('#author-name', a.name);
  set('#author-kicker', a.kicker || '');
  set('#author-bio', a.bio || '');
  set('#fact-location', a.location || '');
  set('#foot-name', a.name);
  set('#year', new Date().getFullYear());

  const hero = $('#hero-github');
  if (hero && SITE.socials.github) hero.href = `https://github.com/${SITE.socials.github}`;
  const cta = $('#cta-github');
  if (cta && SITE.socials.github) cta.href = `https://github.com/${SITE.socials.github}`;
  const mail = $('#cta-email');
  if (mail && a.email) mail.href = `mailto:${a.email}`;

  const stats = $('#stats');
  if (stats) {
    stats.innerHTML = (SITE.stats || [])
      .map(
        (s) => `<div class="stat">
          <div class="stat__num" data-num="${s.num}" data-suffix="${s.suffix || ''}">0${s.suffix || ''}</div>
          <div class="stat__label">${s.label}</div>
        </div>`
      )
      .join('');
  }

  const ticker = $('#ticker');
  if (ticker) {
    const items = SITE.ticker || [];
    ticker.innerHTML = [...items, ...items]
      .map((t) => `<span class="ticker__item">${t}</span>`)
      .join('');
  }

  const socials = $('#socials');
  if (socials) {
    const icons = {
      github: '<path d="M12 .3a12 12 0 0 0-3.8 23.4c.6.1.8-.3.8-.6v-2.2c-3.3.7-4-1.6-4-1.6-.6-1.4-1.4-1.8-1.4-1.8-1-.7.1-.7.1-.7 1.2.1 1.8 1.2 1.8 1.2 1 1.8 2.8 1.3 3.5 1 .1-.8.4-1.3.7-1.6-2.7-.3-5.5-1.3-5.5-6 0-1.3.5-2.4 1.2-3.2-.1-.3-.5-1.5.1-3.2 0 0 1-.3 3.3 1.2a11.5 11.5 0 0 1 6 0C17.3 4.6 18.3 5 18.3 5c.6 1.7.2 2.9.1 3.2.8.8 1.2 1.9 1.2 3.2 0 4.6-2.8 5.6-5.5 5.9.4.4.8 1.1.8 2.2v3.3c0 .3.2.7.8.6A12 12 0 0 0 12 .3Z"/>',
      x: '<path d="M18.9 2H22l-6.8 7.8L23 22h-6.3l-4.9-6.4L6.2 22H3l7.3-8.3L2.5 2h6.4l4.4 5.8L18.9 2Zm-1.1 18h1.7L7.4 3.7H5.6L17.8 20Z"/>',
      email: '<path d="M3 5h18a1 1 0 0 1 1 1v12a1 1 0 0 1-1 1H3a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1Zm1 2v.3l8 5.2 8-5.2V7H4Zm16 2.4-7.5 4.9a1 1 0 0 1-1 0L4 9.4V17h16V9.4Z"/>',
      rss: '<path d="M5 19a2 2 0 1 1 0-4 2 2 0 0 1 0 4ZM3 9V6a15 15 0 0 1 15 15h-3A12 12 0 0 0 3 9Zm0-6v3a18 18 0 0 1 18 18h3A21 21 0 0 0 3 3Z"/>',
    };
    const links = Object.entries(SITE.socials || {}).filter(([, v]) => v);
    socials.innerHTML = links
      .map(([k, v]) => {
        const href = k === 'email' ? `mailto:${v}` : k === 'rss' ? v : `https://github.com/${v}`;
        return `<a class="soc" href="${href}" target="_blank" rel="noopener noreferrer" aria-label="${k}">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round">${icons[k] || icons.github}</svg>
        </a>`;
      })
      .join('');
  }
}

/* ------------------------------ 打字机 ------------------------------ */

function typewriter(el, roles) {
  if (!el || !roles || roles.length === 0) return;
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
    el.textContent = roles[0];
    return;
  }
  let idx = 0;
  let pos = 0;
  let deleting = false;

  const tick = () => {
    const word = roles[idx];
    pos += deleting ? -1 : 1;
    el.textContent = word.slice(0, pos);

    let delay = deleting ? 42 : 88;
    if (!deleting && pos === word.length) { deleting = true; delay = 1700; }
    else if (deleting && pos === 0) { deleting = false; idx = (idx + 1) % roles.length; delay = 320; }
    setTimeout(tick, delay);
  };
  setTimeout(tick, 600);
}

/* ------------------------------ 粒子背景 ------------------------------ */

function initCanvas() {
  const canvas = $('#bg-canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let w = 0, h = 0, nodes = [], raf = 0;
  const pointer = { x: -9999, y: -9999 };

  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    w = canvas.clientWidth || window.innerWidth;
    h = canvas.clientHeight || window.innerHeight;
    canvas.width = Math.floor(w * dpr);
    canvas.height = Math.floor(h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const count = Math.round(Math.min(84, Math.max(24, (w * h) / 24000)));
    nodes = Array.from({ length: count }, () => ({
      x: Math.random() * w,
      y: Math.random() * h,
      vx: (Math.random() - 0.5) * 0.22,
      vy: (Math.random() - 0.5) * 0.22,
      r: Math.random() * 1.4 + 0.6,
    }));
  }

  function frame() {
    ctx.clearRect(0, 0, w, h);

    for (const n of nodes) {
      if (!reduced) {
        n.x += n.vx;
        n.y += n.vy;
        if (n.x < 0 || n.x > w) n.vx *= -1;
        if (n.y < 0 || n.y > h) n.vy *= -1;

        const dx = n.x - pointer.x;
        const dy = n.y - pointer.y;
        const d2 = dx * dx + dy * dy;
        if (d2 < 18000 && d2 > 1) {
          const f = (1 - d2 / 18000) * 0.35;
          const d = Math.sqrt(d2);
          n.vx += (dx / d) * f * 0.12;
          n.vy += (dy / d) * f * 0.12;
          n.vx *= 0.985;
          n.vy *= 0.985;
        }
      }
      ctx.beginPath();
      ctx.arc(n.x, n.y, n.r, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(120, 200, 235, 0.55)';
      ctx.fill();
    }

    for (let a = 0; a < nodes.length; a++) {
      for (let b = a + 1; b < nodes.length; b++) {
        const dx = nodes[a].x - nodes[b].x;
        const dy = nodes[a].y - nodes[b].y;
        const dist = Math.hypot(dx, dy);
        if (dist < 132) {
          ctx.beginPath();
          ctx.moveTo(nodes[a].x, nodes[a].y);
          ctx.lineTo(nodes[b].x, nodes[b].y);
          ctx.strokeStyle = `rgba(99, 140, 235, ${(1 - dist / 132) * 0.28})`;
          ctx.lineWidth = 1;
          ctx.stroke();
        }
      }
    }
    raf = requestAnimationFrame(frame);
  }

  resize();
  if (!reduced) frame();
  else {
    frame();
    cancelAnimationFrame(raf);
  }

  window.addEventListener('resize', () => {
    resize();
  }, { passive: true });
  window.addEventListener('pointermove', (e) => {
    pointer.x = e.clientX;
    pointer.y = e.clientY;
  }, { passive: true });
  window.addEventListener('pointerleave', () => {
    pointer.x = -9999;
    pointer.y = -9999;
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) cancelAnimationFrame(raf);
    else if (!reduced) { cancelAnimationFrame(raf); frame(); }
  });
}

/* ------------------------------ 滚动效果 ------------------------------ */

function initScrollFx() {
  const nav = $('#nav');
  const onScroll = () => {
    if (!nav) return;
    nav.classList.toggle('is-stuck', window.scrollY > 12);
  };
  onScroll();
  window.addEventListener('scroll', onScroll, { passive: true });

  const observer = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        entry.target.classList.add('is-in');
        if (entry.target.classList.contains('reveal') || entry.target.classList.contains('skill')) {
          entry.target.classList.add('is-in');
        }
        const nums = $$('[data-num]', entry.target);
        nums.forEach(countUp);
        observer.unobserve(entry.target);
      }
    },
    { threshold: 0.12, rootMargin: '0px 0px -40px 0px' }
  );

  $$('.reveal, .skill').forEach((el, i) => {
    el.style.transitionDelay = `${Math.min(i % 4, 3) * 60}ms`;
    observer.observe(el);
  });

  const statObserver = new IntersectionObserver((entries) => {
    for (const e of entries) {
      if (e.isIntersecting) {
        $$('[data-num]', e.target).forEach(countUp);
        statObserver.unobserve(e.target);
      }
    }
  }, { threshold: 0.4 });
  const statsEl = $('#stats');
  if (statsEl) statObserver.observe(statsEl);
}

function countUp(el) {
  if (el.dataset.done) return;
  el.dataset.done = '1';
  const target = Number(el.dataset.num) || 0;
  const suffix = el.dataset.suffix || '';
  const dur = 1100;
  const start = performance.now();
  const step = (now) => {
    const p = Math.min(1, (now - start) / dur);
    const eased = 1 - Math.pow(1 - p, 3);
    el.textContent = Math.round(target * eased) + suffix;
    if (p < 1) requestAnimationFrame(step);
    else el.textContent = target + suffix;
  };
  requestAnimationFrame(step);
}

/* ------------------------------ 文章列表 ------------------------------ */

let ALL_POSTS = [];
let activeTag = '全部';

async function loadPosts() {
  try {
    const res = await fetch('posts/index.json', { cache: 'no-cache' });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    const list = Array.isArray(data) ? data : data.posts || [];
    return list.sort((a, b) => String(b.date || '').localeCompare(String(a.date || '')));
  } catch (err) {
    console.warn('[NEXUS] 读取文章索引失败：', err);
    return [];
  }
}

function postCard(post) {
  const tags = (post.tags || []).map((t) => `<span class="tag">${t}</span>`).join('');
  return `<a class="card" href="post.html?p=${encodeURIComponent(post.slug)}">
    <div class="card__top">
      <span class="card__date">${post.date || ''}</span>
      <span class="card__kind">${post.kind || 'NOTE'}</span>
    </div>
    <h3 class="card__title">${post.title || post.slug}</h3>
    <p class="card__excerpt">${post.excerpt || ''}</p>
    <div class="card__foot">
      <div class="card__tags">${tags}</div>
      <span class="card__more">READ →</span>
    </div>
  </a>`;
}

function renderPosts() {
  const wrap = $('#post-list');
  if (!wrap) return;
  const q = ($('#search')?.value || '').trim().toLowerCase();

  const filtered = ALL_POSTS.filter((p) => {
    const tagOk = activeTag === '全部' || (p.tags || []).includes(activeTag);
    if (!tagOk) return false;
    if (!q) return true;
    const hay = `${p.title || ''} ${p.excerpt || ''} ${(p.tags || []).join(' ')}`.toLowerCase();
    return hay.includes(q);
  });

  if (filtered.length === 0) {
    wrap.innerHTML = `<div class="empty">// 没有匹配的文章 —— 换个关键词，或者直接去 admin.html 写一篇。</div>`;
    return;
  }
  wrap.innerHTML = filtered.map(postCard).join('');
  bindCardGlow();
}

function bindCardGlow() {
  $$('.card').forEach((card) => {
    card.addEventListener('pointermove', (e) => {
      const r = card.getBoundingClientRect();
      card.style.setProperty('--mx', `${e.clientX - r.left}px`);
      card.style.setProperty('--my', `${e.clientY - r.top}px`);
    });
  });
}

function renderChips() {
  const chips = $('#chips');
  if (!chips) return;
  const tags = ['全部', ...new Set(ALL_POSTS.flatMap((p) => p.tags || []))];
  chips.innerHTML = tags
    .map((t) => `<button class="chip${t === activeTag ? ' is-active' : ''}" type="button" data-tag="${t}">${t}</button>`)
    .join('');
  chips.addEventListener('click', (e) => {
    const btn = e.target.closest('.chip');
    if (!btn) return;
    activeTag = btn.dataset.tag;
    $$('.chip', chips).forEach((c) => c.classList.toggle('is-active', c === btn));
    renderPosts();
  });
}

async function initPosts() {
  ALL_POSTS = await loadPosts();
  renderChips();
  renderPosts();
  $('#search')?.addEventListener('input', renderPosts);
}

/* ------------------------------ GitHub 登录态 ------------------------------ */

async function initAuth() {
  if (document.body.dataset.page === 'admin') return; // admin.js 自己接管
  const loginBtn = $('#gh-login');
  const userBtn = $('#gh-user');
  const token = getToken();

  const paintUser = (user) => {
    if (!user) {
      userBtn?.classList.remove('is-on');
      if (loginBtn) loginBtn.hidden = false;
      return;
    }
    const avatar = $('#gh-avatar');
    const name = $('#gh-name');
    if (avatar) { avatar.src = user.avatar_url; avatar.alt = `@${user.login}`; }
    if (name) name.textContent = `@${user.login}`;
    userBtn?.classList.add('is-on');
    if (loginBtn) loginBtn.hidden = true;
  };

  if (token) {
    paintUser(getCachedUser());
    try {
      paintUser(await fetchUser(token));
    } catch {
      signOut();
      paintUser(null);
    }
  } else {
    paintUser(null);
  }

  loginBtn?.addEventListener('click', () => {
    if (!oauthReady() || !SITE?.oauth?.proxy) {
      // 未配置 OAuth 时，引导到后台（那里可以用 token 立即登录）
      location.href = 'admin.html#oauth-setup';
      return;
    }
    showDeviceFlow({ onSuccess: (user) => paintUser(user) });
  });

  userBtn?.addEventListener('click', () => {
    if (!confirm('退出 GitHub 授权？本地保存的 token 会被清除。')) return;
    signOut();
    paintUser(null);
  });
}

/* ------------------------------ 启动 ------------------------------ */

applyConfig();
initCanvas();
initScrollFx();
typewriter($('#typed-role'), SITE.author.roles);
if ($('#post-list')) initPosts();
initAuth();
