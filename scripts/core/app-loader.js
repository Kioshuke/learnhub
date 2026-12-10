/* ===========================================================
   app-loader.js ? Loader d?ng chung (n?t v? icon SVG) + Skeleton
   D?ng:
     showLoader('room' | 'test' | 'flashcard' | 'forum' | 'blog' | 'docs' | 'qr' | 'leaderboard' | 'default', 'Ch? t?y ch?n')
     hideLoader()
     withLoader('test', () => fetchTest())     // t? b?t/t?t quanh 1 t?c v? async
     showSkeleton('#list', 'card' | 'list', 6)  // khung x?m ch? lazy load
   ========================================================== */
(function () {
  'use strict';

  /* ---------- C?u h?nh ---------- */
  const SHOW_DELAY = 150; // t?i nhanh h?n 150ms th? kh?ng hi?n loader (tr?nh ch?p)
  const MIN_VISIBLE = 450; // ?? hi?n th? gi? t?i thi?u 450ms cho m??t

  const ICONS = {
    room:
      '<path d="M2 4h6a4 4 0 0 1 4 4v12a3 3 0 0 0-3-3H2z"/>' +
      '<path d="M22 4h-6a4 4 0 0 0-4 4v12a3 3 0 0 1 3-3h7z"/>',
    test:
      '<rect x="8" y="2" width="8" height="4" rx="1"/>' +
      '<path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2"/>' +
      '<path d="m9 14 2 2 4-4"/>',
    flashcard:
      '<rect x="3" y="7" width="14" height="14" rx="2"/>' +
      '<path d="M7 3h12a2 2 0 0 1 2 2v12"/>' +
      '<path d="M7 14h6"/>',
    forum:
      '<path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>' +
      '<path d="M8 9h8"/>' +
      '<path d="M8 13h5"/>',
    blog:
      '<path d="M4 22h16a2 2 0 0 0 2-2V4a2 2 0 0 0-2-2H8a2 2 0 0 0-2 2v16a2 2 0 0 1-2 2z"/>' +
      '<path d="M2 20V10a2 2 0 0 1 2-2h2"/>' +
      '<path d="M10 7h8"/>' +
      '<path d="M10 12h8"/>' +
      '<path d="M10 17h5"/>',
    docs:
      '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/>' +
      '<path d="M14 2v6h6"/>' +
      '<path d="M8 13h8"/>' +
      '<path d="M8 17h5"/>',
    qr:
      '<rect x="3" y="3" width="7" height="7" rx="1"/>' +
      '<rect x="14" y="3" width="7" height="7" rx="1"/>' +
      '<rect x="3" y="14" width="7" height="7" rx="1"/>' +
      '<path d="M14 14h3v3h-3z"/>' +
      '<path d="M17 17h4v4h-4z"/>' +
      '<path d="M21 14v1"/>' +
      '<path d="M14 21h1"/>',
    leaderboard:
      '<path d="M6 9H4a2 2 0 0 1-2-2V5h4"/>' +
      '<path d="M18 9h2a2 2 0 0 0 2-2V5h-4"/>' +
      '<path d="M6 5h12v6a6 6 0 0 1-12 0z"/>' +
      '<path d="M9 21h6"/>' +
      '<path d="M12 17v4"/>',
    default:
      '<path d="M22 9 12 5 2 9l10 4 10-4z"/>' +
      '<path d="M6 10.6V16c0 1.5 2.7 3 6 3s6-1.5 6-3v-5.4"/>' +
      '<path d="M22 9v6"/>'
  };

  const TEXTS = {
    room: '?ang m? Ph?ng H?c',
    test: '?ang t?i b?i test',
    flashcard: '?ang chu?n b? flashcard',
    forum: '?ang m? Di?n ??n',
    blog: '?ang m? Blog',
    docs: '?ang m? T?i li?u',
    qr: '?ang m? t?o m? QR',
    leaderboard: '?ang m? B?ng x?p h?ng',
    default: '?ang t?i'
  };

  /* ---------- CSS (t? ch?n, kh?ng ph? thu?c Tailwind) ---------- */
  const CSS = `
.al-overlay{position:fixed;inset:0;z-index:2147483647;display:flex;align-items:center;justify-content:center;
  background:rgba(15,23,42,.35);-webkit-backdrop-filter:blur(6px);backdrop-filter:blur(6px);
  opacity:0;visibility:hidden;transition:opacity .25s ease,visibility .25s ease}
.al-overlay.al-show{opacity:1;visibility:visible}
.al-card{min-width:230px;padding:28px 36px 24px;border-radius:20px;background:#fff;
  box-shadow:0 24px 60px -16px rgba(15,23,42,.4),0 2px 6px rgba(15,23,42,.06);
  display:flex;flex-direction:column;align-items:center;gap:16px;
  transform:scale(.94) translateY(8px);transition:transform .35s cubic-bezier(.2,.8,.2,1)}
.al-show .al-card{transform:none}
.al-icon{width:64px;height:64px;overflow:visible;filter:drop-shadow(0 6px 14px rgba(37,99,235,.35))}
.al-icon path,.al-icon rect{fill:none;stroke:url(#al-grad);stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round;
  stroke-dasharray:1;stroke-dashoffset:1;animation:al-draw 2.4s cubic-bezier(.65,0,.35,1) infinite}
@keyframes al-draw{0%{stroke-dashoffset:1}45%,55%{stroke-dashoffset:0}100%{stroke-dashoffset:-1}}
.al-text{font-family:inherit;font-size:15px;font-weight:500;color:#334155;letter-spacing:.1px}
.al-text::after{content:'';display:inline-block;width:1.1em;text-align:left;animation:al-dots 1.2s steps(4) infinite}
@keyframes al-dots{0%{content:''}25%{content:'.'}50%{content:'..'}75%{content:'...'}}

.sk{position:relative;overflow:hidden;background:#e2e8f0;border-radius:8px}
.sk::after{content:'';position:absolute;inset:0;transform:translateX(-100%);
  background:linear-gradient(90deg,transparent,rgba(255,255,255,.65),transparent);animation:sk-shine 1.4s infinite}
@keyframes sk-shine{to{transform:translateX(100%)}}
.sk-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(220px,1fr));gap:16px}
.sk-card{padding:14px;border-radius:14px;background:#fff;border:1px solid #e2e8f0;display:flex;flex-direction:column;gap:10px}
.sk-img{height:120px;border-radius:10px}
.sk-line{height:12px;border-radius:6px}
.sk-w80{width:80%}.sk-w60{width:60%}.sk-w40{width:40%}
.sk-list{display:flex;flex-direction:column;gap:12px}
.sk-row{display:flex;align-items:center;gap:12px;padding:12px;border-radius:12px;background:#fff;border:1px solid #e2e8f0}
.sk-avatar{width:40px;height:40px;border-radius:50%;flex:none}
.sk-col{flex:1;display:flex;flex-direction:column;gap:8px}

@media (prefers-reduced-motion:reduce){
  .al-icon path,.al-icon rect{animation:none;stroke-dashoffset:0}
  .al-card,.al-overlay{transition:none}
  .sk::after{animation:none}
}`;

  let styleInjected = false;
  let overlay = null;
  let showTimer = null;
  let hideTimer = null;
  let shownAt = 0;

  function injectStyle() {
    if (styleInjected) return;
    const style = document.createElement('style');
    style.id = 'app-loader-style';
    style.textContent = CSS;
    document.head.appendChild(style);
    styleInjected = true;
  }

  function ensureOverlay() {
    injectStyle();
    if (overlay) return;
    overlay = document.createElement('div');
    overlay.className = 'al-overlay';
    overlay.innerHTML =
      '<div class="al-card" role="status" aria-live="polite">' +
        '<svg class="al-icon" viewBox="0 0 24 24" aria-hidden="true">' +
          '<defs><linearGradient id="al-grad" x1="2" y1="2" x2="22" y2="22" gradientUnits="userSpaceOnUse">' +
            '<stop offset="0" stop-color="#60a5fa"/><stop offset="1" stop-color="#2563eb"/>' +
          '</linearGradient></defs>' +
          '<g class="al-paths"></g>' +
        '</svg>' +
        '<div class="al-text"></div>' +
      '</div>';
    document.body.appendChild(overlay);
  }

  function setContent(type, text) {
    const g = overlay.querySelector('.al-paths');
    g.innerHTML = ICONS[type] || ICONS.default;
    g.querySelectorAll('path,rect').forEach(function (el, i) {
      el.setAttribute('pathLength', '1');
      el.style.animationDelay = i * 0.15 + 's';
    });
    overlay.querySelector('.al-text').textContent = text || TEXTS[type] || TEXTS.default;
  }

  function showLoader(type, text) {
    ensureOverlay();
    clearTimeout(hideTimer);
    setContent(type || 'default', text);
    if (overlay.classList.contains('al-show')) return;
    clearTimeout(showTimer);
    showTimer = setTimeout(function () {
      overlay.classList.add('al-show');
      shownAt = Date.now();
    }, SHOW_DELAY);
  }

  function hideLoader() {
    if (!overlay) return;
    clearTimeout(showTimer);
    if (!overlay.classList.contains('al-show')) return;
    const wait = Math.max(0, MIN_VISIBLE - (Date.now() - shownAt));
    hideTimer = setTimeout(function () {
      overlay.classList.remove('al-show');
    }, wait);
  }

  async function withLoader(type, task, text) {
    showLoader(type, text);
    try {
      return await (typeof task === 'function' ? task() : task);
    } finally {
      hideLoader();
    }
  }

  function showSkeleton(container, kind, count) {
    const el = typeof container === 'string' ? document.querySelector(container) : container;
    if (!el) return;
    injectStyle();
    kind = kind || 'card';
    count = count || 6;
    const tpl =
      kind === 'list'
        ? '<div class="sk-row"><div class="sk sk-avatar"></div><div class="sk-col">' +
          '<div class="sk sk-line sk-w60"></div><div class="sk sk-line sk-w40"></div></div></div>'
        : '<div class="sk-card"><div class="sk sk-img"></div>' +
          '<div class="sk sk-line sk-w80"></div><div class="sk sk-line sk-w60"></div></div>';
    el.innerHTML =
      '<div class="' + (kind === 'list' ? 'sk-list' : 'sk-grid') + '" aria-busy="true">' +
      tpl.repeat(count) + '</div>';
  }

  window.showLoader = showLoader;
  window.hideLoader = hideLoader;
  window.withLoader = withLoader;
  window.showSkeleton = showSkeleton;
})();
