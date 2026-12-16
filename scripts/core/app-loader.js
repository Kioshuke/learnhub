/* ===========================================================
   app-loader.js — Loader dùng chung (nét vẽ icon SVG) + Skeleton
   Dùng:
     showLoader('room' | 'test' | 'flashcard' | 'forum' | 'blog' | 'docs' | 'qr' | 'leaderboard' | 'default', 'Chữ tùy chọn')
     hideLoader()
     withLoader('test', () => fetchTest())     // tự bật/tắt quanh 1 tác vụ async
     showSkeleton('#list', 'card' | 'list', 6)  // khung xám chờ lazy load
   ========================================================== */
(function () {
  'use strict';

  /* ---------- Cấu hình ---------- */
  const SHOW_DELAY = 150; // tải nhanh hơn 150ms thì không hiện loader (tránh chớp)
  const MIN_VISIBLE = 450; // đã hiện thì giữ tối thiểu 450ms cho mượt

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
    room: 'Đang mở Phòng Học',
    test: 'Đang tải bài test',
    flashcard: 'Đang chuẩn bị flashcard',
    forum: 'Đang mở Diễn đàn',
    blog: 'Đang mở Blog',
    docs: 'Đang mở Tài liệu',
    qr: 'Đang mở tạo mã QR',
    leaderboard: 'Đang mở Bảng xếp hạng',
    default: 'Đang tải'
  };

  const TIPS = [
    'Bạn có thể cài LearnHub như ứng dụng (PWA) để mở nhanh và tiện hơn.',
    'Trong Flashcard, nhấn Space để lật thẻ và Enter để nghe/đọc nội dung.',
    'Ôn Flashcard mỗi ngày một chút để nhớ từ vựng lâu hơn.',
    'Bật Chế độ tối ở Cài đặt → Giao diện → bật Chế độ tối để đỡ mỏi mắt.',
    'Dùng Thư viện tài liệu để tìm nhanh đề cương, bài giảng và tài liệu học.',
    'Vào Bảng xếp hạng để theo dõi tiến độ và thi đua cùng bạn bè.',
    'Dùng Phòng học ảo để tạo không gian học tập tập trung hơn.',
    'Hỏi nhanh Trợ lý ảo Hubie khi bạn cần gợi ý hoặc hỗ trợ.',
    'Dùng Tạo mã QR để chia sẻ nhanh link tài liệu hoặc bài học cho bạn bè.',
    'Vào Forum/Blog để hỏi bài, thảo luận và chia sẻ kinh nghiệm học tập.'
  ];

  /* ---------- CSS (tự chèn, không phụ thuộc Tailwind) ---------- */
  const CSS = `
.al-overlay{position:fixed;inset:0;z-index:2147483647;display:flex;align-items:center;justify-content:center;
  background:rgba(15,23,42,.35);-webkit-backdrop-filter:blur(6px);backdrop-filter:blur(6px);
  opacity:0;visibility:hidden;transition:opacity .25s ease,visibility .25s ease}
.al-overlay.al-show{opacity:1;visibility:visible}
.al-card{width:min(420px,calc(100vw - 36px));min-width:0;padding:14px 20px;border:1px solid rgba(226,232,240,.9);border-radius:20px;background:rgba(255,255,255,.96);
  box-shadow:0 20px 55px -18px rgba(15,23,42,.32),0 2px 8px rgba(15,23,42,.06);
  display:flex;flex-direction:row;align-items:center;justify-content:flex-start;gap:14px;
  transform:scale(.96) translateY(6px);transition:transform .3s cubic-bezier(.2,.8,.2,1)}
.al-show .al-card{transform:none}
.al-icon-wrap{width:64px;height:64px;flex:none;border-radius:50%;background:linear-gradient(145deg,#eff6ff,#dbeafe);
  display:grid;place-items:center;box-shadow:inset 0 0 0 1px rgba(96,165,250,.18)}
.al-icon{width:44px;height:44px;overflow:visible;filter:drop-shadow(0 2px 4px rgba(37,99,235,.16))}
.al-icon path,.al-icon rect{fill:none;stroke:url(#al-grad);stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round;
  stroke-dasharray:1;stroke-dashoffset:1;animation:al-draw 2.4s cubic-bezier(.65,0,.35,1) infinite}
@keyframes al-draw{0%{stroke-dashoffset:1}45%,55%{stroke-dashoffset:0}100%{stroke-dashoffset:-1}}
.al-text{font-family:inherit;font-size:15px;font-weight:600;line-height:1.45;color:#334155;letter-spacing:.02px;text-align:left;max-width:260px}
.al-text::after{content:'';display:inline-block;width:1.1em;text-align:left;animation:al-dots 1.2s steps(4) infinite}
@keyframes al-dots{0%{content:''}25%{content:'.'}50%{content:'..'}75%{content:'...'}}
.al-body{display:flex;flex-direction:column;align-items:flex-start;gap:6px;min-width:0;flex:1}
.al-tip{display:flex;align-items:center;gap:8px;width:100%;max-width:300px;padding:8px 10px;border:1px solid #dbeafe;border-radius:11px;background:#F0F5FF;font-size:12.5px;line-height:1.5;color:#334155}
.al-tip-symbol{position:relative;display:grid;place-items:center;flex:none;width:24px;height:26px;margin-right:2px}
.al-tip-icon{width:16px;height:16px;color:#2563eb;flex:none;filter:drop-shadow(0 0 5px rgba(37,99,235,.35))}
.al-tip-ray{position:absolute;width:2px;height:4px;border-radius:2px;background:#fbbf24;box-shadow:0 0 3px rgba(251,191,36,.35)}
.al-tip-ray.ray-top{top:0;left:11px}
.al-tip-ray.ray-top-left{top:3px;left:3px;transform:rotate(-42deg)}
.al-tip-ray.ray-top-right{top:3px;right:3px;transform:rotate(42deg)}
.al-tip-ray.ray-left{top:10px;left:0;transform:rotate(-70deg)}
.al-tip-ray.ray-right{top:10px;right:0;transform:rotate(70deg)}
.al-tip-text{color:#334155}
.al-tip-text b{color:#1e3a8a}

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
}
body.cc-reduced .al-icon path,body.cc-reduced .al-icon rect{animation:none !important;stroke-dashoffset:0 !important}
body.cc-reduced .al-card,body.cc-reduced .al-overlay{transition:none !important}
body.cc-reduced .al-text::after{animation:none !important}
body.cc-reduced .sk::after{animation:none !important}`;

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
        '<div class="al-icon-wrap">' +
          '<svg class="al-icon" viewBox="0 0 24 24" aria-hidden="true">' +
            '<defs><linearGradient id="al-grad" x1="2" y1="2" x2="22" y2="22" gradientUnits="userSpaceOnUse">' +
              '<stop offset="0" stop-color="#60a5fa"/><stop offset="1" stop-color="#2563eb"/>' +
            '</linearGradient></defs>' +
            '<g class="al-paths"></g>' +
          '</svg>' +
        '</div>' +
        '<div class="al-body">' +
          '<div class="al-text"></div>' +
          '<div class="al-tip"><span class="al-tip-symbol" aria-hidden="true"><svg class="al-tip-icon" viewBox="0 0 384 512" fill="currentColor" aria-hidden="true"><path d="M272 384c9.6-31.9 29.5-59.1 49.2-86.2c5.2-7.1 10.4-14.2 15.4-21.4c19.8-28.5 31.4-63 31.4-100.3C368 78.8 289.2 0 192 0S16 78.8 16 176c0 37.3 11.6 71.9 31.4 100.3c5 7.2 10.2 14.3 15.4 21.4c19.8 27.1 39.7 54.4 49.2 86.2h160zM192 512c44.2 0 80-35.8 80-80v-16H112v16c0 44.2 35.8 80 80 80zm0-384c-8.8 0-16 7.2-16 16c0 17.7-14.3 32-32 32c-8.8 0-16 7.2-16 16s7.2 16 16 16c35.3 0 64-28.7 64-64c0-8.8-7.2-16-16-16z"/></svg><i class="al-tip-ray ray-top"></i><i class="al-tip-ray ray-top-left"></i><i class="al-tip-ray ray-top-right"></i><i class="al-tip-ray ray-left"></i><i class="al-tip-ray ray-right"></i></span><span class="al-tip-text"><b>Mẹo:</b> <span class="al-tip-msg"></span></span></div>' +
        '</div>' +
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
    const tip = overlay.querySelector('.al-tip-msg');
    if (tip) tip.textContent = TIPS[Math.floor(Math.random() * TIPS.length)];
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
