/* ============================================================
   Thanh ticker trang chủ: thay chữ chào mừng tĩnh bằng 5 đề thi
   mới nhất từ RPC public.list_published_test_sets có sẵn.
   - Guest: chỉ hiện chữ cố định, KHÔNG gọi RPC / không tạo realtime.
   - Đã đăng nhập: chạy như cũ.
   Không tạo bảng/cột mới trong Supabase.
   ============================================================ */

import { escapeHtml } from "../core/supabase-config.js";

const MAX_ITEMS = 5;
const REFRESH_MS = 30000;
const PX_PER_SECOND = 130;   // chạy nhanh hơn một chút so với bản trước

const GUEST_TEXT =
  "Chào mừng bạn đến với Hệ sinh thái LearnHub Platform. Vui lòng đăng nhập/đăng ký để được trải nhiệm tối đa các tính năng!";

/* Khoảng cách cố định giữa mỗi lần lặp (kể cả đoạn nối vòng), dùng chung cho mọi track */
const GAP = "&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;";
let lastTickerHtml = "";
let lastTickerAsText = true;

const VN_FORMAT = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Asia/Ho_Chi_Minh",
  hourCycle: "h23",
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit"
});

let initSeq = 0;
let activeDispose = null;

function formatTimestamp(value) {
  const date = new Date(value);
  if (isNaN(date.getTime())) return null;
  const parts = {};
  VN_FORMAT.formatToParts(date).forEach(function (p) {
    if (p.type !== "literal") parts[p.type] = p.value;
  });
  return {
    time: parts.hour + ":" + parts.minute + ":" + parts.second,
    date: parts.day + "/" + parts.month + "/" + parts.year
  };
}

/* Trả về chuỗi HTML của tối đa 5 đề, mỗi đề là 1 .lh-ticker-text,
   nối nhau bằng <span class="sep">&lt;--&gt;</span>. */
export function formatLatestTestItems(rows) {
  const items = (rows || []).map(function (row) {
    if (!row) return null;
    const stamp = formatTimestamp(row.created_at);
    if (!stamp) return null;
    const name = String(row.name || "").trim() || "(Chưa có tên đề)";
    return '<span class="lh-ticker-text">Đã tải lên đề <strong class="test-name">' +
      escapeHtml(name) + "</strong> vào lúc " + stamp.time + " ngày " + stamp.date +
      "</span>";
  }).filter(Boolean);

  return items.map(function (item, i) {
    return item + (i < items.length - 1 ? '<span class="sep">&lt;--&gt;</span>' : "");
  }).join("");
}

function setTickerContent(el, html, asText) {
  // 2 track giống hệt nhau => animate -50% là vòng lặp liền mạch.
  // Mỗi track phải dài >= ô nhìn thì mới không bị trống/nhảy lúc đổi vòng;
  // lặp đủ số lần với cùng một GAP để khoảng cách giữa các dòng luôn đều.
  const safe = asText ? escapeHtml(String(html || "")) : String(html || "");
  lastTickerHtml = html || "";
  lastTickerAsText = !!asText;
  if (!safe) {
    el.innerHTML = "";
    return;
  }
  const unit = safe + GAP;
  const viewport = el.closest(".ticker-viewport");
  const sample = document.createElement("span");
  sample.className = "ticker-track";
  sample.innerHTML = unit;
  sample.style.cssText = "position:absolute;visibility:hidden;pointer-events:none";
  el.appendChild(sample);
  const unitWidth = sample.getBoundingClientRect().width || 900;
  sample.remove();
  const viewWidth = viewport ? viewport.clientWidth : window.innerWidth;
  const copies = Math.max(1, Math.ceil((viewWidth + 48) / unitWidth));
  const track = unit.repeat(copies);
  el.innerHTML = '<span class="ticker-track">' + track + '</span>' +
                 '<span class="ticker-track" aria-hidden="true">' + track + '</span>';
}

function setDuration(el) {
  // Hai track giống nhau: đi đúng 1 track (= 50% tổng chiều rộng) là hết 1 vòng.
  const track = el.querySelector('.ticker-track');
  const width = (track ? track.scrollWidth : (el.scrollWidth / 2)) || 1700;
  const secs = Math.min(90, Math.max(6, Math.round(width / PX_PER_SECOND)));
  const next = secs + "s";
  if (el.style.animationDuration === next) return;
  el.style.animationDuration = next;
  el.style.setProperty("--ticker-dur", next);
}

export function initTestUpdateTicker(supabaseClient) {
  const el = document.querySelector(".ticker-text");
  const container = el ? el.closest(".ticker-container") : null;
  if (!el || !supabaseClient) return Promise.resolve();

  const seq = ++initSeq;
  if (typeof activeDispose === "function") activeDispose();
  activeDispose = null;

  return Promise.resolve()
    .then(function () { return supabaseClient.auth.getSession(); })
    .then(function (res) {
      if (seq !== initSeq) return;
      const session = res && res.data && res.data.session;

      /* ---------- KHÁCH: chữ cố định, không đụng DB ---------- */
      if (!session || !session.user) {
        if (container) container.style.display = "";
        function setGuest() {
          setTickerContent(el, GUEST_TEXT, true);
          setDuration(el);
        }
        setGuest();
        if (document.fonts && document.fonts.ready) {
          document.fonts.ready.then(function () { if (seq === initSeq) setGuest(); });
        }
        let guestResizeTimer = null;
        function onGuestResize() {
          window.clearTimeout(guestResizeTimer);
          guestResizeTimer = window.setTimeout(setGuest, 250);
        }
        window.addEventListener("resize", onGuestResize);
        activeDispose = function () {
          window.clearTimeout(guestResizeTimer);
          window.removeEventListener("resize", onGuestResize);
        };
        return;
      }

      /* ---------- ĐÃ ĐĂNG NHẬP: chạy như cũ ---------- */
      let disposed = false;
      let requestId = 0;
      let refreshTimer = null;
      let resizeTimer = null;
      let channel = null;
      let inFlight = false;
      let lastRefreshAt = 0;

      function setDurationSafe() {
        if (!disposed) setDuration(el);
      }
      if (document.fonts && document.fonts.ready) document.fonts.ready.then(setDurationSafe);

      function apply(html) {
        if (html) {
          setTickerContent(el, html, false);
        } else {
          lastTickerHtml = "";
          el.innerHTML = "";
        }
        if (container) container.style.display = html ? "" : "none";
        if (html) requestAnimationFrame(setDurationSafe);
      }

      async function refresh() {
        if (disposed || document.hidden) return;
        // Gộp nhiều nguồn gọi cùng lúc (focus + visibilitychange + realtime + poll)
        // thành 1 request: đang gọi thì bỏ qua, và không gọi lại trong 2s.
        if (inFlight || Date.now() - lastRefreshAt < 2000) return;
        inFlight = true;
        const id = ++requestId;
        try {
          const { data, error } = await supabaseClient.rpc("list_published_test_sets");
          if (error) throw error;
          if (disposed || id !== requestId) return;
          const latest = (data || [])
            .filter(function (row) { return row && row.is_complete === true; })
            .sort(function (a, b) {
              return (Date.parse(b.created_at) || 0) - (Date.parse(a.created_at) || 0);
            })
            .slice(0, MAX_ITEMS);
          apply(formatLatestTestItems(latest));
        } catch (e) {
          console.warn("[test-update-ticker]", e && e.message ? e.message : e);
        } finally {
          inFlight = false;
          lastRefreshAt = Date.now();
        }
      }

      function onResize() {
        window.clearTimeout(resizeTimer);
        resizeTimer = window.setTimeout(function () {
          if (disposed) return;
          if (lastTickerHtml) setTickerContent(el, lastTickerHtml, lastTickerAsText);
          setDurationSafe();
        }, 250);
      }

      function onFocus() { refresh(); }
      function onVisibility() { if (!document.hidden) refresh(); }

      function dispose() {
        if (disposed) return;
        disposed = true;
        window.clearInterval(refreshTimer);
        window.clearTimeout(resizeTimer);
        window.removeEventListener("resize", onResize);
        window.removeEventListener("focus", onFocus);
        window.removeEventListener("pagehide", dispose);
        document.removeEventListener("visibilitychange", onVisibility);
        if (channel) {
          try { supabaseClient.removeChannel(channel); } catch (e) {}
          channel = null;
        }
      }
      activeDispose = dispose;

      window.addEventListener("resize", onResize);
      window.addEventListener("pagehide", dispose, { once: true });

      /* Realtime: nhận INSERT/UPDATE/DELETE khi bảng có trong publication.
         RLS có thể chặn event → vẫn giữ focus + polling dự phòng. */
      if (typeof supabaseClient.channel === "function") {
        try {
          channel = supabaseClient
            .channel("home-test-update-ticker")
            .on("postgres_changes", { event: "*", schema: "public", table: "test_sets" }, refresh)
            .subscribe();
        } catch (e) {
          channel = null;
        }
      }

      window.addEventListener("focus", onFocus);
      document.addEventListener("visibilitychange", onVisibility);
      refreshTimer = window.setInterval(refresh, REFRESH_MS);
      refresh();
    })
    .catch(function (e) {
      if (seq !== initSeq) return;
      console.warn("[test-update-ticker] getSession lỗi:", e && e.message ? e.message : e);
      if (container) container.style.display = "";
      setTickerContent(el, GUEST_TEXT, true);
      setDuration(el);
    });
}
