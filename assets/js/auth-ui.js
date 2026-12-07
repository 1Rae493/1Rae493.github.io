/* ==========================================================================
   auth-ui.js — GitHub 网页授权弹层（Device Flow 的可视化流程）
   ========================================================================== */

import { deviceLogin } from './github.js';

let modalEl = null;

function ensureModal() {
  if (modalEl) return modalEl;
  modalEl = document.createElement('div');
  modalEl.className = 'modal';
  modalEl.setAttribute('role', 'dialog');
  modalEl.setAttribute('aria-modal', 'true');
  modalEl.setAttribute('aria-labelledby', 'auth-title');
  modalEl.innerHTML = `
    <div class="modal__box">
      <h3 id="auth-title">使用 GitHub 授权登录</h3>
      <p id="auth-desc">正在向 GitHub 申请一次性授权码…</p>
      <div class="code-box" id="auth-code" hidden>
        <span id="auth-code-text">••••••</span>
        <button class="copy-btn" id="auth-copy" type="button">复制</button>
      </div>
      <a class="btn btn--primary" id="auth-open" href="https://github.com/login/device"
         target="_blank" rel="noopener noreferrer" hidden>打开 GitHub 输入授权码</a>
      <p id="auth-status" style="margin:16px 0 0;font-family:var(--mono);font-size:12px;color:var(--txt-mute)">
        授权完成前请不要关闭此窗口
      </p>
      <button class="btn btn--ghost btn--sm" id="auth-cancel" type="button" style="margin-top:18px">取消</button>
    </div>`;
  document.body.appendChild(modalEl);

  modalEl.addEventListener('click', (e) => {
    if (e.target === modalEl) closeModal();
  });
  return modalEl;
}

let abortController = null;

export function closeModal() {
  if (abortController) {
    abortController.abort();
    abortController = null;
  }
  if (modalEl) modalEl.classList.remove('is-open');
}

/**
 * 走一遍 Device Flow，成功后 resolve 出 user。
 * @param {{onSuccess?:(user:object)=>void, onError?:(err:Error)=>void}} cb
 */
export function showDeviceFlow({ onSuccess, onError } = {}) {
  const el = ensureModal();
  const desc = el.querySelector('#auth-desc');
  const codeBox = el.querySelector('#auth-code');
  const codeText = el.querySelector('#auth-code-text');
  const openBtn = el.querySelector('#auth-open');
  const status = el.querySelector('#auth-status');
  const copyBtn = el.querySelector('#auth-copy');
  const cancelBtn = el.querySelector('#auth-cancel');

  desc.textContent = '正在向 GitHub 申请一次性授权码…';
  codeBox.hidden = true;
  openBtn.hidden = true;
  status.textContent = '授权完成前请不要关闭此窗口';
  el.classList.add('is-open');

  abortController = new AbortController();

  cancelBtn.onclick = () => closeModal();
  copyBtn.onclick = async () => {
    try {
      await navigator.clipboard.writeText(codeText.textContent);
      copyBtn.textContent = '已复制';
      setTimeout(() => (copyBtn.textContent = '复制'), 1600);
    } catch {
      copyBtn.textContent = '手动复制';
    }
  };

  deviceLogin({
    signal: abortController.signal,
    onCode: ({ userCode, verificationUri }) => {
      desc.textContent = '在 GitHub 页面输入下面这串授权码，然后点「Authorize」：';
      codeText.textContent = userCode;
      codeBox.hidden = false;
      openBtn.href = verificationUri;
      openBtn.hidden = false;
      status.innerHTML = '<span class="spinner"></span> 等待你在 GitHub 上确认…';
      navigator.clipboard?.writeText(userCode).catch(() => {});
    },
  })
    .then(({ user }) => {
      status.textContent = `✓ 已授权为 @${user.login}`;
      setTimeout(() => {
        closeModal();
        onSuccess?.(user);
      }, 550);
    })
    .catch((err) => {
      if (err?.name === 'AbortError' || /已取消/.test(err?.message || '')) {
        closeModal();
        return;
      }
      status.textContent = `✗ ${err.message}`;
      status.style.color = '#fecaca';
      onError?.(err);
    });
}
