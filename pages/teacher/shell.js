/*
  shell.js — Thanh bên trái (sidebar) + thanh đầu (topbar) dùng chung
  cho toàn bộ khu vực Giáo viên.

  Cách dùng (mọi trang con):
    <div id="tcApp" class="teacher-app" style="display:none">
      <div class="teacher-canvas">
        <div class="tc-wrap">
          ... nội dung trang ...
        </div>
      </div>
    </div>
    <script src="shell.js"></script>   <!-- đặt SAU markup trên -->
    <script type="module"> ... logic trang ... </script>

  File này sẽ tự chèn aside.teacher-rail + div.tc-topbar kèm toàn bộ CSS
  của 2 phần đó. Khi trang con muốn được báo khi bấm menu, gán:
    window.onTeacherNav = function(key){ ... };
  key nhận: home | manage | fc | video | schedule | quiz | report.
  Người dùng cũng có thể gọi TeacherShell.setActive(key) sau khi đổi view.
*/
(function () {
  "use strict";

  var SCRIPT = (document.currentScript && document.currentScript.src) || "";
  var BASE = "";
  /* BASE là thư mục chứa file này: .../LearnHub/teacher/ */
  if (SCRIPT) {
    try { BASE = new URL(".", SCRIPT).href; } catch (e) {}
  }

  function toUrl(path) {
    if (BASE) {
      try { return new URL(path, BASE).href; } catch (e) {}
    }
    return path;
  }

  /* gốc LearnHub (1 cấp lên từ teacher/) */
  var ROOT = toUrl("..");
  var PICTURES = toUrl("../../assets/images/");
  var HOME_URL = toUrl("../../index.html");

  /* ===== DANH SÁCH MENU =====
     group: "main" = nhóm điều hướng chính, "sec" = nhóm phụ (sau đường phân cách) */
  var NAV = [
    { key: "home",    icon: "fa-table-cells-large",    label: "Tổng quan",             group: "main" },
    { key: "manage",  icon: "fa-chalkboard-user",      label: "Lớp học",               group: "main" },
    { key: "fc",      icon: "fa-layer-group",          label: "Flashcard",             group: "main" },
    { key: "video",   icon: "fa-clapperboard",         label: "Quản lý Video",         group: "main" },
    { key: "docs",    icon: "fa-book-open",            label: "Quản lý Tài liệu",      group: "main" },
    { key: "quiz",    icon: "fa-file-circle-check",    label: "Bài kiểm tra",          group: "main" },
    { key: "schedule", icon: "fa-calendar-days",       label: "Lịch học & thi",        group: "sec" },
    { key: "notice",   icon: "fa-bell",                label: "Thông báo môn học",     group: "sec" },
    { key: "report",  icon: "fa-chart-line",           label: "Báo cáo",             group: "sec" }
  ];

  /* ===== CSS CỦA SIDEBAR + TOPBAR ===== */
  var SHELL_CSS = [
    "",
    "#tcApp.teacher-app {",
    "  display: grid !important;",
    "  grid-template-columns: 256px minmax(0, 1fr);",
    "  min-height: 100vh;",
    "  background: #f8fafc;",
    "  transition: grid-template-columns 0.5s cubic-bezier(.2,.8,.2,1);",
    "}",
    "#tcApp.teacher-app[style*=\"display:none\"] { display: none !important; }",
    "",
    ".teacher-rail {",
    "  position: sticky;",
    "  top: 0;",
    "  height: 100vh;",
    "  display: flex;",
    "  flex-direction: column;",
    "  background: linear-gradient(180deg, #1d4ed8 0%, #1e40af 100%);",
    "  border-right: none;",
    "  padding: 24px 16px;",
    "  overflow-y: auto;",
    "  scrollbar-width: none;",
    "  -ms-overflow-style: none;",
    "  z-index: 40;",
    "  transition: padding 0.5s cubic-bezier(.2,.8,.2,1);",
    "}",
    ".teacher-rail::-webkit-scrollbar { display: none; width: 0; height: 0; }",
    ".teacher-identity {",
    "  display: flex;",
    "  align-items: center;",
    "  gap: 12px;",
    "  padding: 0 8px 24px;",
    "  border-bottom: 1px solid rgba(255,255,255,.16);",
    "  margin-bottom: 8px;",
    "  transition: padding 0.5s cubic-bezier(.2,.8,.2,1), gap 0.5s cubic-bezier(.2,.8,.2,1);",
    "}",
    ".teacher-identity img {",
    "  width: 40px;",
    "  height: 40px;",
    "  border-radius: 11px;",
    "  object-fit: cover;",
    "  background: rgba(255,255,255,.18);",
    "  padding: 2px;",
    "}",
    ".teacher-identity strong {",
    "  display: block;",
    "  font-size: 15px;",
    "  font-weight: 700;",
    "  color: #ffffff;",
    "  line-height: 1.2;",
    "}",
    ".teacher-identity span {",
    "  display: block;",
    "  font-size: 11px;",
    "  color: rgba(255,255,255,.82);",
    "  font-weight: 500;",
    "  margin-top: 1px;",
    "}",
    ".teacher-identity-text { flex: 1; min-width: 0; }",
    "",
    /* --- 2. Nút thu gọn / mở rộng thanh bên --- */
    ".rail-toggle {",
    "  flex-shrink: 0;",
    "  width: 30px;",
    "  height: 30px;",
    "  display: grid;",
    "  place-items: center;",
    "  border: 1px solid rgba(255,255,255,.22);",
    "  border-radius: 9px;",
    "  background: rgba(255,255,255,.12);",
    "  color: rgba(255,255,255,.92);",
    "  cursor: pointer;",
    "  transition: background 0.15s, color 0.15s, border-color 0.15s;",
    "}",
    ".rail-toggle:hover { background: rgba(255,255,255,.26); color: #ffffff; border-color: rgba(255,255,255,.4); }",
    ".rail-toggle i { font-size: 11px; transition: transform 0.22s ease; }",
    "",
    ".sidebar-search {",
    "  position: relative;",
    "  margin: 8px 0 20px;",
    "}",
    ".sidebar-search input {",
    "  width: 100%;",
    "  padding: 10px 14px 10px 38px;",
    "  border: 1px solid rgba(255,255,255,.22);",
    "  border-radius: 12px;",
    "  font-size: 13px;",
    "  font-family: inherit;",
    "  background: rgba(255,255,255,.14);",
    "  color: #ffffff;",
    "  outline: none;",
    "  transition: border-color 0.15s, box-shadow 0.15s;",
    "}",
    ".sidebar-search input::placeholder { color: rgba(255,255,255,.75); }",
    ".sidebar-search input:focus {",
    "  border-color: rgba(255,255,255,.55);",
    "  box-shadow: 0 0 0 3px rgba(255,255,255,.16);",
    "  background: rgba(255,255,255,.22);",
    "}",
    ".sidebar-search i {",
    "  position: absolute;",
    "  left: 13px;",
    "  top: 50%;",
    "  transform: translateY(-50%);",
    "  color: rgba(255,255,255,.75);",
    "  font-size: 13px;",
    "  pointer-events: none;",
    "}",
    "",
    ".teacher-nav {",
    "  display: flex;",
    "  flex-direction: column;",
    "  gap: 2px;",
    "  flex: 1;",
    "}",
    ".teacher-nav-label {",
    "  padding: 0 12px 8px;",
    "  font-size: 10px;",
    "  font-weight: 700;",
    "  letter-spacing: 0.08em;",
    "  text-transform: uppercase;",
    "  color: rgba(255,255,255,.8);",
    "}",
    ".teacher-nav button {",
    "  display: flex;",
    "  align-items: center;",
    "  gap: 12px;",
    "  width: 100%;",
    "  padding: 11px 14px;",
    "  border: none;",
    "  border-radius: 12px;",
    "  background: transparent;",
    "  color: rgba(255,255,255,.88);",
    "  font: 500 13.5px/1 'Inter', sans-serif;",
    "  text-align: left;",
    "  cursor: pointer;",
    "  transition: background 0.18s ease, color 0.18s ease, width 0.5s cubic-bezier(.2,.8,.2,1), height 0.5s cubic-bezier(.2,.8,.2,1), padding 0.5s cubic-bezier(.2,.8,.2,1), gap 0.5s cubic-bezier(.2,.8,.2,1);",
    "}",
    ".teacher-nav button i {",
    "  width: 18px;",
    "  text-align: center;",
    "  font-size: 14px;",
    "  flex-shrink: 0;",
    "}",
    ".teacher-nav button:hover {",
    "  background: rgba(255,255,255,.14);",
    "  color: #ffffff;",
    "}",
    ".teacher-nav button.active {",
    "  background: rgba(255,255,255,.22);",
    "  color: #ffffff;",
    "  font-weight: 600;",
    "  box-shadow: inset 0 0 0 1px rgba(255,255,255,.28);",
    "}",
    /* Mỗi mục giữ màu nhận diện riêng: chip sáng nổi trên nền xanh của thanh bên */
    ".teacher-nav button.active[data-nav=\"home\"] { background: #eef2ff; color: #4f46e5; box-shadow: none; }",
    ".teacher-nav button.active[data-nav=\"manage\"] { background: #e0f2fe; color: #0369a1; box-shadow: none; }",
    ".teacher-nav button.active[data-nav=\"fc\"] { background: #dcfce7; color: #15803d; box-shadow: none; }",
    ".teacher-nav button.active[data-nav=\"video\"] { background: #cffafe; color: #0e7490; box-shadow: none; }",
    ".teacher-nav button.active[data-nav=\"docs\"] { background: #ffedd5; color: #c2410c; box-shadow: none; }",
    ".teacher-nav button.active[data-nav=\"schedule\"] { background: #ffe4e6; color: #be123c; box-shadow: none; }",
    ".teacher-nav button.active[data-nav=\"notice\"] { background: #fef3c7; color: #b45309; box-shadow: none; }",
    ".teacher-nav button.active[data-nav=\"quiz\"] { background: #ede9fe; color: #6d28d9; box-shadow: none; }",
    ".teacher-nav button.active[data-nav=\"report\"] { background: #f1f5f9; color: #475569; box-shadow: none; }",
    "",
    /* --- 7. Đường phân cách giữa nhóm chính và nhóm phụ --- */
    ".teacher-nav-divider {",
    "  height: 1px;",
    "  background: rgba(255,255,255,.18);",
    "  margin: 10px 12px;",
    "}",
    "",
    /* --- 8. Workspace settings (ghim đáy thanh bên) --- */
    ".teacher-rail-foot {",
    "  margin-top: auto;",
    "  padding: 14px 0 0;",
    "  border-top: 1px solid rgba(255,255,255,.18);",
    "}",
    ".rail-foot-item {",
    "  display: flex;",
    "  align-items: center;",
    "  gap: 12px;",
    "  width: 100%;",
    "  padding: 11px 14px;",
    "  border-radius: 12px;",
    "  color: rgba(255,255,255,.88);",
    "  font-size: 13px;",
    "  font-weight: 600;",
    "  transition: width 0.5s cubic-bezier(.2,.8,.2,1), height 0.5s cubic-bezier(.2,.8,.2,1), padding 0.5s cubic-bezier(.2,.8,.2,1), gap 0.5s cubic-bezier(.2,.8,.2,1);",
    "}",
    ".rail-foot-item i {",
    "  width: 18px;",
    "  text-align: center;",
    "  font-size: 14px;",
    "  flex-shrink: 0;",
    "}",
    ".rail-foot-item em {",
    "  display: block;",
    "  font-style: normal;",
    "  font-size: 11px;",
    "  font-weight: 500;",
    "  color: rgba(255,255,255,.8);",
    "}",
    "",
    /* --- Chuyển động mượt cho chữ khi thu gọn / mở rộng --- */
    ".teacher-identity img,",
    ".teacher-identity-text,",
    ".teacher-nav button span,",
    ".rail-foot-item span {",
    "  overflow: hidden;",
    "  white-space: nowrap;",
    "  opacity: 1;",
    "  max-width: 260px;",
    "  transform: translateX(0);",
    "  transition: opacity 0.2s ease, transform 0.38s cubic-bezier(.2,.8,.2,1), max-width 0.38s cubic-bezier(.2,.8,.2,1);",
    "}",
    ".teacher-rail:not(.collapsed) .teacher-nav button span, #tcApp.teacher-app.mobile-rail-open .teacher-nav button span { transition: opacity 0.28s cubic-bezier(.2,.8,.2,1), transform 0.38s cubic-bezier(.2,.8,.2,1), max-width 0.4s cubic-bezier(.2,.8,.2,1); transition-delay: calc(.07s + var(--nav-index, 0) * 22ms); }",
    ".teacher-nav-label { overflow: hidden; opacity: 1; max-height: 40px; transition: opacity 0.2s ease, max-height 0.38s cubic-bezier(.2,.8,.2,1), padding 0.38s cubic-bezier(.2,.8,.2,1); }",
    ".teacher-nav-divider { overflow: hidden; opacity: 1; max-height: 20px; transition: opacity 0.2s ease, max-height 0.38s cubic-bezier(.2,.8,.2,1), margin 0.38s cubic-bezier(.2,.8,.2,1); }",
    ".sidebar-search { overflow: hidden; opacity: 1; max-height: 80px; transition: opacity 0.2s ease, max-height 0.38s cubic-bezier(.2,.8,.2,1), margin 0.38s cubic-bezier(.2,.8,.2,1); }",
    "",
    /* --- Trạng thái thu gọn (icon-only) --- */
    "#tcApp.teacher-app.rail-collapsed { grid-template-columns: 72px minmax(0, 1fr); }",
    ".teacher-rail.collapsed { padding: 20px 12px; }",
    ".teacher-rail.collapsed .teacher-identity { padding: 0 0 16px; justify-content: center; gap: 0; }",
    ".teacher-rail.collapsed .teacher-identity img,",
    ".teacher-rail.collapsed .teacher-identity-text,",
    ".teacher-rail.collapsed .teacher-nav button span,",
    ".teacher-rail.collapsed .rail-foot-item span { opacity: 0; max-width: 0; }",
    ".teacher-rail.collapsed .sidebar-search { opacity: 0; max-height: 0; margin-top: 0; margin-bottom: 0; }",
    ".teacher-rail.collapsed .teacher-nav-label { opacity: 0; max-height: 0; padding-top: 0; padding-bottom: 0; }",
    ".teacher-rail.collapsed .teacher-nav-divider { opacity: 0; max-height: 0; margin-top: 0; margin-bottom: 0; }",
    ".teacher-rail.collapsed .teacher-nav { align-items: center; }",
    ".teacher-rail.collapsed .teacher-nav button { width: 44px; height: 44px; padding: 0; justify-content: center; gap: 0; }",
    ".teacher-rail.collapsed .teacher-identity-text, .teacher-rail.collapsed .teacher-nav button span, .teacher-rail.collapsed .rail-foot-item span { transform: translateX(-6px); }",
    ".teacher-rail.collapsed .teacher-rail-foot { display: flex; justify-content: center; padding: 14px 0 0; }",
    ".teacher-rail.collapsed .rail-foot-item { width: 44px; height: 44px; padding: 0; justify-content: center; gap: 0; }",
    ".teacher-rail.collapsed .rail-toggle i { transform: rotate(180deg); }",
    "",
    ".teacher-canvas {",
    "  min-width: 0;",
    "  display: flex;",
    "  flex-direction: column;",
    "}",
    "#tcApp.teacher-app.teacher-embedded { display: block !important; min-height: 0; background: transparent; transition: none; }",
    "#tcApp.teacher-app.teacher-embedded .teacher-canvas { display: block; min-height: 0; }",
    "#tcApp.teacher-app.teacher-embedded .tc-wrap { max-width: none; width: 100%; margin: 0; padding: 16px 20px 32px; }",
    "",
    ".teacher-app .tc-topbar {",
    "  display: flex;",
    "  align-items: center;",
    "  gap: 16px;",
    "  min-height: 68px;",
    "  padding: 0 36px;",
    "  background: linear-gradient(135deg, #1d4ed8 0%, #1e40af 100%);",
    "  border-bottom: none;",
    "  box-shadow: 0 6px 16px -8px rgba(15,23,42,.35);",
    "  position: sticky;",
    "  top: 0;",
    "  z-index: 30;",
    "}",
    ".teacher-app .tc-topbar .tc-brand { display: none; }",
    ".teacher-app .tc-topbar .tc-spacer { margin-left: auto; }",
    "",
    "/* Khung tiêu đề tab hiển thị trên topbar */",
    ".teacher-app .tc-page-context {",
    "  --tc-page-bg: #ffffff;",
    "  --tc-page-fg: #4f46e5;",
    "  --tc-page-border: #e2e8f0;",
    "  --tc-page-icon-bg: #eef2ff;",
    "  display: flex;",
    "  align-items: center;",
    "  gap: 12px;",
    "  min-width: 0;",
    "  padding: 7px 14px 8px;",
    "  border: 1px solid var(--tc-page-border);",
    "  border-radius: 14px;",
    "  background: var(--tc-page-bg);",
    "  box-shadow: 0 10px 24px rgba(15,23,42,.16), inset 0 1px 0 rgba(255,255,255,.9);",
    "  transition: background 0.2s ease, border-color 0.2s ease, color 0.2s ease;",
    "}",
    ".teacher-app .tc-page-context[data-tone=\"home\"] { --tc-page-fg:#4f46e5; --tc-page-border:#c7d2fe; --tc-page-icon-bg:#eef2ff; }",
    ".teacher-app .tc-page-context[data-tone=\"manage\"] { --tc-page-fg:#0369a1; --tc-page-border:#bae6fd; --tc-page-icon-bg:#e0f2fe; }",
    ".teacher-app .tc-page-context[data-tone=\"fc\"] { --tc-page-fg:#15803d; --tc-page-border:#bbf7d0; --tc-page-icon-bg:#dcfce7; }",
    ".teacher-app .tc-page-context[data-tone=\"video\"] { --tc-page-fg:#0e7490; --tc-page-border:#a5f3fc; --tc-page-icon-bg:#cffafe; }",
    ".teacher-app .tc-page-context[data-tone=\"docs\"] { --tc-page-fg:#c2410c; --tc-page-border:#fed7aa; --tc-page-icon-bg:#ffedd5; }",
    ".teacher-app .tc-page-context[data-tone=\"schedule\"] { --tc-page-fg:#be123c; --tc-page-border:#fecdd3; --tc-page-icon-bg:#ffe4e6; }",
    ".teacher-app .tc-page-context[data-tone=\"notice\"] { --tc-page-fg:#b45309; --tc-page-border:#fde68a; --tc-page-icon-bg:#fef3c7; }",
    ".teacher-app .tc-page-context[data-tone=\"quiz\"] { --tc-page-fg:#6d28d9; --tc-page-border:#ddd6fe; --tc-page-icon-bg:#ede9fe; }",
    ".teacher-app .tc-page-context[data-tone=\"report\"] { --tc-page-fg:#475569; --tc-page-border:#e2e8f0; --tc-page-icon-bg:#f1f5f9; }",
    ".teacher-app .tc-page-icon {",
    "  flex: 0 0 36px;",
    "  width: 36px;",
    "  height: 36px;",
    "  display: grid;",
    "  place-items: center;",
    "  border-radius: 10px;",
    "  background: var(--tc-page-icon-bg);",
    "  color: var(--tc-page-fg);",
    "  font-size: 16px;",
    "  transition: background 0.2s ease, color 0.2s ease;",
    "}",
    ".teacher-app .tc-page-text { min-width: 0; }",
    ".teacher-app .tc-page-title {",
    "  margin: 0;",
    "  color: var(--tc-page-fg);",
    "  font-size: 16px;",
    "  font-weight: 800;",
    "  line-height: 1.2;",
    "  letter-spacing: -0.2px;",
    "  white-space: nowrap;",
    "  overflow: hidden;",
    "  text-overflow: ellipsis;",
    "  transition: color 0.2s ease;",
    "}",
    ".teacher-app .tc-page-desc {",
    "  margin: 2px 0 0;",
    "  max-width: min(56vw, 620px);",
    "  color: var(--tc-page-fg);",
    "  opacity: .76;",
    "  font-size: 11.5px;",
    "  font-weight: 500;",
    "  line-height: 1.35;",
    "  white-space: nowrap;",
    "  overflow: hidden;",
    "  text-overflow: ellipsis;",
    "  transition: color 0.2s ease;",
    "}",
    ".tc-mobile-rail-toggle { display: none; }",
    ".tc-topbar-user {",
    "  display: flex;",
    "  align-items: center;",
    "  gap: 10px;",
    "  margin-left: auto;",
    "}",
    ".tc-topbar-avatar {",
    "  width: 36px;",
    "  height: 36px;",
    "  border-radius: 50%;",
    "  background: rgba(255,255,255,.24);",
    "  color: #fff;",
    "  display: grid;",
    "  place-items: center;",
    "  font-weight: 700;",
    "  font-size: 14px;",
    "  flex-shrink: 0;",
    "}",
    ".tc-topbar-avatar-img {",
    "  width: 38px;",
    "  height: 38px;",
    "  border-radius: 50%;",
    "  object-fit: cover;",
    "  flex-shrink: 0;",
    "  border: 2px solid #fff;",
    "  box-shadow: 0 1px 3px rgba(0,0,0,0.12);",
    "}",
    ".tc-topbar-name {",
    "  font-size: 13px;",
    "  font-weight: 600;",
    "  color: #ffffff;",
    "}",
    ".tc-badge {",
    "  display: inline-flex;",
    "  align-items: center;",
    "  gap: 6px;",
    "  background: rgba(255,255,255,.18);",
    "  color: #ffffff;",
    "  border: 1px solid rgba(255,255,255,.32);",
    "  border-radius: 10px;",
    "  padding: 7px 14px;",
    "  font-size: 12px;",
    "  font-weight: 600;",
    "}",
    ".tc-badge i { font-size: 11px; }",
    "a.btn-home {",
    "  display: inline-flex;",
    "  align-items: center;",
    "  gap: 7px;",
    "  background: rgba(255,255,255,.18);",
    "  color: #ffffff;",
    "  border: 1px solid rgba(255,255,255,.34);",
    "  border-radius: 10px;",
    "  padding: 9px 16px;",
    "  text-decoration: none;",
    "  font-weight: 600;",
    "  font-size: 12.5px;",
    "  transition: background 0.15s, border-color 0.15s;",
    "}",
    "a.btn-home:hover {",
    "  background: rgba(255,255,255,.3);",
    "  border-color: rgba(255,255,255,.5);",
    "}",
    ".btn-home-mobile-icon { display: none; }",
    "",
    "@media (max-width: 1024px) {",
    "  #tcApp.teacher-app {",
    "    grid-template-columns: 72px minmax(0, 1fr);",
    "  }",
    "  .teacher-identity img,",
    "  .teacher-identity-text,",
    "  .teacher-nav button span,",
    "  .rail-foot-item span { opacity: 0; max-width: 0; }",
    "  .sidebar-search { opacity: 0; max-height: 0; margin-top: 0; margin-bottom: 0; }",
    "  .teacher-nav-label { opacity: 0; max-height: 0; padding-top: 0; padding-bottom: 0; }",
    "  .teacher-nav-divider { opacity: 0; max-height: 0; margin-top: 0; margin-bottom: 0; }",
    "  .rail-toggle { display: none; }",
    "  .teacher-rail {",
    "    padding: 20px 12px;",
    "    align-items: center;",
    "  }",
    "  .teacher-identity {",
    "    padding: 0 0 20px;",
    "    justify-content: center;",
    "    gap: 0;",
    "  }",
    "  .teacher-nav button {",
    "    width: 44px;",
    "    height: 44px;",
    "    padding: 0;",
    "    justify-content: center;",
    "    gap: 0;",
    "  }",
    "  .teacher-rail-foot { display: flex; justify-content: center; }",
    "  .rail-foot-item { width: 44px; height: 44px; padding: 0; justify-content: center; gap: 0; }",
    "  .teacher-app .tc-page-desc { max-width: 44vw; }",
    "}",
    "@media (max-width: 720px) {",
    "  #tcApp.teacher-app { display: block !important; }",
    "  .teacher-rail { display: flex !important; position: fixed; inset: 0 auto 0 0; width: 256px; height: 100dvh; transform: translateX(-100%); visibility: hidden; transition: transform 0.36s cubic-bezier(.2,.8,.2,1), visibility 0s linear 0.36s; }",
    "  .teacher-app .tc-topbar { padding: 8px 12px; min-height: 68px; gap: 8px; }",
    "  .teacher-app .tc-page-context { flex: 1 1 auto; min-width: 0; padding: 6px 4px; gap: 8px; }",
    "  .teacher-app .tc-page-icon { display: none; }",
    "  .teacher-app .tc-page-text { flex: 1 1 auto; min-width: 0; }",
    "  .teacher-app .tc-page-title { font-size: 14px; max-width: none; }",
    "  .teacher-app .tc-page-desc { display: block; max-width: none; font-size: 10px; }",
    "  .tc-topbar-user { flex: 0 0 auto; gap: 0; }",
    "  .tc-topbar-name, .tc-badge { display: none !important; }",
    "  .tc-topbar-avatar, .tc-topbar-avatar-img { width: 34px; height: 34px; }",
    "  a.btn-home { width: 38px; height: 38px; padding: 0; justify-content: center; gap: 0; font-size: 0; }",
    "  a.btn-home .btn-home-label { display: none; }",
    "  a.btn-home .btn-home-mobile-icon { display: inline-block; font-size: 16px; }",
    "  .tc-mobile-rail-toggle { display: grid; place-items: center; flex: 0 0 38px; width: 38px; height: 38px; border: 1px solid rgba(255,255,255,.34); border-radius: 10px; background: rgba(255,255,255,.18); color: #ffffff; cursor: pointer; }",
    "  #tcApp.teacher-app.mobile-rail-open .teacher-rail { transform: translateX(0); visibility: visible; transition: transform 0.36s cubic-bezier(.2,.8,.2,1), visibility 0s; padding: 24px 16px; align-items: stretch; overflow-y: auto; box-shadow: 8px 0 28px rgba(15,23,42,.18); }",
    "  #tcApp.teacher-app.mobile-rail-open .teacher-identity { padding: 0 8px 24px; justify-content: flex-start; gap: 12px; }",
    "  #tcApp.teacher-app.mobile-rail-open .teacher-identity img, #tcApp.teacher-app.mobile-rail-open .teacher-identity-text, #tcApp.teacher-app.mobile-rail-open .teacher-nav button span, #tcApp.teacher-app.mobile-rail-open .rail-foot-item span { opacity: 1; max-width: none; }",
    "  #tcApp.teacher-app.mobile-rail-open .sidebar-search { opacity: 1; max-height: none; margin: 8px 0 20px; }",
    "  #tcApp.teacher-app.mobile-rail-open .teacher-nav-label, #tcApp.teacher-app.mobile-rail-open .teacher-nav-divider { opacity: 1; max-height: none; }",
    "  #tcApp.teacher-app.mobile-rail-open .teacher-nav { align-items: stretch; }",
    "  #tcApp.teacher-app.mobile-rail-open .teacher-nav button { width: 100%; height: auto; min-height: 44px; padding: 10px 12px; justify-content: flex-start; gap: 12px; }",
    "  #tcApp.teacher-app.mobile-rail-open .teacher-rail-foot { justify-content: flex-start; }",
    "  #tcApp.teacher-app.mobile-rail-open .rail-foot-item { width: 100%; height: auto; min-height: 44px; padding: 10px 12px; justify-content: flex-start; gap: 12px; }",
    "}",
    "@media (prefers-reduced-motion: reduce) { #tcApp.teacher-app, #tcApp.teacher-app *, #tcApp.teacher-app *::before, #tcApp.teacher-app *::after { transition-duration: .01ms !important; transition-delay: .01ms !important; scroll-behavior: auto !important; } }"
  ].join("\n");

  function noop() {}

  function callGlobal(fn) {
    if (fn && typeof window[fn] === "function") return window[fn]();
    return undefined;
  }

  function navItemsHtml(group) {
    return NAV.filter(function (n) { return n.group === group; }).map(function (n) {
      var attrs = ' type="button" data-nav="' + n.key + '"' +
        (n.soon ? ' title="Sắp ra mắt"' : "");
      return '<button' + attrs + '><i class="fa-solid ' + n.icon + '"></i><span>' +
        n.label + "</span></button>";
    }).join("");
  }

  /* Thứ tự thanh bên:
     brand logo > thu gọn/mở rộng > nhóm điều hướng chính > nhóm phụ > phân cách > cài đặt không gian làm việc */
  function railHtml() {
    return [
      '<div class="teacher-identity">',
      '  <img src="' + PICTURES + 'favicon.png" alt="LearnHub">',
      '  <div class="teacher-identity-text"><strong>LearnHub</strong><span>Giáo viên</span></div>',
      '  <button type="button" class="rail-toggle" id="railToggle" aria-label="Thu gọn thanh bên" title="Thu gọn / mở rộng">',
      '    <i class="fa-solid fa-angles-left"></i>',
      "  </button>",
      "</div>",
      '<div class="sidebar-search">',
      '  <i class="fa-solid fa-magnifying-glass"></i>',
      '  <input type="text" placeholder="Tìm kiếm...">',
      "</div>",
      '<nav class="teacher-nav">',
      '  <div class="teacher-nav-label">Không gian làm việc</div>',
      navItemsHtml("main"),
      '  <div class="teacher-nav-divider"></div>',
      '  <div class="teacher-nav-label">Khác</div>',
      navItemsHtml("sec"),
      "</nav>",
      '<div class="teacher-rail-foot">',
      '  <div class="rail-foot-item"><i class="fa-solid fa-gear"></i><span>Cài đặt<em>Giáo viên LearnHub</em></span></div>',
      "</div>"
    ].join("");
  }

  function topbarHtml() {
    return [
      '<button type="button" class="tc-mobile-rail-toggle" aria-label="Mở thanh điều hướng" aria-expanded="false" title="Mở thanh điều hướng"><i class="fa-solid fa-bars"></i></button>',
      '<div class="tc-page-context" id="tcPageContext" data-tone="home" aria-live="polite">',
      '  <span class="tc-page-icon" id="tcPageIcon" aria-hidden="true"><i class="fa-solid fa-table-cells-large"></i></span>',
      '  <div class="tc-page-text">',
      '    <h1 class="tc-page-title" id="tcPageTitle">Tổng quan</h1>',
      '    <p class="tc-page-desc" id="tcPageDesc">Bảng điều khiển lớp học và nội dung giảng dạy.</p>',
      '  </div>',
      "</div>",
      '<div class="tc-brand">',
      '  <img class="tc-logo" src="' + PICTURES + 'logoweb.webp" alt="LearnHub">',
      '  <div class="tc-title"><h1>Khu vực Giáo viên</h1><div class="tc-sub">LearnHub · Quản lý lớp học &amp; nội dung giảng dạy</div></div>',
      "</div>",
      '<div class="tc-spacer"></div>',
      '<span id="tcUserBadge"></span>',
      '<a class="btn-home" href="' + HOME_URL + '"><i class="fa-solid fa-arrow-left" aria-hidden="true"></i><i class="fa-solid fa-house btn-home-mobile-icon" aria-hidden="true"></i><span class="btn-home-label">Về trang chính</span></a>'
    ].join("");
  }

  function setPage(opts) {
    opts = opts || {};
    var box = document.getElementById("tcPageContext");
    if (!box) return;
    var title = document.getElementById("tcPageTitle");
    var desc = document.getElementById("tcPageDesc");
    var icon = document.getElementById("tcPageIcon");
    if (title && opts.title != null) title.textContent = opts.title;
    if (desc) {
      desc.textContent = opts.desc || "";
      desc.hidden = !opts.desc;
    }
    if (icon) icon.innerHTML = '<i class="fa-solid ' + (opts.icon || "fa-circle") + '"></i>';
    if (opts.tone) {
      currentPageTone = opts.tone;
      setPageTone(opts.tone);
    }
  }

  var currentPageTone = "home";

  function setPageTone(tone) {
    var box = document.getElementById("tcPageContext");
    if (box && tone) box.setAttribute("data-tone", tone);
  }

  function setActive(key) {
    var btns = document.querySelectorAll(".teacher-rail .teacher-nav button");
    Array.prototype.forEach.call(btns, function (b) {
      b.classList.toggle("active", b.getAttribute("data-nav") === key);
    });
    if (key) {
      currentPageTone = key;
      setPageTone(key);
    }
  }

  function navigate(key) {
    if (key === "schedule") {
      if (typeof window.tcOpenSchedule === "function") { window.tcOpenSchedule(); return; }
      window.location.href = toUrl("index.html?view=schedule");
      return;
    }
    if (key === "notice") {
      if (typeof window.tcOpenNotices === "function") { window.tcOpenNotices(); return; }
      window.location.href = toUrl("index.html?view=notification");
      return;
    }
    if (key === "quiz") {
      if (typeof window.tcOpenQuizzes === "function") { window.tcOpenQuizzes(); return; }
      window.location.href = toUrl("index.html?view=quiz");
      return;
    }
    if (typeof window.onTeacherNav === "function") {
      window.onTeacherNav(key);
      return;
    }
    if (key === "home") callGlobal("tcBackHome");
    else if (key === "manage") callGlobal("tcOpenManage");
    else if (key === "fc") callGlobal("tcOpenFc");
  }

  function mount() {
    var app = document.getElementById("tcApp");
    if (!app || app.hasAttribute("data-shell")) return;

    /* CSS dùng chung: chỉ chèn 1 lần */
    if (!document.getElementById("tc-shell-css")) {
      var style = document.createElement("style");
      style.id = "tc-shell-css";
      style.textContent = SHELL_CSS;
      document.head.appendChild(style);
    }

    app.setAttribute("data-shell", "1");

    /* Iframe bên trong trang Giáo viên dùng sidebar/topbar của trang cha. */
    if (window.self !== window.top) {
      app.classList.add("teacher-embedded");
      return;
    }

    var rail = document.createElement("aside");
    rail.className = "teacher-rail";
    rail.setAttribute("aria-label", "Điều hướng giáo viên");
    rail.innerHTML = railHtml();
    Array.prototype.forEach.call(rail.querySelectorAll(".teacher-nav button"), function (btn, index) {
      btn.style.setProperty("--nav-index", index);
    });
    app.insertBefore(rail, app.firstChild);

    var canvas = app.querySelector(".teacher-canvas");
    if (canvas) {
      var top = document.createElement("div");
      top.className = "tc-topbar";
      top.innerHTML = topbarHtml();
      canvas.insertBefore(top, canvas.firstChild);
      var mobileToggle = top.querySelector(".tc-mobile-rail-toggle");
      if (mobileToggle) {
        mobileToggle.addEventListener("click", function () {
          var isOpen = app.classList.toggle("mobile-rail-open");
          mobileToggle.setAttribute("aria-expanded", isOpen ? "true" : "false");
          mobileToggle.setAttribute("aria-label", isOpen ? "Đóng thanh điều hướng" : "Mở thanh điều hướng");
          mobileToggle.title = isOpen ? "Đóng thanh điều hướng" : "Mở thanh điều hướng";
          mobileToggle.innerHTML = '<i class="fa-solid ' + (isOpen ? "fa-xmark" : "fa-bars") + '"></i>';
        });
      }
    }

    rail.addEventListener("click", function (e) {
      var btn = e.target.closest(".teacher-nav button");
      if (!btn) return;
      var key = btn.getAttribute("data-nav");
      if (btn.hasAttribute("title")) return;
      setActive(key);
      app.classList.remove("mobile-rail-open");
      var mobileToggle = app.querySelector(".tc-mobile-rail-toggle");
      if (mobileToggle) {
        mobileToggle.setAttribute("aria-expanded", "false");
        mobileToggle.setAttribute("aria-label", "Mở thanh điều hướng");
        mobileToggle.title = "Mở thanh điều hướng";
        mobileToggle.innerHTML = '<i class="fa-solid fa-bars"></i>';
      }
      navigate(key);
    });

    /* Thu gọn / mở rộng thanh bên (ghi nhớ lựa chọn) */
    function applyCollapsed(on) {
      rail.classList.toggle("collapsed", on);
      app.classList.toggle("rail-collapsed", on);
      try { localStorage.setItem("lh-teacher-rail", on ? "1" : "0"); } catch (e) {}
    }
    var toggle = rail.querySelector(".rail-toggle");
    if (toggle) {
      toggle.addEventListener("click", function () {
        applyCollapsed(!rail.classList.contains("collapsed"));
      });
    }
    try {
      if (localStorage.getItem("lh-teacher-rail") === "1") applyCollapsed(true);
    } catch (e) {}

    setActive("home");
  }

  function init() {
    mount();
    if (document.readyState === "loading") {
      document.addEventListener("DOMContentLoaded", mount);
    }
  }

  init();

  window.TeacherShell = {
    mount: mount,
    setActive: setActive,
    setPage: setPage,
    navigate: navigate,
    NAV: NAV
  };
})();
