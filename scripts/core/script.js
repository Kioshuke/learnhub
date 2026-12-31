// Tránh trình duyệt tự khôi phục vị trí cuộn khi reload (gây nhích xuống).
try {
  if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
  window.addEventListener('load', function () {
    if (!location.hash) window.scrollTo(0, 0);
  }, { once: true });
} catch (e) {}

// --- Performance optimized script.js ---
// (mọi logic realtime dùng window.supabaseClient)

// Cache DOM elements
let currentTab = "home";

function loadQuiz(btn, link){

  // ❌ xoá active cũ
  document.querySelectorAll(".card").forEach(c=>{
    c.classList.remove("active-card");
  });

  // ✅ set card đang bấm
  const card = btn.closest(".card");
  if(card){
    card.classList.add("active-card");
  }

  document.getElementById("quiz").innerHTML =
  `
  <div class="quiz-box" style="position:relative;">

    <div class="quiz-header" style="position:relative; z-index:6000;">
      <button class="quiz-btn close-btn" onclick="closeQuiz();" style="pointer-events: all !important;">Đóng bài</button>
    </div>

    <div class="loader" id="loader" style="display:none;"></div>

    <iframe id="quizFrame" src="${link}" style="width:100%;height:100vh;border:none;"></iframe>

  </div>
  `;
setTimeout(() => {
  const quizEl = document.getElementById("quiz");
  if(quizEl){
    quizEl.scrollIntoView({
      behavior: "smooth",
      block: "start"
    });
  }
}, 50);
  let iframe = document.getElementById("quizFrame");
  let loader = document.getElementById("loader");
  window.__quizLoadOk = false;

  iframe.onload = function(){
  window.__quizLoadOk = true;
  if(loader) loader.style.display="none";

  // 🆕 [LearnHub Test - Giai đoạn 1] Gửi user sang iframe vừa load (nếu đã đăng nhập)
  // Hàm này được định nghĩa trong index.html, tự kiểm tra null nếu chưa có user.
  if(typeof window.sendUserToQuizFrame === "function"){
    window.sendUserToQuizFrame();
  }

  // 🔥 SCROLL SAU KHI LOAD XONG
  document.getElementById("quiz").scrollIntoView({
    behavior: "smooth",
    block: "start"
  });

  // hiệu ứng glow
  iframe.style.boxShadow = "0 0 25px rgba(26,115,232,0.6)";
  setTimeout(()=>{
    iframe.style.boxShadow = "none";
  },1000);

  clearTimeout(window.__quizLoadTimer);
}
  // 🕐 Watchdog: nếu iframe bài test không tải được trong 20s thì thông báo user
  window.__quizLoadTimer = setTimeout(() => {
    const fr = document.getElementById("quizFrame");
    if (fr && !window.__quizLoadOk) {
      if (window.logAppError) {
        window.logAppError({
          source: "quiz",
          category: "feature",
          level: "error",
          code: "QUIZ_FRAME_LOAD_TIMEOUT",
          message: "Iframe bài test không tải được trong 20s (trang test không hiển thị).",
          detail: { link: String(link || "").slice(0, 200) }
        });
      }
      const loader = document.getElementById("loader");
      if(loader){
        loader.innerHTML = '<div style="text-align:center;padding:30px 16px"><div style="font-size:36px;margin-bottom:12px">&#9888;&#65039;</div><div style="font-size:15px;font-weight:700;color:#1e293b;margin-bottom:6px">Không thể tải bài test</div><div style="font-size:13px;color:#64748b;margin-bottom:16px;line-height:1.5">Trang bài test không phản hồi. Vui lòng thử lại.</div><button onclick="closeQuiz()" style="padding:10px 24px;border:none;border-radius:10px;background:#4f46e5;color:#fff;font-size:13px;font-weight:600;cursor:pointer">Đóng</button></div>';
        loader.style.display = "flex";
      }
    }
  }, 20000);
}

function closeQuiz(){

  document.getElementById("quiz").innerHTML = "";

  document.querySelectorAll(".card").forEach(c=>{
    c.classList.remove("active-card");
  });

  setTimeout(()=>{
    window.scrollTo({
      top: 0,
      behavior: "smooth"
    });
  }, 100); // delay nhẹ cho mượt
}
const allTabs = ["home", "flash", "forum", "blog", "tai-lieu", "phong-hoc"];
const iframeTabIds = {"flash":"flashHubFrame","forum":"forumFrame","blog":"blogFrame","tai-lieu":"taiLieuFrame","phong-hoc":"phongHocFrame"};
const navMap = {'home':'/index.html','flash':'pages/flashcard/hub.html','forum':'pages/blog/forum.html','blog':'pages/blog/blog.html','tai-lieu':'pages/features/hubfile.html','phong-hoc':'pages/features/phong-hoc.html'};
const reverseNavMap = {'/index.html':'home','pages/flashcard/hub.html':'flash','pages/blog/forum.html':'forum','pages/blog/blog.html':'blog','pages/features/hubfile.html':'tai-lieu','pages/features/phong-hoc.html':'phong-hoc'};

/* ==== Iframe tự giãn theo chiều cao nội dung (Blog, Forum, Tài liệu) ====
   Các trang con (element/blog.html, bai-viet.html, forum.html, hubfile.html) đo chiều cao
   nội dung rồi gửi {type:"IFRAME_HEIGHT", height}. Trang chính set lại height cho iframe để
   thanh cuộn nằm ở TRANG CHÍNH thay vì cuộn lồng bên trong iframe.
   Vì iframe cao bằng cả nội dung nên 100vh/position:fixed bên trong bị "cao theo cả trang";
   trang chính gửi {type:"FRAME_VIEW", top, vh} để phía con đặt modal đúng vùng đang nhìn thấy. */
const autoHeightFrameIds = ["blogFrame", "forumFrame", "taiLieuFrame"];

function findFrameBySource(src){
  const ids = Object.values(iframeTabIds).concat(["chatbotFrame", "quizFrame"]);
  for(let i = 0; i < ids.length; i++){
    const f = document.getElementById(ids[i]);
    if(f && f.contentWindow === src) return f;
  }
  return null;
}

function requestFrameHeight(frameId){
  const f = document.getElementById(frameId);
  if(!f || !f.contentWindow) return;
  try { f.contentWindow.postMessage({ type:"REQUEST_HEIGHT" }, "*"); } catch(e){}
}
window.requestFrameHeight = requestFrameHeight;

function syncAutoHeightOnShow(frameId){
  requestFrameHeight(frameId);
  setTimeout(function(){ requestFrameHeight(frameId); }, 150);
  setTimeout(function(){ requestFrameHeight(frameId); }, 520);
}

/* Gửi cho iframe biết nó đang nằm ở đâu / vùng nhìn thấy của trang chính cao bao nhiêu,
   để phía con đặt modal (position:fixed) đúng chỗ khi iframe bị kéo cao bằng cả nội dung. */
function sendFrameView(frame){
  if(!frame || !frame.contentWindow) return;
  const r = frame.getBoundingClientRect();
  // Chiều cao header đang GHIM (tab home/forum/blog/tài liệu) — header z-index 1000 đè lên
  // iframe nên modal bên trong phải chừa đúng khoảng này, nếu không sẽ bị header che mất đỉnh.
  let menuH = 0;
  if(document.body.classList.contains("sticky-header")){
    const v = parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--lh-menu-h"));
    if(Number.isFinite(v) && v > 0) menuH = Math.round(v);
  }
  try {
    frame.contentWindow.postMessage({
      type: "FRAME_VIEW",
      top: Math.round(r.top),
      vh: window.innerHeight,
      menuH: menuH
    }, "*");
  } catch(e){}
}

let __frameViewRaf = null;
function broadcastFrameView(){
  if(__frameViewRaf) return;
  __frameViewRaf = requestAnimationFrame(function(){
    __frameViewRaf = null;
    autoHeightFrameIds.forEach(function(id){
      const f = document.getElementById(id);
      if(f && f.offsetParent !== null) sendFrameView(f); // chỉ iframe đang hiển thị
    });
  });
}
window.broadcastFrameView = broadcastFrameView;

// Giữ iframe tối thiểu 1 màn hình khi cửa sổ đổi kích thước.
function reapplyFrameHeightMin(){
  autoHeightFrameIds.forEach(function(id){
    const f = document.getElementById(id);
    if(!f || f.offsetParent === null) return;
    const ch = parseFloat(f.dataset.contentH);
    if(!Number.isFinite(ch)) return;
    f.style.height = Math.max(ch, window.innerHeight) + "px";
  });
}

window.addEventListener("scroll", broadcastFrameView, { passive:true });
window.addEventListener("resize", function(){ reapplyFrameHeightMin(); broadcastFrameView(); }, { passive:true });

/* ==== Lượt xem blog: gom lại rồi gửi KÈM nhịp heartbeat "online" ====
   - Iframe blog gửi {type:"BLOG_VIEW", id} khi có người mở một bài viết.
   - Đang đăng nhập: hàng đợi được gửi CHUNG với heartbeat (users_heartbeat_views)
     nên KHÔNG tốn thêm request nào.
   - Khách (không có heartbeat) hoặc heartbeat tạm dừng: watchdog tự gửi gộp sau 7s.
   - Rời trang: gửi nốt bằng fetch keepalive để không mất lượt xem. */
let __pendingBlogViews = [];
let __viewWatchdog = null;

function armViewWatchdog(){
  if(__viewWatchdog) return;
  __viewWatchdog = setTimeout(function(){
    __viewWatchdog = null;
    flushPendingBlogViews();
  }, 7000);
}

function clearViewWatchdog(){
  if(__viewWatchdog){ clearTimeout(__viewWatchdog); __viewWatchdog = null; }
}

function queueBlogView(id){
  if(!id) return;
  if(__pendingBlogViews.length >= 200) __pendingBlogViews.shift(); // chặn phình vô hạn
  __pendingBlogViews.push(id);
  armViewWatchdog();
}

// Trang chính (index.html) lấy hàng đợi để gửi kèm heartbeat.
window.takePendingBlogViews = function(){
  clearViewWatchdog();
  const ids = __pendingBlogViews;
  __pendingBlogViews = [];
  return ids;
};

// Trả lại lượt xem khi gửi kèm thất bại -> watchdog gửi riêng ở nhịp sau.
window.pushPendingBlogViews = function(ids){
  if(!ids || !ids.length) return;
  __pendingBlogViews = ids.concat(__pendingBlogViews);
  armViewWatchdog();
};

async function flushPendingBlogViews(){
  clearViewWatchdog();
  const ids = window.takePendingBlogViews();
  if(!ids.length) return;
  if(!window.supabaseClient){ window.pushPendingBlogViews(ids); return; }
  try {
    const { error } = await window.supabaseClient.rpc("blog_increment_views_many", { p_ids: ids });
    if(error) throw error;
  } catch(e){
    // Chưa có RPC gộp -> quay lại gọi từng bài (luôn hoạt động).
    ids.forEach(function(id){
      try { window.supabaseClient.rpc("blog_increment_views", { p_id: id }).then(function(){}, function(){}); } catch(_e){}
    });
  }
}
window.flushPendingBlogViews = flushPendingBlogViews;

window.addEventListener("pagehide", function(){
  const ids = __pendingBlogViews;
  if(!ids || !ids.length) return;
  __pendingBlogViews = [];
  clearViewWatchdog();
  try {
    const c = window.supabaseClient;
    const url = c && c.supabaseUrl;
    const key = c && c.supabaseKey;
    if(!url || !key) return;
    fetch(url + "/rest/v1/rpc/blog_increment_views_many", {
      method: "POST",
      keepalive: true,
      headers: { "apikey": key, "Authorization": "Bearer " + key, "Content-Type": "application/json" },
      body: JSON.stringify({ p_ids: ids })
    }).catch(function(){});
  } catch(e){}
});

window.addEventListener("message", function(ev){
  const d = ev.data;
  if(!d || !d.type) return;

  // Iframe blog: có người vừa mở một bài viết -> gom lượt xem lại.
  if(d.type === "BLOG_VIEW"){
    const bf = findFrameBySource(ev.source);
    if(bf && bf.id === "blogFrame") queueBlogView(d.id);
    return;
  }

  // Bài viết blog: link nội bộ -> chuyển tab/trang ngay trong web chính (không mở tab mới).
  if(d.type === "OPEN_MAIN_LINK"){
    if(ev.origin !== location.origin) return;
    const bf = findFrameBySource(ev.source);
    if(!bf || bf.id !== "blogFrame") return;
    if(d.page === "profile"){ window.location.href = "/pages/user/profile.html"; return; }
    const openTab = String(d.tab || "");
    if(["phong-hoc","flash","forum","blog","tai-lieu"].indexOf(openTab) === -1) return;
    if(window.__lhGuest && openTab !== "blog"){
      window.location.href = "/pages/auth/login.html?redirect=" +
        encodeURIComponent(window.location.origin + "/index.html?open=" + encodeURIComponent(openTab));
      return;
    }
    if(typeof show === "function") show(openTab);
    return;
  }

  // Phía con xin thông tin vùng nhìn thấy (khi mở modal).
  if(d.type === "REQUEST_FRAME_VIEW"){
    const reqFrame = findFrameBySource(ev.source);
    if(reqFrame) sendFrameView(reqFrame);
    return;
  }

  // Trang con (element/hubfile.html) yêu cầu mở popup review tài liệu Ở TRANG CHÍNH.
  if(d.type === "OPEN_DOC_REVIEW"){
    openDocReview(d.doc, ev.source);
    return;
  }

  // Trang con báo đóng (vd: user bấm Esc khi focus còn trong iframe) -> đóng popup ở đây.
  if(d.type === "CLOSE_DOC_REVIEW"){
    closeDocReview();
    return;
  }

  if(d.type !== "IFRAME_HEIGHT" && d.type !== "IFRAME_SCROLL_TOP") return;
  const frame = findFrameBySource(ev.source);
  if(!frame || autoHeightFrameIds.indexOf(frame.id) === -1) return;
  if(frame.offsetParent === null) return; // tab đang ẩn -> số đo không đáng tin, bỏ qua

  if(d.type === "IFRAME_SCROLL_TOP"){
    const wrap = frame.parentElement || frame;
    try { wrap.scrollIntoView({ behavior:"auto", block:"start" }); } catch(e){}
    return;
  }

  const h = Math.ceil(Number(d.height));
  if(!Number.isFinite(h) || h < 80) return;
  frame.dataset.contentH = String(h);
  // Ít nhất bằng 1 màn hình -> modal (position:fixed) bên trong luôn đủ chỗ hiển thị.
  const target = Math.max(h, window.innerHeight);
  const cur = parseInt(frame.style.height, 10);
  if(Number.isFinite(cur) && Math.abs(cur - target) < 2) return;
  frame.style.height = target + "px";
});

autoHeightFrameIds.forEach(function(id){
  const f = document.getElementById(id);
  if(!f) return;
  f.addEventListener("load", function(){
    setTimeout(function(){ requestFrameHeight(id); }, 120);
    setTimeout(function(){ requestFrameHeight(id); }, 600);
  });
});

/* ============================================================================
   POPUP REVIEW TÀI LIỆU — RENDER Ở TRANG CHÍNH (top-level document)
   ----------------------------------------------------------------------------
   VÌ SAO KHÔNG render trong iframe:
     Iframe tab "Tài liệu" (taiLieuFrame) được trang chính nới cao = TOÀN BỘ nội dung
     (mục đích để thanh cuộn nằm ở trang chính). Bên trong một iframe cao hơn viewport,
     `position:fixed` neo theo KHUNG IFRAME chứ không phải màn hình thật -> popup bị
     trôi theo khi người dùng cuộn, dễ bị header ghim / đối tượng khác đè lên, và
     `--lh-frame-top` chỉ bù lại được khoảng nửa nhịp khung hình nên hay bị lệch.

   CÁCH SỬA:
     Trang con (element/hubfile.html) gửi {type:"OPEN_DOC_REVIEW", doc:{...}} lên đây.
     Popup được dựng ở document gốc:
       - `position:fixed` neo đúng viewport thật -> không bao giờ trôi theo cuộn
       - `z-index: 99999` -> nằm TRÊN mọi đối tượng (header ghim, chat bubble, toast...)
     Nếu user mở trực tiếp element/hubfile.html (không qua iframe) thì trang con tự
     dùng modal cục bộ, không gửi message nào lên.
   ============================================================================ */
(function () {
  var STYLE_ID = "lh-doc-review-style";
  var overlay = null;
  var srcWin = null;          // window của iframe gửi yêu cầu (để báo đóng lại)
  var lastFocus = null;

  function fmtDate(v) {
    if (!v) return "—";
    var m = String(v).match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (m) return m[3] + "/" + m[2] + "/" + m[1];
    var d = new Date(v);
    if (isNaN(d.getTime())) return v;
    return ("0" + d.getDate()).slice(-2) + "/" + ("0" + (d.getMonth() + 1)).slice(-2) + "/" + d.getFullYear();
  }

  function ensureStyle() {
    if (document.getElementById(STYLE_ID)) return;
    var css = [
      "#lhDocReview{position:fixed;inset:0;z-index:99999;display:none;align-items:center;justify-content:center;",
      "padding:24px;background:rgba(10,15,25,.55);",
      "backdrop-filter:blur(6px);-webkit-backdrop-filter:blur(6px);}",
      "#lhDocReview.show{display:flex;}",
      "#lhDocReview .dr-modal{position:relative;width:100%;max-width:1280px;",
      "max-height:calc(100vh - 48px);display:flex;flex-direction:column;",
      "background:rgba(255,255,255,.94);border-radius:22px;overflow:hidden;",
      "box-shadow:0 30px 80px rgba(15,23,42,.38);animation:lhDrIn .3s ease both;}",
      "@keyframes lhDrIn{from{opacity:0;}to{opacity:1;}}",
      "#lhDocReview .dr-head{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:11px 16px;",
      "border-bottom:1px solid rgba(148,163,184,.35);background:#f8fbff;flex-shrink:0;}",
      "#lhDocReview .dr-ico{width:38px;height:38px;border-radius:11px;display:grid;place-items:center;font-size:17px;",
      "color:#fff;flex-shrink:0;box-shadow:0 6px 14px rgba(15,23,42,.18);}",
      "#lhDocReview .dr-head h2{margin:0;font-size:16px;font-weight:800;line-height:1.35;overflow-wrap:anywhere;}",
      "#lhDocReview .dr-close{width:36px;height:36px;border-radius:50%;border:1px solid rgba(148,163,184,.35);",
      "background:#fff;color:#0f172a;font-size:17px;cursor:pointer;display:grid;place-items:center;flex-shrink:0;",
      "transition:all .15s ease;line-height:1;}",
      "#lhDocReview .dr-close:hover{background:#fee2e2;border-color:#f87171;color:#b91c1c;}",
      "#lhDocReview .dr-body{display:grid;grid-template-columns:1fr 360px;flex:1;min-height:0;}",
      "#lhDocReview .dr-preview{position:relative;background:#0f172a;border-right:1px solid rgba(148,163,184,.35);min-height:300px;}",
      "#lhDocReview .dr-preview iframe{position:absolute;inset:0;width:100%;height:100%;border:none;background:#fff;}",
      "#lhDocReview .dr-spinner{position:absolute;inset:0;display:grid;place-items:center;color:#94a3b8;font-size:14px;gap:10px;}",
      "#lhDocReview .dr-spinner .sp{width:40px;height:40px;border-radius:50%;border:4px solid rgba(148,163,184,.3);",
      "border-top-color:#0891b2;animation:lhDrSpin .8s linear infinite;}",
      "@keyframes lhDrSpin{to{transform:rotate(360deg)}}",
      "#lhDocReview .dr-fallback{position:absolute;inset:0;display:none;place-items:center;text-align:center;color:#e2e8f0;padding:30px;}",
      "#lhDocReview .dr-fallback i{font-size:56px;margin-bottom:14px;color:#38bdf8;}",
      "#lhDocReview .dr-fallback p{max-width:380px;line-height:1.6;}",
      "#lhDocReview .dr-info{padding:20px 22px;background:#f8fbff;display:flex;flex-direction:column;gap:18px;",
      "overflow-y:auto;min-height:0;}",
      "#lhDocReview .dr-desc{margin:0;color:#475569;font-size:14px;line-height:1.65;}",
      "#lhDocReview .dr-meta{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:10px;}",
      "#lhDocReview .dr-meta li{display:flex;align-items:center;gap:12px;font-size:13.5px;}",
      "#lhDocReview .dr-meta .mi{width:34px;height:34px;border-radius:10px;background:rgba(8,145,178,.12);color:#0891b2;",
      "display:grid;place-items:center;font-size:15px;flex-shrink:0;}",
      "#lhDocReview .dr-meta .ml{color:#475569;font-weight:600;min-width:74px;}",
      "#lhDocReview .dr-meta .mv{font-weight:600;word-break:break-word;}",
      "#lhDocReview .dr-actions{margin-top:auto;display:flex;flex-direction:column;gap:10px;}",
      "#lhDocReview .dr-btn{display:inline-flex;align-items:center;justify-content:center;gap:10px;border-radius:12px;",
      "padding:12px 16px;font-size:14.5px;font-weight:700;font-family:inherit;text-decoration:none;cursor:pointer;",
      "border:1px solid transparent;transition:all .15s ease;}",
      "#lhDocReview .dr-btn-primary{background:#0891b2;color:#fff;box-shadow:0 8px 18px rgba(8,145,178,.2);}",
      "#lhDocReview .dr-btn-primary:hover{background:#0e7490;transform:translateY(-2px);}",
      "#lhDocReview .dr-btn-ghost{background:#fff;border-color:rgba(148,163,184,.35);color:#0f172a;}",
      "#lhDocReview .dr-btn-ghost:hover{border-color:#0891b2;color:#0891b2;}",
      "#lhDocReview .dr-mobile-note{display:none;align-items:flex-start;gap:10px;position:relative;z-index:2;margin:12px;",
      "padding:13px 14px;border-radius:12px;background:#fff;border:1px solid rgba(148,163,184,.35);color:#0f172a;",
      "font-size:13.5px;line-height:1.55;box-shadow:0 12px 30px rgba(8,47,73,.08);}",
      "@media (min-width:901px){#lhDocReview .dr-modal{height:min(760px,calc(100vh - 48px));}}",
      "@media (min-width:901px) and (max-width:1180px){#lhDocReview .dr-body{grid-template-columns:1fr 300px;}}",
      "@media (max-width:900px){",
      "#lhDocReview .dr-body{grid-template-columns:1fr;overflow-y:auto;}",
      "#lhDocReview .dr-preview{border-right:none;border-bottom:1px solid rgba(148,163,184,.35);min-height:46vh;}",
      "#lhDocReview .dr-preview iframe{position:static;display:block;height:46vh;}}",
      "@media (max-width:768px){",
      "#lhDocReview .dr-mobile-note{display:flex;}",
      "#lhDocReview .dr-preview{min-height:0;}",
      "#lhDocReview .dr-preview iframe,#lhDocReview .dr-spinner,#lhDocReview .dr-fallback{display:none !important;}}",
      "@media (prefers-reduced-motion:reduce){#lhDocReview .dr-modal{animation:none;}}",
      "html.lh-doc-review-open,html.lh-doc-review-open body{overflow:hidden !important;}"
    ].join("");
    var st = document.createElement("style");
    st.id = STYLE_ID;
    st.textContent = css;
    document.head.appendChild(st);
  }

  function build() {
    if (overlay) return;
    ensureStyle();
    overlay = document.createElement("div");
    overlay.id = "lhDocReview";
    overlay.setAttribute("role", "dialog");
    overlay.setAttribute("aria-modal", "true");
    overlay.innerHTML =
      '<div class="dr-modal">' +
        '<div class="dr-head">' +
          '<div style="display:flex;align-items:center;gap:12px;min-width:0;">' +
            '<span class="dr-ico" id="lhDrIco"><i class="fa-solid fa-file"></i></span>' +
            '<h2 id="lhDrName"></h2>' +
          '</div>' +
          '<button class="dr-close" type="button" id="lhDrClose" title="Đóng chi tiết" aria-label="Đóng">✕</button>' +
        '</div>' +
        '<div class="dr-body">' +
          '<div class="dr-preview">' +
            '<div class="dr-mobile-note">' +
              '<i class="fa-solid fa-triangle-exclamation"></i>' +
              '<span><b>Chế độ xem trước chỉ có thể được sử dụng trên desktop</b><br>' +
              'Để xem file trên điện thoại, vui lòng bấm nút <b>Mở file gốc</b> hoặc <b>Tải xuống</b> bên dưới.</span>' +
            '</div>' +
            '<div class="dr-spinner" id="lhDrSpinner"><div class="sp"></div><span>Đang tải file...</span></div>' +
            '<iframe id="lhDrFrame" title="Xem trước tài liệu" allowfullscreen></iframe>' +
            '<div class="dr-fallback" id="lhDrFallback"><div>' +
              '<i class="fa-solid fa-file"></i>' +
              '<h3 style="margin:0 0 8px;">Không thể xem trước trong trình duyệt</h3>' +
              '<p>Loại file này không hỗ trợ nhúng xem trước. Vui lòng nhấn <b>Mở file gốc</b> ở khung bên phải.</p>' +
            '</div></div>' +
          '</div>' +
          '<aside class="dr-info">' +
            '<p class="dr-desc" id="lhDrDesc"></p>' +
            '<ul class="dr-meta">' +
              '<li><span class="mi" id="lhDrCatIco"><i class="fa-solid fa-tag"></i></span><span class="ml">Nhóm</span><span class="mv" id="lhDrCat"></span></li>' +
              '<li><span class="mi"><i class="fa-solid fa-link"></i></span><span class="ml">Nguồn</span><span class="mv" id="lhDrSrc"></span></li>' +
              '<li><span class="mi"><i class="fa-solid fa-file-arrow-down"></i></span><span class="ml">Kích thước</span><span class="mv" id="lhDrSize"></span></li>' +
              '<li><span class="mi"><i class="fa-solid fa-calendar-days"></i></span><span class="ml">Ngày đăng</span><span class="mv" id="lhDrDate"></span></li>' +
              '<li><span class="mi"><i class="fa-solid fa-user"></i></span><span class="ml">Người đăng</span><span class="mv" id="lhDrAuthor"></span></li>' +
            '</ul>' +
            '<div class="dr-actions">' +
              '<a class="dr-btn dr-btn-primary" id="lhDrOpen" target="_blank" rel="noopener"><i class="fa-solid fa-up-right-from-square"></i> Mở file gốc</a>' +
              '<a class="dr-btn dr-btn-ghost" id="lhDrDl" target="_blank" rel="noopener"><i class="fa-solid fa-download"></i> Tải xuống</a>' +
            '</div>' +
          '</aside>' +
        '</div>' +
      '</div>';
    document.body.appendChild(overlay);

    overlay.addEventListener("click", function (e) {
      if (e.target === overlay) closeDocReview();
    });
    document.getElementById("lhDrClose").addEventListener("click", function () { closeDocReview(); });
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && overlay && overlay.classList.contains("show")) closeDocReview();
    });
  }

  function openDocReview(doc, source) {
    if (!doc) return;
    build();
    srcWin = source || null;
    lastFocus = document.activeElement;

    var ico = document.getElementById("lhDrIco");
    ico.style.background = doc.iconBg || "#64748b";
    ico.innerHTML = '<i class="' + (doc.iconClass || "fa-solid fa-file") + '"></i>';

    document.getElementById("lhDrName").textContent = doc.name || "";
    document.getElementById("lhDrDesc").textContent = doc.description || "Chưa có mô tả.";

    var catEl = document.getElementById("lhDrCat");
    catEl.textContent = doc.category || "Chung";
    catEl.style.color = doc.catColor || "";
    var catIco = document.getElementById("lhDrCatIco");
    if (catIco) {
      catIco.style.background = doc.catColor ? "color-mix(in srgb, " + doc.catColor + " 15%, transparent)" : "";
      catIco.style.color = doc.catColor || "";
    }

    document.getElementById("lhDrSrc").textContent = doc.sourceLabel || "Khác";
    document.getElementById("lhDrSize").textContent = doc.size || "—";
    document.getElementById("lhDrDate").textContent = fmtDate(doc.date);
    document.getElementById("lhDrAuthor").textContent = doc.author || "—";

    var openBtn = document.getElementById("lhDrOpen");
    openBtn.href = doc.url || "#";
    var dlBtn = document.getElementById("lhDrDl");
    dlBtn.href = doc.downloadUrl || doc.url || "#";
    if (/^\.\.?\//.test(doc.url) || String(doc.url || "").indexOf(location.origin) === 0) {
      dlBtn.setAttribute("download", "");
    } else {
      dlBtn.removeAttribute("download");
    }

    var f = document.getElementById("lhDrFrame");
    var sp = document.getElementById("lhDrSpinner");
    var fb = document.getElementById("lhDrFallback");
    f.removeAttribute("src");
    sp.style.display = "grid";
    fb.style.display = "none";

    if (doc.embeddable && doc.embedUrl) {
      f.style.display = "block";
      f.onload = function () { sp.style.display = "none"; };
      f.setAttribute("src", doc.embedUrl);
      setTimeout(function () { sp.style.display = "none"; }, 12000);
    } else {
      f.style.display = "none";
      sp.style.display = "none";
      fb.style.display = "grid";
    }

    overlay.classList.add("show");
    // Khoá cuộn trang chính trong lúc mở popup để nền không nhảy theo.
    document.documentElement.classList.add("lh-doc-review-open");
  }

  function closeDocReview() {
    if (!overlay) return;
    try { overlay.classList.remove("show"); } catch (e) {}
    try { var f = overlay.querySelector("#lhDrFrame"); if (f) f.removeAttribute("src"); } catch (e) {}
    try { document.documentElement.classList.remove("lh-doc-review-open"); } catch (e) {}
    // Báo iframe nguồn bỏ trạng thái active của thẻ tài liệu.
    if (srcWin) {
      try { srcWin.postMessage({ type: "CLOSE_DOC_REVIEW" }, "*"); } catch (e) {}
    }
    srcWin = null;
    if (lastFocus && typeof lastFocus.focus === "function") {
      try { lastFocus.focus({ preventScroll: true }); } catch (e) {}
    }
    lastFocus = null;
  }

  window.openDocReview = openDocReview;
  window.closeDocReview = closeDocReview;
})();

/* ==== Ghim (sticky) header cho các tab: home, forum, blog, tài liệu ====
   CSS dùng body.sticky-header để ghim .menu và body.header-scrolled để thu gọn
   dòng chữ chạy (ticker) khi đã cuộn. Các tab khác giữ nguyên như cũ. */
const stickyHeaderTabs = ["home", "forum", "blog", "tai-lieu"];
let __stickyOn = null;
let __stickyScrolled = null;
let __menuHeight = 0;

function measureMenuHeight(){
  const menu = document.getElementById("lhMenu");
  if(!menu) return;
  const h = menu.offsetHeight;
  if(h && h !== __menuHeight){
    __menuHeight = h;
    document.documentElement.style.setProperty("--lh-menu-h", h + "px");
  }
}

function applyStickyHeader(){
  const on = stickyHeaderTabs.indexOf(currentTab) !== -1;
  if(on !== __stickyOn){
    __stickyOn = on;
    document.body.classList.toggle("sticky-header", on);
    if(on) measureMenuHeight();
  }
  const scrolled = on && window.scrollY > 4;
  if(scrolled !== __stickyScrolled){
    __stickyScrolled = scrolled;
    document.body.classList.toggle("header-scrolled", scrolled);
  }
}
window.applyStickyHeader = applyStickyHeader;

window.addEventListener("scroll", applyStickyHeader, { passive:true });
window.addEventListener("resize", function(){ if(__stickyOn) measureMenuHeight(); }, { passive:true });

// Header được nhúng bất đồng bộ (fetch header.html) -> đo lại chiều cao khi .menu xuất hiện.
(function watchMenuHeight(){
  const ph = document.getElementById("lh-header-placeholder");
  if(!ph || typeof MutationObserver === "undefined") return;
  const mo = new MutationObserver(function(){ measureMenuHeight(); });
  mo.observe(ph, { childList:true, subtree:true });
  if(document.getElementById("lhMenu")) measureMenuHeight();
})();

function sendUserToFrame(frame){
  if(!frame || !frame.contentWindow) return;
  const u = window.currentLearnHubUser;
  if(!u) return;
  try {
    frame.contentWindow.postMessage({ type:"LEARNHUB_USER", user:u }, "*");
  } catch(e){}
}

// ==================== QUẢN LÝ TÊN TRANG (Document Title) ====================
// Sử dụng Map với keys chính xác giống allTabs để tránh mismatch
const pageTitleMap = new Map([
  ["home", "Trang Chủ"],
  ["flash", "Flashcard"],
  ["forum", "Forum"],
  ["blog", "Blog Học Tập"],
  ["tai-lieu", "Thư Viện Tài Liệu"],
  ["phong-hoc", "Phòng Học"]
]);

// Hàm lấy tên trang theo ID (dùng get() của Map)
function getPageTitle(tabId){
  return pageTitleMap.get(tabId) || "Trang Học Tập";
}

// Hàm cập nhật document.title: format "[Tên Trang] - LearnHub Platform"
// - Trang Home: giữ nguyên title gốc từ <title> (không thay đổi)
// - Các tab khác: đặt title theo format [Tên Trang] - LearnHub Platform
function updatePageTitle(tabId){
  if(tabId === 'home'){
    // Trang chủ: về title gốc "LearnHub Platform"
    document.title = "LearnHub Platform";
    return;
  }
  const titleName = pageTitleMap.get(tabId) || "Trang Học Tập";
  document.title = `${titleName} - LearnHub Platform`;
}

// Gọi hàm này khi khởi động ban đầu
document.addEventListener("DOMContentLoaded", () => {
  show('home');
  updatePageTitle('home');
});

// ==================== CẬP NHẬT TÊN TRONG HÀM show ====================
/* ============================================================================
   LAZY LOAD IFRAME
   ----------------------------------------------------------------------------
   Iframe tab (flash/forum/blog/tài liệu/phòng học) và iframe popup (QR, xếp hạng,
   góp ý) KHÔNG nạp sẵn khi mở trang — chỉ gán src (lấy từ data-src) đúng lần đầu
   người dùng thực sự mở. Sau khi đã tải, iframe được giữ nguyên: chuyển tab qua
   lại KHÔNG tải lại; chỉ khi F5 / mở lại web mới lazy load lại từ đầu.
   Trong lúc chờ iframe tải, hiện màn che loading để tránh người dùng bấm lung tung.
   ============================================================================ */
var _frameLoaderSafety = null;

function _loaderTypeFor(frameId, label) {
  var id = String(frameId || '').toLowerCase();
  var lb = String(label || '').toLowerCase();
  if (id.indexOf('flash') !== -1 || lb.indexOf('flashcard') !== -1 || lb.indexOf('b? th?') !== -1 || lb.indexOf('bo the') !== -1) return 'flashcard';
  if (id.indexOf('phonghoc') !== -1 || lb.indexOf('ph?ng h?c') !== -1 || lb.indexOf('phong hoc') !== -1) return 'room';
  if (lb.indexOf('b?i test') !== -1 || lb.indexOf('bai test') !== -1 || lb.indexOf('test') !== -1) return 'test';
  if (id.indexOf('qr') !== -1 || lb.indexOf('qr') !== -1 || lb.indexOf('m? qr') !== -1 || lb.indexOf('ma qr') !== -1) return 'qr';
  if (id.indexOf('lbframe') !== -1 || id.indexOf('leaderboard') !== -1 || lb.indexOf('x?p h?ng') !== -1 || lb.indexOf('xephang') !== -1 || lb.indexOf('bxh') !== -1) return 'leaderboard';
  if (id.indexOf('forum') !== -1 || lb.indexOf('di?n ??n') !== -1 || lb.indexOf('dien dan') !== -1 || lb.indexOf('forum') !== -1) return 'forum';
  if (id.indexOf('blog') !== -1 || lb.indexOf('blog') !== -1) return 'blog';
  if (id.indexOf('tailieu') !== -1 || id.indexOf('hubfile') !== -1 || lb.indexOf('t?i li?u') !== -1 || lb.indexOf('tai lieu') !== -1 || lb.indexOf('th? vi?n') !== -1 || lb.indexOf('thu vien') !== -1) return 'docs';
  return 'default';
}

function showFrameLoader(text, frameId) {
  var type = _loaderTypeFor(frameId, text);
  if (typeof window.showLoader === 'function') {
    window.showLoader(type, text || undefined);
  }
  if (_frameLoaderSafety) clearTimeout(_frameLoaderSafety);
  // Failsafe ??i ch? cho tr??ng h?p treo b?t th??ng (kh?ng t? t?t s?m khi ?ang t?i th?t).
  _frameLoaderSafety = setTimeout(hideFrameLoader, 30000);
}

function hideFrameLoader() {
  if (_frameLoaderSafety) { clearTimeout(_frameLoaderSafety); _frameLoaderSafety = null; }
  if (typeof window.hideLoader === 'function') window.hideLoader();
}
window.hideFrameLoader = hideFrameLoader;

/* G?n src cho iframe lazy ??ng l?n ??u ti?n v? hi?n m?n che t?i khi t?i xong.
   - Nếu iframe đã có src (đã / đang tải) -> không làm gì.
   - onLoaded(frame): callback tu? ch?n, ch?y sau khi iframe load xong. */
function ensureFrameLoaded(frameId, label, onLoaded) {
  var frame = document.getElementById(frameId);
  if (!frame) return null;
  if (frame.getAttribute('src')) return frame; // ?? n?p r?i
  var src = frame.getAttribute('data-src');
  if (!src) return frame;
  showFrameLoader(label || 'Đang tải...', frameId);
  var done = function () {
    frame.removeEventListener('load', done);
    frame.removeEventListener('error', done);
    hideFrameLoader();
    if (typeof onLoaded === 'function') onLoaded(frame);
  };
  frame.addEventListener('load', done);
  frame.addEventListener('error', done);
  frame.setAttribute('src', src);
  return frame;
}
window.ensureFrameLoaded = ensureFrameLoaded;

function show(id){
currentTab = id;
applyStickyHeader();

// Đổi tab -> đóng popup review tài liệu (tránh popup treo lỗi sang tab khác).
try { if(typeof window.closeDocReview === "function") window.closeDocReview(); } catch (e) {}

const quizEl = document.getElementById("quiz");
if(quizEl) quizEl.innerHTML = "";

document.querySelectorAll('.nav-link').forEach(a => {
  a.classList.toggle('active', a.getAttribute('href') === navMap[id]);
});

updatePageTitle(id); // <-- THÊM DÒNG NÀY: cập nhật title khi chuyển tab

allTabs.forEach(t => {
  const el = document.getElementById(t);
  if(!el) return;
  if(t === id){
    el.style.display = "block";
    if(iframeTabIds[t]){
      // LAZY LOAD: chỉ nạp iframe tab ở lần mở đầu tiên.
      // Blog là trang công khai nên vẫn nạp cho khách; các tab còn lại chỉ nạp khi đã đăng nhập.
      var frame = null;
      if(!window.__lhGuest || t === "blog"){
        frame = ensureFrameLoaded(iframeTabIds[t], "Đang mở " + (pageTitleMap.get(t) || "trang") + "...", function(f){ sendUserToFrame(f); });
      } else {
        frame = document.getElementById(iframeTabIds[t]);
      }
      if(frame) sendUserToFrame(frame);
      if(autoHeightFrameIds.indexOf(iframeTabIds[t]) !== -1){
        syncAutoHeightOnShow(iframeTabIds[t]);
        setTimeout(broadcastFrameView, 60);
        setTimeout(broadcastFrameView, 400);
      }
    }
  } else {
    el.style.display = "none";
  }
});

if(id === "home"){
  window.scrollTo({ top:0, behavior:"smooth" });
} else if(stickyHeaderTabs.indexOf(id) !== -1 && iframeTabIds[id]){
  // Tab ghim header có iframe (forum/blog/tài liệu): KHÔNG tự cuộn trang, chỉ focus vào iframe.
  setTimeout(function(){
    const frame = document.getElementById(iframeTabIds[id]);
    if(!frame) return;
    try { frame.focus({ preventScroll: true }); } catch(e){ try { frame.focus(); } catch(_e){} }
  }, 50);
} else if (id !== "phong-hoc") {
  // Phòng Học tự co giãn theo nội dung nên KHÔNG tự cuộn/focus khi bấm chữ "Phòng học".
  setTimeout(function(){
    var el = document.getElementById(id);
    if(el) el.scrollIntoView({ behavior:"smooth", block:"start" });
  }, 50);
}

updateTabScrollTopBtn();
}

/* === NAV LINK INTERCEPTION === */
document.addEventListener('DOMContentLoaded', function(){
  document.querySelectorAll('.nav-link').forEach(function(a){
    a.addEventListener('click', function(e){
      var href = this.getAttribute('href');
      var tab = reverseNavMap[href];
      if(tab){
        e.preventDefault();
        // Khách chưa đăng nhập: không mở tab tính năng (tránh iframe tự redirect sang signin).
        var guestBlockedTabs = ['phong-hoc','flash','forum','tai-lieu'];
        if(window.__lhGuest && guestBlockedTabs.indexOf(tab) !== -1){
          var redirectUrl = window.location.origin + window.location.pathname + '?open=' + encodeURIComponent(tab);
          if(typeof showGuestDeepLinkModal === 'function') showGuestDeepLinkModal(redirectUrl);
          return;
        }
        // Nếu đang xem 1 bộ thẻ qua deep link, bấm "FlashCard" trên menu = quay về Hub.
        if(tab === 'flash'){
          var fr = document.getElementById('flashHubFrame');
          var src = fr ? (fr.getAttribute('src') || '') : '';
          if(fr && /(^|\/)flash\.html(\?|$)/.test(src)){
            fr.src = 'pages/flashcard/hub.html';
            try { history.replaceState(null, '', window.location.pathname); } catch(err) {}
          }
        }
        show(tab);
      }
    });
  });
});

/* === FEATURE CARD INTERCEPTION (chuyển tab / mở chat, không nhảy trang) === */
document.addEventListener('DOMContentLoaded', function(){
  document.querySelectorAll('.feature-card[data-open]').forEach(function(card){
    card.addEventListener('click', function(e){
      e.preventDefault();
      var open = card.getAttribute('data-open');
      if(open === 'chat'){
        if(typeof toggleHubieChat === 'function') toggleHubieChat();
        return;
      }
      if(open === 'phong-hoc' || open === 'flash' || open === 'forum' || open === 'tai-lieu'){
        if(window.__lhGuest){
          var redirectUrl = window.location.origin + window.location.pathname + '?open=' + encodeURIComponent(open);
          if(typeof showGuestDeepLinkModal === 'function') showGuestDeepLinkModal(redirectUrl);
          return;
        }
        if(typeof show === 'function') show(open);
      }
    });
  });
});

/* === Popup yêu cầu xác thực: dùng helper dùng chung (đã đổi nội dung) === */
function showGuestDeepLinkModal(redirectUrl) {
  if (typeof window.showGuestLoginModal === "function") {
    window.showGuestLoginModal(redirectUrl || window.location.href);
    return;
  }
  /* Fallback nếu helper chưa load kịp: vẫn đẩy qua login kèm redirect. */
  window.location.href = "/pages/auth/login.html?redirect=" +
    encodeURIComponent(redirectUrl || window.location.href);
}

/* === PWA SHORTCUT DEEP LINK (?open=...) — mở tab nội bộ như bấm card tính năng === */
document.addEventListener('DOMContentLoaded', function(){
  try {
    var params = new URLSearchParams(window.location.search);
    var open = params.get("open");
    if(!open) return;
    var validTabs = ["phong-hoc", "flash", "forum", "blog", "tai-lieu"];
    if(validTabs.indexOf(open) === -1) return;
    var openQuizDe = params.get("de");
    var openFlashSet = params.get("set") || params.get("id") || "";
    var isFlashDeepLink = (open === "flash" && isValidFlashSetId(openFlashSet));
    // Link chia sẻ bộ thẻ: giữ ?open=flash&set=... trên thanh địa chỉ để F5 vẫn mở đúng bộ.
    if(!isFlashDeepLink) history.replaceState(null, "", window.location.pathname);
    var tries = 0;
    var iv = setInterval(function(){
      tries++;
      // Khách chưa đăng nhập: không vào tab tính năng, hiện popup yêu cầu đăng nhập/đăng ký
      if(window.__lhGuest && open !== "blog"){
        clearInterval(iv);
        var redirectUrl = window.location.origin + window.location.pathname + "?open=" + encodeURIComponent(open);
        if (openQuizDe) redirectUrl += "&de=" + encodeURIComponent(openQuizDe);
        if (openFlashSet) redirectUrl += "&set=" + encodeURIComponent(openFlashSet);
        showGuestDeepLinkModal(redirectUrl);
        return;
      }
      if(!window.__lhGuest && !window.currentLearnHubUser && tries < 32) return;
      clearInterval(iv);
      // Hiện màn che ngay khi user đã đăng nhập (trước khi chuyển tab phòng học) để chặn bấm lung tung
      if(open === "phong-hoc" && openQuizDe){
        if(typeof showDeepLinkOverlay === "function") showDeepLinkOverlay(true);
      }
      setTimeout(function(){
        if(isFlashDeepLink && typeof openFlashDeepLink === "function"){
          openFlashDeepLink(openFlashSet);
        }
        if(typeof show === "function") show(open);
        if(open === "phong-hoc" && openQuizDe){
          requestOpenQuiz(openQuizDe);
        }
      }, 300);
    }, 250);
  } catch(e){}
});

/* Kiểm tra id bộ thẻ chia sẻ (UUID Supabase hoặc id số) trước khi mở iframe. */
function isValidFlashSetId(id){
  id = String(id || "").trim();
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id) || /^\d+$/.test(id);
}

/* Mở 1 bộ flashcard qua deep link (?open=flash&set=<id>) bên trong web chính. */
function openFlashDeepLink(setId){
  var frame = document.getElementById("flashHubFrame");
  if(!frame || !isValidFlashSetId(setId)) return;
  // LAZY LOAD: tab flash được nạp lần đầu bằng deep link -> hiện màn che tới khi tải xong.
  showFrameLoader('Đang mở bộ thẻ...', 'flashHubFrame');
  frame.src = "pages/flashcard/flash.html?set=" + encodeURIComponent(String(setId).trim());
  // Iframe vừa đổi src -> gửi lại thông tin user sau khi trang mới load xong.
  frame.addEventListener("load", function(){
    hideFrameLoader();
    try { sendUserToFrame(frame); } catch(e) {}
  }, { once: true });
  frame.addEventListener("error", function(){ hideFrameLoader(); }, { once: true });
}

/* Logo trên header -> luôn đưa về tab Home của web chính. */
function lhGoHome(e){
  if(e && e.preventDefault) e.preventDefault();
  var menu = document.getElementById("lhMenu");
  if(menu) menu.classList.remove("nav-open");
  if(typeof show === "function"){
    show("home");
  } else {
    window.location.href = "/index.html";
    return;
  }
  try { history.replaceState(null, "", window.location.pathname); } catch(err) {}
  try { window.scrollTo({ top: 0, behavior: "smooth" }); } catch(err2) { window.scrollTo(0, 0); }
}

/* === Màn che loading khi mở bài test qua deep link (?open=phong-hoc&de=...) === */
var _dlOverlay = null;
var _dlOverlayTimer = null;
function showDeepLinkOverlay(on) {
  if (on) {
    if (typeof window.showLoader === 'function') {
      window.showLoader('test', 'Đang mở bài test...');
    }
    if (_frameLoaderSafety) clearTimeout(_frameLoaderSafety);
    // Failsafe ??i ch?ng k?t loader n?u kh?ng nh?n ???c t?n hi?u ho?n t?t.
    _frameLoaderSafety = setTimeout(function () { showDeepLinkOverlay(false); }, 30000);
  } else {
    if (_frameLoaderSafety) { clearTimeout(_frameLoaderSafety); _frameLoaderSafety = null; }
    if (typeof window.hideLoader === 'function') window.hideLoader();
  }
}

/* === Modal thông báo khi bài test chưa hoàn thành / chưa tới thời gian === */
/* Định dạng mốc thời gian (ISO từ DB) thành dd/mm/yyyy. */
function fmtBlockDate(v){
  if(!v) return "";
  var d = new Date(v);
  if(isNaN(d.getTime())) return "";
  var p = function(n){ return (n < 10 ? "0" : "") + n; };
  return p(d.getDate()) + "/" + p(d.getMonth() + 1) + "/" + d.getFullYear();
}

/* Dựng nội dung thông báo chặn làm bài.
   Ưu tiên thông báo theo khung thời gian (kèm mốc ngày) vì đây là nguyên nhân cụ thể nhất;
   chỉ khi không vướng khung thời gian mới dùng thông báo "chưa hoàn thành". */
function buildTestBlockReason(data){
  data = data || {};
  var now = Date.now();
  var s = data.start_at ? new Date(data.start_at).getTime() : NaN;
  var e = data.end_at ? new Date(data.end_at).getTime() : NaN;
  if(!isNaN(e) && now > e){
    var fe = fmtBlockDate(data.end_at);
    return "Bài test đã hết thời gian mở đề" + (fe ? " (kết thúc: " + fe + ")" : "") + ".";
  }
  if(!isNaN(s) && now < s){
    var fs = fmtBlockDate(data.start_at);
    return "Bài test chưa tới thời gian mở đề" + (fs ? " (bắt đầu: " + fs + ")" : "") + ".";
  }
  if(data.reason === "not_completed" || data.done === false) return "Giáo viên chưa hoàn thành đề.";
  return "Bài test hiện chưa được mở. Vui lòng thử lại sau.";
}

function showTestBlockModal(data){
  var modal = document.getElementById("lhTestBlockModal");
  if(!modal){
    modal = document.createElement("div");
    modal.id = "lhTestBlockModal";
    modal.innerHTML =
      '<div class="lh-test-block-backdrop"></div>' +
      '<div class="lh-test-block-card" role="dialog" aria-modal="true" aria-labelledby="lhTestBlockTitle">' +
        '<div class="lh-test-block-header">' +
          '<div class="lh-test-block-head-main"><div class="lh-test-block-title" id="lhTestBlockTitle"><i class="fas fa-bell"></i><span>Thông báo</span></div><div class="lh-test-block-name"><i class="fas fa-file-lines"></i><strong id="lhTestBlockName"></strong></div></div>' +
          '<button class="lh-test-block-close" aria-label="Đóng"><i class="fas fa-xmark"></i></button>' +
        '</div>' +
        '<div class="lh-test-block-body">' +
          '<section class="lh-test-block-state"><span class="lh-test-block-state-icon"><i class="fas fa-lock"></i></span><div><strong>Không thể mở bài test</strong><span>Bài kiểm tra hiện chưa thể bắt đầu.</span></div></section>' +
          '<section class="lh-test-block-reason"><div class="lh-test-block-label"><i class="fas fa-circle-info"></i> Lý do</div><p id="lhTestBlockReason"></p></section>' +
        '</div>' +
        '<div class="lh-test-block-footer"><button class="lh-test-block-ok"><i class="fas fa-check"></i> Đã hiểu</button></div>' +
      '</div>';
    document.body.appendChild(modal);

    var style = document.createElement("style");
    style.id = "lhTestBlockModalStyle";
    style.textContent =
      "#lhTestBlockModal{position:fixed;inset:0;display:none;align-items:center;justify-content:center;z-index:100000;padding:18px;}" +
      "#lhTestBlockModal.active{display:flex;}" +
      ".lh-test-block-backdrop{position:absolute;inset:0;background:rgba(15,23,42,.6);backdrop-filter:blur(3px);}" +
      ".lh-test-block-card{position:relative;width:min(92vw,460px);background:#fff;color:#1f2937;border:1px solid #e2e8f0;border-radius:20px;box-shadow:0 24px 70px rgba(15,23,42,.28);overflow:hidden;animation:lhTestBlockIn .18s ease-out;}" +
      "body.dark-mode .lh-test-block-card{background:#1f2937;color:#e5e7eb;box-shadow:0 20px 60px rgba(0,0,0,.4);}" +
      ".lh-test-block-header{display:flex;align-items:flex-start;justify-content:space-between;gap:16px;padding:18px 20px;border-bottom:1px solid #e2e8f0;}" +
      ".lh-test-block-head-main{min-width:0;display:grid;gap:11px;}" +
      ".lh-test-block-title{display:flex;align-items:center;gap:10px;font-weight:800;font-size:17px;}" +
      ".lh-test-block-title i{display:grid;place-items:center;width:34px;height:34px;border-radius:11px;background:#fff7ed;color:#ea580c;font-size:15px;}" +
      ".lh-test-block-name{display:flex;align-items:flex-start;gap:8px;padding-left:2px;color:#334155;font-size:14px;line-height:1.5;}" +
      ".lh-test-block-name i{flex:0 0 auto;margin-top:3px;color:#2563eb;font-size:14px;}" +
      ".lh-test-block-name strong{font-weight:750;overflow-wrap:anywhere;}" +
      ".lh-test-block-close{display:grid;place-items:center;width:36px;height:36px;border:1px solid #e2e8f0;border-radius:10px;background:transparent;color:inherit;cursor:pointer;font-size:16px;opacity:.75;}" +
      ".lh-test-block-close:hover{opacity:1;background:#f8fafc;}" +
      ".lh-test-block-body{display:grid;gap:12px;padding:16px 20px 18px;white-space:normal;word-break:break-word;}" +
      ".lh-test-block-state,.lh-test-block-reason{display:flex;align-items:flex-start;gap:12px;padding:14px;border:1px solid #e2e8f0;border-radius:14px;background:#f8fafc;}" +
      ".lh-test-block-state{border-color:#fecaca;background:#fff7f7;}" +
      ".lh-test-block-state-icon{display:grid;place-items:center;flex:0 0 36px;width:36px;height:36px;border-radius:11px;background:#fee2e2;color:#dc2626;font-size:15px;}" +
      "#lhTestBlockModal .lh-test-block-state-icon{box-sizing:border-box;display:flex;align-items:center;justify-content:center;padding:0;line-height:1;}#lhTestBlockModal .lh-test-block-state-icon i{display:block;margin:0;line-height:1;}" +
      ".lh-test-block-state strong,.lh-test-block-state span{display:block;}" +
      ".lh-test-block-state strong{margin:1px 0 3px;color:#b91c1c;font-size:15px;}" +
      ".lh-test-block-state div>span{color:#64748b;font-size:13px;line-height:1.5;}" +
      ".lh-test-block-reason{display:block;}" +
      ".lh-test-block-label{display:flex;align-items:center;gap:7px;margin-bottom:5px;color:#475569;font-size:12px;font-weight:800;text-transform:uppercase;letter-spacing:.04em;}" +
      ".lh-test-block-label i{color:#2563eb;}" +
      ".lh-test-block-reason p{margin:0;color:#334155;font-size:14px;line-height:1.55;font-weight:600;}" +
      "body.dark-mode .lh-test-block-state{background:rgba(127,29,29,.18);border-color:rgba(248,113,113,.35);}" +
      "body.dark-mode .lh-test-block-reason{background:#263449;border-color:#334155;}" +
      "body.dark-mode .lh-test-block-reason p,body.dark-mode .lh-test-block-name{color:#e5e7eb;}" +
      ".lh-test-block-footer{display:flex;justify-content:flex-end;padding:0 20px 18px;}" +
      ".lh-test-block-ok{display:inline-flex;align-items:center;gap:7px;border:0;background:#2563eb;color:#fff;border-radius:11px;padding:10px 17px;font-weight:750;cursor:pointer;}" +
      ".lh-test-block-ok:hover{filter:brightness(1.05);}" +
      "@keyframes lhTestBlockIn{from{opacity:0;transform:translateY(8px) scale(.98)}to{opacity:1;transform:translateY(0) scale(1)}}";
    document.head.appendChild(style);

    var close = function(){ modal.classList.remove("active"); };
    modal.querySelector(".lh-test-block-close").addEventListener("click", close);
    modal.querySelector(".lh-test-block-ok").addEventListener("click", close);
    modal.querySelector(".lh-test-block-backdrop").addEventListener("click", close);
    document.addEventListener("keydown", function onKey(e){
      if(e.key === "Escape" && modal.classList.contains("active")) close();
    });
  }
  data = data || {};
  var reasonEl = modal.querySelector("#lhTestBlockReason");
  var nameEl = modal.querySelector("#lhTestBlockName");
  if(reasonEl) reasonEl.textContent = buildTestBlockReason(data);
  if(nameEl) nameEl.textContent = data.test_name || data.name || data.de || "Bài kiểm tra";
  modal.classList.add("active");
}

/* === Xử lý tin nhắn blocked khi bài test chưa hoàn thành (các trường hợp: deep link + bấm card test UI) === */
window.addEventListener("message", function globalBlockedHandler(ev){
  if(!ev.data || ev.data.type !== "OPEN_QUIZ_BLOCKED") return;
  var phFrame = document.getElementById("phongHocFrame");
  if(ev.origin !== location.origin || !phFrame || ev.source !== phFrame.contentWindow) return;
  showDeepLinkOverlay(false);
  if(typeof showTestBlockModal === "function"){
    showTestBlockModal(ev.data);
  }else if(typeof alert === "function"){
    alert(buildTestBlockReason(ev.data));
  }
});

function showMainTestQRCode(data){
  data = data || {};
  var modal = document.getElementById("lhMainTestQrModal");
  if(!modal){
    modal = document.createElement("div");
    modal.id = "lhMainTestQrModal";
    modal.innerHTML =
      '<div class="lh-main-qr-backdrop"></div>' +
      '<section class="lh-main-qr-dialog" role="dialog" aria-modal="true" aria-labelledby="lhMainTestQrTitle">' +
        '<header><div class="lh-main-qr-heading"><span><i class="fas fa-qrcode"></i></span><small>MÃ QR BÀI KIỂM TRA</small></div><button type="button" class="lh-main-qr-close" aria-label="Đóng"><i class="fas fa-xmark"></i></button></header>' +
        '<div class="lh-main-qr-content"><canvas id="lhMainTestQrCanvas" aria-label="Mã QR bài kiểm tra"></canvas><h2 id="lhMainTestQrTitle"></h2><p id="lhMainTestQrError" role="status"></p></div>' +
        '<footer><button type="button" class="lh-main-qr-download"><i class="fas fa-download"></i> Tải mã QR</button></footer>' +
      '</section>';
    document.body.appendChild(modal);
    var style = document.createElement("style");
    style.id = "lhMainTestQrStyle";
    style.textContent =
      "#lhMainTestQrModal{position:fixed;inset:0;z-index:100000;display:none;align-items:center;justify-content:center;padding:20px;}#lhMainTestQrModal.active{display:flex}" +
      ".lh-main-qr-backdrop{position:absolute;inset:0;background:rgba(15,23,42,.58);backdrop-filter:blur(4px)}" +
      ".lh-main-qr-dialog{position:relative;width:min(92vw,460px);max-height:calc(100dvh - 40px);overflow:auto;border:1px solid #dbeafe;border-radius:22px;background:#fff;color:#172033;box-shadow:0 28px 80px rgba(15,23,42,.3);animation:lhMainQrIn .18s ease-out}" +
      ".lh-main-qr-dialog header{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:18px 20px;border-bottom:1px solid #e2e8f0}" +
      ".lh-main-qr-heading{display:flex;align-items:center;gap:12px;min-width:0}.lh-main-qr-heading>span{display:grid;place-items:center;flex:0 0 42px;width:42px;height:42px;border-radius:13px;background:#eff6ff;color:#2563eb;font-size:18px}" +
      ".lh-main-qr-heading small{display:block;color:#64748b;font-size:11px;font-weight:800;letter-spacing:.08em}" +
      ".lh-main-qr-close{display:grid;place-items:center;flex:0 0 38px;width:38px;height:38px;border:1px solid #e2e8f0;border-radius:11px;background:#fff;color:#475569;font-size:17px;cursor:pointer}" +
      ".lh-main-qr-content{padding:22px 20px 10px;text-align:center}.lh-main-qr-content canvas{display:block;width:min(100%,296px);height:auto;margin:0 auto;border:1px solid #dbeafe;border-radius:18px;background:#fff;box-shadow:0 8px 24px rgba(37,99,235,.12)}" +
      ".lh-main-qr-content h2{margin:16px auto 0;max-width:360px;color:#172033;font-family:inherit;font-size:18px;font-weight:800;line-height:1.45;overflow-wrap:anywhere}" +
      ".lh-main-qr-content p{min-height:18px;margin:10px 0 0;color:#b91c1c;font-size:13px}.lh-main-qr-dialog footer{display:flex;justify-content:center;padding:8px 20px 20px}" +
      ".lh-main-qr-download{display:inline-flex;align-items:center;gap:8px;border:0;border-radius:12px;background:#2563eb;color:#fff;padding:11px 18px;font-size:14px;font-weight:750;cursor:pointer}.lh-main-qr-download:hover{background:#1d4ed8}" +
      "@keyframes lhMainQrIn{from{opacity:0;transform:translateY(8px) scale(.98)}to{opacity:1;transform:translateY(0) scale(1)}}";
    document.head.appendChild(style);
    var close = function(){ modal.classList.remove("active"); };
    modal.querySelector(".lh-main-qr-close").addEventListener("click", close);
    modal.querySelector(".lh-main-qr-backdrop").addEventListener("click", close);
    modal.querySelector(".lh-main-qr-download").addEventListener("click", function(){
      var canvas = modal.querySelector("#lhMainTestQrCanvas");
      if(!canvas || !canvas.width) return;
      var name = String(modal.dataset.testName || "Bai_kiem_tra").replace(/[\\/:*?"<>|\u0000-\u001f]/g, "_").trim() || "Bai_kiem_tra";
      var link = document.createElement("a");
      link.href = canvas.toDataURL("image/png");
      link.download = name + ".png";
      link.click();
    });
    document.addEventListener("keydown", function(e){ if(e.key === "Escape") modal.classList.remove("active"); });
  }
  var testName = String(data.test_name || "Bài kiểm tra");
  var title = modal.querySelector("#lhMainTestQrTitle");
  var canvas = modal.querySelector("#lhMainTestQrCanvas");
  var error = modal.querySelector("#lhMainTestQrError");
  title.textContent = testName;
  error.textContent = "";
  modal.dataset.testName = testName;
  modal.classList.add("active");
  try {
    if(!window.LearnHubTestQR) throw new Error("Chưa tải được thư viện tạo QR.");
    window.LearnHubTestQR.render(canvas, String(data.link || ""));
  } catch(e) {
    console.error("Không thể tạo QR bài test trên trang chính:", e);
    error.textContent = "Không tạo được mã QR. Vui lòng thử tải lại trang.";
  }
}

window.addEventListener("message", function mainTestQrHandler(ev){
  if(!ev.data || ev.data.type !== "OPEN_TEST_QR") return;
  var phFrame = document.getElementById("phongHocFrame");
  if(ev.origin !== location.origin || !phFrame || ev.source !== phFrame.contentWindow) return;
  showMainTestQRCode(ev.data);
});

/* === Mở thẳng một bài test trong phòng học qua deep link (?open=phong-hoc&de=...) === */
function requestOpenQuiz(de){
  var frame = document.getElementById("phongHocFrame");
  if(!frame || !frame.contentWindow){ showDeepLinkOverlay(false); return; }
  var acked = false;
  var rv = null;
  /* Khai báo ra biến trước: named function expression chỉ có tên ở bên trong
     thân nó, nên nếu dùng `function handlerBlocked(){}` thì dòng removeEventListener
     trong handler bên dưới sẽ ném ReferenceError và kẹt màn che "Đang mở bài test". */
  var handlerBlocked = function(ev){
    if(!ev.data || ev.data.type !== "OPEN_QUIZ_BLOCKED") return;
    if(ev.origin !== location.origin || ev.source !== frame.contentWindow) return;
    if(acked) return;
    acked = true;
    if(rv) clearInterval(rv);
    window.removeEventListener("message", handler);
    window.removeEventListener("message", handlerBlocked);
    showDeepLinkOverlay(false);
    if(typeof showTestBlockModal === "function"){
      showTestBlockModal(ev.data);
    }else if(typeof alert === "function"){
      alert(buildTestBlockReason(ev.data));
    }
  };
  var handler = function(ev){
    if(!ev.data || ev.data.type !== "OPEN_QUIZ_ACK") return;
    acked = true;
    if(rv) clearInterval(rv);
    window.removeEventListener("message", handler);
    window.removeEventListener("message", handlerBlocked);
    showDeepLinkOverlay(false);
    if(ev.data.ok === false){
      var missingDe = ev.data.de || de;
      if (window.lhLogEvent) window.lhLogEvent({
        source: "router", category: "feature", level: "warning", code: "TEST_LINK_NOT_FOUND",
        message: "Link bài test không tồn tại hoặc đã bị xoá: " + missingDe,
        detail: { de: missingDe, from: location.href }
      });
      window.location.href = "/404.html?open=phong-hoc&de=" + encodeURIComponent(missingDe);
    }
  };
  window.addEventListener("message", handler);
  window.addEventListener("message", handlerBlocked);
  rv = setInterval(function(){
    if(acked) { if(rv) clearInterval(rv); return; }
    try { if(frame.contentWindow) frame.contentWindow.postMessage({ type: "OPEN_QUIZ", de: de }, "*"); } catch(e){}
  }, 250);
  setTimeout(function(){ if(!acked) { if(rv) clearInterval(rv); showDeepLinkOverlay(false); } }, 20000);
  try { if(frame.contentWindow) frame.contentWindow.postMessage({ type: "OPEN_QUIZ", de: de }, "*"); } catch(e){}
}

function updateTabScrollTopBtn(){
  const btn = document.getElementById("tabScrollTopBtn");
  if(!btn) return;
  const isHome = currentTab === "home";
  if(!isHome && currentTab !== "flash" && currentTab !== "forum" && currentTab !== "blog" && currentTab !== "tai-lieu"){
    btn.style.display = "none";
    return;
  }

  let scrolled = isHome ? window.scrollY > 200 : window.scrollY > 20;

  if(!isHome){
    const frameId = iframeTabIds[currentTab] || "";
    const frame = frameId ? document.getElementById(frameId) : null;
    if(frame && frame.contentWindow){
      try {
        scrolled = frame.contentWindow.scrollY > 20 || window.scrollY > 20;
      } catch (e) {
        scrolled = window.scrollY > 20;
      }
    }
  }

  btn.style.display = scrolled ? "flex" : "none";
}

window.addEventListener("scroll", updateTabScrollTopBtn, { passive: true });

const tabScrollTopBtn = document.getElementById("tabScrollTopBtn");
if(tabScrollTopBtn){
  tabScrollTopBtn.addEventListener("click", () => {
  const frameId = iframeTabIds[currentTab] || "";
  const frame = frameId ? document.getElementById(frameId) : null;

    if (frame && frame.contentWindow) {
      try {
        frame.contentWindow.scrollTo({ top: 0, behavior: "smooth" });
      } catch (e) {
        // Ignore và cuộn trang ngoài nếu không truy cập được
      }
    }

    window.scrollTo({ top: 0, behavior: "smooth" });
  });
}

function bindFrameScrollWatcher(frameId){
  const frame = document.getElementById(frameId);
  if(!frame) return;

  const attach = () => {
    try {
      if (frame.contentWindow) {
        frame.contentWindow.addEventListener("scroll", updateTabScrollTopBtn, { passive: true });
      }
    } catch (e) {
      // Cross-origin thì bỏ qua, vẫn còn scroll listener của window
    }
  };

  frame.addEventListener("load", attach);
  attach();
}

bindFrameScrollWatcher("flashHubFrame");
bindFrameScrollWatcher("forumFrame");
bindFrameScrollWatcher("blogFrame");
bindFrameScrollWatcher("taiLieuFrame");
bindFrameScrollWatcher("phongHocFrame");

function attachFrameWheelHandoff(frameId){
  const frame = document.getElementById(frameId);
  if(!frame) return;

  const attach = () => {
    try {
      const frameWindow = frame.contentWindow;
      const frameDoc = frame.contentDocument || (frameWindow && frameWindow.document);
      if(!frameWindow || !frameDoc) return;
      if(frame.dataset.wheelHandoffBound === "true") return;

      frame.dataset.wheelHandoffBound = "true";

      const handoffWheel = (e) => {
        if(window.innerWidth <= 900) return;
        if(e.ctrlKey) return;

        const root = frameDoc.scrollingElement || frameDoc.documentElement || frameDoc.body;
        if(!root) return;

        const dy = e.deltaY;

        // [FIX BUG #5] Nếu con trỏ đang nằm trong một phần tử cuộn được bên trong iframe
        // (modal/detail/panel có overflow) và phần tử đó còn cuộn được theo hướng lăn,
        // thì để nó tự cuộn — KHÔNG chuyển wheel ra window (trước đây bị chặn khi iframe
        // được resize full-height nên root không có scrollbar -> maxScrollTop <= 0).
        let node = e.target;
        let guard = 0;
        while (node && node.nodeType === 1 && node !== frameDoc.body && node !== frameDoc.documentElement && guard++ < 50) {
          let style = null;
          try { style = frameDoc.defaultView.getComputedStyle(node); } catch (_) {}
          if (style) {
            const oy = style.overflowY;
            const ox = style.overflowX;
            const scrollable = (oy === "auto" || oy === "scroll" || ox === "auto" || ox === "scroll");
            if (scrollable && node.scrollHeight > node.clientHeight + 1) {
              const canScrollDown = node.scrollTop < (node.scrollHeight - node.clientHeight - 2);
              const canScrollUp = node.scrollTop > 2;
              if ((dy > 0 && canScrollDown) || (dy < 0 && canScrollUp)) {
                return; // để phần tử bên trong tự cuộn
              }
            }
          }
          node = node.parentElement;
        }

        const maxScrollTop = Math.max(0, root.scrollHeight - root.clientHeight);
        const atTop = root.scrollTop <= 0;
        const atBottom = root.scrollTop >= maxScrollTop - 1;

        const shouldHandoff =
          maxScrollTop <= 0 ||
          (dy < 0 && atTop) ||
          (dy > 0 && atBottom);

        if(shouldHandoff){
          window.scrollBy({ top: dy, behavior: "auto" });
          e.preventDefault();
          updateTabScrollTopBtn();
        }
      };

      frameDoc.addEventListener("wheel", handoffWheel, { passive: false });
    } catch (e) {}
  };

  frame.addEventListener("load", () => {
    frame.dataset.wheelHandoffBound = "false";
    attach();
  });

  attach();
}

attachFrameWheelHandoff("forumFrame");
attachFrameWheelHandoff("flashHubFrame");
attachFrameWheelHandoff("blogFrame");
attachFrameWheelHandoff("taiLieuFrame");
attachFrameWheelHandoff("phongHocFrame");

/* Popup thông báo đã tách sang scripts/core/announcement-popup.js */

function playNotificationSound(soundId = "thongbaoSound"){
  const audio = document.getElementById(soundId);
  if(!audio) return;

  // Reset audio to start
  audio.currentTime = 0;
audio.muted = false;
audio.volume = 1;

  // Play with error handling for autoplay restrictions
  audio.play().catch(() => {
    // Nếu trình duyệt chặn tự động phát, bỏ qua (không cần thông báo lỗi).
    // Lần tương tác đầu tiên của user sẽ chạy unlockAudio để mở khoá cho các lần sau.
  });
}

// Mở khoá autoplay sau lần tương tác đầu tiên của người dùng.
// Không có bước này, thông báo realtime đến mà chưa bấm gì sẽ bị trình duyệt chặn tiếng.
// Dùng play() ở volume 0 (không gây tiếng "bùm" khi unlock) để load + mở khoá element,
// sau đó các lần play thật sẽ phát bình thường.
(function unlockAudio(){
  const ids = ["realtimeSound", "thongbaoSound", "openpopup", "offtest"];
  function tryUnlock(){
    let loaded = false;
    ids.forEach(function(id){
      const a = document.getElementById(id);
      if(!a) return;
      a.muted = true;
      a.volume = 0;
      try {
        const p = a.play();
        if(p && p.then){
          p.then(function(){
            // Nếu có một play() thật (có tiếng) đang chạy trong cùng lượt click
            // (vd: bấm avatar mở popup), KHÔNG pause để tránh nuốt mất tiếng.
            if (a.muted === true) {
              a.pause();
              a.currentTime = 0;
            }
a.muted = false;
a.volume = 1;
loaded = true;
          }).catch(function(){});
        }
      } catch(e) {}
    });
    if(loaded){
      document.removeEventListener("click", tryUnlock);
      document.removeEventListener("touchstart", tryUnlock);
      document.removeEventListener("pointerdown", tryUnlock);
      document.removeEventListener("keydown", tryUnlock);
    }
  }
  document.addEventListener("click", tryUnlock);
  document.addEventListener("touchstart", tryUnlock);
  document.addEventListener("pointerdown", tryUnlock);
  document.addEventListener("keydown", tryUnlock);
})();

function showAuthNotice(message, type = "info", title = "", durationMs = 2600, soundId = "thongbaoSound", icon){
  if(window.lhToast){
    lhToast(message, {
      type: type === "warn" ? "warning" : type,
      title: title || undefined,
      durationMs: Math.max(1200, Number(durationMs) || 2600),
      icon: icon || undefined,
      sound: /realtime/i.test(soundId || "") ? "realtime" : "thongbao"
    });
  }
}

window.showAuthNotice = showAuthNotice;

// Hiển thị tab mặc định khi trang load
document.addEventListener("DOMContentLoaded", () => {
  show('home');
  updatePageTitle('home');
});
  const feedbackOverlay = document.getElementById('lh-feedback-overlay');

  // Hàm mở popup
  function openFeedbackModal() {
    // LAZY LOAD: nạp gop-y.html đúng lần đầu mở
    ensureFrameLoaded('lhFeedbackFrame', 'Đang mở góp ý...');
    feedbackOverlay.style.display = 'flex';
    document.body.style.overflow = 'hidden'; // Khóa cuộn trang chính để tập trung điền form
  }

  // Hàm đóng popup
  function closeFeedbackModal() {
    feedbackOverlay.style.display = 'none';
    document.body.style.overflow = ''; // Mở khóa cuộn trang
    
    // Reset lại iframe về trạng thái ban đầu để xóa dữ liệu cũ khi mở lại lần sau
    const iframe = feedbackOverlay.querySelector('iframe');
    if (iframe) iframe.src = iframe.src;
  }

  // Đóng khi click ra vùng vùng trống ngoài rìa popup
  function closeFeedbackModalByOverlay(event) {
    if (event.target === feedbackOverlay) {
      closeFeedbackModal();
    }
  }
  // ===== Popup tao ma QR =====
  const qrOverlay = document.getElementById('lh-qr-overlay');
  const qrFrame = document.getElementById('lhQrFrame');
  window.addEventListener('message', function(event){
    if (!qrFrame || event.origin !== window.location.origin || event.source !== qrFrame.contentWindow) return;
    const data = event.data;
    if (!data || data.type !== 'LEARNHUB_QR_TOAST' || typeof data.message !== 'string') return;
    const type = ['success', 'warning', 'error', 'info'].includes(data.toastType) ? data.toastType : 'info';
    if (typeof window.lhToast === 'function') {
      window.lhToast(data.message.slice(0, 240), {
        type: type,
        title: 'Tạo mã QR',
        icon: 'fa-qrcode',
        sound: 'realtime',
        durationMs: 3000
      });
    }
  });
  function openQrModal() {
    if (!qrOverlay) return;
    // LAZY LOAD: nạp qr-code.html đúng lần đầu mở
    ensureFrameLoaded('lhQrFrame', 'Đang mở tạo mã QR...');
    qrOverlay.style.display = 'flex';
    qrOverlay.setAttribute('aria-hidden', 'false');
    document.body.style.overflow = 'hidden';
    document.documentElement.style.overflow = 'hidden';
    document.body.classList.add('lh-page-locked');
    // Gửi trạng thái dark mode hiện tại sang iframe (lỡ iframe load xong trước khi có listener sync)
    try { qrFrame && qrFrame.contentWindow && qrFrame.contentWindow.postMessage({ type: 'DARK_MODE', value: document.body.classList.contains('dark-mode') }, '*'); } catch (e) {}
  }
  function closeQrModal() {
    if (!qrOverlay) return;
    qrOverlay.setAttribute('aria-hidden', 'true');
    // Trigger outgoing animation
    qrOverlay.classList.add('lh-qr-closing');
    // Wait for animation to complete before hiding
    setTimeout(() => {
      qrOverlay.style.display = 'none';
      qrOverlay.classList.remove('lh-qr-closing');
      document.body.style.overflow = '';
      document.documentElement.style.overflow = '';
      document.body.classList.remove('lh-page-locked');
      const iframe = qrOverlay.querySelector('iframe');
      if (iframe) iframe.src = iframe.src;
    }, 240);
  }
  function closeQrModalByOverlay(event) {
    if (event.target === qrOverlay) closeQrModal();
  }
  document.addEventListener('keydown', function(e){ if (e.key === 'Escape' && qrOverlay && qrOverlay.style.display === 'flex') closeQrModal(); });
  window.openQrModal = openQrModal;
  window.closeQrModal = closeQrModal;
  window.closeQrModalByOverlay = closeQrModalByOverlay;

  // ===== Popup Bảng xếp hạng =====
  const lbOverlay = document.getElementById('lh-lb-overlay');
  const lbFrame = document.getElementById('lhLbFrame');
  function openLeaderboard() {
    if (!lbOverlay) return;
    // LAZY LOAD: nạp leaderboard.html đúng lần đầu mở
    ensureFrameLoaded('lhLbFrame', 'Đang mở bảng xếp hạng...');
    lbOverlay.style.display = 'flex';
    lbOverlay.setAttribute('aria-hidden', 'false');
    document.body.style.overflow = 'hidden';
    document.documentElement.style.overflow = 'hidden';
    document.body.classList.add('lh-page-locked');
    // Gửi trạng thái dark mode hiện tại sang iframe (lỡ iframe load xong trước khi có listener sync)
    try { lbFrame && lbFrame.contentWindow && lbFrame.contentWindow.postMessage({ type: 'DARK_MODE', value: document.body.classList.contains('dark-mode') }, '*'); } catch (e) {}
  }
  function closeLeaderboard() {
    if (!lbOverlay) return;
    lbOverlay.setAttribute('aria-hidden', 'true');
    lbOverlay.classList.add('lh-qr-closing');
    setTimeout(() => {
      lbOverlay.style.display = 'none';
      lbOverlay.classList.remove('lh-qr-closing');
      document.body.style.overflow = '';
      document.documentElement.style.overflow = '';
      document.body.classList.remove('lh-page-locked');
    }, 240);
  }
  function closeLeaderboardByOverlay(event) {
    if (event.target === lbOverlay) closeLeaderboard();
  }
  document.addEventListener('keydown', function(e){ if (e.key === 'Escape' && lbOverlay && lbOverlay.style.display === 'flex') closeLeaderboard(); });
  window.openLeaderboard = openLeaderboard;
  window.closeLeaderboard = closeLeaderboard;
  window.closeLeaderboardByOverlay = closeLeaderboardByOverlay;
function updateTime(){
const now = new Date();
const time = now.toLocaleTimeString("vi-VN");
const el = document.getElementById("currentTime");
if(el) el.innerText = time;
}

setInterval(updateTime,1000);
updateTime();
function ccShowPage(name){
  const pop = document.getElementById("userPopup");
  if(!pop) return;
  const pages = pop.querySelectorAll(".cc-page");
  const target = name && name !== "main" ? pop.querySelector('#cc-page-' + name) : null;
  pages.forEach(function(p){
    const isMain = p.id === "cc-page-main";
    const isTarget = target ? p === target : isMain;
    p.classList.toggle("is-active", !isMain && isTarget);
    p.inert = !isTarget;
  });
  pop.dataset.ccPage = target ? name : "main";
}

function openUserPopup(){
  const pop = document.getElementById("userPopup");
  if(!pop) return;
  ccShowPage("main");
  if(!history.state || !history.state.lhMenu) history.pushState({lhMenu:1}, "");
  pop.classList.add("is-open");
  pop.inert = false;
  const ov = document.getElementById("ccOverlay");
  if(ov) ov.classList.add("cc-overlay-open");
  document.body.classList.add("cc-drawer-open");
  if (typeof playSound === "function") playSound("ccOpenSound");
}
function closeUserPopup(fromPopstate){
  const pop = document.getElementById("userPopup");
  if(!pop || !pop.classList.contains("is-open")) return;
  pop.classList.remove("is-open");
  pop.inert = true;
  ccShowPage("main");
  const ov = document.getElementById("ccOverlay");
  if(ov) ov.classList.remove("cc-overlay-open");
  document.body.classList.remove("cc-drawer-open");
  if (typeof playSound === "function") playSound("ccCloseSound");
  if(!fromPopstate && history.state && history.state.lhMenu) history.back();
}
function toggleUserPopup(){
  const pop = document.getElementById("userPopup");
  if(!pop) return;
  if(pop.classList.contains("is-open")) closeUserPopup();
  else openUserPopup();
}

window.addEventListener("popstate", function(){
  const pop = document.getElementById("userPopup");
  if(!pop || !pop.classList.contains("is-open")) return;
  if(window.__ccLogoutProcessing) return;
  // Back pressed while drawer open: if on subpage go to main, else close
  const page = pop.dataset.ccPage || "main";
  if(page !== "main"){
    ccShowPage("main");
    // keep a menu state so next back closes drawer cleanly
    history.pushState({lhMenu:1}, "");
  } else {
    closeUserPopup(true);
  }
});

document.addEventListener("keydown", function(e){
  if(e.key !== "Escape") return;
  const pop = document.getElementById("userPopup");
  if(!pop || !pop.classList.contains("is-open")) return;
  const logoutDlg = document.getElementById("ccLogoutOverlay");
  if(logoutDlg && (logoutDlg.open || logoutDlg.classList.contains("cc-open"))) return;
  const page = pop.dataset.ccPage || "main";
  if(page !== "main") { ccShowPage("main"); return; }
  closeUserPopup();
});

// Swipe right to close/back (mobile)
(function(){
  const drawer = document.getElementById("userPopup");
  if(!drawer) return;
  let sx=0, sy=0, dx=0, tracking=false, axis="";
  function reset(){ drawer.style.transform=""; drawer.style.transition=""; axis=""; dx=0; tracking=false; }
  drawer.addEventListener("touchstart", function(e){
    if(!drawer.classList.contains("is-open")) return;
    if(e.touches.length !== 1) return;
    const t = e.touches[0];
    sx = t.clientX; sy = t.clientY; dx = 0; axis=""; tracking=true;
  }, {passive:true});
  drawer.addEventListener("touchmove", function(e){
    if(!tracking) return;
    const t = e.touches[0];
    const x = t.clientX - sx;
    const y = t.clientY - sy;
    if(!axis && Math.hypot(x,y) > 10) axis = x > Math.abs(y) ? "x" : "no";
    if(axis !== "x") return;
    dx = Math.max(0, x);
    drawer.style.transition = "none";
    drawer.style.transform = "translateX(" + dx + "px)";
  }, {passive:true});
  drawer.addEventListener("touchend", function(){
    if(!tracking) return;
    const go = axis === "x" && dx > 80;
    const page = drawer.dataset.ccPage || "main";
    reset();
    if(go){
      if(page !== "main") ccShowPage("main");
      else closeUserPopup();
    }
  }, {passive:true});
  drawer.addEventListener("touchcancel", reset, {passive:true});
})();
function updateProgress(percent){
  const fill = document.getElementById("progressFill");
  const text = document.getElementById("progressText");

  fill.style.width = percent + "%";
  text.textContent = percent + "%";

  if(percent >= 100){
    fill.classList.add("complete");

    setTimeout(() => {
      document.getElementById("mainContent").classList.add("show");
    }, 800);
  }
}
const toggle = document.getElementById("darkModeToggle");

// 🔥 Danh sách các iframe cần đồng bộ dark mode (bị thiếu trước đây -> gây lỗi khi tắt dark mode)
const darkModeFrames = [
    document.getElementById("forumFrame"),
    document.getElementById("flashHubFrame"),
    document.getElementById("blogFrame"),
    document.getElementById("taiLieuFrame"),
    document.getElementById("phongHocFrame"),
    document.getElementById("chatbotFrame"),
    document.getElementById("lhQrFrame"),   // popup Tạo mã QR
    document.getElementById("lhLbFrame")    // popup Bảng xếp hạng
].filter(Boolean);

// Hàm gửi tín hiệu sang các iframe cần đồng bộ dark mode
function sendDarkModeToIframe(isDark) {
    darkModeFrames.forEach((frame) => {
        if (frame && frame.contentWindow) {
            frame.contentWindow.postMessage({ type: 'DARK_MODE', value: isDark }, '*');
        }
    });
}

// Đồng bộ trạng thái "giảm chuyển động" sang iframe
const reducedMotionFrames = [
    document.getElementById("forumFrame"),
    document.getElementById("blogFrame"),
    document.getElementById("taiLieuFrame"),
    document.getElementById("chatbotFrame")
].filter(Boolean);

function sendReducedMotionToIframe(isReduced) {
    reducedMotionFrames.forEach((frame) => {
        if (frame && frame.contentWindow) {
            frame.contentWindow.postMessage({ type: 'REDUCED_MOTION', value: isReduced }, '*');
        }
    });
}

window.syncReducedMotionToIframes = function () {
    const isReduced = document.body.classList.contains("cc-reduced");
    sendReducedMotionToIframe(isReduced);
};

// 1. Load lại trạng thái cũ khi vừa mở web — luôn sync dark mode + reduced motion khi iframe reload
if(toggle){
    const syncOnLoad = (frame) => {
        if(!frame) return;
        frame.addEventListener("load", () => {
            const isDark = document.body.classList.contains("dark-mode");
            if(isDark) sendDarkModeToIframe(true);
            const isReduced = document.body.classList.contains("cc-reduced");
            if(isReduced) sendReducedMotionToIframe(true);
            if(typeof sendUserToAllFrames === "function") sendUserToAllFrames();
        }, { once: false });
    };

    if(localStorage.getItem("darkMode") === "on"){
        document.body.classList.add("dark-mode");
        toggle.checked = true;
        darkModeFrames.forEach(syncOnLoad);
    } else {
        darkModeFrames.forEach(syncOnLoad);
    }

    // 2. Khi bấm nút gạt
    toggle.addEventListener("change", () => {
        const isDark = toggle.checked;
        
        if(isDark){
            document.body.classList.add("dark-mode");
            localStorage.setItem("darkMode", "on");
        } else {
            document.body.classList.remove("dark-mode");
            localStorage.setItem("darkMode", "off");
        }
        
        // Giãn đồng bộ iframe sang nhịp vẽ sau để không cộng thêm 8 lần tính toán CSS
        // vào đúng frame đổi theme (đặc biệt khi bật Giảm chuyển động trên mobile).
        requestAnimationFrame(function () {
          requestAnimationFrame(function () { sendDarkModeToIframe(isDark); });
        });
    });
}
// Gán sự kiện click cho tất cả các nút trong Menu
/* ================= TỐI ƯU CHO PAGESPEED ================= */
// Hàm phát nhạc thông minh hơn
function playSound(id) {
    const audio = document.getElementById(id);
    if (audio) {
        // Bỏ mute/volume 0 nếu unlockAudio từng đặt (tránh phát ra tiếng nhưng bị câm)
audio.muted = false;
audio.volume = 1;
audio.currentTime = 0;
        // Thêm .catch để PSI không báo lỗi khi trình duyệt chặn tự phát
        audio.play().catch(() => {}); 
    }
}

// Gom tất cả click vào một chỗ để trình duyệt xử lý mượt hơn
document.addEventListener('click', function(e) {
    const target = e.target;

    // Nút Đóng bài (Check chữ hoặc class)
    if (target.classList.contains('close-btn') || target.innerText === "Đóng bài") playSound("offtest");
    
    // Nút mở Popup Avatar
});

// Nghe sự kiện Supabase realtime (forum_events) — Chặn tiếng kêu lúc mới load
if (typeof window.supabaseClient !== 'undefined') {
  let isFirstLoad = true;
  const supabaseEvents = window.supabaseClient.channel('events-sound');
  let _evtBound = false;
  const _bindEvt = () => {
    if (_evtBound) return;
    _evtBound = true;
    supabaseEvents
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "forum_events" }, (payload) => {
        if (isFirstLoad) {
          isFirstLoad = false;
          return;
        }
        const ev = payload.new;
        if (ev && ev.time && (Date.now() - ev.time < 5000)) { // Chỉ phát nếu sự kiện mới trong 5s
          let sId = ev.type === "post" ? "soundPost" : (ev.type === "like" ? "soundLike" : "soundDislike");
          playSound(sId);
        }
      })
      .subscribe();
  };
  document.addEventListener('DOMContentLoaded', _bindEvt);
  _bindEvt();
}
// ==================== SCROLL LOCK GIỮ VỊ TRÍ CUỘN ====================
// Khóa cuộn bằng overflow:hidden trên html/body (KHÔNG dời body bằng
// position:fixed như trước). Cách này giữ nguyên vị trí cuộn khi mở popup
// -> không làm ẩn giao diện chính và không mất nội dung phía dưới.
function lhLockBodyScroll() {
  if (document.documentElement.dataset.lhChatScrollLock === "1") return;
  const y = window.scrollY || document.documentElement.scrollTop || 0;
  document.documentElement.dataset.lhChatScrollLock = "1";
  document.body.dataset.scrollLockY = String(y);
  document.documentElement.style.overflow = "hidden";
  document.body.style.overflow = "hidden";
}
function lhUnlockBodyScroll() {
  if (document.documentElement.dataset.lhChatScrollLock !== "1") return;
  delete document.documentElement.dataset.lhChatScrollLock;
  document.documentElement.style.overflow = "";
  document.body.style.overflow = "";
  const y = parseInt(document.body.dataset.scrollLockY || "", 10);
  delete document.body.dataset.scrollLockY;
  if (Number.isFinite(y) && y > 0) window.scrollTo(0, y);
}

let chatBtn, frame, overlay;

function initAccessibilityButton() {
  chatBtn = document.getElementById("accessibilityButton");
  frame = document.getElementById("chatbotFrame");
  overlay = document.getElementById("chatOverlay");

  if (!chatBtn) return;

  chatBtn.addEventListener("click", () => {
    if (hasMoved) return;
    toggleHubieChat();
  });

  chatBtn.addEventListener("pointerdown", dragStart);
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initAccessibilityButton);
} else {
  initAccessibilityButton();
}

let isDragging = false;
let startX, startY;
let currentX = 0;
let currentY = 0;
let xOffset = 0;
let yOffset = 0;
let hasMoved = false;

// Tối ưu hóa bằng requestAnimationFrame
let rafId = null;

document.addEventListener("pointermove", drag);
document.addEventListener("pointerup", dragEnd);

function dragStart(e) {
  if (e.button !== 0) return;
  
  e.preventDefault();
  isDragging = true;
  hasMoved = false;
  chatBtn.style.transition = "none";
  chatBtn.style.cursor = "grabbing";

  startX = e.clientX - xOffset;
  startY = e.clientY - yOffset;
  
  chatBtn.setPointerCapture(e.pointerId);
}

// Giới hạn trục dọc: không cho kéo bong bóng ra ngoài màn hình (trên/dưới)
function clampYOffset() {
  const height = chatBtn.offsetHeight || 56;
  const baseBottom = 20; // offset gốc bottom: 20px
  const margin = 4; // chừa lề an toàn
  const baseTop = window.innerHeight - baseBottom - height;
  yOffset = Math.max(margin - baseTop, Math.min(yOffset, baseBottom - margin));
}

function drag(e) {
  if (!isDragging) return;
  e.preventDefault();

  currentX = e.clientX - startX;
  currentY = e.clientY - startY;

  // Kiểm tra nếu thực sự có di chuyển
  if (Math.abs(currentX - xOffset) > 2 || Math.abs(currentY - yOffset) > 2) {
    hasMoved = true;
  }

  xOffset = currentX;
  yOffset = currentY;
  clampYOffset();

  if (!rafId) {
    rafId = requestAnimationFrame(updatePosition);
  }
}

function updatePosition() {
  // Sử dụng translate3d để cực kỳ mượt mà
  chatBtn.style.transform = `translate3d(${xOffset}px, ${yOffset}px, 0)`;
  rafId = null;
  repositionPopupIfOpen();
}

// Đặt popup sát bên bong bóng Hubie, luôn nằm gọn trong màn hình
function positionPopupNearBubble() {
  if (!chatBtn) return;
  const bubble = chatBtn.getBoundingClientRect();
  const frame = document.getElementById("chatbotFrame");
  if (!frame) return;

  const margin = 8;
  const gap = 10;
  const frameW = Math.min(window.innerWidth * 0.9, 380);
  const frameH = Math.min(window.innerHeight * 0.7, 520);

  // Ngang: mở về bên phải nếu đủ chỗ, không thì trồi sang trái, luôn giữ trong màn hình
  let left = bubble.left;
  if (left + frameW > window.innerWidth - margin) {
    left = bubble.right - frameW;
  }
  left = Math.max(margin, Math.min(left, window.innerWidth - frameW - margin));

  // Dọc: ưu tiên mở phía trên bong bóng, thiếu chỗ thì mở phía dưới
  let top = bubble.top - frameH - gap;
  if (top < margin) {
    top = bubble.bottom + gap;
  }
  top = Math.max(margin, Math.min(top, window.innerHeight - frameH - margin));

  frame.style.left = left + "px";
  frame.style.top = top + "px";
  frame.style.bottom = "auto";
  frame.style.width = frameW + "px";
  frame.style.height = frameH + "px";
}

// Chỉ chạy khi popup đang mở (không ảnh hưởng khi đóng)
function repositionPopupIfOpen() {
  const fr = document.getElementById("chatbotFrame");
  if (fr && fr.style.display !== "none") {
    positionPopupNearBubble();
  }
}

function dragEnd() {
  if (!isDragging) return;

  isDragging = false;
  chatBtn.style.cursor = "grab";

  // Hiệu ứng "hít" vào cạnh gần nhất (trái hoặc phải)
  chatBtn.style.transition = "transform 0.4s cubic-bezier(0.18, 0.89, 0.32, 1.28)";

  const rect = chatBtn.getBoundingClientRect();
  const middle = window.innerWidth / 2;

  if (rect.left + rect.width / 2 > middle) {
    // Hít lề phải
    xOffset = window.innerWidth - rect.width - 40;
  } else {
    // Hít lề trái
    xOffset = 0;
  }

  clampYOffset();
  updatePosition();
}

// Khi đổi kích thước cửa sổ, giữ bong bóng nằm gọn trong màn hình
if (chatBtn) {
  window.addEventListener("resize", () => {
    clampYOffset();
    updatePosition();
  });
}

if (overlay) {
  overlay.addEventListener("click", () => {
    frame.style.display = "none";
    overlay.style.display = "none";
    lhUnlockBodyScroll();
  });
}
// ==================== CODE ĐIỀU KHIỂN SLIDESHOW TRANG CHỦ ====================
let currentHomeSlide = 0;
let homeSlideshowInterval = null;

function startHomeSlideshow() {
  const images = document.querySelectorAll('.slide-img');
  const texts = document.querySelectorAll('.slide-text-block');

  // Nếu không ở tab home hoặc không tìm thấy slide thì dừng lại không chạy lỗi code
  if (!images.length || !texts.length) return;

  // Xóa interval cũ nếu có để tránh bị nhảy nhanh dồn dập
  if (homeSlideshowInterval) clearInterval(homeSlideshowInterval);

  homeSlideshowInterval = setInterval(() => {
    // Gỡ class active của slide hiện tại
    images[currentHomeSlide].classList.remove('active');
    texts[currentHomeSlide].classList.remove('active');
    
    // Tăng chỉ số slide (vòng lặp)
    currentHomeSlide = (currentHomeSlide + 1) % images.length;
    
    // Thêm class active cho slide kế tiếp
    images[currentHomeSlide].classList.add('active');
    texts[currentHomeSlide].classList.add('active');
  }, 4000); // 4 giây tự chuyển ảnh một lần
}

// Gọi kích hoạt slideshow khi trang web vừa hoàn thành việc render (Hết loading screen)
// Bạn có thể kích hoạt nó bằng cách gọi hàm `startHomeSlideshow()` ngay sau khi ứng dụng sẵn sàng.
document.addEventListener('DOMContentLoaded', () => {
    // Có thể check thêm điều kiện tùy thuộc logic định tuyến của bạn
    startHomeSlideshow();
});
// ==================== LOGIC ĐIỀU KHIỂN POPUP GÓC HUBIE AI ====================
function toggleHubieChat() {
  if (window.__lhGuest) {
    if (typeof showGuestDeepLinkModal === "function") showGuestDeepLinkModal();
    return;
  }
  const frame = document.getElementById("chatbotFrame");
  const overlay = document.getElementById("chatOverlay");
  if (!frame || !overlay) return;

  if (frame.style.display === "none" || frame.style.display === "") {
    // Ép iframe nạp/gọi lại file AI.html trực tiếp để trị dứt điểm lỗi trắng màn hình
    frame.src = "/pages/features/AI.html?v=2";
    positionPopupNearBubble();

    // Hiển thị popup góc và lớp overlay
    frame.style.display = "block";
    overlay.style.display = "block";
    lhLockBodyScroll();
  } else {
    // Ẩn khung chat khi đóng
    frame.style.display = "none";
    overlay.style.display = "none";
    lhUnlockBodyScroll();
  }
}

// Gắn sự kiện kích hoạt mượt mà vào nút chatButton
const chatBtnEl = document.getElementById("chatButton");
if (chatBtnEl) {
  chatBtnEl.addEventListener("pointerup", (e) => {
    if (typeof isDragging !== "undefined" && isDragging) {
      return; // Đang kéo thả nút đi chỗ khác thì không mở chat
    }
    toggleHubieChat(); // Click/Chạm cố định thì bung chatbox
  });
}

/*
 * ============================================================================
 * GỘP TỪ account-popup.js (11/2024: gộp 2 file JS của index.html thành 1)
 * Trước đây index.html load hai file: script.js rồi account-popup.js
 * (cùng thứ tự defer). Thứ tự code giữ nguyên -> hành vi không đổi.
 * ============================================================================
 */
(function () {
  const STORE_KEYS = {
    glass: "cc_glass",
    reduce: "cc_reduce",
    volume: "cc_volume"
  };

  const prefersReduced = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  function loadReducePref() {
    const v = localStorage.getItem(STORE_KEYS.reduce);
    if (v === "on") return true;
    if (v === "off") return false;
    return prefersReduced;
  }

  const prefs = {
    glass: localStorage.getItem(STORE_KEYS.glass) !== "off",
    reduce: loadReducePref()
  };

  const TRACKS = [
    { id: "7NOSDKb0HlU", name: "Lofi Beats", sub: "Radio 24/7 · Chillhop", icon: "🎧" },
    { id: "F9YF5gYj7so", name: "Piano", sub: "Piano du dương, dễ tập trung", icon: "🎹" },
    { id: "4bskZYoO0N0", name: "Thiên nhiên", sub: "Mưa & suối rừng, thư giãn", icon: "🌿" },
    { id: "LTFEmIIOvNQ", name: "Cafe", sub: "Không gian quán cà phê", icon: "☕" },
    { id: "PRAGLqfNK1o", name: "Jazz", sub: "Bossa nova ngọt ngào, ấm áp", icon: "🎷" }
  ];

  const ADMIN_PANEL_URL = "/pages/admin/administrator.html";
  const TEACHER_PANEL_URL = "/pages/teacher/";

  function applyPrefs() {
    document.body.classList.toggle("cc-glass-off", !prefs.glass);
    document.body.classList.toggle("cc-reduced", prefs.reduce);
    const glass = document.getElementById("ccGlassToggle");
    const reduce = document.getElementById("ccReduceToggle");
    if (glass) glass.checked = prefs.glass;
    if (reduce) reduce.checked = prefs.reduce;
  }

  function notifyPrefChange(message) {
    try { lhToast(message, { type: "info", title: "Giao diện", durationMs: 2500 }); } catch (e) {}
  }

  function bindPrefs() {
    const glass = document.getElementById("ccGlassToggle");
    if (glass) {
      glass.addEventListener("change", function () {
        prefs.glass = glass.checked;
        localStorage.setItem(STORE_KEYS.glass, prefs.glass ? "on" : "off");
        document.body.classList.toggle("cc-glass-off", !prefs.glass);
        notifyPrefChange(prefs.glass ? "Đã bật hiệu ứng kính mờ." : "Đã tắt hiệu ứng kính mờ.");
      });
    }
    const reduce = document.getElementById("ccReduceToggle");
    if (reduce) {
      reduce.addEventListener("change", function () {
        prefs.reduce = reduce.checked;
        localStorage.setItem(STORE_KEYS.reduce, prefs.reduce ? "on" : "off");
        document.body.classList.toggle("cc-reduced", prefs.reduce);
        notifyPrefChange(prefs.reduce ? "Đã bật giảm chuyển động." : "Đã tắt giảm chuyển động.");
        try { if (typeof window.syncReducedMotionToIframes === "function") window.syncReducedMotionToIframes(); } catch (e) {}
      });
    }
  }

  function bindDrawerActions() {
    const pop = document.getElementById("userPopup");
    if (!pop) return;

    pop.addEventListener("click", function (e) {
      const t = e.target.closest("[data-cc-close],[data-cc-back],[data-cc-go],[data-cc-profile],[data-cc-qr],[data-cc-install],[data-cc-admin],[data-cc-teacher],[data-cc-logout]");
      if (!t) return;

      if (t.closest("[data-cc-close]")) { closeUserPopup(); return; }
      if (t.closest("[data-cc-back]")) { ccShowPage("main"); return; }

      const go = t.closest("[data-cc-go]");
      if (go) { ccShowPage(go.getAttribute("data-cc-go")); return; }

      if (t.closest("[data-cc-profile]")) {
        window.location.href = "/pages/user/profile.html";
        return;
      }
      if (t.closest("[data-cc-qr]")) {
        if (typeof window.openQrModal === "function") window.openQrModal();
        return;
      }
      if (t.closest("[data-cc-install]")) { doInstallApp(); return; }
      if (t.closest("[data-cc-admin]")) { window.open(ADMIN_PANEL_URL, "_blank"); return; }
      if (t.closest("[data-cc-teacher]")) { window.open(TEACHER_PANEL_URL, "_blank"); return; }
      if (t.closest("[data-cc-logout]")) { openLogoutConfirm(); return; }
    });

    // keep overlay click in sync (overlay is outside popup)
    const ov = document.getElementById("ccOverlay");
    if (ov) ov.addEventListener("click", function(){ closeUserPopup(); });
  }

  const music = {
    index: 0,
    playing: false,
    player: null,
    ready: false,
    pending: null,
    apiError: false,
    sourceType: "yt",
    isCustom: false,
    customName: "",
    audio: document.getElementById("ccCustomAudio"),
    volume: Number(localStorage.getItem(STORE_KEYS.volume)) || 70,
    shuffle: false,
    repeat: false,
    muted: false,
    lastVolume: Number(localStorage.getItem(STORE_KEYS.volume)) || 70
  };

  function fmtTime(sec) {
    sec = Math.max(0, Math.floor(Number(sec) || 0));
    const m = String(Math.floor(sec / 60)).padStart(2, "0");
    const s = String(sec % 60).padStart(2, "0");
    return m + ":" + s;
  }

  function loadYoutubeApi() {
    return new Promise(function (resolve, reject) {
      if (window.YT && window.YT.Player) { resolve(); return; }
      let done = false;
      const prev = window.onYouTubeIframeAPIReady;
      window.onYouTubeIframeAPIReady = function () {
        if (done) return;
        done = true;
        if (prev) prev();
        resolve();
      };
      const old = document.getElementById("cc-yt-api");
      if (old && old.parentNode) old.parentNode.removeChild(old);
      const s = document.createElement("script");
      s.id = "cc-yt-api";
      s.src = "https://www.youtube.com/iframe_api";
      let timer = null;
      function finish(err) {
        if (done) return;
        done = true;
        if (timer) clearTimeout(timer);
        const node = document.getElementById("cc-yt-api");
        if (node && node.parentNode) node.parentNode.removeChild(node);
        reject(err);
      }
      s.onerror = function () { finish(new Error("load")); };
      timer = setTimeout(function () { finish(new Error("timeout")); }, 15000);
      document.head.appendChild(s);
    });
  }

  function ensurePlayer() {
    return loadYoutubeApi().then(function () {
      if (music.player) return true;
      const holder = document.getElementById("ccYtPlayer");
      if (!holder) return false;
      const track = TRACKS[music.index];
      music.player = new YT.Player("ccYtPlayer", {
        height: "200",
        width: "200",
        videoId: track.id,
        playerVars: { autoplay: 0, rel: 0, playsinline: 1 },
        events: {
          onReady: function (e) {
            music.ready = true;
            e.target.setVolume(music.volume);
            const pending = music.pending;
            music.pending = null;
            if (pending && pending.type === "custom") {
              e.target.loadVideoById(pending.id, 0);
              e.target.playVideo();
              return;
            }
            if (pending && pending.type === "track") {
              if (pending.autoPlay) e.target.loadVideoById(TRACKS[music.index].id);
              else e.target.cueVideoById(TRACKS[music.index].id);
              if (pending.autoPlay) e.target.playVideo();
              return;
            }
            if (music.playing) e.target.playVideo();
          },
          onStateChange: function (e) {
            music.playing = e.data === YT.PlayerState.PLAYING;
            if (music.isCustom && e.data === YT.PlayerState.PLAYING) {
              try {
                const d = e.target.getVideoData();
                if (d && d.title && !music.customName) music.customName = d.title;
              } catch (err) {}
            }
            updateMusicUI();
            if (e.data === YT.PlayerState.ENDED) handleTrackEnded();
          },
          onError: function () {
            music.ready = false;
            music.playing = false;
            music.pending = null;
            updateMusicUI();
            const err = document.getElementById("ccYtError");
            if (err) err.textContent = "Video không khả dụng. Bạn có thể thử nguồn khác.";
            if (music.isCustom) notifyMusic("Video không khả dụng. Hãy thử link khác nhé!", "error");
          }
        }
      });
      return true;
    }).catch(function () {
      music.apiError = true;
      return false;
    });
  }

  function handleTrackEnded() {
    if (music.repeat) {
      if (music.sourceType === "audio" && music.audio && music.audio.src) {
        music.audio.currentTime = 0;
        music.audio.play().catch(function(){});
      } else if (music.player && music.ready) {
        music.player.seekTo(0, true);
        music.player.playVideo();
      }
      return;
    }
    nextTrack();
  }

  function togglePlay() {
    const err = document.getElementById("ccYtError");
    if (err) err.textContent = "";
    if (music.sourceType === "audio" && music.audio && music.audio.src) {
      if (music.playing) {
        music.audio.pause();
      } else {
        music.audio.play().catch(function () {});
      }
      return;
    }
    if (music.player) {
      if (!music.ready) {
        music.playing = true;
        updateMusicUI();
        return;
      }
      if (music.playing) {
        music.player.pauseVideo();
      } else {
        music.player.playVideo();
      }
      return;
    }
    ensurePlayer().then(function (ok) {
      if (!ok) {
        music.playing = false;
        updateMusicUI();
        if (err) {
          err.textContent = location.protocol === "file:"
            ? "YouTube chỉ chạy trên bản đã deploy (https). Mở learnhubpf.pages.dev để nghe nhạc."
            : "Không thể kết nối YouTube. Hãy mở trực tiếp trên YouTube.";
        }
        window.open("https://www.youtube.com/watch?v=" + TRACKS[music.index].id, "_blank");
      } else {
        music.playing = true;
        if (music.player && music.ready) music.player.playVideo();
        updateMusicUI();
      }
    });
  }

  function selectTrack(i, autoPlay) {
    if (i < 0) i = TRACKS.length - 1;
    if (i >= TRACKS.length) i = 0;
    music.index = i;
    music.isCustom = false;
    music.customName = "";
    music.sourceType = "yt";
    music.playing = false;
    stopCustomAudio();
    const err = document.getElementById("ccYtError");
    if (err) err.textContent = "";
    updateMusicUI();
    if (music.player) {
      if (!music.ready) {
        music.pending = { type: "track", autoPlay: !!autoPlay };
        music.playing = !!autoPlay;
        updateMusicUI();
        return;
      }
      if (autoPlay) music.player.loadVideoById(TRACKS[i].id);
      else music.player.cueVideoById(TRACKS[i].id);
    } else if (autoPlay) {
      ensurePlayer().then(function (ok) {
        if (ok && music.player && music.ready && !music.isCustom && music.index === i) {
          music.player.loadVideoById(TRACKS[music.index].id);
          music.playing = true;
          music.player.playVideo();
          updateMusicUI();
        }
      });
    }
  }

  function nextTrack() {
    if (music.shuffle && TRACKS.length > 1) {
      let n = music.index;
      while (n === music.index) n = Math.floor(Math.random() * TRACKS.length);
      selectTrack(n, true);
      return;
    }
    selectTrack(music.index + 1, true);
  }
  function prevTrack() { selectTrack(music.index - 1, true); }

  function stopCustomAudio() {
    if (!music.audio) return;
    music.audio.pause();
    music.audio.removeAttribute("src");
    try { music.audio.load(); } catch (e) {}
  }

  function extractYoutubeId(url) {
    const m = url.match(/(?:youtu\.be\/|youtube\.com\/(?:watch\?(?:.*&)?v=|embed\/|shorts\/))([\w-]{11})/);
    return m ? m[1] : null;
  }

  function titleFromUrl(url) {
    try {
      const u = new URL(url);
      let name = decodeURIComponent((u.pathname.split("/").pop() || "").trim());
      if (!name && u.hostname) name = u.hostname;
      name = name.replace(/\.[a-z0-9]{2,5}$/i, "").replace(/[-_]+/g, " ").trim();
      if (name) return name;
    } catch (e) {}
    return "Nhạc tuỳ chỉnh";
  }

  function notifyMusic(message, type) {
    try { lhToast(message, { type: type || "info", title: "Âm nhạc" }); } catch (e) {}
  }

  function playCustom() {
    const input = document.getElementById("ccCustomUrl");
    const err = document.getElementById("ccYtError");
    const url = input ? input.value.trim() : "";
    if (err) err.textContent = "";
    if (!url) {
      if (input) input.focus();
      notifyMusic("Bạn chưa dán link nào cả! Hãy dán link YouTube hoặc link nhạc vào ô trên.", "warning");
      return;
    }
    const id = extractYoutubeId(url);
    if (id) {
      stopCustomAudio();
      music.sourceType = "yt";
      music.isCustom = true;
      music.customName = "";
      const run = function () {
        if (music.player && !music.ready) {
          music.pending = { type: "custom", id: id };
          music.playing = true;
          updateMusicUI();
          return;
        }
        if (music.player) {
          music.player.loadVideoById(id, 0);
          music.player.playVideo();
          music.playing = true;
          try {
            const d = music.player.getVideoData();
            if (d && d.title) music.customName = d.title;
          } catch (e) {}
          updateMusicUI();
          notifyMusic('Đang phát từ link của bạn: "' + (music.customName || "Nhạc tuỳ chỉnh") + '"', "success");
          setTimeout(function () {
            if (music.isCustom && !music.customName) {
              try {
                const d = music.player.getVideoData();
                if (d && d.title) music.customName = d.title;
                updateMusicUI();
              } catch (e) {}
            }
          }, 1200);
        }
      };
      if (music.player) {
        run();
      } else {
        ensurePlayer().then(function (ok) {
          if (!ok) {
            music.playing = false;
            updateMusicUI();
            notifyMusic("Không thể kết nối YouTube. Kiểm tra mạng rồi thử lại nhé!", "error");
          } else {
            run();
          }
        });
      }
      return;
    }
    if (music.audio) {
      if (music.player && music.ready) music.player.pauseVideo();
      music.sourceType = "audio";
      music.isCustom = true;
      music.customName = titleFromUrl(url);
      music.audio.src = url;
      music.audio.volume = music.muted ? 0 : (music.volume / 100);
      music.audio.play().then(function () {
        music.playing = true;
        updateMusicUI();
        notifyMusic('Đang phát từ link của bạn: "' + music.customName + '"', "success");
      }).catch(function () {
        music.playing = false;
        updateMusicUI();
        notifyMusic("Không phát được link này. Hãy thử link YouTube nhé!", "error");
      });
      return;
    }
    notifyMusic("Không nhận diện được link. Hãy kiểm tra lại đường dẫn nhé!", "error");
  }

  function updateMusicUI() {
    const nowTitle = document.getElementById("ccNowTitle");
    const nowSub = document.getElementById("ccNowSub");
    const nowIcon = document.getElementById("ccNowIcon");
    const playBtn = document.getElementById("ccPlayBtn");
    const tracks = document.querySelectorAll(".cc-track");
    const miniTitle = document.getElementById("ccMiniTitle");
    const miniSub = document.getElementById("ccMiniSub");
    const miniArt = document.getElementById("ccMiniArt");
    const miniPlay = document.getElementById("ccMiniPlay");
    const pop = document.getElementById("userPopup");

    let title = "";
    let sub = "";
    let iconHtml = "??";

    if (music.isCustom) {
      title = music.customName || "Nhạc tuỳ chỉnh";
      var sourceLabels = { yt: "Đang phát từ YouTube", audio: "Đang phát link trực tiếp" };
      sub = sourceLabels[music.sourceType] || "Nhạc tuỳ chỉnh";
      iconHtml = music.sourceType === "yt"
        ? '<i class="fa-brands fa-youtube" style="color:#ff0000;font-size:26px"></i>'
        : '<i class="fa-solid fa-link" style="color:#db2777;font-size:22px"></i>';
    } else {
      const track = TRACKS[music.index];
      title = track.name;
      sub = track.sub;
      iconHtml = track.icon;
    }

    if (nowTitle) nowTitle.textContent = title;
    if (nowSub) nowSub.textContent = sub;
    if (nowIcon) nowIcon.innerHTML = iconHtml;
    if (miniTitle) miniTitle.textContent = title;
    if (miniSub) miniSub.textContent = sub;
    if (miniArt) miniArt.innerHTML = iconHtml;

    if (playBtn) playBtn.innerHTML = music.playing ? '<i class="fa-solid fa-pause"></i>' : '<i class="fa-solid fa-play"></i>';
    if (miniPlay) miniPlay.innerHTML = music.playing
      ? '<svg class="cc-i" viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5v14M16 5v14"/></svg>'
      : '<svg class="cc-i" viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5v14l11-7z"/></svg>';

    tracks.forEach(function (t, i) {
      t.classList.toggle("cc-active", !music.isCustom && i === music.index);
    });

    if (pop) pop.classList.toggle("is-playing", !!music.playing);

    const shuf = document.getElementById("ccShuffleBtn");
    const rep = document.getElementById("ccRepeatBtn");
    if (shuf) shuf.setAttribute("aria-pressed", music.shuffle ? "true" : "false");
    if (rep) rep.setAttribute("aria-pressed", music.repeat ? "true" : "false");
  }

  function initMusic() {
    const listWrap = document.getElementById("ccTrackList");
    if (!listWrap) return;
    listWrap.innerHTML = "";
    TRACKS.forEach(function (track, i) {
      const row = document.createElement("button");
      row.type = "button";
      row.className = "cc-track" + (i === music.index ? " cc-active" : "");
      row.innerHTML =
        '<span class="cc-track-icon">' + track.icon + '</span>' +
        '<span class="cc-track-meta"><span class="cc-track-name">' + track.name + '</span><span class="cc-track-sub">' + track.sub + '</span></span>' +
        '<span class="cc-track-eq" aria-hidden="true"><span></span><span></span><span></span></span>';
      row.addEventListener("click", function () { selectTrack(i, true); });
      listWrap.appendChild(row);
    });

    const playBtn = document.getElementById("ccPlayBtn");
    const nextBtn = document.getElementById("ccNextBtn");
    const prevBtn = document.getElementById("ccPrevBtn");
    const vol = document.getElementById("ccVolume");
    const progress = document.getElementById("ccProgress");
    const shuf = document.getElementById("ccShuffleBtn");
    const rep = document.getElementById("ccRepeatBtn");
    const muteBtn = document.getElementById("ccMuteBtn");
    const miniPlay = document.getElementById("ccMiniPlay");
    const miniNext = document.getElementById("ccMiniNext");

    if (playBtn) playBtn.addEventListener("click", togglePlay);
    if (miniPlay) miniPlay.addEventListener("click", function(e){ e.stopPropagation(); togglePlay(); });
    if (nextBtn) nextBtn.addEventListener("click", nextTrack);
    if (miniNext) miniNext.addEventListener("click", function(e){ e.stopPropagation(); nextTrack(); });
    if (prevBtn) prevBtn.addEventListener("click", prevTrack);
    if (shuf) shuf.addEventListener("click", function(){ music.shuffle = !music.shuffle; updateMusicUI(); });
    if (rep) rep.addEventListener("click", function(){ music.repeat = !music.repeat; updateMusicUI(); });

    if (vol) {
      vol.value = music.volume;
      var volIcon = document.getElementById("ccVolumeIcon");
      function updateVolumeIcon(v) {
        if (!volIcon) return;
        const muted = music.muted || v <= 0;
        var cls = muted ? "fa-volume-xmark"
          : v <= 33 ? "fa-volume-off"
          : v <= 66 ? "fa-volume-low"
          : "fa-volume-high";
        volIcon.className = "fa-solid " + cls;
        volIcon.style.color = muted ? "#ef4444" : "";
      }
      updateVolumeIcon(music.volume);

      vol.addEventListener("input", function () {
        music.volume = Number(vol.value);
        if (music.volume > 0) { music.muted = false; music.lastVolume = music.volume; }
        localStorage.setItem(STORE_KEYS.volume, String(music.volume));
        if (music.player && music.ready) music.player.setVolume(music.muted ? 0 : music.volume);
        if (music.audio && music.audio.src) music.audio.volume = music.muted ? 0 : (music.volume / 100);
        updateVolumeIcon(music.volume);
        if (muteBtn) muteBtn.setAttribute("aria-pressed", music.muted ? "true" : "false");
      });

      if (muteBtn) {
        muteBtn.addEventListener("click", function () {
          music.muted = !music.muted;
          if (!music.muted && music.volume <= 0) {
            music.volume = music.lastVolume > 0 ? music.lastVolume : 70;
            vol.value = music.volume;
          }
          if (music.player && music.ready) music.player.setVolume(music.muted ? 0 : music.volume);
          if (music.audio && music.audio.src) music.audio.volume = music.muted ? 0 : (music.volume / 100);
          muteBtn.setAttribute("aria-pressed", music.muted ? "true" : "false");
          updateVolumeIcon(music.volume);
        });
      }
    }

    if (progress) {
      progress.addEventListener("click", function (e) {
        const rect = progress.getBoundingClientRect();
        const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
        if (music.sourceType === "audio" && music.audio && music.audio.src) {
          const dur = music.audio.duration;
          if (isFinite(dur) && dur > 0) music.audio.currentTime = ratio * dur;
          return;
        }
        if (!music.player || !music.ready) return;
        const duration = music.player.getDuration();
        if (Number.isFinite(duration) && duration > 0) {
          music.player.seekTo(ratio * duration, true);
        }
      });
    }

    setInterval(function () {
      try {
        let cur, dur;
        if (music.sourceType === "audio" && music.audio && music.audio.src) {
          if (music.audio.paused) return;
          cur = music.audio.currentTime;
          dur = isFinite(music.audio.duration) ? music.audio.duration : 0;
        } else if (music.player && music.ready && music.playing) {
          cur = music.player.getCurrentTime();
          dur = music.player.getDuration();
        } else {
          return;
        }
        if (!Number.isFinite(cur)) return;
        const fill = document.getElementById("ccProgressFill");
        const curEl = document.getElementById("ccCurTime");
        const durEl = document.getElementById("ccDurTime");
        if (fill) fill.style.width = (dur > 0 ? (cur / dur) * 100 : 0) + "%";
        if (curEl) curEl.textContent = fmtTime(cur);
        if (durEl) durEl.textContent = Number.isFinite(dur) && dur > 0 ? fmtTime(dur) : "--:--";
      } catch (e) {}
    }, 500);

    const customPlay = document.getElementById("ccCustomPlay");
    const customUrl = document.getElementById("ccCustomUrl");
    const customClear = document.getElementById("ccCustomClear");
    if (customPlay) customPlay.addEventListener("click", playCustom);
    if (customUrl) {
      customUrl.addEventListener("keydown", function (e) {
        if (e.key === "Enter") { e.preventDefault(); playCustom(); }
      });
      customUrl.addEventListener("input", function () {
        if (customClear) customClear.style.display = customUrl.value ? "flex" : "none";
      });
    }
    if (customClear && customUrl) {
      customClear.addEventListener("click", function () {
        customUrl.value = "";
        customClear.style.display = "none";
        customUrl.focus();
      });
    }
    if (music.audio) {
      music.audio.addEventListener("play", function () { music.playing = true; updateMusicUI(); });
      music.audio.addEventListener("pause", function () { music.playing = false; updateMusicUI(); });
      music.audio.addEventListener("ended", function () { handleTrackEnded(); });
    }

    updateMusicUI();
  }

  let logoutProcessing = false; window.__ccLogoutProcessing = false;
  window.__ccLogoutProcessing = false;

  function openLogoutConfirm() {
    const dlg = document.getElementById("ccLogoutOverlay");
    if (!dlg) return;
    logoutProcessing = false;
    window.__ccLogoutProcessing = false;
    dlg.classList.remove("busy","done","out");
    const title = document.getElementById("ccLogoutTitle");
    const msg = document.getElementById("ccLogoutMsg");
    const cancelBtn = document.getElementById("ccLogoutCancel");
    const okBtn = document.getElementById("ccLogoutOk");
    const okLabel = document.getElementById("ccLogoutOkLabel");
    if (title) title.textContent = "Đăng xuất?";
    if (msg) msg.textContent = "Phiên đăng nhập này sẽ hết hạn, bạn có chắc chắn muốn đăng xuất chứ?";
    if (cancelBtn) { cancelBtn.disabled = false; cancelBtn.style.visibility = ""; }
    if (okBtn) { okBtn.disabled = false; }
    if (okLabel) okLabel.textContent = "Đăng xuất";
    if (typeof dlg.showModal === "function") {
      if (!dlg.open) dlg.showModal();
    } else {
      dlg.setAttribute("open", "");
    }
  }

  function closeLogoutConfirm(force) {
    const dlg = document.getElementById("ccLogoutOverlay");
    if (!dlg) return;
    if (logoutProcessing && !force) return;
    if (dlg.open) dlg.close();
    dlg.removeAttribute("open");
  }

  function initLogout() {
    const dlg = document.getElementById("ccLogoutOverlay");
    const cancelBtn = document.getElementById("ccLogoutCancel");
    const okBtn = document.getElementById("ccLogoutOk");
    const trigger = document.getElementById("ccLogoutBtn");

    if (trigger) trigger.addEventListener("click", openLogoutConfirm);

    if (dlg) {
      dlg.addEventListener("cancel", function (e) {
        if (logoutProcessing) e.preventDefault();
      });
      dlg.addEventListener("click", function (e) {
        if (logoutProcessing) return;
        if (e.target === dlg) closeLogoutConfirm();
      });
    }

    if (cancelBtn) cancelBtn.addEventListener("click", function () {
      if (logoutProcessing) return;
      closeLogoutConfirm();
    });

    if (okBtn) {
      okBtn.addEventListener("click", function () {
        if (logoutProcessing) return;
        logoutProcessing = true;
        window.__ccLogoutProcessing = true;
        const dlgEl = document.getElementById("ccLogoutOverlay");
        const title = document.getElementById("ccLogoutTitle");
        const msg = document.getElementById("ccLogoutMsg");
        const okLabel = document.getElementById("ccLogoutOkLabel");
        if (dlgEl) dlgEl.classList.add("busy");
        if (title) title.textContent = "Đang thoát…";
        if (msg) msg.textContent = "Đang đăng xuất tài khoản của bạn.";
        if (cancelBtn) cancelBtn.disabled = true;
        if (okBtn) okBtn.disabled = true;
        if (okLabel) okLabel.textContent = "Đang thoát…";

        const doSuccess = function () {
          const dlg2 = document.getElementById("ccLogoutOverlay");
          if (dlg2) { dlg2.classList.remove("busy"); dlg2.classList.add("done"); }
          if (title) title.textContent = "Hẹn gặp lại!";
          if (msg) msg.textContent = "Đăng xuất thành công. Đang chuyển trang...";
          setTimeout(function () {
            window.location.href = "index.html?loggedout=1";
          }, 1000);
        };
        const doError = function () {
          // Theo cách xử lý hiện tại: chuyển về trạng thái khách
          window.location.href = "index.html?loggedout=1";
        };

        if (typeof window.logout === "function") {
          Promise.resolve(window.logout({ onSuccess: doSuccess, onError: doError })).catch(function () {
            doError();
          });
        } else {
          doError();
        }
      });
    }
  }

  function checkAdmin() {
    const u = window.currentLearnHubUser;
    if (!u || !u.uid) return;
    if (!window.supabaseClient) return;
    window.supabaseClient.from("users")
      .select("role")
      .eq("id", u.uid)
      .maybeSingle()
      .then(function (res) {
        const role = res && res.data ? res.data.role : null;
        if (window.currentLearnHubUser) window.currentLearnHubUser.role = role;
        // Mặc định hiện cả hai; trang đích đã có chặn theo vai trò.
        const adminBtn = document.getElementById("ccNavAdmin");
        if (adminBtn) adminBtn.style.display = "";
        const teachBtn = document.getElementById("ccNavTeacher");
        if (teachBtn) teachBtn.style.display = "";
      })
      .catch(function () {});
  }

  function waitForUser() {
    if (window.currentLearnHubUser) { checkAdmin(); return; }
    let tries = 0;
    const iv = setInterval(function () {
      tries++;
      if (window.currentLearnHubUser) {
        clearInterval(iv);
        checkAdmin();
      } else if (tries >= 40) {
        clearInterval(iv);
      }
    }, 250);
  }

  function initVersion() {
    const el = document.getElementById("ccVersionText");
    if (el) el.textContent = "© 2026 LearnHub Platform · Control Center v3.2";
  }

  function isStandaloneDisplay() {
    return (window.matchMedia && window.matchMedia("(display-mode: standalone)").matches)
      || window.navigator.standalone === true;
  }

  function isIosSafari() {
    return /iphone|ipad|ipod/i.test(window.navigator.userAgent);
  }

  function updateInstallVisibility() {
    const btn = document.getElementById("ccNavInstall");
    const tiles = btn ? btn.closest(".cc-tiles") : null;
    if (!btn) return;
    if (isStandaloneDisplay()) {
      btn.style.display = "none";
      if (tiles) tiles.classList.toggle("install-hidden", true);
      return;
    }
    const canPrompt = !!window.__lhInstallPrompt;
    const show = !!(canPrompt || isIosSafari());
    btn.style.display = show ? "" : "none";
    if (tiles) tiles.classList.toggle("install-hidden", !show);
  }

  function doInstallApp() {
    const promptEvent = window.__lhInstallPrompt;
    if (promptEvent) {
      promptEvent.prompt();
      promptEvent.userChoice.then(function (choice) {
        window.__lhInstallPrompt = null;
        if (choice && choice.outcome === "accepted") {
          try { lhToast("Đã cài LearnHub lên thiết bị 🎉", { type: "success", title: "Cài đặt thành công" }); } catch (e) {}
        }
        updateInstallVisibility();
      }).catch(function () { updateInstallVisibility(); });
      return;
    }
    if (isIosSafari()) {
      try {
        lhToast('Trên iPhone: nhấn nút Chia sẻ ⎋ rồi chọn "Thêm vào Màn hình chính".', { type: "info", title: "Cài ứng dụng", durationMs: 6000 });
      } catch (e) {}
      return;
    }
    updateInstallVisibility();
  }

  function initInstallApp() {
    window.addEventListener("beforeinstallprompt", function (e) {
      e.preventDefault();
      window.__lhInstallPrompt = e;
      updateInstallVisibility();
    });
    window.addEventListener("appinstalled", function () {
      window.__lhInstallPrompt = null;
      updateInstallVisibility();
      try { lhToast("LearnHub đã được cài lên thiết bị.", { type: "success" }); } catch (e) {}
    });
    updateInstallVisibility();
  }

  applyPrefs();
  bindPrefs();
  bindDrawerActions();
  initMusic();
  initLogout();
  initVersion();
  initInstallApp();
  waitForUser();
})();
