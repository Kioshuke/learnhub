
import { createLearnHubClient, logAppError, escapeHtml, imageUrl } from "../core/supabase-config.js";
window.logAppError = logAppError;

// Admin dùng client với storage key riêng để không đánh lộn account với web chính
const supabase = createLearnHubClient({ storageKey: "learnhub-admin-auth" });

const adminEmail = "learnhubadmin@gmail.com";
let allowDocs = [];
let userDocs = [];

// Finalize/cleanup thời gian online qua RPC atomic (chống mất giờ + online ảo).
async function adminFinalizeOnline(uid) {
  if (!uid) return;
  try { const { error } = await supabase.rpc("users_finalize_online", { p_uid: uid }); if (error) throw error; } catch (e) { console.error("[admin] finalize online lỗi:", e); if (window.logAppError) window.logAppError({ source: "admin", category: "dashboard", level: "error", code: "ADMIN_FINALIZE_ONLINE_FAIL", message: "Finalize online của user thất bại: " + (e.message || e), detail: { uid } }); }
}
async function adminCleanupStaleOnline() {
  try { const { error } = await supabase.rpc("users_cleanup_stale_online", { p_stale_ms: 120000 }); if (error) throw error; } catch (e) { console.error("[admin] cleanup stale online lỗi:", e); if (window.logAppError) window.logAppError({ source: "admin", category: "dashboard", level: "error", code: "ADMIN_CLEANUP_FAIL", message: "Cleanup stale online thất bại: " + (e.message || e) }); }
}

const loginView = document.getElementById("loginView");
const dashboardView = document.getElementById("dashboardView");
const totalUsersEl = document.getElementById("totalUsers");
const onlineUsersEl = document.getElementById("onlineUsers");
const disabledUsersEl = document.getElementById("disabledUsers");
const totalWhitelistEl = document.getElementById("totalWhitelist");
const directoryTableBody = document.getElementById("directoryTableBody");
const directorySearchInput = document.getElementById("directorySearchInput");
const directoryFilterSelect = document.getElementById("directoryFilterSelect");
const directoryPagination = document.getElementById("directoryPagination");
const PAGE_SIZE = 15;
let currentPage = 1;
const adminTabButtons = document.querySelectorAll("[data-admin-tab]");
const usersTabPanel = document.getElementById("usersTabPanel");
const broadcastsTabPanel = document.getElementById("broadcastsTabPanel");
const welcomePopupTabPanel = document.getElementById("welcomePopupTabPanel");
const broadcastTargetEmailInput = document.getElementById("broadcastTargetEmailInput");
const welcomeItemsList = document.getElementById("welcomeItemsList");
const welcomePopupMeta = document.getElementById("welcomePopupMeta");
let welcomeItems = [];
const maintenanceTabPanel = document.getElementById("maintenanceTabPanel");
const maintenanceEnabledInput = document.getElementById("maintenanceEnabledInput");
const maintenanceMessageInput = document.getElementById("maintenanceMessageInput");
const maintenanceStatusBanner = document.getElementById("maintenanceStatusBanner");
const maintenanceMeta = document.getElementById("maintenanceMeta");
const registrationTabPanel = document.getElementById("registrationTabPanel");
const registrationEnabledInput = document.getElementById("registrationEnabledInput");
const registrationMessageInput = document.getElementById("registrationMessageInput");
const registrationStatusBanner = document.getElementById("registrationStatusBanner");
const registrationMeta = document.getElementById("registrationMeta");
const whitelistTabPanel = document.getElementById("whitelistTabPanel");
const whitelistEnabledInput = document.getElementById("whitelistEnabledInput");
const whitelistStatusBanner = document.getElementById("whitelistStatusBanner");
const whitelistMeta = document.getElementById("whitelistMeta");
const renameTabPanel = document.getElementById("renameTabPanel");
const renameSearchInput = document.getElementById("renameSearchInput");
const renameListBody = document.getElementById("renameListBody");
const pageTitle = document.getElementById("pageTitle");
const pageSubtitle = document.getElementById("pageSubtitle");
const scheduleTabPanel = document.getElementById("scheduleTabPanel");
const scheduleEventsList = document.getElementById("scheduleEventsList");
const blogTabPanel = document.getElementById("blogTabPanel");
const scheduleMeta = document.getElementById("scheduleMeta");
let scheduleEvents = [];
let scheduleWeekStart = getMonday(new Date());
let scheduleEditingEventId = null;

const errorLogsTabPanel = document.getElementById("errorLogsTabPanel");
const errorLogsTableBody = document.getElementById("errorLogsTableBody");
const errorLogsStats = document.getElementById("errorLogsStats");
const errorLogsSearchInput = document.getElementById("errorLogsSearchInput");
const errorLogsLevelSelect = document.getElementById("errorLogsLevelSelect");
const errorLogsStatusSelect = document.getElementById("errorLogsStatusSelect");
const errorLogsCategorySelect = document.getElementById("errorLogsCategorySelect");
const errorLogsPagination = document.getElementById("errorLogsPagination");
let errorLogsData = [];
let errorLogsPage = 1;

const systemLogsTabPanel = document.getElementById("systemLogsTabPanel");
const systemLogsTableBody = document.getElementById("systemLogsTableBody");
const systemLogsStats = document.getElementById("systemLogsStats");
const systemLogsSearchInput = document.getElementById("systemLogsSearchInput");
const systemLogsStatusSelect = document.getElementById("systemLogsStatusSelect");
const systemLogsCategorySelect = document.getElementById("systemLogsCategorySelect");
const systemLogsPagination = document.getElementById("systemLogsPagination");
let systemLogsData = [];
let systemLogsPage = 1;

let errorLogsChannel = null;
let dashboardRefreshTimer = null;

const pageTitles = {
  users: ["Quản lý user", "Quản lý whitelist, khóa/mở khóa user."],
  rename: ["Tên hiển thị", "Đổi tên hiển thị cho từng user đã có tài khoản."],
  broadcasts: ["Thông báo & Hộp thư", "Gửi thông báo realtime hoặc thư lưu trữ đến user."],
  welcomePopup: ["Popup chào mừng", "Hiển thị sau khi user đăng nhập, có thể nhiều thông báo. User có thể chọn 'Không hiển thị hôm nay'."],
  maintenance: ["Bảo trì hệ thống", "Bật/tắt chế độ bảo trì toàn hệ thống."],
  registration: ["Đăng ký", "Bật/tắt chức năng đăng ký tài khoản mới."],
  whitelist: ["Ngoài Whitelist", "On = mọi email đều vào; Off = chỉ email được cấp quyền (whitelist) mới vào."],
  schedule: ["Lịch học & thi", "Chỉnh lịch học và lịch thi hiển thị trên trang Phòng Học."],
  blog: ["Quản lý Blog", "Soạn và đăng bài viết cho trang Blog."],
  systemLogs: ["Logs hệ thống", "Xem hoạt động bình thường của user, đánh dấu đã xem hoặc xóa."],
  errorLogs: ["Logs lỗi hệ thống", "Xem lỗi và cảnh báo từ user và tính năng, đánh dấu đã fix hoặc xóa."]
};

function switchAdminTab(tab) {
  adminTabButtons.forEach(b => b.classList.toggle("active", b.dataset.adminTab === tab));
  usersTabPanel.classList.toggle("hidden", tab !== "users");
  renameTabPanel.classList.toggle("hidden", tab !== "rename");
  broadcastsTabPanel.classList.toggle("hidden", tab !== "broadcasts");
  welcomePopupTabPanel.classList.toggle("hidden", tab !== "welcomePopup");
  maintenanceTabPanel.classList.toggle("hidden", tab !== "maintenance");
  registrationTabPanel.classList.toggle("hidden", tab !== "registration");
  whitelistTabPanel.classList.toggle("hidden", tab !== "whitelist");
  scheduleTabPanel.classList.toggle("hidden", tab !== "schedule");
  blogTabPanel.classList.toggle("hidden", tab !== "blog");
  systemLogsTabPanel.classList.toggle("hidden", tab !== "systemLogs");
  errorLogsTabPanel.classList.toggle("hidden", tab !== "errorLogs");
  const t = pageTitles[tab] || ["", ""];
  pageTitle.textContent = t[0];
  pageSubtitle.textContent = t[1];
  if (tab === "welcomePopup") loadWelcomePopupForm();
  if (tab === "broadcasts") loadMailboxHistory();
  if (tab === "maintenance") loadMaintenanceForm();
  if (tab === "registration") loadRegistrationForm();
  if (tab === "whitelist") loadWhitelistForm();
  if (tab === "rename") renderRenameList();
  if (tab === "schedule") loadScheduleForm();
  if (tab === "blog") loadBlogManage();
  if (tab === "systemLogs") loadSystemLogs();
  if (tab === "errorLogs") loadErrorLogs();
  // close mobile sidebar
  document.querySelector('.sidebar').classList.remove('open');
  document.querySelector('.sidebar-overlay').classList.remove('active');
}

let blogManageLoaded = false;
async function loadBlogManage() {
  const root = document.getElementById("blogManageRoot");
  if (!root || blogManageLoaded) return;
  blogManageLoaded = true;
  try {
    const mod = await import("./blog-manage.js?v=6");
    mod.mountBlogManage(root, { supabase, escapeHtml, logAppError });
  } catch (e) {
    console.error("[admin] tải module quản lý blog lỗi:", e);
    root.innerHTML = '<div class="panel-desc">Không tải được module quản lý blog. Xem log bên dưới.</div>';
    if (window.logAppError) window.logAppError({ source: "admin", category: "feature", level: "error", code: "BLGMANAGE_LOAD_FAIL", message: "Không tải được module quản lý blog: " + String((e && e.message) || e) });
  }
}

window.switchAdminTab = switchAdminTab;

adminTabButtons.forEach(b => b.addEventListener("click", () => switchAdminTab(b.dataset.adminTab)));

document.querySelectorAll('input[name="broadcastTargetMode"]').forEach(r => {
  r.addEventListener("change", () => {
    const s = r.value === "single";
    broadcastTargetEmailInput.disabled = !s;
    if (!s) broadcastTargetEmailInput.value = "";
  });
});

function showNotice(message, type = "info", icon) {
  if (window.lhToast) {
    lhToast(message, { type: type === "warn" ? "warning" : type, icon: icon || undefined });
  }
}

function normalizeEmail(e) { return String(e || "").trim().toLowerCase(); }

function formatDate(v) {
  if (!v) return "Chưa có";
  let d = typeof v === "number" ? new Date(v) : new Date(v);
  if (Number.isNaN(d.getTime())) return "Chưa có";
  return d.toLocaleString("vi-VN");
}

async function importWhitelistFromFile(file) {
  const text = await file.text();
  const emails = [...new Set(
    text.split(/[\n,;]+/)
      .map(e => normalizeEmail(e))
      .filter(e => e && e.includes("@") && e.includes("."))
  )];
  if (!emails.length) { showNotice("File không có email hợp lệ.", "error"); return; }
  const { data } = await supabase.from("access_list").select("email");
  const existing = new Set((data || []).map(d => normalizeEmail(d.email)));
  const newEmails = emails.filter(e => !existing.has(e));
  if (!newEmails.length) { showNotice(`Tất cả ${emails.length} email đã có trong whitelist.`, "info"); return; }
  let added = 0;
  for (const e of newEmails) {
    await supabase.from("access_list").upsert({ email: e, enabled: true, source: "file-import", added_at: new Date().toISOString() }, { onConflict: "email" });
    added++;
  }
  showNotice(`Đã nạp ${added} email mới từ file (bỏ qua ${emails.length - added} email đã tồn tại).`, "success");
}

function updateStats() {
  const now = Date.now();
  const THRESHOLD = 65000; // heartbeat 30s: qua 65s khong co tin hieu = offline
  totalUsersEl.textContent = String(userDocs.length);
  totalWhitelistEl.textContent = String(allowDocs.length);
  onlineUsersEl.textContent = String(userDocs.filter(i => i.online && i.last_active && (now - i.last_active) < THRESHOLD).length);
  disabledUsersEl.textContent = String(userDocs.filter(i => i.disabled).length);
}

/* Ngoài Whitelist On: mọi email đều vào được, nên user chưa có row access_list
   vẫn hiện trạng thái hợp lệ trong Quản lý user (chỉ đổi cách HIỂN THỊ). */
function outsideWhitelistOn() {
  return Boolean(whitelistEnabledInput && whitelistEnabledInput.checked);
}

function buildDirectoryRows() {
  const aMap = new Map(allowDocs.map(i => [normalizeEmail(i.email), i]));
  const uMap = new Map(); userDocs.forEach(i => { if (i.email) uMap.set(normalizeEmail(i.email), i); });
  const all = new Set([...aMap.keys(), ...uMap.keys()]);
  const rows = [];
  const now = Date.now();
  const THRESHOLD = 65000; // heartbeat 30s: qua 65s khong co tin hieu = offline
  all.forEach(email => {
    const a = aMap.get(email), u = uMap.get(email);
    rows.push({
      email, uid: u?.id || "", name: u?.name || u?.email || a?.email || "Chưa có tên",
      photo: u?.photo || "https://i.imgur.com/6VBx3io.png", role: u?.role || "Thành viên",
      online: Boolean(u?.online) && u?.last_active && (now - u.last_active) < THRESHOLD, disabled: Boolean(u?.disabled),
      whitelisted: a ? a.enabled !== false : false, allowId: a?.email || email,
      lastLogin: u?.last_login || "", lastActive: u?.last_active || "",
      createdAt: u?.created_at || "", updatedAt: u?.updated_at || a?.updated_at || "",
      hasUserDoc: Boolean(u)
    });
  });
  return rows.sort((a, b) => normalizeEmail(a.name).localeCompare(normalizeEmail(b.name)));
}

function renderDirectory() {
  const kw = normalizeEmail(directorySearchInput.value), fl = directoryFilterSelect.value;
  const filtered = buildDirectoryRows().filter(i => {
    const h = [i.uid, i.name, i.email].map(v => normalizeEmail(v)).join(" ");
    if (kw && !h.includes(kw)) return false;
    if (fl === "whitelisted" && !i.whitelisted) return false;
    if (fl === "not-whitelisted" && i.whitelisted) return false;
    if (fl === "disabled" && !i.disabled) return false;
    return true;
  });
  const total = filtered.length, totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  if (currentPage > totalPages) currentPage = totalPages;
  const start = (currentPage - 1) * PAGE_SIZE, paged = filtered.slice(start, start + PAGE_SIZE);
  if (!paged.length) { directoryTableBody.innerHTML = `<tr><td colspan="5"><div class="empty">${total ? "Trang này không có user." : "Chưa có người dùng nào khớp bộ lọc."}</div></td></tr>`; renderPagination(total, totalPages); return; }
  directoryTableBody.innerHTML = paged.map(i => {
    const su = escapeHtml(i.uid), se = escapeHtml(i.email||""), sn = escapeHtml(i.name||i.email||"Chưa đặt tên"), sp = escapeHtml(imageUrl(i.photo)||"https://i.imgur.com/6VBx3io.png");
    const allowedNow = i.whitelisted || outsideWhitelistOn();
    const chips = [
      `<span class="dot-indicator ${allowedNow?'dot-green':'dot-red'}"></span>`,
      (!i.whitelisted && outsideWhitelistOn()) ? `<span class="chip green">Ngoài whitelist</span>` : ``,
      i.disabled?`<span class="chip red">Đã khóa</span>`:``,
      i.online?`<span class="chip green">Online</span>`:``
    ].filter(Boolean).join("");
    const cr = i.role || "Thành viên";
    return `<tr>
      <td><div class="identity-cell"><img class="mini-avatar" src="${sp}" alt=""><div><div class="identity-name">${sn}</div><div class="identity-email">${se||"Chưa có email"}</div><div class="mini-meta">UID: ${su||"Chưa có"}${i.hasUserDoc?"":"<br>Chưa tạo hồ sơ"}</div></div></div></td>
      <td><div class="status-stack">${chips}</div></td>
      <td>${i.hasUserDoc?`<div class="role-select" data-uid="${su}" data-role="${escapeHtml(cr)}"><div class="role-trigger"><span class="role-dot ${cr==='Admin'?'r-admin':cr==='Giáo viên'?'r-teacher':'r-member'}"></span><span class="role-label">${escapeHtml(cr)}</span></div><div class="role-dropdown" role="menu" aria-label="Chọn vai trò">${["Thành viên","Giáo viên","Admin"].map(r=>`<div class="role-option${r===cr?' active':''}" data-role="${r}" role="menuitem"><span class="role-dot"></span>${r}<svg class="check-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg></div>`).join("")}</div></div>`:`<div class="mini-meta">Chưa kích hoạt</div>`}</td>
      <td><div class="mini-meta"><b>Đăng nhập cuối:</b> ${formatDate(i.lastLogin)}<br><b>Hoạt động cuối:</b> ${formatDate(i.lastActive)}<br><b>Tạo lúc:</b> ${formatDate(i.createdAt)}</div></td>
      <td><div class="row-actions"><button class="btn ${i.whitelisted?"btn-warning":"btn-success"}" onclick="toggleWhitelist('${escapeHtml(i.allowId)}',${i.whitelisted})">${i.whitelisted?"Tắt whitelist":"Cấp quyền"}</button>${i.hasUserDoc?`<button class="btn ${i.disabled?"btn-success":"btn-warning"}" onclick="toggleDisable('${su}',${i.disabled?"true":"false"})">${i.disabled?"Mở khóa":"Khóa user"}</button>`:``}<button class="btn btn-danger" onclick="deleteUserData('${su}','${se}')">${i.hasUserDoc?"Xóa user":"Xóa email"}</button></div></td>
    </tr>`;
  }).join("");
  renderPagination(total, totalPages);
}

function renderPagination(total, totalPages) {
  if (totalPages <= 1) { directoryPagination.innerHTML = `<div class="pagination-info">Tổng: ${total} user</div>`; return; }
  const from = (currentPage - 1) * PAGE_SIZE + 1, to = Math.min(currentPage * PAGE_SIZE, total);
  let btns = "";
  btns += `<button class="page-btn" onclick="goPage(${currentPage-1})" ${currentPage===1?"disabled":""}><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M15 18l-6-6 6-6"/></svg></button>`;
  const pages = [];
  pages.push(1);
  if (currentPage > 3) pages.push("...");
  for (let p = Math.max(2, currentPage - 1); p <= Math.min(totalPages - 1, currentPage + 1); p++) pages.push(p);
  if (currentPage < totalPages - 2) pages.push("...");
  if (totalPages > 1) pages.push(totalPages);
  pages.forEach(p => {
    if (p === "...") btns += `<span class="page-ellipsis">...</span>`;
    else btns += `<button class="page-btn${p===currentPage?' active':''}" onclick="goPage(${p})">${p}</button>`;
  });
  btns += `<button class="page-btn" onclick="goPage(${currentPage+1})" ${currentPage===totalPages?"disabled":""}><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M9 18l6-6-6-6"/></svg></button>`;
  directoryPagination.innerHTML = `<div class="pagination-info">Hiển thị ${from}–${to} / ${total} user</div><div class="pagination-controls">${btns}</div>`;
}
window.goPage = (p) => { currentPage = p; renderDirectory(); };

function renderRenameList() {
  const kw = normalizeEmail(renameSearchInput.value);
  const users = buildDirectoryRows().filter(i => i.hasUserDoc).filter(i => {
    if (!kw) return true;
    return [i.uid, i.name, i.email].map(v => normalizeEmail(v)).join(" ").includes(kw);
  });
  if (!users.length) { renameListBody.innerHTML = `<div class="empty">Không tìm thấy user nào${kw ? " khớp bộ lọc" : ""}.</div>`; return; }
  renameListBody.innerHTML = users.map(i => {
    const su = escapeHtml(i.uid), se = escapeHtml(i.email||""), sn = escapeHtml(i.name||i.email||""), sp = escapeHtml(imageUrl(i.photo)||"https://i.imgur.com/6VBx3io.png");
    return `<div class="rename-row">
      <img src="${sp}" alt="">
      <div class="rename-info"><div class="rename-name">${sn}</div><div class="rename-email">${se||"Chưa có email"}</div></div>
      <div class="rename-field"><input id="rename-${su}" class="input" type="text" value="${sn}" placeholder="Tên mới"><button class="btn btn-primary" onclick="renameUser('${su}')">Lưu</button></div>
    </div>`;
  }).join("");
}
renameSearchInput.addEventListener("input", renderRenameList);

async function refreshCollections() {
  const [aRes, uRes] = await Promise.all([
    supabase.from("access_list").select("*"),
    supabase.from("users").select("*")
  ]);
  if (aRes.error || uRes.error) {
    console.error("[admin] refreshCollections:", aRes.error || uRes.error);
    if (window.logAppError) window.logAppError({ source: "admin", category: "dashboard", level: "error", code: "ADMIN_QUERY_FAIL", message: String(((aRes.error || uRes.error) && (aRes.error || uRes.error).message) || "") });
    return;
  }
  allowDocs = (aRes.data || []).map(d => ({ id: d.email, ...d })).sort((a,b)=>normalizeEmail(a.email).localeCompare(normalizeEmail(b.email)));
  userDocs = (uRes.data || []).map(d => ({ uid: d.id, ...d })).sort((a,b)=>normalizeEmail(a.name||a.email).localeCompare(normalizeEmail(b.name||b.email)));
  updateStats(); renderDirectory(); renderRenameList();
}

async function ensureAdmin(user) {
  if (!user?.email || normalizeEmail(user.email) !== adminEmail) {
    showNotice("Email này không có quyền vào dashboard admin.", "error");
    await supabase.auth.signOut(); return false;
  }
  return true;
}

document.getElementById("adminLoginForm").addEventListener("submit", async () => {
  try {
    const email = normalizeEmail(document.getElementById("adminEmailInput").value);
    const password = document.getElementById("adminPasswordInput").value;
    if (email !== adminEmail) { showNotice("Chỉ được đăng nhập bằng learnhubadmin@gmail.com", "error"); return; }
    if (!password) { showNotice("Vui lòng nhập mật khẩu admin.", "error"); return; }
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) throw error;
  } catch (error) {
    console.error(error); if (window.logAppError) window.logAppError({ source: "admin", category: "dashboard", level: "error", code: "ADMIN_OP_FAIL", message: String((error && error.message) || error || "") });
    let message = "Đăng nhập admin thất bại.";
    const em = String(error?.message || "");
    if (em.includes("Invalid login credentials")) message = "Sai mật khẩu hoặc tài khoản admin không hợp lệ.";
    else if (em.includes("rate limit")) message = "Đăng nhập quá nhiều lần. Vui lòng thử lại sau.";
    showNotice(message, "error");
  }
});

document.getElementById("logoutBtn").addEventListener("click", async () => {
  try { const { data } = await supabase.auth.getUser(); if (data?.user?.id) await adminFinalizeOnline(data.user.id); } catch(e){}
  await supabase.auth.signOut();
});

// Thu gọn / mở rộng thanh bên
(function initSidebarToggle(){
  const sidebar = document.querySelector("#dashboardView .sidebar");
  const toggleBtn = document.getElementById("sidebarToggle");
  if (!sidebar || !toggleBtn) return;
  const wrap = document.getElementById("dashboardView");
  sidebar.querySelectorAll(".sidebar-nav > .sidebar-link").forEach((link, index) => {
    link.style.setProperty("--nav-index", index);
  });
  function applyCollapsed(on){
    sidebar.classList.toggle("collapsed", on);
    wrap.classList.toggle("collapsed", on);
    try { localStorage.setItem("lh-admin-rail", on ? "1" : "0"); } catch(e){}
  }
  toggleBtn.addEventListener("click", () => applyCollapsed(!sidebar.classList.contains("collapsed")));
  try { if (localStorage.getItem("lh-admin-rail") === "1") applyCollapsed(true); } catch(e){}
})();
document.getElementById("seedBtn").addEventListener("click", () => document.getElementById("whitelistFileInput").click());
document.getElementById("whitelistFileInput").addEventListener("change", async (e) => {
  const file = e.target.files[0];
  if (!file) return;
  await importWhitelistFromFile(file);
  e.target.value = "";
});
document.getElementById("refreshBtn").addEventListener("click", refreshCollections);

document.getElementById("sendBroadcastBtn").addEventListener("click", async () => {
  const ti = document.getElementById("broadcastTitleInput"), mi = document.getElementById("broadcastMessageInput");
  const tp = document.querySelector('input[name="broadcastType"]:checked'), dp = document.querySelector('input[name="broadcastDuration"]:checked');
  const mp = document.querySelector('input[name="broadcastTargetMode"]:checked');
  const title = String(ti.value||"").trim(), message = String(mi.value||"").trim();
  const tm = mp?mp.value:"all", te = normalizeEmail(broadcastTargetEmailInput.value);
  if (!message) { showNotice("Vui lòng nhập nội dung thông báo.", "error"); return; }
  if (tm==="single"&&(!te||!te.includes("@"))) { showNotice("Vui lòng nhập email hợp lệ.", "error"); return; }
  try {
    const now = new Date().toISOString();
    await supabase.from("broadcast_current").upsert({
      id: true,
      broadcast_id: now,
      title: title||"Thông báo",
      message,
      type: tp?tp.value:"info",
      duration_ms: Number(dp ? dp.value : 3000),
      target_mode: tm,
      target_email: tm==="single"?te:"",
      active: true,
      sender: adminEmail,
      updated_at: now
    }, { onConflict: "id" });
    ti.value=""; mi.value="";
    document.querySelector('input[name="broadcastType"][value="info"]').checked=true;
    document.querySelector('input[name="broadcastDuration"][value="3000"]').checked=true;
    document.querySelector('input[name="broadcastTargetMode"][value="all"]').checked=true;
    broadcastTargetEmailInput.value=""; broadcastTargetEmailInput.disabled=true;
    showNotice(tm==="single"?`Đã gửi thông báo đến ${te}.`:"Đã gửi thông báo đến toàn bộ user đang mở LearnHub.","success");
  } catch(e) { console.error(e); if (window.logAppError) window.logAppError({ source: "admin", category: "dashboard", level: "error", code: "ADMIN_OP_FAIL", message: String((e && e.message) || e || "") }); showNotice("Gửi thông báo thất bại.", "error"); }
});

document.getElementById("clearBroadcastBtn").addEventListener("click", async () => {
  try { await supabase.from("broadcast_current").upsert({ id: true, active: false, updated_at: new Date().toISOString(), sender: adminEmail }, { onConflict: "id" }); showNotice("Đã tắt thông báo hiện tại.", "success"); }
  catch(e) { console.error(e); if (window.logAppError) window.logAppError({ source: "admin", category: "dashboard", level: "error", code: "ADMIN_OP_FAIL", message: String((e && e.message) || e || "") }); showNotice("Không tắt được thông báo.", "error"); }
});

// ==================== MAILBOX ====================
document.getElementById("sendMailboxBtn").addEventListener("click", async () => {
  const btn = document.getElementById("sendMailboxBtn");
  const ti = document.getElementById("mailboxTitleInput");
  const mi = document.getElementById("mailboxMessageInput");
  const title = String(ti.value || "").trim();
  const message = String(mi.value || "").trim();
  if (!message) { showNotice("Vui lòng nhập nội dung thư.", "error"); return; }
  var mailboxSignature = '<p style="margin-top:24px">Trân trọng,<br><strong>Đội ngũ phát triển!</strong></p>';
  var fullMessage = message + mailboxSignature;
  try {
    if (btn.dataset.mode === "edit" && ti.dataset.editId) {
      await supabase.from("mailbox_messages").update({ title: title || "Thông báo từ Admin", message: fullMessage }).eq("id", ti.dataset.editId);
      showNotice("Đã cập nhật thư.", "success");
      delete ti.dataset.editId;
      btn.textContent = "Gửi thư";
      delete btn.dataset.mode;
    } else {
      await supabase.from("mailbox_messages").insert({
        title: title || "Thông báo từ Admin",
        message: fullMessage,
        sender: adminEmail,
        target_mode: "all",
        target_email: null
      });
      showNotice("Đã gửi thư đến tất cả user.", "success");
    }
    ti.value = "";
    mi.value = "";
    loadMailboxHistory();
  } catch (e) { console.error(e); if (window.logAppError) window.logAppError({ source: "admin", category: "dashboard", level: "error", code: "ADMIN_OP_FAIL", message: String((e && e.message) || e || "") }); showNotice("Thao tác thất bại: " + (e.message || e), "error"); }
});

async function loadMailboxHistory() {
  const container = document.getElementById("mailboxHistory");
  if (!container) return;
  try {
    const { data: messages } = await supabase.from("mailbox_messages").select("*").order("created_at", { ascending: false }).limit(10);
    if (!messages || messages.length === 0) { container.innerHTML = '<p style="color:var(--text-2);font-size:13px">Chưa có thư nào.</p>'; return; }
    let html = '<div style="font-weight:700;font-size:14px;margin-bottom:10px">Thư đã gửi</div>';
    messages.forEach(m => {
      const d = new Date(m.created_at);
      const dateStr = d.toLocaleDateString("vi-VN") + " " + d.toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit" });
      html += `<div style="padding:10px 12px;border:1px solid var(--border);border-radius:8px;margin-bottom:8px;font-size:13px">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:4px">
          <b style="min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;flex:1;margin-right:8px">${escapeHtml(m.title || "Không tiêu đề")}</b>
          <span style="color:var(--text-2);font-size:11px;white-space:nowrap">${dateStr}</span>
        </div>
        <div style="color:var(--text-2);white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${escapeHtml((m.message || "").replace(/<[^>]+>/g,"").substring(0, 100))}</div>
        <div style="display:flex;gap:6px;margin-top:8px">
          <button onclick="mailboxEditMsg('${escapeHtml(m.id)}')" style="background:#2563eb;color:#fff;border:none;border-radius:6px;padding:4px 10px;font-size:11px;cursor:pointer">Sửa</button>
          <button onclick="mailboxDeleteMsg('${escapeHtml(m.id)}')" style="background:#ef4444;color:#fff;border:none;border-radius:6px;padding:4px 10px;font-size:11px;cursor:pointer">Xoá</button>
        </div>
      </div>`;
    });
    container.innerHTML = html;
  } catch (e) { container.innerHTML = '<p style="color:var(--text-2);font-size:13px">Không tải được lịch sử.</p>'; }
}

window.mailboxDeleteMsg = async function(id) {
  if (!confirm("Xoá thư này?")) return;
  try {
    const { error } = await supabase.from("mailbox_messages").delete().eq("id", id);
    if (error) throw error;
    showNotice("Đã xoá thư.", "success");
    loadMailboxHistory();
  } catch(e) { showNotice("Xoá thất bại: " + (e.message || e), "error"); }
};

window.mailboxEditMsg = async function(id) {
  const ti = document.getElementById("mailboxTitleInput");
  const mi = document.getElementById("mailboxMessageInput");
  try {
    const { data: m, error } = await supabase.from("mailbox_messages").select("*").eq("id", id).single();
    if (error || !m) throw error || new Error("Không tìm thấy");
    ti.value = m.title || "";
    mi.value = m.message || "";
    ti.dataset.editId = id;
    document.getElementById("sendMailboxBtn").textContent = "Cập nhật";
    document.getElementById("sendMailboxBtn").dataset.mode = "edit";
  } catch(e) { showNotice("Không tải được thư: " + (e.message || e), "error"); }
};

/* ---------- POPUP CHÀO MỪNG: NHIỀU THÔNG BÁO ---------- */
function welcomeNewId() {
  return (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function")
    ? crypto.randomUUID()
    : "w" + Date.now() + Math.random().toString(16).slice(2);
}

function welcomeBlankItem() {
  const now = new Date().toISOString();
  return { id: welcomeNewId(), title: "", message: "", imageUrl: "", active: true, createdAt: now, updatedAt: now };
}

/* Row cũ (1 popup: title/message/active/show_mode) -> 1 phần tử trong mảng. */
function welcomeNormalizeRow(row) {
  if (!row) return [];
  if (Array.isArray(row.items)) {
    return row.items.filter(Boolean).map((it, i) => ({
      id: String(it.id || ("item-" + i)),
      title: String(it.title || ""),
      message: String(it.message || ""),
      imageUrl: String(it.imageUrl || it.image || ""),
      active: it.active !== false,
      createdAt: it.createdAt || it.created_at || row.updated_at || null,
      updatedAt: it.updatedAt || it.updated_at || row.updated_at || null
    }));
  }
  if (row.title || row.message) {
    return [{
      id: "welcome-legacy",
      title: String(row.title || "Thông báo"),
      message: String(row.message || ""),
      imageUrl: "",
      active: row.active !== false,
      createdAt: row.updated_at || null,
      updatedAt: row.updated_at || null
    }];
  }
  return [];
}

function welcomePreviewHtml(url) {
  const u = String(url || "").trim();
  return /^https?:\/\//i.test(u)
    ? `<img src="${escapeHtml(u)}" alt="Xem trước ảnh thông báo">`
    : '<i class="fa-regular fa-image"></i>';
}

function renderWelcomeItems() {
  if (!welcomeItemsList) return;
  if (!welcomeItems.length) {
    welcomeItemsList.innerHTML = '<div class="panel-desc" style="margin-bottom:0">Chưa có thông báo. Bấm “Thêm thông báo” để tạo mới.</div>';
    return;
  }
  welcomeItemsList.innerHTML = welcomeItems.map((it, i) => `
    <div class="welcome-item" data-welcome-index="${i}">
      <div class="welcome-item-head">
        <span class="welcome-item-title">Thông báo ${i + 1}</span>
        <label class="toggle-switch">
          <input type="checkbox" class="welcome-item-active" data-i="${i}" ${it.active ? "checked" : ""}>
          <span class="toggle-slider"></span>
          <span style="font-size:13px;font-weight:600">Bật</span>
        </label>
      </div>
      <div class="welcome-item-grid">
        <div>
          <div class="field-row" style="margin-top:0"><input class="input welcome-item-title-input" data-i="${i}" type="text" placeholder="Tiêu đề (VD: Thông báo)" value="${escapeHtml(it.title)}"></div>
          <div class="field-row"><textarea class="input welcome-item-message" data-i="${i}" rows="5" style="min-height:120px" placeholder="Nội dung (hỗ trợ &lt;b&gt;, &lt;i&gt;, &lt;br&gt;)">${escapeHtml(it.message)}</textarea></div>
          <div class="field-row"><input class="input welcome-item-image" data-i="${i}" type="url" placeholder="URL ảnh (tùy chọn, http(s)://)" value="${escapeHtml(it.imageUrl)}"></div>
        </div>
        <div class="welcome-preview" data-welcome-preview="${i}">${welcomePreviewHtml(it.imageUrl)}</div>
      </div>
      <div class="welcome-item-actions">
        <button class="btn btn-danger welcome-item-delete" data-i="${i}" type="button"><i class="fa-solid fa-trash"></i> Xóa</button>
      </div>
    </div>`).join("");
}

function readWelcomeForm() {
  welcomeItems.forEach((it, i) => {
    const title = welcomeItemsList.querySelector(`.welcome-item-title-input[data-i="${i}"]`);
    const message = welcomeItemsList.querySelector(`.welcome-item-message[data-i="${i}"]`);
    const image = welcomeItemsList.querySelector(`.welcome-item-image[data-i="${i}"]`);
    const active = welcomeItemsList.querySelector(`.welcome-item-active[data-i="${i}"]`);
    if (title) it.title = title.value;
    if (message) it.message = message.value;
    if (image) it.imageUrl = String(image.value || "").trim();
    if (active) it.active = active.checked;
  });
  return welcomeItems;
}

async function loadWelcomePopupForm() {
  try {
    const { data: d } = await supabase.from("broadcast_welcome").select("*").eq("id", true).maybeSingle();
    welcomeItems = welcomeNormalizeRow(d);
    renderWelcomeItems();
    welcomePopupMeta.textContent = d && d.updated_at
      ? `Cập nhật: ${formatDate(d.updated_at)}${d.updated_by ? ` · bởi ${d.updated_by}` : ""}`
      : "Chưa có bản lưu. Thêm thông báo rồi bấm “Lưu tất cả”.";
  } catch(e) { console.error(e); if (window.logAppError) window.logAppError({ source: "admin", category: "dashboard", level: "error", code: "ADMIN_OP_FAIL", message: String((e && e.message) || e || "") }); showNotice("Không tải được popup.", "error"); }
}

document.getElementById("addWelcomeItemBtn").addEventListener("click", () => {
  readWelcomeForm();
  welcomeItems.push(welcomeBlankItem());
  renderWelcomeItems();
  const last = welcomeItemsList.querySelector(`[data-welcome-index="${welcomeItems.length - 1}"]`);
  if (last) last.scrollIntoView({ behavior: "smooth", block: "nearest" });
});

welcomeItemsList.addEventListener("input", (e) => {
  const i = Number(e.target.dataset.i);
  if (!Number.isInteger(i) || !welcomeItems[i]) return;
  const field = e.target.classList.contains("welcome-item-title-input") ? "title"
    : e.target.classList.contains("welcome-item-message") ? "message"
    : e.target.classList.contains("welcome-item-image") ? "imageUrl" : null;
  if (!field) return;
  welcomeItems[i][field] = field === "imageUrl" ? String(e.target.value || "").trim() : e.target.value;
  if (field === "imageUrl") {
    const preview = welcomeItemsList.querySelector(`[data-welcome-preview="${i}"]`);
    if (preview) preview.innerHTML = welcomePreviewHtml(welcomeItems[i].imageUrl);
  }
});

welcomeItemsList.addEventListener("change", (e) => {
  if (!e.target.classList.contains("welcome-item-active")) return;
  const i = Number(e.target.dataset.i);
  if (welcomeItems[i]) welcomeItems[i].active = e.target.checked;
});

welcomeItemsList.addEventListener("click", (e) => {
  const btn = e.target.closest(".welcome-item-delete");
  if (!btn) return;
  const i = Number(btn.dataset.i);
  if (!welcomeItems[i]) return;
  openConfirmDialog("Xóa thông báo", "Bạn có chắc chắn muốn xóa thông báo này? Nhấn “Lưu tất cả” để áp dụng.", () => {
    readWelcomeForm();
    welcomeItems.splice(i, 1);
    renderWelcomeItems();
  });
});

document.getElementById("saveWelcomePopupBtn").addEventListener("click", async () => {
  const source = readWelcomeForm().map((it, i) => ({
    id: String(it.id || ("item-" + i)),
    title: String(it.title || "").trim(),
    message: String(it.message || ""),
    imageUrl: String(it.imageUrl || "").trim(),
    active: it.active !== false,
    createdAt: it.createdAt || new Date().toISOString(),
    updatedAt: new Date().toISOString()
  }));

  for (let i = 0; i < source.length; i++) {
    const it = source[i];
    if (it.active && !it.title && !it.message) {
      showNotice(`Thông báo ${i + 1} đang bật nhưng chưa có tiêu đề hoặc nội dung.`, "error");
      return;
    }
    if (it.imageUrl && !/^https?:\/\//i.test(it.imageUrl)) {
      showNotice(`URL ảnh thông báo ${i + 1} phải bắt đầu bằng http:// hoặc https://.`, "error");
      return;
    }
  }

  try {
    const now = new Date().toISOString();
    const first = source[0] || {};
    await supabase.from("broadcast_welcome").upsert({
      id: true,
      items: source,
      title: first.title || null,
      message: first.message || null,
      active: source.some(it => it.active),
      show_mode: null, // bỏ hoàn toàn "tần suất hiển thị" của bản cũ
      updated_at: now,
      updated_by: adminEmail
    }, { onConflict: "id" });
    welcomeItems = source;
    renderWelcomeItems();
    welcomePopupMeta.textContent = `Cập nhật: ${formatDate(now)} · bởi ${adminEmail}`;
    showNotice(`Đã lưu ${source.length} thông báo.`, "success");
  } catch(e) { console.error(e); if (window.logAppError) window.logAppError({ source: "admin", category: "dashboard", level: "error", code: "ADMIN_OP_FAIL", message: String((e && e.message) || e || "") }); showNotice("Lưu popup thất bại.", "error"); }
});

document.getElementById("previewWelcomePopupBtn").addEventListener("click", () => {
  const items = readWelcomeForm();
  if (!items.some(it => it.active)) { showNotice("Chưa có thông báo nào được bật để xem thử.", "warning"); return; }
  if (typeof window.showAnnouncements !== "function") { showNotice("Chưa tải được popup xem thử.", "error"); return; }
  window.showAnnouncements(items, { preview: true });
});

// ================= SCHEDULE (LỊCH HỌC & THI) =================
const SCHEDULE_SUBJECTS = ((window.LH_SUBJECTS || [])).map(s => ({ value: s.id, label: s.name }));

function scheduleSubjectOptions(sel) {
  return SCHEDULE_SUBJECTS.map(s => `<option value="${s.value}"${s.value === sel ? " selected" : ""}>${s.label}</option>`).join("");
}

function pad2(n) { return String(n).padStart(2, "0"); }
function toIsoDate(d) { return d.getFullYear() + "-" + pad2(d.getMonth() + 1) + "-" + pad2(d.getDate()); }
function addDays(d, days) { const next = new Date(d); next.setDate(next.getDate() + days); return next; }
function getMonday(d) { const date = new Date(d.getFullYear(), d.getMonth(), d.getDate()); date.setDate(date.getDate() - ((date.getDay() + 6) % 7)); return date; }
function scheduleEventId() { return crypto.randomUUID ? crypto.randomUUID() : "e" + Date.now() + Math.random().toString(16).slice(2); }

function scheduleEditorCard(e) {
  const id = e.id || scheduleEventId();
  const session = e.session || guessScheduleSession(e.time);
  const sessionInfo = { morning: ['<i class="fa-solid fa-sun"></i>', "Sáng"], noon: ['<i class="fa-solid fa-temperature-high"></i>', "Trưa"], afternoon: ['<i class="fa-solid fa-cloud-sun"></i>', "Chiều"], evening: ['<i class="fa-solid fa-moon"></i>', "Tối"] }[session] || ['<i class="fa-solid fa-clock"></i>', "Buổi học"];
  const time = [e.time, e.endTime].filter(Boolean).join(" – ") || "Chưa chọn giờ";
  const subjInfo = (function () { const s = window.LH_SUBJECTS ? window.LH_SUBJECTS.find(x => x.id === e.subject) : null; return s ? [s.short, s.color] : [String(e.subject || "Môn"), "#2563eb"]; })();
  return `<div class="schedule-event-row ${e.type === "thi" ? "type-thi" : ""}" style="border-left-color:${subjInfo[1]}" data-id="${escapeHtml(id)}" data-date="${escapeHtml(e.date)}">
    <button class="se-delete" type="button" title="Xóa lịch" onclick="removeScheduleEvent('${escapeHtml(id)}')">×</button>
    <div onclick="editScheduleEvent('${escapeHtml(id)}')"><div class="admin-schedule-top"><span class="admin-schedule-tag ${e.type === "thi" ? "thi" : ""}">${e.type === "thi" ? "Thi" : "Học"}</span><span class="admin-schedule-session ${session}">${sessionInfo[0]} ${sessionInfo[1]}</span><span class="admin-schedule-subj" style="background:${subjInfo[1]}">${escapeHtml(subjInfo[0])}</span></div><div class="admin-schedule-title">${escapeHtml(e.title || "")}</div><div class="admin-schedule-time"><i class="fa-solid fa-clock"></i> ${escapeHtml(time)}</div>${e.note ? `<div class="admin-schedule-note">${escapeHtml(e.note)}</div>` : ""}</div>
  </div>`;
}

function renderScheduleEvents() {
  if (!scheduleEventsList) return;
  const weekdays = ["T2", "T3", "T4", "T5", "T6", "T7", "CN"];
  const today = toIsoDate(new Date());
  const weekDates = Array.from({ length: 7 }, (_, i) => toIsoDate(addDays(scheduleWeekStart, i)));
  const label = document.getElementById("scheduleWeekLabel");
  if (label) label.innerHTML = `Tuần đang chỉnh<small>${weekDates[0].split("-").reverse().join("/")} – ${weekDates[6].split("-").reverse().join("/")}</small>`;
  scheduleEventsList.innerHTML = '<div class="schedule-week-grid">' + weekDates.map((date, i) => {
    const dayEvents = scheduleEvents.filter(e => e && e.date === date);
    const classes = "schedule-day-column" + (date === today ? " is-today" : "") + (i === 6 ? " is-sunday" : "");
    return `<div class="${classes}"><div class="schedule-day-head"><div><div class="schedule-day-name">${weekdays[i]}</div><div class="schedule-day-date">${date.split("-").reverse().slice(0, 2).join("/")}</div></div><button class="schedule-day-add" type="button" title="Thêm lịch ngày này" onclick="addScheduleEvent('${date}')">+</button></div>${dayEvents.length ? dayEvents.map(scheduleEditorCard).join("") : '<div class="schedule-day-empty">Chưa có lịch</div>'}</div>`;
  }).join("") + "</div>";
}

window.removeScheduleEvent = (id) => { scheduleEvents = scheduleEvents.filter(e => e.id !== id); renderScheduleEvents(); };
function guessScheduleSession(time) {
  const hour = Number(String(time || "08:00").split(":")[0]);
  if (hour < 11) return "morning";
  if (hour < 14) return "noon";
  if (hour < 18) return "afternoon";
  return "evening";
}
function openScheduleModal(date, eventId) {
  const event = eventId ? scheduleEvents.find(e => e.id === eventId) : null;
  scheduleEditingEventId = event ? event.id : null;
  document.getElementById("scheduleModalTitle").innerHTML = event ? '<i class="fa-solid fa-pen"></i> Chỉnh sửa lịch' : '<i class="fa-solid fa-calendar-days"></i> Thêm lịch học / lịch thi';
  document.getElementById("scheduleModalDate").value = event ? event.date : (date || toIsoDate(scheduleWeekStart));
  document.getElementById("scheduleModalSubject").innerHTML = scheduleSubjectOptions(event ? event.subject : "ly");
  document.getElementById("scheduleModalType").value = event ? event.type : "hoc";
  document.getElementById("scheduleModalSession").value = event ? (event.session || guessScheduleSession(event.time)) : "morning";
  document.getElementById("scheduleModalStart").value = event ? (event.time || "") : "08:00";
  document.getElementById("scheduleModalEnd").value = event ? (event.endTime || "") : "10:00";
  document.getElementById("scheduleModalTitleInput").value = event ? event.title : "";
  document.getElementById("scheduleModalNote").value = event ? (event.note || "") : "";
  document.getElementById("scheduleEventModal").classList.add("show");
  document.getElementById("scheduleModalTitleInput").focus();
}
function closeScheduleModal() { document.getElementById("scheduleEventModal").classList.remove("show"); }
window.addScheduleEvent = openScheduleModal;
window.editScheduleEvent = (id) => { const event = scheduleEvents.find(e => e.id === id); if (event) openScheduleModal(event.date, id); };
window.closeScheduleModal = closeScheduleModal;
document.getElementById("saveScheduleModalBtn").addEventListener("click", () => {
  const date = document.getElementById("scheduleModalDate").value;
  const title = document.getElementById("scheduleModalTitleInput").value.trim();
  if (!date || !title) { showNotice("Vui lòng chọn ngày và nhập nội dung lịch.", "warning"); return; }
  const time = document.getElementById("scheduleModalStart").value;
  const nextEvent = { id: scheduleEditingEventId || scheduleEventId(), date, subject: document.getElementById("scheduleModalSubject").value, type: document.getElementById("scheduleModalType").value, session: document.getElementById("scheduleModalSession").value || guessScheduleSession(time), time, endTime: document.getElementById("scheduleModalEnd").value, title, note: document.getElementById("scheduleModalNote").value.trim() };
  if (scheduleEditingEventId) scheduleEvents = scheduleEvents.map(e => e.id === scheduleEditingEventId ? nextEvent : e); else scheduleEvents.push(nextEvent);
  closeScheduleModal();
  scheduleWeekStart = getMonday(new Date(date + "T00:00:00"));
  renderScheduleEvents();
});

document.getElementById("addScheduleEventBtn").addEventListener("click", () => window.addScheduleEvent(toIsoDate(scheduleWeekStart)));
document.getElementById("schedulePrevWeekBtn").addEventListener("click", () => { scheduleWeekStart = addDays(scheduleWeekStart, -7); renderScheduleEvents(); });
document.getElementById("scheduleNextWeekBtn").addEventListener("click", () => { scheduleWeekStart = addDays(scheduleWeekStart, 7); renderScheduleEvents(); });
document.getElementById("scheduleTodayBtn").addEventListener("click", () => { scheduleWeekStart = getMonday(new Date()); renderScheduleEvents(); });

async function loadScheduleForm() {
  try {
    const { data: d } = await supabase.from("schedule_settings").select("*").eq("id", true).maybeSingle();
    scheduleEvents = (d && Array.isArray(d.events)) ? d.events.map(e => ({ id: e.id || scheduleEventId(), ...e })) : [];
    renderScheduleEvents();
    scheduleMeta.textContent = d && d.updated_at ? `Cập nhật: ${formatDate(d.updated_at)}${d.updated_by ? ` · bởi ${d.updated_by}` : ""}` : "Chưa có bản lưu. Lưu lần đầu để áp dụng.";
  } catch (e) {
    console.error(e); if (window.logAppError) window.logAppError({ source: "admin", category: "dashboard", level: "error", code: "ADMIN_OP_FAIL", message: String((e && e.message) || e || "") });
    showNotice("Không tải được lịch học & thi.", "error");
  }
}

document.getElementById("saveScheduleBtn").addEventListener("click", async () => {
  const dropped = scheduleEvents.filter(Boolean).filter(e => !e.date || !String(e.title || "").trim()).length;
  const events = scheduleEvents.filter(e => e && e.date && String(e.title || "").trim());
  if (dropped > 0) showNotice(`Có ${dropped} lịch thiếu ngày/tiêu đề sẽ bị bỏ qua khi lưu.`, "warning");

  try {
    const now = new Date().toISOString();
    await supabase.from("schedule_settings").upsert({
      id: true,
      active: true,
      events,
      updated_at: now,
      updated_by: adminEmail
    }, { onConflict: "id" });
    scheduleEvents = events;
    renderScheduleEvents();
    scheduleMeta.textContent = `Cập nhật: ${formatDate(now)} · bởi ${adminEmail}`;
    showNotice("Đã lưu lịch học & thi.", "success");
  } catch (e) {
    console.error(e); if (window.logAppError) window.logAppError({ source: "admin", category: "dashboard", level: "error", code: "ADMIN_OP_FAIL", message: String((e && e.message) || e || "") });
    showNotice("Lưu lịch thất bại. Kiểm tra lại bảng schedule_settings đã tạo chưa.", "error");
  }
});

document.getElementById("refreshScheduleBtn").addEventListener("click", loadScheduleForm);

function renderMaintenanceBanner(d) {
  const on=Boolean(d&&d.enabled);
  maintenanceStatusBanner.innerHTML=on?'<i class="fa-solid fa-circle-exclamation"></i> ĐANG BẬT BẢO TRÌ — Toàn bộ user bị chặn truy cập.':'<i class="fa-solid fa-circle-check"></i> Đang tắt — Web hoạt động bình thường.';
  maintenanceStatusBanner.style.background=on?"#fee2e2":"#dcfce7"; maintenanceStatusBanner.style.color=on?"#b91c1c":"#166534";
  maintenanceStatusBanner.style.border=on?"1px solid #fecaca":"1px solid #bbf7d0";
}

async function loadMaintenanceForm() {
  try {
    const { data: d } = await supabase.from("maintenance_settings").select("*").eq("id", true).maybeSingle();
    maintenanceEnabledInput.checked=Boolean(d && d.enabled); maintenanceMessageInput.value=(d && d.message)||""; renderMaintenanceBanner(d||{});
    maintenanceMeta.textContent=d && d.updated_at ? `Cập nhật: ${formatDate(d.updated_at)}${d.updated_by?` · bởi ${d.updated_by}`:""}`:"Chưa từng bật bảo trì.";
    updateMaintenanceBadge(d && d.enabled);
  } catch(e) { console.error(e); if (window.logAppError) window.logAppError({ source: "admin", category: "dashboard", level: "error", code: "ADMIN_OP_FAIL", message: String((e && e.message) || e || "") }); showNotice("Không tải được trạng thái bảo trì.", "error"); }
}

function updateMaintenanceBadge(enabled) {
  const badge = document.getElementById("maintenanceBadge");
  if (!badge) return;
  badge.textContent = enabled ? "On" : "Off";
  badge.classList.add("visible");
  badge.classList.toggle("on", Boolean(enabled));
  badge.classList.toggle("off", !enabled);
}

document.getElementById("saveMaintenanceBtn").addEventListener("click", () => {
  const enabled = maintenanceEnabledInput.checked, message = String(maintenanceMessageInput.value || "").trim();
  const apply = async () => {
    try {
      const now = new Date().toISOString();
      await supabase.from("maintenance_settings").upsert({ id: true, enabled, message, updated_at: now, updated_by: adminEmail }, { onConflict: "id" });
      renderMaintenanceBanner({ enabled }); maintenanceMeta.textContent = `Cập nhật: ${formatDate(now)} · bởi ${adminEmail}`;
      updateMaintenanceBadge(enabled);
      showNotice(enabled ? "Đã BẬT bảo trì." : "Đã TẮT bảo trì.", "success"); await loadMaintenanceForm();
    } catch (e) { console.error(e); if (window.logAppError) window.logAppError({ source: "admin", category: "dashboard", level: "error", code: "ADMIN_OP_FAIL", message: String((e && e.message) || e || "") }); showNotice("Cập nhật bảo trì thất bại.", "error"); }
  };
  if (enabled) {
    openConfirmDialog("Bật chế độ bảo trì?", "Toàn bộ user sẽ bị đăng xuất và mọi truy cập mới bị chặn. Tiếp tục?", apply);
  } else {
    openConfirmDialog("Tắt chế độ bảo trì?", "User có thể đăng nhập và truy cập web bình thường. Tiếp tục?", apply);
  }
});

document.getElementById("refreshMaintenanceBtn").addEventListener("click", loadMaintenanceForm);

// ---------- REGISTRATION ----------
function renderRegistrationBanner(d) {
  if (!registrationStatusBanner) return;
  const on = d && d.enabled;
  registrationStatusBanner.style.background = on ? "rgba(34,197,94,.12)" : "rgba(239,68,68,.10)";
  registrationStatusBanner.style.color = on ? "#16a34a" : "#dc2626";
  registrationStatusBanner.innerHTML = on ? '<i class="fa-solid fa-circle-check"></i> Đăng ký đang MỞ — user mới có thể đăng ký.' : '<i class="fa-solid fa-ban"></i> Đăng ký đang ĐÓNG — chỉ user trong whitelist mới đăng ký được.';
}

function updateRegistrationBadge(enabled) {
  const badge = document.getElementById("registrationBadge");
  if (!badge) return;
  badge.textContent = enabled ? "On" : "Off";
  badge.classList.add("visible");
  badge.classList.toggle("on", Boolean(enabled));
  badge.classList.toggle("off", !enabled);
}

async function loadRegistrationForm() {
  try {
    const { data: d } = await supabase.from("registration_settings").select("*").eq("id", true).maybeSingle();
    registrationEnabledInput.checked = Boolean(d && d.enabled);
    registrationMessageInput.value = (d && d.message) || "";
    renderRegistrationBanner(d || {});
    registrationMeta.textContent = d && d.updated_at ? `Cập nhật: ${formatDate(d.updated_at)}${d.updated_by ? ` · bởi ${d.updated_by}` : ""}` : "Chưa từng chỉnh sửa.";
    updateRegistrationBadge(d && d.enabled);
  } catch (e) { console.error(e); if (window.logAppError) window.logAppError({ source: "admin", category: "dashboard", level: "error", code: "ADMIN_OP_FAIL", message: String((e && e.message) || e || "") }); showNotice("Không tải được trạng thái đăng ký.", "error"); }
}

document.getElementById("saveRegistrationBtn").addEventListener("click", () => {
  const enabled = registrationEnabledInput.checked, message = String(registrationMessageInput.value || "").trim();
  const apply = async () => {
    try {
      const now = new Date().toISOString();
      await supabase.from("registration_settings").upsert({ id: true, enabled, message, updated_at: now, updated_by: adminEmail }, { onConflict: "id" });
      renderRegistrationBanner({ enabled }); registrationMeta.textContent = `Cập nhật: ${formatDate(now)} · bởi ${adminEmail}`;
      updateRegistrationBadge(enabled);
      showNotice(enabled ? "Đã MỞ đăng ký." : "Đã ĐÓNG đăng ký.", "success"); await loadRegistrationForm();
    } catch (e) { console.error(e); if (window.logAppError) window.logAppError({ source: "admin", category: "dashboard", level: "error", code: "ADMIN_OP_FAIL", message: String((e && e.message) || e || "") }); showNotice("Cập nhật trạng thái đăng ký thất bại.", "error"); }
  };
  if (!enabled) {
    openConfirmDialog("Đóng đăng ký?", "User mới sẽ không thể đăng ký (trừ khi có trong whitelist). Tiếp tục?", apply);
  } else {
    openConfirmDialog("Mở đăng ký?", "User mới có thể đăng ký tài khoản. Tiếp tục?", apply);
  }
});

document.getElementById("refreshRegistrationBtn").addEventListener("click", loadRegistrationForm);

// ---------- NGOÀI WHITELIST TOGGLE (giữ nguyên whitelist_settings.enabled) ----------
function renderWhitelistBanner(d) {
  if (!whitelistStatusBanner) return;
  const on = d && d.enabled === true; // true = web On
  whitelistStatusBanner.style.background = on ? "rgba(34,197,94,.12)" : "rgba(239,68,68,.10)";
  whitelistStatusBanner.style.color = on ? "#16a34a" : "#dc2626";
  whitelistStatusBanner.innerHTML = on
    ? '<i class="fa-solid fa-earth-asia"></i> Ngoài Whitelist đang On — mọi email đều được truy cập.'
    : '<i class="fa-solid fa-lock"></i> Ngoài Whitelist đang Off — chỉ email được cấp quyền (whitelist) mới vào; ai bị gỡ quyền sẽ bị đăng xuất ngay.';
}

function updateWhitelistBadge(enabled) {
  const badge = document.getElementById("whitelistBadge");
  if (!badge) return;
  badge.textContent = enabled ? "On" : "Off";
  badge.classList.add("visible");
  badge.classList.toggle("on", Boolean(enabled));
  badge.classList.toggle("off", !enabled);
}

async function loadWhitelistForm() {
  try {
    const { data: d } = await supabase.from("whitelist_settings").select("*").eq("id", true).maybeSingle();
    whitelistEnabledInput.checked = d ? d.enabled === true : false;
    renderWhitelistBanner(d || {});
    whitelistMeta.textContent = d && d.updated_at ? `Cập nhật: ${formatDate(d.updated_at)}${d.updated_by ? ` · bởi ${d.updated_by}` : ""}` : "Chưa từng chỉnh sửa.";
    updateWhitelistBadge(d ? d.enabled === true : false);
    renderDirectory(); // cập nhật chấm xanh/đỏ theo trạng thái mới
  } catch (e) { console.error(e); if (window.logAppError) window.logAppError({ source: "admin", category: "dashboard", level: "error", code: "ADMIN_OP_FAIL", message: String((e && e.message) || e || "") }); showNotice("Không tải được trạng thái Ngoài Whitelist.", "error"); }
}

/* Số user có hồ sơ nhưng chưa có row access_list — sẽ bị đá khi tắt Ngoài Whitelist. */
function countUnapprovedUsers() {
  return buildDirectoryRows().filter(i => i.hasUserDoc && !i.whitelisted).length;
}

document.getElementById("saveWhitelistBtn").addEventListener("click", () => {
  const enabled = whitelistEnabledInput.checked;
  const apply = async () => {
    try {
      const now = new Date().toISOString();
      await supabase.from("whitelist_settings").upsert({ id: true, enabled, updated_at: now, updated_by: adminEmail }, { onConflict: "id" });
      renderWhitelistBanner({ enabled }); whitelistMeta.textContent = `Cập nhật: ${formatDate(now)} · bởi ${adminEmail}`;
      updateWhitelistBadge(enabled);
      showNotice(enabled ? "Đã bật Ngoài Whitelist — mọi email được truy cập." : "Đã tắt Ngoài Whitelist — chỉ email trong whitelist mới vào.", "success", enabled ? "fa-earth-asia" : "fa-lock"); await loadWhitelistForm();
    } catch (e) { console.error(e); if (window.logAppError) window.logAppError({ source: "admin", category: "dashboard", level: "error", code: "ADMIN_OP_FAIL", message: String((e && e.message) || e || "") }); showNotice("Cập nhật Ngoài Whitelist thất bại.", "error"); }
  };
  if (enabled) {
    openConfirmDialog("Bật Ngoài Whitelist?", "Tất cả email đều có thể đăng nhập/đăng ký mà không cần cấp quyền. Tiếp tục?", apply);
  } else {
    const n = countUnapprovedUsers();
    const detail = n
      ? `Đang có ${n} người dùng chưa được cấp quyền whitelist. Khi tắt Ngoài Whitelist họ sẽ bị đăng xuất ngay. Tiếp tục?`
      : "Chỉ email được cấp quyền (whitelist) mới đăng nhập/đăng ký. Tiếp tục?";
    openConfirmDialog("Tắt Ngoài Whitelist?", detail, apply);
  }
});

document.getElementById("refreshWhitelistBtn").addEventListener("click", loadWhitelistForm);

document.getElementById("addWhitelistBtn").addEventListener("click", async () => {
  const input=document.getElementById("allowEmailInput"), email=normalizeEmail(input.value);
  if (!email||!email.includes("@")) { showNotice("Vui lòng nhập email hợp lệ.", "error"); return; }
  const { error: addErr } = await supabase.from("access_list").upsert({ email, enabled: true, added_at: new Date().toISOString(), updated_at: new Date().toISOString() }, { onConflict: "email" });
  if (addErr) { console.error(addErr); showNotice("Thêm email thất bại: " + (addErr.message || ""), "error"); return; }
  input.value=""; showNotice("Đã thêm email vào whitelist.", "success");
});

directorySearchInput.addEventListener("input", () => { currentPage = 1; renderDirectory(); });
directoryFilterSelect.addEventListener("change", () => { currentPage = 1; renderDirectory(); });

window.toggleWhitelist = async (email, cur) => {
  const { error } = await supabase.from("access_list").upsert({ email, enabled: !cur, updated_at: new Date().toISOString() }, { onConflict: "email" });
  if (error) { console.error(error); showNotice("Cập nhật quyền thất bại: " + (error.message || ""), "error"); return; }
  showNotice(cur ? "Đã tắt quyền email này." : "Đã bật lại quyền email này.", "success", cur ? "fa-user-xmark" : "fa-user-check");
};
window.removeWhitelist = async (email) => {
  if (!(await lhConfirm("Xóa email này khỏi whitelist?"))) return;
  const { error } = await supabase.from("access_list").delete().eq("email", email);
  if (error) { console.error(error); showNotice("Xóa email thất bại: " + (error.message || ""), "error"); return; }
  showNotice("Đã xóa email khỏi whitelist.", "success");
};
window.renameUser = async (uid) => {
  const input=document.getElementById(`rename-${uid}`), name=String(input?.value||"").trim();
  if (name.length<2) { showNotice("Tên phải có ít nhất 2 ký tự.", "error"); return; }
  const { error } = await supabase.from("users").update({ name, updated_at: new Date().toISOString() }).eq("id", uid);
  if (error) { console.error(error); showNotice("Cập nhật tên thất bại: " + (error.message || ""), "error"); return; }
  showNotice("Đã cập nhật tên user.", "success");
};
window.toggleDisable = async (uid, cur) => {
  if (!uid) return;
  if(!cur){ await adminFinalizeOnline(uid); } // finalize giờ online đang chạy trước khi khóa, không mất công sức
  const { error } = await supabase.from("users").update({ disabled: !cur, online: false, updated_at: new Date().toISOString() }).eq("id", uid);
  if (error) { console.error(error); showNotice((cur ? "Mở khóa" : "Khóa") + " user thất bại: " + (error.message || ""), "error"); return; }
  showNotice(cur ? "Đã mở khóa user." : "Đã disable user.", "success", cur ? "fa-lock-open" : "fa-user-lock");
};
window.changeUserRole = async (uid, role) => {
  if (!uid) return;
  const { error } = await supabase.from("users").update({ role, updated_at: new Date().toISOString() }).eq("id", uid);
  if (error) { console.error(error); if (window.logAppError) window.logAppError({ source: "admin", category: "dashboard", level: "error", code: "ADMIN_OP_FAIL", message: String((error && error.message) || error || "") }); showNotice("Không thể cập nhật quyền.", "error"); return; }
  showNotice(`Đã chuyển quyền thành: ${role}`, "success");
};
function openRoleDropdown(trigger) {
  const wrap = trigger.closest(".role-select");
  if (!wrap) return;
  const dd = wrap.querySelector(".role-dropdown");
  if (!dd) return;
  const wasOpen = dd.classList.contains("open");
  document.querySelectorAll(".role-dropdown.open").forEach(d => {
    d.classList.remove("open");
    d.style.top = "";
    d.style.left = "";
    d.style.transform = "";
  });
  if (!wasOpen) {
    const r = trigger.getBoundingClientRect();
    dd.style.left = `${Math.min(r.left, window.innerWidth - 190)}px`;
    dd.style.top = `${Math.max(8, r.top - 8)}px`;
    dd.style.transform = "translateY(-100%)";
    dd.classList.add("open");
  }
}
window.toggleRoleDropdown = (trigger) => {
  openRoleDropdown(trigger);
};
window.pickRole = async (uid, role, source) => {
  const wrap = source?.closest ? source.closest(".role-select") : source;
  if (!wrap) return;
  const dd = wrap.querySelector(".role-dropdown");
  if (dd) dd.classList.remove("open");
  if (wrap.dataset.role === role) return;
  await changeUserRole(uid, role);
  wrap.dataset.role = role;
  const trigger = wrap.querySelector(".role-trigger");
  const dot = trigger?.querySelector(".role-dot");
  const label = trigger?.querySelector(".role-label");
  if (dot) dot.className = "role-dot " + (role==='Admin'?'r-admin':role==='Giáo viên'?'r-teacher':'r-member');
  if (label) label.textContent = role;
  wrap.querySelectorAll(".role-option").forEach(o => o.classList.toggle("active", o.dataset.role === role));
};
directoryTableBody.addEventListener("click", (e) => {
  const trigger = e.target.closest(".role-trigger");
  if (trigger) {
    e.stopPropagation();
    openRoleDropdown(trigger);
    return;
  }

  const option = e.target.closest(".role-option");
  if (option) {
    e.stopPropagation();
    const wrap = option.closest(".role-select");
    const uid = wrap?.dataset?.uid || "";
    const role = option.dataset.role;
    if (wrap && role) {
      void window.pickRole(uid, role, option);
    }
  }
});
document.addEventListener("click", (e) => {
  if (!e.target.closest(".role-select")) {
    document.querySelectorAll(".role-dropdown.open").forEach(d => {
      d.classList.remove("open");
      d.style.top = "";
      d.style.left = "";
      d.style.transform = "";
    });
  }
});
window.deleteUserData = async (uid, email) => {
  const has=Boolean(uid);
  if (!(await lhConfirm(has?"Xóa hồ sơ và gỡ khỏi whitelist?":"Xóa email khỏi whitelist?"))) return;
  if (has) await supabase.from("users").delete().eq("id", uid);
  const ne=normalizeEmail(email);
  if (ne) { const { data } = await supabase.from("access_list").select("email").eq("email", ne).maybeSingle(); if (data) await supabase.from("access_list").delete().eq("email", ne); }
  showNotice(has?"Đã xóa hồ sơ user và gỡ whitelist.":"Đã xóa email khỏi whitelist.", "success");
};

// ================= LOGOUT ALL =================
document.getElementById("logoutAllBtn").addEventListener("click", async () => {
  const onlineCount = userDocs.filter(i => i.online && i.last_active && (Date.now() - i.last_active) < 65000).length;
  if(onlineCount === 0){ showNotice("Không có user nào đang online.", "info"); return; }

  const modal = document.getElementById("confirmModal");
  const mI = document.getElementById("confirmModalIcon");
  const mT = document.getElementById("confirmModalTitle");
  const mM = document.getElementById("confirmModalMessage");
  const cB = document.getElementById("confirmModalConfirm");

  mI.innerHTML = '<i class="fa-solid fa-triangle-exclamation"></i>';
  mT.textContent = `Đăng xuất ${onlineCount} user đang online?`;
  mM.textContent = "Tất cả user đang online sẽ bị đánh dấu offline. User đang mở tab sẽ tự động online lại sau 5 giây.";
  modal.classList.add("active");

  const onConfirm = async () => {
    modal.classList.remove("active");
    cB.removeEventListener("click", onConfirm);
    document.getElementById("confirmModalCancel").removeEventListener("click", onCancel);

    const btn = document.getElementById("logoutAllBtn");
    btn.disabled = true;
    btn.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="animation:spin .8s linear infinite"><path d="M21 12a9 9 0 1 1-6.219-8.56"/></svg>Đang xử lý...';

    try {
      const { data: users } = await supabase.from("users").select("id, online");
      let count = 0;
      for (const u of (users || [])) {
        if(u.online){
          await adminFinalizeOnline(u.id);
          count++;
        }
      }
      showNotice(`Đã đăng xuất ${count} user.`, "success");
    } catch (e) {
      console.error(e); if (window.logAppError) window.logAppError({ source: "admin", category: "dashboard", level: "error", code: "ADMIN_OP_FAIL", message: String((e && e.message) || e || "") });
      showNotice("Đăng xuất tất cả thất bại.", "error");
    }

    btn.disabled = false;
    btn.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" y1="12" x2="9" y2="12"/></svg>Đăng xuất tất cả';
  };

  const onCancel = () => {
    modal.classList.remove("active");
    cB.removeEventListener("click", onConfirm);
    document.getElementById("confirmModalCancel").removeEventListener("click", onCancel);
  };

  cB.addEventListener("click", onConfirm);
  document.getElementById("confirmModalCancel").addEventListener("click", onCancel);
});

// ============================== ERROR LOGS ==============================
const ERROR_LOG_PAGE_SIZE = 15;
const ERROR_LOG_LEVELS = { error: ["Nghiêm trọng", "var(--red)"], warning: ["Cảnh báo", "var(--amber)"], info: ["Bình thường", "var(--blue)"] };
const ERROR_LOG_CATS = { ai: "AI", whitelist: "Whitelist", disabled: "Khóa user", auth: "Xác thực", feature: "Tính năng", test: "Bài test", ui: "Giao diện", load: "Tải dữ liệu", action: "Thao tác", reset: "Đặt lại", score: "Điểm số", "online-time": "Thời gian online", dashboard: "Bảng điều khiển", location: "Vị trí" };
// Hai tab dùng chung 1 bảng error_logs và cơ chế status (open/fixed):
// - Logs lỗi hệ thống (error | warning): "Còn lỗi" / "Đã fix"
// - Logs hệ thống (info): "Chưa xem" / "Đã xem"
const LOG_MODES = {
  error: {
    labelFixed: "Đã fix", labelOpen: "Còn lỗi",
    noticeFixed: "Đã đánh dấu log đã fix.", noticeReopen: "Đã mở lại log.",
    markAllTitle: "Đánh dấu tất cả log còn lỗi là đã fix",
    markAllLabel: "Đọc tất cả",
    markAllConfirm: n => `Đánh dấu ${n} log đang còn lỗi thành "Đã fix" một lượt?`,
    markAllDone: n => `Đã đánh dấu ${n} log là đã fix.`,
    markAllEmpty: "Không có log nào đang còn lỗi."
  },
  system: {
    labelFixed: "Đã xem", labelOpen: "Chưa xem",
    noticeFixed: "Đã đánh dấu log đã xem.", noticeReopen: "Đã đánh dấu log là chưa xem.",
    markAllTitle: "Đánh dấu tất cả log hệ thống là đã xem",
    markAllLabel: "Đánh dấu đã xem",
    markAllConfirm: n => `Đánh dấu ${n} log chưa xem thành "Đã xem" một lượt?`,
    markAllDone: n => `Đã đánh dấu ${n} log là đã xem.`,
    markAllEmpty: "Không có log nào chưa xem."
  }
};

function logState(mode = "error") {
  return mode === "system"
    ? {
        mode,
        get data() { return systemLogsData; }, set data(v) { systemLogsData = v; },
        get page() { return systemLogsPage; }, set page(v) { systemLogsPage = v; },
        tableBody: systemLogsTableBody, stats: systemLogsStats,
        searchInput: systemLogsSearchInput, levelSelect: null,
        statusSelect: systemLogsStatusSelect, categorySelect: systemLogsCategorySelect,
        pagination: systemLogsPagination, badge: document.getElementById("systemLogsBadge"),
        fns: { view: "viewSystemLogDetail", toggle: "toggleSystemLogFixed", del: "deleteSystemLog", page: "goSystemLogsPage" }
      }
    : {
        mode: "error",
        get data() { return errorLogsData; }, set data(v) { errorLogsData = v; },
        get page() { return errorLogsPage; }, set page(v) { errorLogsPage = v; },
        tableBody: errorLogsTableBody, stats: errorLogsStats,
        searchInput: errorLogsSearchInput, levelSelect: errorLogsLevelSelect,
        statusSelect: errorLogsStatusSelect, categorySelect: errorLogsCategorySelect,
        pagination: errorLogsPagination, badge: document.getElementById("errorLogsBadge"),
        fns: { view: "viewErrorLogDetail", toggle: "toggleErrorLogFixed", del: "deleteErrorLog", page: "goErrorLogsPage" }
      };
}

let logsLoaded = false;

async function loadLogsOnce() {
  if (logsLoaded) return;
  logsLoaded = true;
  try { await supabase.rpc("cleanup_error_logs", { p_days: 30 }); }
  catch (e) { console.error("cleanup_error_logs:", e); }
  subscribeErrorLogsRealtime();
}

async function loadErrorLogs() { await loadLogsOnce(); await fetchLogs("error"); }
async function loadSystemLogs() { await loadLogsOnce(); await fetchLogs("system"); }

async function fetchLogs(mode = "error", preservePage = false) {
  const cfg = logState(mode);
  cfg.tableBody.innerHTML = `<tr><td colspan="8"><div class="empty">Đang tải log...</div></td></tr>`;
  try {
    let q = supabase
      .from("error_logs")
      .select("id, created_at, url, email, source, category, level, code, message, detail, status, resolved_at, resolved_by")
      .order("created_at", { ascending: false });
    q = mode === "system" ? q.eq("level", "info") : q.in("level", ["error", "warning"]);
    const { data, error } = await q.limit(500);
    if (error) throw error;
    cfg.data = data || [];
    logsLoadedFor[mode] = true;
    if (!preservePage) cfg.page = 1;
    renderLogs(cfg);
  } catch (e) {
    console.error(e); if (window.logAppError) window.logAppError({ source: "admin", category: "dashboard", level: "error", code: "ADMIN_OP_FAIL", message: String((e && e.message) || e || "") });
    cfg.tableBody.innerHTML = `<tr><td colspan="8"><div class="empty">Không tải được log. Kiểm tra quyền admin hoặc bảng <b>error_logs</b> chưa được tạo trong Supabase (xem supabase/schema.sql).</div></td></tr>`;
    renderLogsStats(cfg);
  }
}

function filteredLogs(cfg) {
  const kw = normalizeEmail(cfg.searchInput.value);
  const lv = cfg.levelSelect ? cfg.levelSelect.value : "all";
  const st = cfg.statusSelect.value, ca = cfg.categorySelect.value;
  return cfg.data.filter(l => {
    if (lv !== "all" && l.level !== lv) return false;
    if (st === "open" && l.status === "fixed") return false;
    if (st === "fixed" && l.status !== "fixed") return false;
    if (ca !== "all" && l.category !== ca) return false;
    if (kw) {
      const dMsg = (l.detail && typeof l.detail === "object" && l.detail.message) || "";
      if (!normalizeEmail([l.email, l.source, l.code, l.message, dMsg].join(" ")).includes(kw)) return false;
    }
    return true;
  });
}

// Badge 2 tab dùng chung một cơ chế: hiện TỔNG số log của tab, mờ đi khi
// mọi log của tab đó đã được xử lý (Đã fix / Đã xem).
const logsLoadedFor = { error: false, system: false };

function updateLogBadges(errTotal, errOpen, sysTotal, sysOpen) {
  const eb = document.getElementById("errorLogsBadge");
  if (errTotal == null && logsLoadedFor.error) {
    errTotal = errorLogsData.length;
    errOpen = errorLogsData.filter(l => l.status !== "fixed").length;
  }
  if (eb && errTotal != null) {
    eb.textContent = errTotal;
    eb.classList.toggle("visible", errTotal > 0);
    eb.classList.toggle("all-fixed", errOpen === 0);
  }
  const sb = document.getElementById("systemLogsBadge");
  if (sysTotal == null && logsLoadedFor.system) {
    sysTotal = systemLogsData.length;
    sysOpen = systemLogsData.filter(l => l.status !== "fixed").length;
  }
  if (sb && sysTotal != null) {
    sb.textContent = sysTotal;
    sb.classList.toggle("visible", sysTotal > 0);
    sb.classList.toggle("all-fixed", sysOpen === 0);
  }
}

function renderLogsStats(cfg) {
  const open = cfg.data.filter(l => l.status !== "fixed").length;
  const labels = LOG_MODES[cfg.mode];
  const card = (label, value, color) => `<div style="padding:10px 16px;background:var(--bg);border:1px solid var(--border);border-radius:var(--r-sm);min-width:110px"><div style="font-size:20px;font-weight:800;color:${color}">${value}</div><div style="font-size:10.5px;color:var(--text-3);font-weight:600;text-transform:uppercase;letter-spacing:.04em">${label}</div></div>`;
  cfg.stats.innerHTML = cfg.mode === "system"
    ? card(labels.labelOpen, open, "var(--blue)") + card(labels.labelFixed, cfg.data.length - open, "var(--green)") + card("Tổng", cfg.data.length, "var(--text-2)")
    : card(labels.labelOpen, open, "var(--red)") + card("Nghiêm trọng", cfg.data.filter(l => l.level === "error").length, "var(--red)") + card("Cảnh báo", cfg.data.filter(l => l.level === "warning").length, "var(--amber)");
  updateLogBadges();
}

function renderLogs(cfg) {
  renderLogsStats(cfg);
  const filtered = filteredLogs(cfg);
  const total = filtered.length, totalPages = Math.max(1, Math.ceil(total / ERROR_LOG_PAGE_SIZE));
  if (cfg.page > totalPages) cfg.page = totalPages;
  const start = (cfg.page - 1) * ERROR_LOG_PAGE_SIZE;
  const paged = filtered.slice(start, start + ERROR_LOG_PAGE_SIZE);
  const labels = LOG_MODES[cfg.mode];
  if (!paged.length) {
    cfg.tableBody.innerHTML = `<tr><td colspan="8"><div class="empty">${total ? "Trang này không có log." : "Chưa có log nào khớp bộ lọc."}</div></td></tr>`;
    renderLogsPagination(cfg, total, totalPages);
    return;
  }
  cfg.tableBody.innerHTML = paged.map(l => {
    const lv = ERROR_LOG_LEVELS[l.level] || ["—", "var(--text-3)"];
    const cat = ERROR_LOG_CATS[l.category] || escapeHtml(l.category || "—");
    const fixed = l.status === "fixed";
    const detail = (l.detail && typeof l.detail === "object") ? l.detail : {};
    const detailSnippet = detail.models || detail.model || "";
    const sid = escapeHtml(l.id);
    return `<tr>
      <td><div class="mini-meta" style="white-space:nowrap">${formatDate(l.created_at)}</div></td>
      <td><span style="display:inline-block;padding:2px 9px;border-radius:20px;font-size:11px;font-weight:700;color:#fff;background:${lv[1]};white-space:nowrap">${lv[0]}</span></td>
      <td><span class="mini-meta" style="white-space:nowrap">${cat}</span></td>
      <td><span class="mini-meta">${escapeHtml(l.email || "—")}</span></td>
      <td><code style="font-size:11px;white-space:nowrap">${escapeHtml(l.code || "—")}</code></td>
      <td><div class="mini-meta" style="max-width:260px;cursor:pointer" onclick="${cfg.fns.view}('${sid}')" title="Bấm để xem nội dung đầy đủ"><div style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis;color:var(--blue);text-decoration:underline;text-decoration-style:dotted">${escapeHtml(l.message || "—")}</div>${detailSnippet ? `<div style="color:var(--text-3);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;font-size:11px">${escapeHtml(detailSnippet)}</div>` : ""}</div></td>
      <td style="white-space:nowrap">${fixed ? `<span class="chip green" style="min-width:58px;text-align:center;display:inline-block">${labels.labelFixed}</span>` : `<span class="chip ${cfg.mode === "system" ? "blue" : "red"}" style="min-width:58px;text-align:center;display:inline-block">${labels.labelOpen}</span>`}</td>
      <td><div class="row-actions">
        <button class="btn ${fixed ? "btn-soft" : "btn-success"}" onclick="${cfg.fns.toggle}('${sid}', ${fixed})" title="${fixed ? (cfg.mode === "system" ? "Đánh dấu chưa xem" : "Mở lại") : (cfg.mode === "system" ? "Đánh dấu đã xem" : "Đánh dấu đã fix")}" style="padding:8px 10px">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" style="width:15px;height:15px"><polyline points="20 6 9 17 4 12"/></svg>
        </button>
        <button class="btn btn-danger" onclick="${cfg.fns.del}('${sid}')" title="Xóa log" style="padding:8px 10px">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" style="width:15px;height:15px"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/><line x1="10" y1="11" x2="10" y2="17"/><line x1="14" y1="11" x2="14" y2="17"/></svg>
        </button>
      </div></td>
    </tr>`;
  }).join("");
  renderLogsPagination(cfg, total, totalPages);
}

function renderLogsPagination(cfg, total, totalPages) {
  if (totalPages <= 1) { cfg.pagination.innerHTML = `<div class="pagination-info">Tổng: ${total} log</div>`; return; }
  const from = (cfg.page - 1) * ERROR_LOG_PAGE_SIZE + 1, to = Math.min(cfg.page * ERROR_LOG_PAGE_SIZE, total);
  const goto = cfg.fns.page;
  let btns = `<button class="page-btn" onclick="${goto}(${cfg.page - 1})" ${cfg.page === 1 ? "disabled" : ""}><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M15 18l-6-6 6-6"/></svg></button>`;
  const pages = [1];
  if (cfg.page > 3) pages.push("...");
  for (let p = Math.max(2, cfg.page - 1); p <= Math.min(totalPages - 1, cfg.page + 1); p++) pages.push(p);
  if (cfg.page < totalPages - 2) pages.push("...");
  if (totalPages > 1) pages.push(totalPages);
  pages.forEach(p => {
    if (p === "...") btns += `<span class="page-ellipsis">...</span>`;
    else btns += `<button class="page-btn${p === cfg.page ? " active" : ""}" onclick="${goto}(${p})">${p}</button>`;
  });
  btns += `<button class="page-btn" onclick="${goto}(${cfg.page + 1})" ${cfg.page === totalPages ? "disabled" : ""}><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M9 18l6-6-6-6"/></svg></button>`;
  cfg.pagination.innerHTML = `<div class="pagination-info">Hiển thị ${from}–${to} / ${total} log</div><div class="pagination-controls">${btns}</div>`;
}

async function toggleLogFixed(mode, id, fixed) {
  const cfg = logState(mode);
  const labels = LOG_MODES[mode];
  const target = !fixed;
  const update = target
    ? { status: "fixed", resolved_by: adminEmail, resolved_at: new Date().toISOString() }
    : { status: "open", resolved_by: null, resolved_at: null };
  const { error } = await supabase.from("error_logs").update(update).eq("id", id);
  if (error) { console.error(error); if (window.logAppError) window.logAppError({ source: "admin", category: "dashboard", level: "error", code: "ADMIN_OP_FAIL", message: String((error && error.message) || error || "") }); showNotice("Không cập nhật được log.", "error"); return; }
  const item = cfg.data.find(x => x.id === id);
  if (item) item.status = target ? "fixed" : "open";
  renderLogs(cfg);
  showNotice(target ? labels.noticeFixed : labels.noticeReopen, "success");
}

window.goErrorLogsPage = p => { errorLogsPage = p; renderLogs(logState("error")); };
window.goSystemLogsPage = p => { systemLogsPage = p; renderLogs(logState("system")); };
window.toggleErrorLogFixed = (id, fixed) => toggleLogFixed("error", id, fixed);
window.toggleSystemLogFixed = (id, fixed) => toggleLogFixed("system", id, fixed);

let confirmDialogHandler = null;
let confirmDialogCancelHandler = null;
function openConfirmDialog(title, message, onYes) {
  const modal = document.getElementById("confirmModal");
  const cB = document.getElementById("confirmModalConfirm");
  const cC = document.getElementById("confirmModalCancel");
  document.getElementById("confirmModalIcon").innerHTML = '<i class="fa-solid fa-triangle-exclamation"></i>';
  document.getElementById("confirmModalTitle").textContent = title;
  document.getElementById("confirmModalMessage").textContent = message;
  if (confirmDialogHandler) cB.removeEventListener("click", confirmDialogHandler);
  if (confirmDialogCancelHandler) cC.removeEventListener("click", confirmDialogCancelHandler);
  const cleanup = () => {
    modal.classList.remove("active");
    if (confirmDialogHandler) cB.removeEventListener("click", confirmDialogHandler);
    if (confirmDialogCancelHandler) cC.removeEventListener("click", confirmDialogCancelHandler);
    confirmDialogHandler = null;
    confirmDialogCancelHandler = null;
  };
  // Nút "Đồng ý" → chạy hành động; nút "Hủy" → chỉ đóng modal (bug #1)
  confirmDialogHandler = () => { cleanup(); onYes(); };
  confirmDialogCancelHandler = () => { cleanup(); };
  cB.addEventListener("click", confirmDialogHandler);
  cC.addEventListener("click", confirmDialogCancelHandler);
  modal.classList.add("active");
}

function deleteLog(mode, id) {
  const cfg = logState(mode);
  openConfirmDialog("Xóa log này?", "Log sẽ bị xóa vĩnh viễn và không thể khôi phục.", async () => {
    const { error } = await supabase.from("error_logs").delete().eq("id", id);
    if (error) { console.error(error); if (window.logAppError) window.logAppError({ source: "admin", category: "dashboard", level: "error", code: "ADMIN_OP_FAIL", message: String((error && error.message) || error || "") }); showNotice("Xóa log thất bại.", "error"); return; }
    cfg.data = cfg.data.filter(x => x.id !== id);
    renderLogs(cfg);
    showNotice("Đã xóa log.", "success");
  });
}
window.deleteErrorLog = id => deleteLog("error", id);
window.deleteSystemLog = id => deleteLog("system", id);

let currentLogDetailText = "";

function buildLogDetailText(l, lvl, fixed, mode = "error") {
  const detail = (l.detail && typeof l.detail === "object") ? l.detail : {};
  const labels = LOG_MODES[mode];
  const lines = [
    "[LearnHub] Chi tiết log",
    "ID: " + (l.id || "—"),
    "Thời gian: " + formatDate(l.created_at),
    "Mức độ: " + lvl[0],
    "Loại: " + (ERROR_LOG_CATS[l.category] || l.category || "—"),
    "Nguồn: " + (l.source || "—"),
    "User: " + (l.email || "—"),
    "Mã lỗi: " + (l.code || "—"),
    "Trạng thái: " + (fixed ? labels.labelFixed : labels.labelOpen),
    "URL: " + (l.url || "—"),
    "Nội dung: " + (l.message || "—")
  ];
  if (Object.keys(detail).length) {
    lines.push("Detail:", JSON.stringify(detail, null, 2));
  }
  return lines.join("\n");
}

function fallbackCopyText(text) {
  const ta = document.createElement("textarea");
  ta.value = text;
  ta.setAttribute("readonly", "");
  ta.style.position = "fixed";
  ta.style.top = "-9999px";
  document.body.appendChild(ta);
  ta.select();
  let ok = false;
  try { ok = document.execCommand("copy"); } catch (e) { ok = false; }
  document.body.removeChild(ta);
  return ok;
}

window.copyLogDetail = async function () {
  if (!currentLogDetailText) return;
  const btn = document.getElementById("logDetailCopyBtn");
  let ok = false;
  if (navigator.clipboard && navigator.clipboard.writeText) {
    try {
      await navigator.clipboard.writeText(currentLogDetailText);
      ok = true;
    } catch (e) {
      ok = false;
    }
  }
  if (!ok) ok = fallbackCopyText(currentLogDetailText);
  if (ok) {
    showNotice("Đã copy log.", "success");
    if (btn) {
      const old = btn.innerHTML;
      btn.innerHTML = '<i class="fa-solid fa-check"></i> Đã copy';
      setTimeout(() => { btn.innerHTML = old; }, 1600);
    }
  } else {
    showNotice("Không copy được, bạn thử chọn tay nha.", "error");
  }
};

function viewLogDetail(mode, id) {
  const cfg = logState(mode);
  const l = cfg.data.find(x => x.id === id);
  if (!l) return;
  const detail = (l.detail && typeof l.detail === "object") ? l.detail : {};
  const lvl = ERROR_LOG_LEVELS[l.level] || ["—", "var(--text-3)"];
  const levelColor = lvl[1];
  const labels = LOG_MODES[mode];
  const fixed = l.status === "fixed";
  const statusColor = fixed ? "var(--green)" : (mode === "system" ? "var(--blue)" : "var(--red)");
  currentLogDetailText = buildLogDetailText(l, lvl, fixed, mode);

  const head = document.getElementById("logDetailHead");
  head.style.background = `linear-gradient(135deg, ${levelColor} 0%, color-mix(in srgb, ${levelColor} 65%, #0f172a) 100%)`;
  document.getElementById("logDetailLevelChip").textContent = lvl[0];
  document.getElementById("logDetailTitle").textContent = l.code ? `Chi tiết log · ${l.code}` : "Chi tiết log";

  const cell = (k, v, cls = "") => `<div class="cell ${cls}"><div class="log-detail-key">${escapeHtml(k)}</div><div class="log-detail-val">${v}</div></div>`;
  const grid = [
    cell("Thời gian", escapeHtml(formatDate(l.created_at))),
    cell("Mức độ", `<span style="color:${levelColor};font-weight:800">${lvl[0]}</span>`),
    cell("Loại", escapeHtml(ERROR_LOG_CATS[l.category] || l.category || "—")),
    cell("Nguồn", escapeHtml(l.source || "—")),
    cell("User", escapeHtml(l.email || "—")),
    cell("Mã lỗi", `<code style="font-size:12px;font-weight:700">${escapeHtml(l.code || "—")}</code>`),
    cell("Trạng thái", `<span style="color:${statusColor};font-weight:800">${fixed ? labels.labelFixed : labels.labelOpen}</span>`),
    cell("URL", escapeHtml(l.url || "—"), "span2")
  ].join("");

  let html = `<div class="log-detail-grid">${grid}</div>`;
  html += `<div style="margin-bottom:14px"><div class="log-detail-key">Nội dung đầy đủ</div><div style="margin-top:4px;padding:12px 14px;background:var(--bg);border:1px solid var(--border);border-radius:var(--r-sm);white-space:pre-wrap;word-break:break-word;color:var(--text);font-size:13px;line-height:1.6">${escapeHtml(l.message || "—")}</div></div>`;
  const entries = Object.entries(detail);
  if (entries.length) {
    html += `<div class="log-detail-key" style="margin-bottom:4px">Thông tin thêm (detail)</div><pre style="background:#0f172a;color:#e2e8f0;border:1px solid var(--border);border-radius:var(--r-sm);padding:12px;font-size:12px;overflow:auto;white-space:pre-wrap;word-break:break-word;margin:0">${escapeHtml(JSON.stringify(detail, null, 2))}</pre>`;
  }
  document.getElementById("logDetailBody").innerHTML = html;
  document.getElementById("logDetailModal").classList.add("active");
}

function closeLogDetail() {
  document.getElementById("logDetailModal").classList.remove("active");
}
window.viewErrorLogDetail = id => viewLogDetail("error", id);
window.viewSystemLogDetail = id => viewLogDetail("system", id);
window.closeLogDetail = closeLogDetail;
document.getElementById("logDetailModal").addEventListener("click", (e) => {
  if (e.target === document.getElementById("logDetailModal")) closeLogDetail();
});

async function refreshLogBadgesFromDb() {
  const [{ count: total }, { count: open }, { count: sysTotal }, { count: sysOpen }] = await Promise.all([
    supabase.from("error_logs").select("id", { count: "exact", head: true }).in("level", ["error", "warning"]),
    supabase.from("error_logs").select("id", { count: "exact", head: true }).in("level", ["error", "warning"]).neq("status", "fixed"),
    supabase.from("error_logs").select("id", { count: "exact", head: true }).eq("level", "info"),
    supabase.from("error_logs").select("id", { count: "exact", head: true }).eq("level", "info").neq("status", "fixed")
  ]);
  updateLogBadges(total || 0, open || 0, sysTotal || 0, sysOpen || 0);
}

function subscribeErrorLogsRealtime() {
  if (errorLogsChannel) return;
  errorLogsChannel = supabase.channel("error_logs_realtime")
    .on("postgres_changes", { event: "*", schema: "public", table: "error_logs" }, async () => {
      const logTabOpen = !errorLogsTabPanel.classList.contains("hidden") || !systemLogsTabPanel.classList.contains("hidden");
      if (logTabOpen) {
        await Promise.all([fetchLogs("error", true), fetchLogs("system", true)]);
      } else {
        try { await refreshLogBadgesFromDb(); } catch (e) { console.error("refreshLogBadgesFromDb:", e); }
      }
    })
    .subscribe();
}

errorLogsSearchInput.addEventListener("input", () => { errorLogsPage = 1; renderLogs(logState("error")); });
errorLogsLevelSelect.addEventListener("change", () => { errorLogsPage = 1; renderLogs(logState("error")); });
errorLogsStatusSelect.addEventListener("change", () => { errorLogsPage = 1; renderLogs(logState("error")); });
errorLogsCategorySelect.addEventListener("change", () => { errorLogsPage = 1; renderLogs(logState("error")); });
document.getElementById("errorLogsRefreshBtn").addEventListener("click", () => fetchLogs("error"));

systemLogsSearchInput.addEventListener("input", () => { systemLogsPage = 1; renderLogs(logState("system")); });
systemLogsStatusSelect.addEventListener("change", () => { systemLogsPage = 1; renderLogs(logState("system")); });
systemLogsCategorySelect.addEventListener("change", () => { systemLogsPage = 1; renderLogs(logState("system")); });
document.getElementById("systemLogsRefreshBtn").addEventListener("click", () => fetchLogs("system"));

function markAllLogsFixed(mode = "error") {
  const cfg = logState(mode);
  const labels = LOG_MODES[mode];
  const ids = cfg.data.filter(l => l.status !== "fixed").map(l => l.id);
  if (!ids.length) { showNotice(labels.markAllEmpty, "info"); return; }
  openConfirmDialog(mode === "system" ? "Đánh dấu đã xem tất cả?" : "Đọc tất cả log?", labels.markAllConfirm(ids.length), async () => {
    const now = new Date().toISOString();
    const { error } = await supabase
      .from("error_logs")
      .update({ status: "fixed", resolved_by: adminEmail, resolved_at: now })
      .in("id", ids)
      .eq("status", "open");
    if (error) { console.error(error); if (window.logAppError) window.logAppError({ source: "admin", category: "dashboard", level: "error", code: "ADMIN_OP_FAIL", message: String((error && error.message) || error || "") }); showNotice("Cập nhật log thất bại.", "error"); return; }
    cfg.data.forEach(l => { if (ids.includes(l.id) && l.status !== "fixed") { l.status = "fixed"; l.resolved_by = adminEmail; l.resolved_at = now; } });
    renderLogs(cfg);
    showNotice(labels.markAllDone(ids.length), "success", "fa-check-double");
  });
}
window.markAllErrorLogsFixed = () => markAllLogsFixed("error");
window.markAllSystemLogsFixed = () => markAllLogsFixed("system");
document.getElementById("errorLogsMarkAllBtn").addEventListener("click", markAllErrorLogsFixed);
document.getElementById("systemLogsMarkAllBtn").addEventListener("click", markAllSystemLogsFixed);

supabase.auth.onAuthStateChange(async (event, session) => {
  const user = session?.user ?? null;
  if (!user) {
    loginView.style.display="flex"; dashboardView.classList.add("hidden");
    if (dashboardRefreshTimer) { clearInterval(dashboardRefreshTimer); dashboardRefreshTimer = null; }
    if (errorLogsChannel) { supabase.removeChannel(errorLogsChannel); errorLogsChannel = null; }
    return;
  }
  const ok = await ensureAdmin(user); if (!ok) return;
  document.getElementById("adminPasswordInput").value="";
  loginView.style.display="none"; dashboardView.classList.remove("hidden"); dashboardView.style.display="flex";
  await refreshCollections();
  startDashboardRefresh();
  try { await refreshLogBadgesFromDb(); } catch (e) { console.error("refreshLogBadgesFromDb:", e); }
  const { data: maint } = await supabase.from("maintenance_settings").select("enabled").eq("id", true).maybeSingle();
  updateMaintenanceBadge(maint && maint.enabled);
  const { data: reg } = await supabase.from("registration_settings").select("enabled").eq("id", true).maybeSingle();
  updateRegistrationBadge(reg && reg.enabled);
  await loadWhitelistForm(); // ← thêm: hiển thị trạng thái whitelist ngay khi load xong
});

// Tự refresh dashboard + quét user online hết hạn (crash) mỗi 30s → chống báo online ảo.
function startDashboardRefresh() {
  if (dashboardRefreshTimer) return;
  dashboardRefreshTimer = setInterval(async () => {
    if (dashboardView.classList.contains("hidden")) return;
    await adminCleanupStaleOnline();
    await refreshCollections();
  }, 30000);
}

