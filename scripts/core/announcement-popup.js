/* ============================================================
   LearnHub — Popup thông báo (nhiều thông báo, dùng chung user/admin)
   Giao diện bám theo popup-thongbao-v3.html. Không thêm thư viện.
   API:
     window.showAnnouncements(items, { preview }) -> boolean
     window.closeAnnouncements()
   ============================================================ */
(function () {
  "use strict";

  if (window.__lhAnnouncementPopupReady) return;
  window.__lhAnnouncementPopupReady = true;

  var HIDE_KEY = "lhAnnHideV1";
  var overlay, titleEl, dateEl, contentEl, mediaEl, navEl, prevBtn, nextBtn, countEl, skipEl;
  var lightbox, lightboxImg, lightboxCloseBtn;
  var items = [], idx = 0, currentSignature = "", prevOverflow = "", previewMode = false;
  var openTimer = null, openEndHandler = null, closeTimer = null, closeEndHandler = null;
  var lbOpenTimer = null, lbOpenEndHandler = null, lbCloseTimer = null, lbCloseEndHandler = null;

  /* ---------- CSS: giữ nguyên thiết kế v3, chỉ scope để không ảnh hưởng trang ---------- */
  var css = [
    ".ann-overlay,.ann-overlay *{box-sizing:border-box}",
    ".ann-overlay{position:fixed;inset:0;background:rgba(15,23,42,.45);backdrop-filter:blur(4px);",
      "-webkit-backdrop-filter:blur(4px);",
      "display:none;align-items:center;justify-content:center;padding:16px;z-index:9999;",
      "font-family:'Inter',system-ui,sans-serif;color:#0f172a}",
    /* Đồng bộ toggle "Hiệu ứng kính mờ" của web chính. */
    "body.cc-glass-off .ann-overlay{backdrop-filter:none;-webkit-backdrop-filter:none}",
    ".ann-overlay.show{display:flex}",
    ".ann-modal{width:920px;max-width:100%;max-height:94vh;overflow:auto;background:#fff;border:1px solid #e2e8f0;",
      "border-radius:16px;box-shadow:0 20px 50px rgba(15,23,42,.18)}",
    /* Animation vào/ra chỉ gắn lúc mở/đóng; bật "Giảm chuyển động" là bỏ hẳn. */
    "body:not(.cc-reduced) .ann-overlay.ann-anim-in{animation:annFade .2s ease}",
    "body:not(.cc-reduced) .ann-overlay.ann-anim-in .ann-modal{animation:annUp .25s ease}",
    "body:not(.cc-reduced) .ann-overlay.ann-closing{animation:annFadeOut .18s ease forwards}",
    "body:not(.cc-reduced) .ann-overlay.ann-closing .ann-modal{animation:annDown .18s ease forwards}",
    "@keyframes annFade{from{opacity:0}to{opacity:1}}",
    "@keyframes annUp{from{opacity:0;transform:translateY(12px)}to{opacity:1;transform:none}}",
    "@keyframes annFadeOut{from{opacity:1}to{opacity:0}}",
    "@keyframes annDown{from{opacity:1;transform:none}to{opacity:0;transform:translateY(10px) scale(.98)}}",
    "body.cc-reduced .ann-overlay,body.cc-reduced .ann-modal{animation:none!important}",
    /* Lightbox ảnh: mở ngay trong trang, không sang tab mới. */
    ".ann-lightbox,.ann-lightbox *{box-sizing:border-box}",
    ".ann-lightbox{position:fixed;inset:0;display:none;align-items:center;justify-content:center;padding:24px;",
      "background:rgba(15,23,42,.82);backdrop-filter:blur(6px);-webkit-backdrop-filter:blur(6px);",
      "z-index:10000;font-family:'Inter',system-ui,sans-serif}",
    "body.cc-glass-off .ann-lightbox{backdrop-filter:none;-webkit-backdrop-filter:none}",
    ".ann-lightbox.show{display:flex}",
    ".ann-lightbox img{max-width:min(92vw,1200px);max-height:88vh;object-fit:contain;border-radius:12px;",
      "background:#fff;box-shadow:0 24px 60px rgba(0,0,0,.45);cursor:default}",
    ".ann-lightbox-close{position:absolute;top:18px;right:18px;width:40px;height:40px;border:none;border-radius:10px;",
      "background:rgba(255,255,255,.16);color:#fff;font-size:17px;cursor:pointer;transition:.15s}",
    ".ann-lightbox-close:hover{background:rgba(255,255,255,.28)}",
    "body:not(.cc-reduced) .ann-lightbox.ann-anim-in{animation:annFade .2s ease}",
    "body:not(.cc-reduced) .ann-lightbox.ann-anim-in img{animation:annZoom .22s ease}",
    "body:not(.cc-reduced) .ann-lightbox.ann-closing{animation:annFadeOut .18s ease forwards}",
    "@keyframes annZoom{from{opacity:0;transform:scale(.94)}to{opacity:1;transform:none}}",
    "body.cc-reduced .ann-lightbox,body.cc-reduced .ann-lightbox img{animation:none!important}",
    ".ann-head{display:flex;align-items:center;justify-content:space-between;padding:16px 20px;border-bottom:1px solid #e2e8f0}",
    ".ann-tag{display:inline-flex;align-items:center;gap:8px;font-size:13px;font-weight:700;color:#2563eb;",
      "background:#eff6ff;padding:6px 12px;border-radius:999px}",
    ".ann-close{width:34px;height:34px;border:none;background:transparent;border-radius:8px;color:#64748b;cursor:pointer;font-size:16px}",
    ".ann-close:hover{background:#f1f5f9;color:#0f172a}",
    ".ann-body{display:grid;grid-template-columns:1fr 360px;gap:28px;padding:24px 20px}",
    ".ann-text{display:flex;flex-direction:column;height:360px;min-width:0}",
    ".ann-text h2{font-size:22px;font-weight:800;line-height:1.3;margin:0 0 8px;flex-shrink:0}",
    ".ann-meta{font-size:12.5px;color:#64748b;margin-bottom:14px;display:flex;gap:6px;align-items:center;flex-shrink:0}",
    ".ann-content{flex:1;min-height:0;overflow-y:auto;font-size:14.5px;line-height:1.7;color:#334155;",
      "white-space:pre-line;word-break:break-word;padding-right:8px}",
    ".ann-content::-webkit-scrollbar{width:6px}",
    ".ann-content::-webkit-scrollbar-thumb{background:#cbd5e1;border-radius:999px}",
    ".ann-media{width:360px;height:360px}",
    ".ann-media img{width:100%;height:100%;object-fit:cover;border-radius:12px;border:1px solid #e2e8f0;display:block;cursor:zoom-in}",
    ".ann-noimg{width:100%;height:100%;border:1.5px dashed #cbd5e1;border-radius:12px;background:#f8fafc;",
      "display:flex;flex-direction:column;align-items:center;justify-content:center;gap:10px;color:#94a3b8}",
    ".ann-noimg i{font-size:44px}",
    ".ann-noimg span{font-size:13.5px;font-weight:600}",
    ".ann-foot{display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;",
      "padding:14px 20px;border-top:1px solid #e2e8f0;background:#f8fafc;border-radius:0 0 16px 16px}",
    ".ann-nav{display:flex;align-items:center;gap:8px;font-size:13px;color:#64748b;font-weight:600}",
    ".ann-nav button{width:32px;height:32px;border:1px solid #e2e8f0;background:#fff;border-radius:8px;cursor:pointer;color:#0f172a}",
    ".ann-nav button:hover:not(:disabled){border-color:#2563eb;color:#2563eb}",
    ".ann-nav button:disabled{opacity:.4;cursor:default}",
    ".ann-skip{display:flex;align-items:center;gap:6px;font-size:13px;color:#64748b;cursor:pointer;user-select:none}",
    ".ann-ok{padding:10px 24px;border:none;border-radius:10px;background:#2563eb;color:#fff;",
      "font:700 14px 'Inter',system-ui,sans-serif;cursor:pointer;transition:.15s}",
    ".ann-ok:hover{background:#1d4ed8}",
    "@media(max-width:760px){",
      ".ann-body{grid-template-columns:1fr;gap:16px}",
      ".ann-media{order:-1;width:min(100%,300px);height:auto;aspect-ratio:1/1;margin:0 auto}",
      ".ann-media img{aspect-ratio:1/1;height:auto}",
      ".ann-text{height:auto}",
      ".ann-content{max-height:220px}",
      ".ann-foot{justify-content:center}",
      "}",
    "@media(prefers-reduced-motion:reduce){.ann-overlay,.ann-modal,.ann-lightbox,.ann-lightbox img{animation:none!important}}"
  ].join("\n");

  var style = document.createElement("style");
  style.id = "lhAnnouncementPopupStyle";
  style.textContent = css;
  document.head.appendChild(style);

  /* ---------- HTML: đúng cấu trúc v3, bỏ demo-bar ---------- */
  var root = document.createElement("div");
  root.className = "ann-overlay";
  root.id = "annOverlay";
  root.innerHTML =
    '<div class="ann-modal" role="dialog" aria-modal="true" aria-label="Thông báo LearnHub">' +
      '<div class="ann-head">' +
        '<span class="ann-tag"><i class="fa-solid fa-bullhorn"></i> Thông báo</span>' +
        '<button type="button" class="ann-close" id="annClose" aria-label="Đóng"><i class="fa-solid fa-xmark"></i></button>' +
      '</div>' +
      '<div class="ann-body">' +
        '<div class="ann-text">' +
          '<h2 id="annTitle"></h2>' +
          '<div class="ann-meta"><i class="fa-regular fa-clock"></i><span id="annDate"></span></div>' +
          '<div class="ann-content" id="annContent"></div>' +
        '</div>' +
        '<div class="ann-media" id="annMedia"></div>' +
      '</div>' +
      '<div class="ann-foot">' +
        '<div class="ann-nav" id="annNav">' +
          '<button type="button" id="annPrev" aria-label="Trước"><i class="fa-solid fa-chevron-left"></i></button>' +
          '<span id="annCount"></span>' +
          '<button type="button" id="annNext" aria-label="Sau"><i class="fa-solid fa-chevron-right"></i></button>' +
        '</div>' +
        '<label class="ann-skip"><input type="checkbox" id="annSkip"> Không hiển thị hôm nay</label>' +
        '<button type="button" class="ann-ok" id="annOk">Đã hiểu</button>' +
      '</div>' +
    '</div>';
  document.body.appendChild(root);

  /* Lightbox ảnh — overlay riêng, nằm trên popup thông báo */
  lightbox = document.createElement("div");
  lightbox.className = "ann-lightbox";
  lightbox.id = "annLightbox";
  lightbox.innerHTML =
    '<button type="button" class="ann-lightbox-close" id="annLightboxClose" aria-label="Đóng ảnh"><i class="fa-solid fa-xmark"></i></button>' +
    '<img id="annLightboxImg" alt="Ảnh thông báo phóng to">';
  document.body.appendChild(lightbox);

  function $(id) { return document.getElementById(id); }
  overlay = $("annOverlay");
  titleEl = $("annTitle"); dateEl = $("annDate"); contentEl = $("annContent"); mediaEl = $("annMedia");
  navEl = $("annNav"); prevBtn = $("annPrev"); nextBtn = $("annNext"); countEl = $("annCount"); skipEl = $("annSkip");
  lightboxImg = $("annLightboxImg"); lightboxCloseBtn = $("annLightboxClose");

  /* ---------- utils ---------- */
  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }

  function isHttpUrl(s) { return /^https?:\/\//i.test(String(s || "").trim()); }

  function formatDate(v) {
    if (!v) return "";
    var d = new Date(v);
    if (isNaN(d.getTime())) return "";
    var p = function (n) { return String(n).padStart(2, "0"); };
    return p(d.getDate()) + "/" + p(d.getMonth() + 1) + "/" + d.getFullYear() + " • " + p(d.getHours()) + ":" + p(d.getMinutes());
  }

  /* Chỉ cho b, strong, i, em, br, a(http/https). Mọi tag khác bị bỏ tag, giữ text. */
  function sanitizeRich(raw) {
    var src = String(raw == null ? "" : raw);
    var parsed = new DOMParser().parseFromString('<div id="lhAnnRichRoot">' + src + "</div>", "text/html");
    var from = parsed.getElementById("lhAnnRichRoot");
    var out = document.createElement("div");
    (function walk(node, target) {
      Array.prototype.forEach.call(node.childNodes || [], function (child) {
        if (child.nodeType === 3) { target.appendChild(document.createTextNode(child.nodeValue)); return; }
        if (child.nodeType !== 1) return;
        var tag = child.tagName.toLowerCase();
        if (tag === "br") { target.appendChild(document.createElement("br")); return; }
        if (tag === "b" || tag === "strong" || tag === "i" || tag === "em") {
          var el = document.createElement(tag); walk(child, el); target.appendChild(el); return;
        }
        if (tag === "a") {
          var href = String(child.getAttribute("href") || "");
          if (isHttpUrl(href)) {
            var a = document.createElement("a");
            a.setAttribute("href", href);
            a.setAttribute("target", "_blank");
            a.setAttribute("rel", "noopener noreferrer");
            walk(child, a); target.appendChild(a); return;
          }
        }
        walk(child, target);
      });
    })(from, out);
    return out.innerHTML;
  }

  function normalizeItems(input) {
    if (!Array.isArray(input)) return [];
    return input.filter(Boolean).map(function (raw, i) {
      var image = String(raw.imageUrl || raw.image || "").trim();
      return {
        id: String(raw.id || ("auto-" + i)),
        title: String(raw.title || ""),
        message: String(raw.message || raw.content || ""),
        imageUrl: isHttpUrl(image) ? image : "",
        active: raw.active !== false,
        createdAt: raw.createdAt || raw.created_at || null,
        updatedAt: raw.updatedAt || raw.updated_at || null
      };
    });
  }

  function signatureOf(list) {
    return list.map(function (a) { return a.id + ":" + (a.updatedAt || ""); }).join("|");
  }

  function hiddenToday(sig) {
    try {
      var raw = localStorage.getItem(HIDE_KEY);
      if (!raw) return false;
      var saved = JSON.parse(raw);
      return saved && saved.date === new Date().toDateString() && saved.signature === sig;
    } catch (e) { return false; }
  }

  /* ---------- render / nav ---------- */
  function render() {
    var a = items[idx];
    if (!a) return;
    titleEl.textContent = a.title || "";
    dateEl.textContent = formatDate(a.createdAt || a.updatedAt);
    contentEl.innerHTML = sanitizeRich(a.message);
    contentEl.scrollTop = 0;

    if (a.imageUrl) {
      mediaEl.innerHTML = '<img src="' + esc(a.imageUrl) + '" alt="Hình ảnh thông báo">';
      var img = mediaEl.querySelector("img");
      if (img) img.addEventListener("click", function () { openLightbox(a.imageUrl); });
    } else {
      mediaEl.innerHTML = '<div class="ann-noimg"><i class="fa-regular fa-image"></i><span>Bài đăng này không có ảnh</span></div>';
    }

    navEl.style.display = items.length > 1 ? "flex" : "none";
    countEl.textContent = (idx + 1) + " / " + items.length;
    prevBtn.disabled = idx === 0;
    nextBtn.disabled = idx === items.length - 1;
  }

  function go(delta) {
    if (!items.length) return;
    idx = Math.min(Math.max(idx + delta, 0), items.length - 1);
    render();
  }

  function annReduced() {
    return document.body.classList.contains("cc-reduced") ||
      (window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  }

  /* ---------- Lightbox ảnh ---------- */
  function clearLbOpenAnim() {
    if (lbOpenTimer) { clearTimeout(lbOpenTimer); lbOpenTimer = null; }
    if (lbOpenEndHandler) { lightbox.removeEventListener("animationend", lbOpenEndHandler); lbOpenEndHandler = null; }
    lightbox.classList.remove("ann-anim-in");
  }

  function beginLbOpenAnim() {
    if (annReduced()) return;
    lightbox.classList.add("ann-anim-in");
    lbOpenEndHandler = function (e) { if (e.target === lightbox) clearLbOpenAnim(); };
    lightbox.addEventListener("animationend", lbOpenEndHandler);
    lbOpenTimer = setTimeout(clearLbOpenAnim, 300);
  }

  function finishLbClose() {
    if (lbCloseTimer) { clearTimeout(lbCloseTimer); lbCloseTimer = null; }
    if (lbCloseEndHandler) { lightbox.removeEventListener("animationend", lbCloseEndHandler); lbCloseEndHandler = null; }
    clearLbOpenAnim();
    lightbox.classList.remove("show", "ann-closing");
    lightboxImg.removeAttribute("src");
  }

  function closeLightbox(immediate) {
    if (!lightbox.classList.contains("show") || lightbox.classList.contains("ann-closing")) return;
    if (immediate || annReduced()) { finishLbClose(); return; }
    lightbox.classList.add("ann-closing");
    lbCloseEndHandler = function (e) { if (e.target === lightbox) finishLbClose(); };
    lightbox.addEventListener("animationend", lbCloseEndHandler);
    lbCloseTimer = setTimeout(finishLbClose, 240);
  }

  function openLightbox(url) {
    if (!isHttpUrl(url)) return;
    if (lightbox.classList.contains("ann-closing")) finishLbClose();
    lightboxImg.src = url;
    lightboxImg.alt = "Ảnh thông báo phóng to";
    lightbox.classList.remove("ann-closing");
    lightbox.classList.add("show");
    beginLbOpenAnim();
  }

  function clearOpenAnim() {
    if (openTimer) { clearTimeout(openTimer); openTimer = null; }
    if (openEndHandler) { overlay.removeEventListener("animationend", openEndHandler); openEndHandler = null; }
    overlay.classList.remove("ann-anim-in");
  }

  function beginOpenAnim() {
    if (annReduced()) return;
    overlay.classList.add("ann-anim-in");
    openEndHandler = function (e) { if (e.target === overlay) clearOpenAnim(); };
    overlay.addEventListener("animationend", openEndHandler);
    openTimer = setTimeout(clearOpenAnim, 320); // fallback nếu animationend không bắn
  }

  function finishClose() {
    if (closeTimer) { clearTimeout(closeTimer); closeTimer = null; }
    if (closeEndHandler) { overlay.removeEventListener("animationend", closeEndHandler); closeEndHandler = null; }
    closeLightbox(true);
    clearOpenAnim();
    overlay.classList.remove("show", "ann-closing");
    document.body.style.overflow = prevOverflow || "";
    if (skipEl.checked && !previewMode && currentSignature) {
      try {
        localStorage.setItem(HIDE_KEY, JSON.stringify({
          date: new Date().toDateString(),
          signature: currentSignature
        }));
      } catch (e) {}
    }
    skipEl.checked = false;
    previewMode = false;
  }

  function closeAnnouncements() {
    if (!overlay.classList.contains("show") || overlay.classList.contains("ann-closing")) return;
    if (annReduced()) { finishClose(); return; } // toggle "Giảm chuyển động" -> đóng ngay
    overlay.classList.add("ann-closing");
    closeEndHandler = function (e) { if (e.target === overlay) finishClose(); };
    overlay.addEventListener("animationend", closeEndHandler);
    closeTimer = setTimeout(finishClose, 260); // fallback
  }

  /* items: mảng thông báo (đã lưu hoặc đang nhập ở admin). */
  function showAnnouncements(list, opts) {
    var active = normalizeItems(list).filter(function (a) { return a.active; });
    active.sort(function (a, b) {
      return new Date(b.createdAt || b.updatedAt || 0).getTime() - new Date(a.createdAt || a.updatedAt || 0).getTime();
    });
    if (!active.length) return false;

    // Dọn flag "tần suất hiển thị" của bản cũ (không còn dùng).
    try {
      localStorage.removeItem("learnhub_welcome_popup_seen");
      localStorage.removeItem("learnhub_welcome_popup_daily");
    } catch (e) {}

    var sig = signatureOf(active);
    if (!(opts && opts.preview) && hiddenToday(sig)) return false;
    if (overlay.classList.contains("ann-closing")) finishClose();
    if (overlay.classList.contains("show")) return true;

    items = active;
    idx = 0;
    currentSignature = sig;
    previewMode = Boolean(opts && opts.preview);
    skipEl.checked = false;
    render();
    prevOverflow = document.body.style.overflow || "";
    document.body.style.overflow = "hidden";
    overlay.classList.add("show");
    beginOpenAnim();
    return true;
  }

  $("annClose").addEventListener("click", closeAnnouncements);
  $("annOk").addEventListener("click", closeAnnouncements);
  prevBtn.addEventListener("click", function () { go(-1); });
  nextBtn.addEventListener("click", function () { go(1); });
  overlay.addEventListener("click", function (e) { if (e.target === overlay) closeAnnouncements(); });
  lightboxCloseBtn.addEventListener("click", function () { closeLightbox(); });
  lightbox.addEventListener("click", function (e) { if (e.target === lightbox) closeLightbox(); });
  document.addEventListener("keydown", function (e) {
    // Lightbox đang mở: Esc đóng ảnh, mũi tên không điều khiển thông báo bên dưới.
    if (lightbox.classList.contains("show")) {
      if (e.key === "Escape") closeLightbox();
      return;
    }
    if (!overlay.classList.contains("show") || overlay.classList.contains("ann-closing")) return;
    if (e.key === "Escape") { closeAnnouncements(); return; }
    if (e.key === "ArrowLeft") { go(-1); return; }
    if (e.key === "ArrowRight") { go(1); }
  });

  window.showAnnouncements = showAnnouncements;
  window.closeAnnouncements = closeAnnouncements;
})();
