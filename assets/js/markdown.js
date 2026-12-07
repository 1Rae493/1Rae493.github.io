/* ==========================================================================
   markdown.js — 轻量 Markdown 渲染器（无依赖，约 6KB）
   支持：标题 / 段落 / 列表 / 引用 / 表格 / 代码块+高亮 / 行内样式 / 链接图片
   ========================================================================== */

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const escAttr = (s) => esc(s).replace(/"/g, '&quot;');

/* ------------------------------ 语法高亮 ------------------------------ */

const KEYWORDS =
  'const|let|var|function|return|if|else|for|while|do|class|new|await|async|import|from|export|default|try|catch|finally|throw|typeof|instanceof|delete|switch|case|break|continue|in|of|this|super|extends|implements|interface|type|enum|public|private|protected|readonly|static|void|null|undefined|true|false|fn|pub|mut|use|mod|struct|impl|match|where|trait|ref|move|dyn|loop|self|Self|as|defer|go|chan|func|package|range|None|True|False|def|elif|lambda|pass|raise|with|and|or|not|is|print|echo|then|fi|done|esac|local|sudo|cd|npm|pnpm|node|git';

const STRING_RE = /"(?:[^"\\\n]|\\.)*"|'(?:[^'\\\n]|\\.)*'|`(?:[^`\\]|\\.)*`/y;
const NUM_RE = /\b(?:0x[\da-fA-F]+|\d+(?:\.\d+)?)\b/y;
const KEYWORD_RE = new RegExp(`\\b(?:${KEYWORDS})\\b`, 'y');
const FUNC_RE = /[A-Za-z_$][\w$]*(?=\s*\()/y;
const HASH_COMMENT_RE = /#[^\n]*/y;
const SLASH_COMMENT_RE = /\/\/[^\n]*|\/\*[\s\S]*?\*\//y;

const HASH_LANGS = new Set(['bash', 'sh', 'shell', 'zsh', 'fish', 'py', 'python', 'yaml', 'yml',
  'toml', 'rb', 'ruby', 'ini', 'conf', 'dockerfile', 'makefile', 'nginx', 'gitignore']);
const MARKUP_LANGS = new Set(['html', 'xml', 'vue', 'svg', 'markup', 'svelte']);

function tokenize(code, defs) {
  let out = '';
  let i = 0;
  const n = code.length;
  while (i < n) {
    let best = null;
    for (const d of defs) {
      d.re.lastIndex = i;
      const m = d.re.exec(code);
      if (m && m.index === i && m[0].length > 0) {
        if (!best || m[0].length > best.m[0].length) best = { d, m };
      }
    }
    if (best) {
      out += `<span class="${best.d.cls}">${esc(best.m[0])}</span>`;
      i += best.m[0].length;
    } else {
      out += esc(code[i]);
      i += 1;
    }
  }
  return out;
}

function highlightMarkup(code) {
  return tokenize(code, [
    { re: /<!--[\s\S]*?-->/y, cls: 'tk-c' },
    { re: /<\/?[A-Za-z][\w:-]*/y, cls: 'tk-k' },
    { re: /[A-Za-z_][\w:-]*(?==)/y, cls: 'tk-f' },
    { re: STRING_RE, cls: 'tk-s' },
    { re: /\/?>/y, cls: 'tk-p' },
  ]);
}

export function highlight(code, lang) {
  const l = String(lang || '').toLowerCase();
  if (!l) return esc(code);
  if (MARKUP_LANGS.has(l)) return highlightMarkup(code);

  const defs = [];
  defs.push({ re: HASH_LANGS.has(l) ? HASH_COMMENT_RE : SLASH_COMMENT_RE, cls: 'tk-c' });
  defs.push({ re: STRING_RE, cls: 'tk-s' });
  defs.push({ re: NUM_RE, cls: 'tk-n' });
  defs.push({ re: KEYWORD_RE, cls: 'tk-k' });
  defs.push({ re: FUNC_RE, cls: 'tk-f' });
  return tokenize(code, defs);
}

/* ------------------------------ 行内解析 ------------------------------ */

function inline(text) {
  const codes = [];
  let s = String(text).replace(/`([^`\n]+)`/g, (_m, c) => {
    codes.push(`<code>${esc(c)}</code>`);
    return `\u0000${codes.length - 1}\u0000`;
  });

  s = esc(s);

  s = s.replace(/!\[([^\]]*)\]\(([^)\s]+)(?:\s+&quot;([^&]*)&quot;)?\)/g, (_m, alt, src, title) => {
    const t = title ? ` title="${title}"` : '';
    return `<img src="${src}" alt="${alt}"${t} loading="lazy" />`;
  });

  s = s.replace(/\[([^\]]+)\]\(([^)\s]+)(?:\s+&quot;([^&]*)&quot;)?\)/g, (_m, label, href, title) => {
    const t = title ? ` title="${title}"` : '';
    const ext = /^https?:\/\//i.test(href);
    const attrs = ext ? ' target="_blank" rel="noopener noreferrer"' : '';
    return `<a href="${href}"${t}${attrs}>${label}</a>`;
  });

  s = s.replace(/\*\*\*([^*\n]+)\*\*\*/g, '<strong><em>$1</em></strong>');
  s = s.replace(/\*\*([^*\n]+)\*\*/g, '<strong>$1</strong>');
  s = s.replace(/(^|[^\w*])\*([^*\n]+)\*(?![\w*])/g, '$1<em>$2</em>');
  s = s.replace(/~~([^~\n]+)~~/g, '<del>$1</del>');

  return s
    .replace(/\u0000(\d+)\u0000/g, (_m, idx) => codes[Number(idx)] || '')
    .replace(/\n/g, ' ');
}

/* ------------------------------ 块级解析 ------------------------------ */

const RE_FENCE = /^\s*```\s*([\w+#-]*)\s*$/;
const RE_HEADING = /^(#{1,6})\s+(.*?)\s*#*\s*$/;
const RE_HR = /^\s*([-*_])(\s*\1){2,}\s*$/;
const RE_QUOTE = /^\s*>\s?/;
const RE_UL = /^(\s*)[-*+]\s+(.*)$/;
const RE_OL = /^(\s*)\d+[.)]\s+(.*)$/;
const RE_TABLE_SEP = /^\s*\|?[\s:*-]*-[\s|:-]*\|?\s*$/;

function slugify(s) {
  return String(s)
    .trim()
    .toLowerCase()
    .replace(/[\s]+/g, '-')
    .replace(/[^\w\u4e00-\u9fa5-]/g, '')
    .slice(0, 60) || 'section';
}

function isSpecial(line) {
  return (
    isBlank(line) ||
    RE_FENCE.test(line) ||
    RE_HEADING.test(line) ||
    RE_HR.test(line) ||
    RE_QUOTE.test(line) ||
    RE_UL.test(line) ||
    RE_OL.test(line)
  );
}

function isBlank(line) {
  return /^\s*$/.test(line);
}

function splitRow(line) {
  return line
    .trim()
    .replace(/^\|/, '')
    .replace(/\|$/, '')
    .split('|')
    .map((c) => c.trim());
}

export function renderMarkdown(source) {
  const lines = String(source || '').replace(/\r\n?/g, '\n').replace(/\t/g, '    ').split('\n');
  const out = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];

    /* 代码块 */
    const fence = line.match(RE_FENCE);
    if (fence) {
      const lang = fence[1] || '';
      const buf = [];
      i += 1;
      while (i < lines.length && !/^\s*```\s*$/.test(lines[i])) {
        buf.push(lines[i]);
        i += 1;
      }
      i += 1; // 跳过结束围栏
      const code = buf.join('\n');
      out.push(
        `<pre data-lang="${escAttr(lang || 'text')}"><code>${highlight(code, lang)}</code></pre>`
      );
      continue;
    }

    if (isBlank(line)) { i += 1; continue; }

    /* 标题 */
    const h = line.match(RE_HEADING);
    if (h) {
      const level = h[1].length;
      out.push(`<h${level} id="${slugify(h[2])}">${inline(h[2])}</h${level}>`);
      i += 1;
      continue;
    }

    /* 分隔线 */
    if (RE_HR.test(line)) { out.push('<hr />'); i += 1; continue; }

    /* 引用 */
    if (RE_QUOTE.test(line)) {
      const buf = [];
      while (i < lines.length && RE_QUOTE.test(lines[i])) {
        buf.push(lines[i].replace(RE_QUOTE, ''));
        i += 1;
      }
      out.push(`<blockquote>${renderMarkdown(buf.join('\n'))}</blockquote>`);
      continue;
    }

    /* 表格 */
    if (line.includes('|') && RE_TABLE_SEP.test(lines[i + 1] || '')) {
      const head = splitRow(line);
      i += 2;
      const rows = [];
      while (i < lines.length && lines[i].includes('|') && !isBlank(lines[i])) {
        rows.push(splitRow(lines[i]));
        i += 1;
      }
      const th = head.map((c) => `<th>${inline(c)}</th>`).join('');
      const tb = rows
        .map((r) => `<tr>${r.map((c) => `<td>${inline(c)}</td>`).join('')}</tr>`)
        .join('');
      out.push(`<table><thead><tr>${th}</tr></thead><tbody>${tb}</tbody></table>`);
      continue;
    }

    /* 无序列表 */
    if (RE_UL.test(line)) {
      const items = [];
      while (i < lines.length && RE_UL.test(lines[i])) {
        items.push(inline(lines[i].match(RE_UL)[2]));
        i += 1;
        // 支持缩进续行
        while (i < lines.length && /^\s{2,}\S/.test(lines[i]) && !RE_UL.test(lines[i])) {
          items[items.length - 1] += ' ' + inline(lines[i].trim());
          i += 1;
        }
      }
      out.push(`<ul>${items.map((t) => `<li>${t}</li>`).join('')}</ul>`);
      continue;
    }

    /* 有序列表 */
    if (RE_OL.test(line)) {
      const items = [];
      while (i < lines.length && RE_OL.test(lines[i])) {
        items.push(inline(lines[i].match(RE_OL)[2]));
        i += 1;
      }
      out.push(`<ol>${items.map((t) => `<li>${t}</li>`).join('')}</ol>`);
      continue;
    }

    /* 段落 */
    const buf = [];
    while (i < lines.length && !isSpecial(lines[i])) {
      buf.push(lines[i].trim());
      i += 1;
    }
    if (buf.length === 0) { buf.push(lines[i].trim()); i += 1; }
    out.push(`<p>${inline(buf.join('\n'))}</p>`);
  }

  return out.join('\n');
}

/** 粗略估算阅读时长（中文按 400 字/分钟） */
export function readingTime(source) {
  const text = String(source || '')
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/[#>*`_\[\]()!-]/g, ' ');
  const cjk = (text.match(/[\u4e00-\u9fa5]/g) || []).length;
  const words = (text.match(/[A-Za-z0-9]+/g) || []).length;
  return Math.max(1, Math.round(cjk / 400 + words / 220));
}
