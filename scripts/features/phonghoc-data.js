/* ============================================================
   DỮ LIỆU PHÒNG HỌC  (element/phong-hoc.html)
   ------------------------------------------------------------
   ⭐ 8 MÔN HỌC + MÀU SẮC giờ đọc từ ELEMENT/subjects-data.js
      (window.LH_SUBJECTS) — KHÔNG khai báo màu ở đây nữa.
      Sửa môn/màu → sửa file subjects-data.js là đủ.
   ⭐ Bài TEST giờ đọc 100% từ database (bảng test_sets), card tự đổ qua
      list_published_test_sets — KHÔNG khai báo card test ở đây nữa.
   ⭐ Card KHÓA VIDEO tự đổ từ database (bảng video_cards) qua
      list_video_subjects + list_video_cards_by_subject; bấm "Xem video"
      mở trang pages/features/video-hub.html (KHÔNG khai báo ở đây).
   Không cần sửa gì trong phong-hoc.html — trang tự render từ file này.

   ── CARD - các trường ──
   - id          : định danh duy nhất (không trùng nhau)
   - title       : TÊN hiển thị trên card
   - description : Mô tả ngắn
   - icon        : icon Font Awesome, vd "fa-pen-fancy", "fa-play"...
   - iconBg      : (tùy chọn) ép màu nền icon, vd "#a78bfa"
   - status      : "done"    -> badge xanh "Hoàn thành"
                   "pending" -> badge vàng "Chưa hoàn thành"
   - disabled    : true -> nút xám "Sắp ra mắt" (không bấm được)
   - btnLabel    : (tùy chọn) chữ trên nút. Mặc định quiz = "Làm bài"
   - action      : hành vi khi bấm nút:
       { type: "quiz",  url: "..." }          -> nhúng trang làm bài (iframe)
   ============================================================ */

/* Dựng 8 môn từ nguồn global (subjects-data.js). Nếu thiếu file đó thì
   tự fallback ra danh sách cơ bản để trang không vỡ. */
(function () {
  var fallback = [
    { id: "ly",   name: "Vật Lý",   short: "Lý",   icon: "fa-atom",               color: "#2563eb" },
    { id: "sinh", name: "Sinh Học", short: "Sinh", icon: "fa-leaf",               color: "#16a34a" },
    { id: "tin",  name: "Tin Học",  short: "Tin",  icon: "fa-laptop-code",        color: "#7c3aed" },
    { id: "su",   name: "Lịch Sử",  short: "Sử",   icon: "fa-landmark",           color: "#ea580c" },
    { id: "hoa",  name: "Hoá Học",  short: "Hoá",  icon: "fa-flask",              color: "#dc2626" },
    { id: "anh",  name: "Anh Văn",  short: "Anh",  icon: "fa-language",           color: "#db2777" },
    { id: "toan", name: "Toán Học", short: "Toán", icon: "fa-square-root-variable", color: "#06b6d4" },
    { id: "khac", name: "Khác",     short: "Khác", icon: "fa-shapes",             color: "#0d9488" }
  ];

  var source = (window.LH_SUBJECTS && window.LH_SUBJECTS.length) ? window.LH_SUBJECTS : fallback;

  /* Nếu có card tĩnh bổ sung thì khai báo ở đây theo môn */
  var EXTRA_CARDS = {};

  window.PHONGHOC_SUBJECTS = source.map(function (s) {
    return {
      id: s.id,
      name: s.name,
      short: s.short,
      icon: s.icon,
      tabColor: s.color,
      cardColor: s.color,
      /* Card tĩnh (nếu có EXTRA_CARDS) + card test/khóa video tự đổ từ database */
      cards: EXTRA_CARDS[s.id] || []
    };
  });
})();

/* ============================================================
   Video bài giảng: card khóa video do Supabase đổ về,
   trang xem chi tiết: pages/features/video-hub.html
   ============================================================ */