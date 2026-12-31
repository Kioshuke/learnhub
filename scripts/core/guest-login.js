/* ============================================================
   Popup yêu cầu xác thực dùng chung cho khách (guest).
   - Giữ nguyên popup có sẵn, chỉ đổi tiêu đề / nội dung + cho phép
     các trang khác gọi lại.
   - Không query DB ở đây; chỉ đọc session Supabase do trang truyền vào.
   ============================================================ */

(function () {
  function topHref() {
    try {
      if (window.self !== window.top) return window.top.location.href;
    } catch (e) {}
    return window.location.href;
  }

  // Nếu đích là trang con (flashcard/phòng học/forum/tài liệu/...), đổi sang mở
  // trong web chính (index.html?open=...) để sau khi đăng nhập không bị "nhảy"
  // riêng qua trang con mà mở trong shell web chính.
  function resolveGuestRedirect(target) {
    try {
      var u = new URL(target, window.location.origin);
      var p = u.pathname.replace(/\\/g, "/").toLowerCase();
      if (/\/pages\/flashcard\/(hub|flash)\.html$/.test(p)) {
        var set = u.searchParams.get("set") || u.searchParams.get("id") || "";
        return window.location.origin + "/index.html?open=flash" + (set ? "&set=" + encodeURIComponent(set) : "");
      }
      if (/\/pages\/features\/phong-hoc\.html$/.test(p)) {
        var de = u.searchParams.get("de") || "";
        return window.location.origin + "/index.html?open=phong-hoc" + (de ? "&de=" + encodeURIComponent(de) : "");
      }
      if (/\/pages\/blog\/forum\.html$/.test(p)) return window.location.origin + "/index.html?open=forum";
      if (/\/pages\/features\/hubfile\.html$/.test(p)) return window.location.origin + "/index.html?open=tai-lieu";
      if (/\/pages\/blog\/blog\.html$/.test(p)) return window.location.origin + "/index.html?open=blog";
    } catch (e) {}
    return target;
  }

  window.showGuestLoginModal = function (redirectUrl) {
    var target = resolveGuestRedirect(redirectUrl || topHref());

    /* Nếu đang nhúng trong iframe của web chính -> nhờ trang cha hiện popup
       full màn hình thay vì hiện trong khung nhỏ. */
    try {
      if (window.self !== window.top && typeof window.parent.postMessage === "function") {
        window.parent.postMessage({ type: "LH_SHOW_GUEST_LOGIN", redirectUrl: target }, "*");
        return;
      }
    } catch (e) {}

    var modalId = "guestLoginModal";
    if (document.getElementById(modalId)) return;

    var overlay = document.createElement("div");
    overlay.id = modalId;
    overlay.style.cssText =
      "position:fixed;inset:0;z-index:99999;display:flex;align-items:center;justify-content:center;" +
      "background:rgba(0,0,0,.55);backdrop-filter:blur(2px);";

    var card = document.createElement("div");
    card.style.cssText =
      "background:#fff;border-radius:16px;padding:28px 24px;max-width:420px;width:90%;text-align:center;" +
      "box-shadow:0 20px 60px rgba(0,0,0,.3);";
    card.innerHTML =
      '<div style="width:64px;height:64px;margin:0 auto 12px;border-radius:50%;background:linear-gradient(135deg,#2563eb,#1d4ed8);display:flex;align-items:center;justify-content:center;color:#fff;font-size:28px;"><i class="fa-solid fa-lock"></i></div>' +
      '<h3 style="margin:0 0 8px;font-size:20px;font-weight:800;color:#0f172a;">Xác thực người dùng</h3>' +
      '<p style="margin:0 0 20px;color:#475569;font-size:14px;line-height:1.5;">Vui lòng đăng nhập hoặc đăng ký để sử dụng tính năng này!</p>' +
      '<div style="display:flex;gap:10px;justify-content:center;flex-wrap:wrap;">' +
        '<button type="button" id="guestLoginBackBtn" style="padding:10px 18px;border:1px solid #cbd5e1;background:#f1f5f9;border-radius:10px;cursor:pointer;font-weight:600;color:#475569;"><i class="fa-solid fa-arrow-left" style="margin-right:6px;"></i>Quay lại</button>' +
        '<button type="button" id="guestLoginGoBtn" style="padding:10px 18px;border:none;background:linear-gradient(135deg,#2563eb,#1d4ed8);color:#fff;border-radius:10px;cursor:pointer;font-weight:700;box-shadow:0 6px 16px rgba(37,99,235,.28);"><i class="fa-solid fa-right-to-bracket" style="margin-right:6px;"></i>Đăng nhập / Đăng ký</button>' +
      '</div>';

    overlay.appendChild(card);
    document.body.appendChild(overlay);

    var prevOverflow = document.body.style.overflow;
    overlay.setAttribute("data-prev-overflow", prevOverflow);
    document.body.style.overflow = "hidden";

    function closeModal() {
      var prev = overlay.getAttribute("data-prev-overflow") || "";
      if (document.body.contains(overlay)) overlay.remove();
      document.body.style.overflow = prev;
    }

    document.getElementById("guestLoginBackBtn").addEventListener("click", function () {
      closeModal();
      window.location.href = "/index.html";
    });

    document.getElementById("guestLoginGoBtn").addEventListener("click", function () {
      closeModal();
      window.location.href = "/pages/auth/login.html?redirect=" + encodeURIComponent(target);
    });
  };

  /* Tên cũ để deep link trên trang chủ không phải sửa chỗ gọi. */
  window.showGuestDeepLinkModal = window.showGuestLoginModal;

  /* Trang cha nhận yêu cầu hiện popup từ iframe. */
  window.addEventListener("message", function (event) {
    if (!event || !event.data || event.data.type !== "LH_SHOW_GUEST_LOGIN") return;
    window.showGuestLoginModal(event.data.redirectUrl || window.location.href);
  });

  /* Gate dùng chung: trả true nếu có session, ngược lại hiện popup rồi trả false. */
  window.lhGuestGate = async function (client, sessionInfo) {
    var session = sessionInfo;
    if (!session && client && client.auth && typeof client.auth.getSession === "function") {
      try {
        var res = await client.auth.getSession();
        session = res && res.data && res.data.session;
      } catch (e) {}
    }
    if (session && session.user) return true;
    window.showGuestLoginModal();
    return false;
  };
})();
