// Mai Home Chat: xem và trả lời inbox các fanpage BĐS trong sheet PAGE.
// Máy chủ là project Apps Script của bot đăng bài (src/70_ChatApi.js); trang này không giữ token page nào.
// Thêm ?demo=1 vào địa chỉ để xem giao diện với dữ liệu giả (không gọi Facebook).
(function () {
  "use strict";
  const CFG = window.CHAT_CONFIG || {};
  const DEMO = /[?&]demo=1/.test(location.search);
  const $ = id => document.getElementById(id);
  const state = {
    fbToken: "", user: null, appId: CFG.FB_APP_ID || "", pages: [], pageId: "", threads: [],
    threadId: "", thread: null, conv: null, templates: [], pendingSend: null, busy: false,
    pins: loadPins()
  };
  // Mật khẩu page đã nhập trên trình duyệt này (phương án không cần Facebook Login)
  function loadPins() { try { return JSON.parse(localStorage.getItem("mhc_pins") || "{}"); } catch (e) { return {}; } }
  function savePins() { localStorage.setItem("mhc_pins", JSON.stringify(state.pins)); }
  const fbReady = () => DEMO || !!(window.FB && state.appId && CFG.FB_LOGIN_CONFIG_ID);

  // ---------- Gọi máy chủ ----------
  async function api(action, extra) {
    const body = Object.assign({ chat: 1, action: action, fbToken: state.fbToken, pins: state.pins }, extra || {});
    if (DEMO) return Demo.handle(body);
    if (!CFG.API_URL) throw new Error("Chưa cấu hình API_URL trong config.js");
    const res = await fetch(CFG.API_URL, {
      method: "POST", redirect: "follow",
      headers: { "Content-Type": "text/plain;charset=utf-8" }, // không preflight, Apps Script nhận được
      body: JSON.stringify(body)
    });
    const json = await res.json();
    if (!json.ok) { const e = new Error(json.error || "Lỗi máy chủ"); e.code = json.code; throw e; }
    return json;
  }

  // ---------- Facebook Login ----------
  function loadFbSdk(appId) {
    return new Promise(resolve => {
      if (DEMO || !appId) return resolve(false);
      window.fbAsyncInit = function () {
        FB.init({ appId: appId, cookie: true, xfbml: false, version: "v21.0" });
        FB.getLoginStatus(r => { setAuth(r); resolve(true); });
      };
      const s = document.createElement("script");
      s.src = "https://connect.facebook.net/vi_VN/sdk.js";
      s.async = true; s.defer = true; s.crossOrigin = "anonymous";
      s.onerror = () => resolve(false);
      document.head.appendChild(s);
    });
  }
  // Đã bấm "Thoát" thì trang bỏ qua phiên Facebook (không đăng xuất khỏi facebook.com)
  const fbOff = () => localStorage.getItem("mhc_nofb") === "1";
  function setAuth(r) {
    state.fbToken = !fbOff() && r && r.status === "connected" && r.authResponse ? r.authResponse.accessToken : "";
  }
  function useFacebook() {
    localStorage.removeItem("mhc_nofb");
    if (DEMO) { Demo.loggedIn = true; state.fbToken = "EAAdemo"; return refreshAll(); }
    if (!window.FB) return toast("Chưa tải được Facebook.", true);
    FB.getLoginStatus(r => {
      setAuth(r);
      if (!state.fbToken && CFG.FB_LOGIN_CONFIG_ID) return login();
      if (!state.fbToken) toast("Trình duyệt này chưa đăng nhập Facebook với app của trang. Hãy dùng mật khẩu page.", true);
      refreshAll();
    }, true);
  }
  function login() {
    if (DEMO) { Demo.loggedIn = true; state.fbToken = "EAAdemo"; return refreshAll(); }
    if (!window.FB) return toast("Chưa tải được Facebook Login. Kiểm tra App ID và tên miền trong app Meta.", true);
    // App loại Business dùng "Facebook Login for Business": quyền lấy theo cấu hình (config_id), không theo scope
    const opt = CFG.FB_LOGIN_CONFIG_ID
      ? { config_id: CFG.FB_LOGIN_CONFIG_ID, auth_type: "rerequest" }
      : { scope: "pages_show_list", auth_type: "rerequest", return_scopes: true };
    FB.login(r => { setAuth(r); refreshAll(); }, opt);
  }
  function logout() {
    state.pins = {}; savePins();
    localStorage.setItem("mhc_nofb", "1");
    state.fbToken = ""; state.user = null;
    if (DEMO) Demo.loggedIn = false;
    refreshAll();
  }

  // ---------- Vẽ giao diện ----------
  const esc = s => String(s == null ? "" : s).replace(/[&<>"']/g, c =>
    ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const initials = n => String(n || "?").trim().split(/\s+/).slice(-2).map(w => w[0]).join("").toUpperCase();
  const COLORS = ["#1877f2", "#e4405f", "#31a24c", "#f7b928", "#8a3ffc", "#00a2a8", "#ff6f00", "#5c6bc0"];
  const colorOf = s => COLORS[[...String(s)].reduce((a, c) => a + c.charCodeAt(0), 0) % COLORS.length];
  function shortTime(iso) {
    if (!iso) return "";
    const d = new Date(iso), now = new Date();
    const pad = n => String(n).padStart(2, "0");
    if (d.toDateString() === now.toDateString()) return pad(d.getHours()) + ":" + pad(d.getMinutes());
    const y = new Date(now); y.setDate(now.getDate() - 1);
    if (d.toDateString() === y.toDateString()) return "Hôm qua";
    return pad(d.getDate()) + "/" + pad(d.getMonth() + 1);
  }
  function fullTime(iso) {
    const d = new Date(iso), pad = n => String(n).padStart(2, "0");
    return pad(d.getHours()) + ":" + pad(d.getMinutes()) + " " + pad(d.getDate()) + "/" + pad(d.getMonth() + 1);
  }

  function renderWho() {
    const w = $("who");
    if (state.user) {
      w.innerHTML = `<span>Đang dùng Facebook: <b>${esc(state.user.name)}</b></span>` +
        (CFG.FB_LOGIN_CONFIG_ID ? `<button class="ghost" id="btnMore">Thêm page</button>` : "") +
        `<button class="ghost" id="btnOut" title="Thoát khỏi trang chat trên trình duyệt này, không đăng xuất Facebook">Thoát</button>`;
      $("btnOut").onclick = logout;
      if ($("btnMore")) $("btnMore").onclick = login;
    } else {
      const n = Object.keys(state.pins).length;
      w.innerHTML = (n ? `<span>Đã mở ${n} page trên trình duyệt này</span><button class="ghost" id="btnOut">Thoát</button>` : "") +
        (window.FB || DEMO ? `<button id="btnIn">Dùng Facebook</button>` : "");
      if ($("btnOut")) $("btnOut").onclick = logout;
      if ($("btnIn")) $("btnIn").onclick = useFacebook;
    }
  }

  // Vẽ lại một khối chỉ khi nội dung đổi, để ảnh không nháy và nút bấm không bị thay giữa chừng
  function setHtml(el, html) {
    if (el._html === html) return false;
    el._html = html; el.innerHTML = html;
    return true;
  }

  function renderPages() {
    const ul = $("pageList");
    setHtml(ul, state.pages.map(p => {
      const off = p.status !== "ok";
      let right = "";
      if (p.status === "ok") right = `<span class="badge ${p.pending ? "" : "zero"}">${p.pending}</span>`;
      else if (p.status === "login") right = `<span class="tag">Đăng nhập</span>`;
      else if (p.status === "wait") right = `<span class="tag grey">...</span>`;
      else if (p.status === "no_token") right = `<span class="tag grey">Chưa có token</span>`;
      else right = `<span class="tag grey" title="${esc(p.error)}">Lỗi</span>`;
      return `<li data-id="${esc(p.id)}" class="${p.id === state.pageId ? "active" : ""} ${off ? "off" : ""}" title="${esc(p.name)}">
        <span class="pavatar">${esc(initials(p.name))}</span><span class="pname">${esc(p.name)}</span>${right}</li>`;
    }).join("") || `<li class="empty">Sheet PAGE chưa có page nào.</li>`);
    ul.querySelectorAll("li[data-id]").forEach(li => li.onclick = () => selectPage(li.dataset.id));
  }

  function renderThreads() {
    const ul = $("threadList");
    const page = state.pages.find(p => p.id === state.pageId);
    $("threadTitle").textContent = page ? "Khách nhắn tin" : "Khách nhắn tin";
    if (!page) { setHtml(ul, `<li class="empty">Chọn một fanpage bên trái.</li>`); return; }
    if (page.status === "wait") { setHtml(ul, `<li class="empty">Đang kiểm tra đăng nhập Facebook...</li>`); return; }
    if (page.status === "login") {
      const pinBox = page.pin ? `<div class="pin-box"><input id="pinInput" type="password" placeholder="Mật khẩu page" autocomplete="current-password">
        <button class="primary" id="btnPin">Mở page</button></div>` : "";
      const fbBox = fbReady() ? `${page.pin ? '<div class="muted" style="margin:10px 0 6px">hoặc</div>' : "<br>"}
        <button class="${page.pin ? "" : "primary"}" id="btnLoginPage">Đăng nhập Facebook</button>
        <div class="muted" style="margin-top:6px">Khi Facebook hỏi chọn page, nhớ tick page này.</div>` : "";
      setHtml(ul, `<li class="empty" style="display:block"><b>Chưa đăng nhập page này</b>
        <i>${esc(page.name)}</i><br>${pinBox}${fbBox}
        ${!pinBox && !fbBox ? "Page chưa đặt mật khẩu chat (cột H sheet PAGE)." : ""}</li>`);
      if ($("btnLoginPage")) $("btnLoginPage").onclick = login;
      if ($("btnPin")) {
        const go = () => unlockPage(page.id, $("pinInput").value);
        $("btnPin").onclick = go;
        $("pinInput").onkeydown = e => { if (e.key === "Enter") go(); };
        setTimeout(() => $("pinInput") && $("pinInput").focus(), 0);
      }
      return;
    }
    if (page.status === "no_token") {
      setHtml(ul, `<li class="empty" style="display:block"><b>Page chưa có token</b>Dán token vào sheet PAGE của bot đăng bài.</li>`);
      return;
    }
    if (page.status === "error") {
      setHtml(ul, `<li class="empty" style="display:block"><b>Không đọc được inbox</b>${esc(page.error)}</li>`);
      return;
    }
    if (!state.threads) { setHtml(ul, `<li class="empty">Đang tải danh sách khách...</li>`); return; }
    const q = $("search").value.trim().toLowerCase();
    const list = state.threads.filter(t => !q || (t.name + " " + t.snippet).toLowerCase().includes(q));
    setHtml(ul, list.map(t => `<li data-id="${esc(t.id)}" class="${t.id === state.threadId ? "active" : ""} ${t.waiting ? "wait" : ""}">
      <span class="avatar" style="background:${colorOf(t.psid || t.name)}">${esc(initials(t.name))}</span>
      <span class="tinfo"><span class="row1"><span class="tname">${esc(t.name)}</span><span class="ttime">${esc(shortTime(t.updated))}</span></span>
      <span class="snip">${esc(t.snippet || "(tệp đính kèm)")}</span></span>${t.waiting ? '<span class="dot" title="Chưa trả lời"></span>' : ""}</li>`).join("")
      || `<li class="empty">${q ? "Không tìm thấy khách phù hợp." : "Page chưa có tin nhắn nào."}</li>`);
    ul.querySelectorAll("li[data-id]").forEach(li => li.onclick = () => selectThread(li.dataset.id));
  }

  function renderChat() {
    const t = state.thread, c = state.conv, box = $("messages");
    $("chatName").textContent = t ? t.name : "Chọn một khách để xem tin nhắn";
    const page = state.pages.find(p => p.id === state.pageId);
    $("chatSub").textContent = t && page ? "Qua page " + page.name : "";
    const chip = $("chip24");
    const canType = !!(t && c);
    $("input").disabled = !canType; $("btnSend").disabled = !canType;
    if (!t) { chip.classList.add("hidden"); setHtml(box, ""); renderTemplates(); return; }
    if (!c) { setHtml(box, `<div class="empty">Đang tải tin nhắn...</div>`); renderTemplates(); return; }
    chip.classList.remove("hidden");
    chip.classList.toggle("warn", !c.within24h);
    chip.textContent = c.within24h ? "Trong 24 giờ, nhắn được" : "Quá 24 giờ, Messenger có thể chặn tin";
    let html = "", lastAt = 0;
    c.messages.forEach(m => {
      const at = new Date(m.at).getTime();
      if (at - lastAt > 30 * 60 * 1000) html += `<div class="msg-time">${esc(fullTime(m.at))}</div>`;
      lastAt = at;
      let inner = esc(m.text);
      (m.files || []).forEach(f => {
        if (f.type === "image" && f.url) inner += `<a href="${esc(f.url)}" target="_blank" rel="noopener"><img src="${esc(f.preview || f.url)}" alt="Ảnh" onerror="this.replaceWith('📷 Xem ảnh')"></a>`;
        else if (f.type === "video" && f.url) inner += `<video src="${esc(f.url)}" controls preload="none" poster="${esc(f.preview)}"></video>`;
        else if (f.url) inner += `<a href="${esc(f.url)}" target="_blank" rel="noopener">📎 ${esc(f.name || "Tệp đính kèm")}</a>`;
      });
      if (m.sticker && !inner) inner = `<img src="${esc(m.sticker)}" alt="sticker" style="max-width:90px">`;
      const media = !m.text && (m.files || []).some(f => f.type !== "file");
      html += `<div class="msg ${m.mine ? "mine" : ""} ${media ? "media" : ""}" title="${esc(fullTime(m.at))}">${inner || "<i>(tin không hiển thị được)</i>"}</div>`;
    });
    const atBottom = box.scrollHeight - box.scrollTop - box.clientHeight < 60;
    const changed = setHtml(box, html || `<div class="empty">Chưa có tin nhắn.</div>`);
    if (changed && atBottom || box.dataset.tid !== t.id) box.scrollTop = box.scrollHeight;
    box.dataset.tid = t.id;
    renderTemplates();
  }

  function renderTemplates() {
    const el = $("tplList");
    const ready = !!(state.thread && state.conv);
    setHtml(el, state.templates.map((t, i) =>
      `<button data-i="${i}" title="${esc(t.text)}" ${ready ? "" : "disabled"}>${esc(t.label || t.text.slice(0, 18))}</button>`).join("")
      || `<span class="muted">Chưa có tin mẫu. Bấm "Cài tin mẫu" để thêm.</span>`);
    el.querySelectorAll("button[data-i]").forEach(b => {
      b.onclick = () => quickSend(state.templates[+b.dataset.i]);
      b.oncontextmenu = e => { e.preventDefault(); $("input").value = fillTpl(state.templates[+b.dataset.i].text); $("input").focus(); };
    });
  }

  // ---------- Hành động ----------
  async function unlockPage(id, pin) {
    pin = String(pin || "").trim();
    if (!pin) return;
    state.pins[id] = pin; savePins();
    await refreshAll();
    const p = state.pages.find(x => x.id === id);
    if (p && p.status === "ok") toast("Đã mở page trên trình duyệt này.");
  }

  function applyPinResult(s) {
    (s.pinBad || []).forEach(id => { delete state.pins[id]; toast("Mật khẩu page không đúng hoặc đang tạm khoá.", true); });
    if ((s.pinBad || []).length) savePins();
  }

  async function refreshAll() {
    renderWho();
    try {
      const s = await api("summary");
      applyPinResult(s);
      state.user = s.user;
      state.pages = s.pages.map(p => Object.assign({ pin: (state.pages.find(x => x.id === p.id) || {}).pin }, p));
      renderWho();
      if (!state.pageId || !state.pages.some(p => p.id === state.pageId)) {
        const first = state.pages.find(p => p.status === "ok") || state.pages[0];
        state.pageId = first ? first.id : "";
        state.threadId = ""; state.thread = null; state.conv = null;
      }
      renderPages();
      await loadThreads(false);
    } catch (e) {
      toast(e.message, true);
    }
  }

  async function loadThreads(force) {
    const page = state.pages.find(p => p.id === state.pageId);
    if (!page || page.status !== "ok") { state.threads = []; renderThreads(); renderChat(); return; }
    try {
      const r = await api("threads", { pageId: page.id, force: !!force });
      if (page.id !== state.pageId) return;
      state.threads = r.threads;
      page.pending = r.threads.filter(t => t.waiting).length;
      renderPages();
      if (state.threadId) state.thread = state.threads.find(t => t.id === state.threadId) || state.thread;
      renderThreads();
    } catch (e) {
      if (page.id === state.pageId && !state.threads) state.threads = [];
      if (e.code === "LOGIN") page.status = "login";
      else toast(e.message, true);
      renderPages(); renderThreads();
    }
  }

  async function loadMessages(force) {
    if (!state.threadId) return;
    const tid = state.threadId;
    try {
      const r = await api("messages", { pageId: state.pageId, threadId: tid, force: !!force });
      if (tid !== state.threadId) return;
      state.conv = r;
      renderChat();
    } catch (e) { toast(e.message, true); }
  }

  function selectPage(id) {
    if (id === state.pageId) return;
    state.pageId = id; state.threadId = ""; state.thread = null; state.conv = null; state.threads = null;
    $("search").value = "";
    renderPages(); renderThreads(); renderChat();
    loadThreads(false);
  }

  function selectThread(id) {
    state.threadId = id;
    state.thread = state.threads.find(t => t.id === id) || null;
    state.conv = null;
    renderThreads(); renderChat();
    loadMessages(false);
    $("input").focus();
  }

  const fillTpl = text => String(text).replace(/\{ten\}/gi, (state.thread && state.thread.name) || "").replace(/\s{2,}/g, " ").trim();

  async function send(text) {
    text = String(text || "").trim();
    if (!text || !state.thread || state.busy) return false;
    state.busy = true; $("btnSend").disabled = true;
    try {
      await api("send", { pageId: state.pageId, threadId: state.threadId, text: text });
      const t = state.thread; t.waiting = false; t.snippet = text; t.updated = new Date().toISOString();
      await loadMessages(true);
      loadThreads(true);
      return true;
    } catch (e) {
      toast(e.message, true);
      return false;
    } finally {
      state.busy = false; $("btnSend").disabled = !state.thread;
    }
  }

  // Bấm tin mẫu: gửi sau 2 giây, kịp bấm Hủy nếu lỡ tay
  function quickSend(tpl) {
    if (!tpl || !state.thread) return;
    if (state.pendingSend) clearTimeout(state.pendingSend.timer);
    const text = fillTpl(tpl.text), name = state.thread.name, tid = state.threadId;
    const timer = setTimeout(() => {
      state.pendingSend = null; hideToast();
      if (tid === state.threadId) send(text);
    }, 2000);
    state.pendingSend = { timer: timer };
    toast(`Gửi mẫu "${tpl.label || "tin mẫu"}" cho ${name}...`, false, "Hủy", () => {
      clearTimeout(timer); state.pendingSend = null; hideToast();
    });
  }

  let toastTimer = null;
  function toast(msg, isErr, actionLabel, action) {
    const t = $("toast");
    t.className = "toast" + (isErr ? " err" : "");
    t.innerHTML = `<span>${esc(msg)}</span>` + (actionLabel ? `<button id="toastAct">${esc(actionLabel)}</button>` : "");
    if (actionLabel) $("toastAct").onclick = action;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(hideToast, isErr ? 6000 : 2600);
  }
  function hideToast() { $("toast").classList.add("hidden"); }

  // ---------- Tin mẫu ----------
  async function loadTemplates() {
    try { state.templates = (await api("templates")).templates; } catch (e) { state.templates = []; }
    renderTemplates();
  }
  function openTplModal() {
    const rows = $("tplRows");
    const addRow = (t) => {
      const d = document.createElement("div");
      d.className = "tpl-row";
      d.innerHTML = `<input placeholder="Tên nút" maxlength="40"><textarea rows="2" placeholder="Nội dung tin nhắn"></textarea><button class="icon" title="Xoá">&times;</button>`;
      d.querySelector("input").value = (t && t.label) || "";
      d.querySelector("textarea").value = (t && t.text) || "";
      d.querySelector("button").onclick = () => d.remove();
      rows.appendChild(d);
    };
    rows.innerHTML = "";
    (state.templates.length ? state.templates : [null]).forEach(addRow);
    $("tplAdd").onclick = () => addRow(null);
    $("tplModal").classList.remove("hidden");
  }
  async function saveTemplates() {
    const list = [...$("tplRows").querySelectorAll(".tpl-row")].map(r => ({
      label: r.querySelector("input").value.trim(), text: r.querySelector("textarea").value.trim()
    })).filter(t => t.text);
    try {
      state.templates = (await api("saveTemplates", { templates: list })).templates;
      $("tplModal").classList.add("hidden");
      renderTemplates();
      toast("Đã lưu tin mẫu.");
    } catch (e) { toast(e.message, true); }
  }

  // ---------- Khởi động ----------
  async function start() {
    $("btnSend").onclick = async () => { if (await send($("input").value)) $("input").value = ""; };
    $("input").addEventListener("keydown", async e => {
      if (e.key === "Enter" && !e.shiftKey && !e.isComposing) {
        e.preventDefault();
        if (await send($("input").value)) $("input").value = "";
      }
    });
    $("search").oninput = renderThreads;
    $("btnRefresh").onclick = () => loadThreads(true);
    $("btnTpl").onclick = openTplModal;
    $("tplCancel").onclick = () => $("tplModal").classList.add("hidden");
    $("tplSave").onclick = saveTemplates;
    renderWho(); renderThreads(); renderChat();
    try {
      const cfg = await api("config");
      state.appId = state.appId || cfg.appId;
      state.pages = cfg.pages.map(p => Object.assign({ status: "wait", pending: 0 }, p));
      renderPages();
    } catch (e) { toast(e.message, true); }
    await loadFbSdk(state.appId);
    await refreshAll();
    loadTemplates();

    // Tự cập nhật khi tab đang mở
    setInterval(() => { if (!document.hidden) refreshSummaryQuiet(); }, 30000);
    setInterval(() => { if (!document.hidden) loadThreads(false); }, 15000);
    setInterval(() => { if (!document.hidden && state.threadId) loadMessages(false); }, 8000);
    if (window.FB) setInterval(() => FB.getLoginStatus(setAuth), 10 * 60 * 1000);
  }
  async function refreshSummaryQuiet() {
    try {
      const s = await api("summary");
      applyPinResult(s);
      s.pages.forEach(np => {
        const p = state.pages.find(x => x.id === np.id);
        if (p) Object.assign(p, np); else state.pages.push(np);
      });
      state.user = s.user; renderWho(); renderPages();
    } catch (e) { /* lần sau thử lại */ }
  }

  // ---------- Dữ liệu giả cho ?demo=1 ----------
  const Demo = {
    loggedIn: true,
    pages: [
      { id: "153864567804865", name: "Vinhomes Smart City - Chuyển Nhượng Căn Hộ Giá Tốt Mai BĐS" },
      { id: "1046688345188157", name: "Chuyển Nhượng Căn Hộ Vinhomes Smart City Giá Tốt - Mai BĐS" },
      { id: "987983447742669", name: "Cho Thuê Căn Hộ Lumi Hà Nội Tây Mỗ- Mai BĐS" },
      { id: "1454434891095124", name: "Cho Thuê Căn Hộ Vinhomes Smart City" }
    ],
    allowed: ["153864567804865", "987983447742669", "1454434891095124"],
    pinOf: { "1046688345188157": "123456" },
    tpl: [{ label: "Chào", text: "Dạ em chào anh/chị {ten}, em là Mai bên Mai BĐS ạ." },
      { label: "Xin SĐT", text: "Anh/chị cho em xin số điện thoại để em gọi tư vấn kỹ hơn nhé ạ." },
      { label: "Hẹn xem nhà", text: "Anh/chị muốn đi xem nhà khung giờ nào ạ?" }],
    convs: {},
    threadsOf(pid) {
      if (this.convs[pid]) return this.convs[pid];
      const names = ["Nguyễn Thu Hà", "Trần Minh Đức", "Lê Thị Hương", "Phạm Quang Huy", "Vũ Ngọc Anh", "Hoàng Văn Nam",
        "Đỗ Thanh Tâm", "Bùi Khánh Linh", "Ngô Gia Bảo", "Đặng Mai Phương", "Phan Tuấn Kiệt", "Lý Hải Yến"];
      const asks = ["Căn 2PN tòa S2 còn không em?", "Giá căn 1PN+1 bao nhiêu ạ", "Cho mình xin ảnh thực tế", "Phí quản lý bao nhiêu e",
        "Căn này có sổ chưa?", "Mình muốn thuê 12 tháng", "Có căn view hồ không", "Ok để mình bàn với vợ"];
      const now = Date.now(), seed = pid.length;
      this.convs[pid] = names.slice(0, 7 + (seed % 5)).map((n, i) => {
        const t0 = now - (i * 3.3 + (seed % 3)) * 3600 * 1000;
        const msgs = [{ id: "m" + i + "a", text: asks[(i + seed) % asks.length], mine: false, at: new Date(t0 - 600000).toISOString(), files: [] }];
        if (i % 3 === 1) msgs.push({ id: "m" + i + "b", text: "Dạ căn này vẫn còn ạ, em gửi anh/chị ảnh nhé.", mine: true, at: new Date(t0 - 300000).toISOString(), files: [] });
        if (i % 3 === 1) msgs.push({ id: "m" + i + "c", text: "", mine: true, at: new Date(t0).toISOString(), files: [{ type: "image", url: "https://picsum.photos/seed/" + i + "/400/300", preview: "https://picsum.photos/seed/" + i + "/240/180" }] });
        if (i % 3 === 2) msgs.push({ id: "m" + i + "d", text: "Cảm ơn em, để mình suy nghĩ thêm", mine: false, at: new Date(t0).toISOString(), files: [] });
        return { id: "t_" + pid + "_" + i, psid: "ps" + i, name: n, msgs: msgs };
      });
      return this.convs[pid];
    },
    toThread(c) {
      const last = c.msgs[c.msgs.length - 1];
      return { id: c.id, psid: c.psid, name: c.name, snippet: last.text || "Đã gửi 1 ảnh", updated: last.at, unread: last.mine ? 0 : 1, waiting: !last.mine, lastAt: last.at };
    },
    async handle(b) {
      await new Promise(r => setTimeout(r, 150));
      const ok = o => Object.assign({ ok: true }, o);
      const fail = (m, code) => { const e = new Error(m); e.code = code; throw e; };
      const allowed = (this.loggedIn ? this.allowed : []).slice();
      const pinBad = [];
      Object.keys(b.pins || {}).forEach(id => { if (this.pinOf[id] && this.pinOf[id] === b.pins[id]) allowed.push(id); else pinBad.push(id); });
      if (b.action === "config") return ok({ appId: "", pages: this.pages.map(p => Object.assign({ pin: !!this.pinOf[p.id] }, p)) });
      if (b.action === "templates") return ok({ templates: this.tpl });
      if (b.action === "saveTemplates") { this.tpl = b.templates; return ok({ templates: this.tpl }); }
      if (b.action === "summary") return ok({ pinBad: pinBad,
        user: this.loggedIn ? { id: "1", name: "Chiến Nguyễn" } : null,
        pages: this.pages.map(p => allowed.includes(p.id)
          ? Object.assign({}, p, { status: "ok", pending: this.threadsOf(p.id).filter(c => !c.msgs[c.msgs.length - 1].mine).length })
          : Object.assign({}, p, { status: "login", pending: 0 }))
      });
      if (!allowed.includes(b.pageId)) fail("Cần đăng nhập Facebook có quyền với page này.", "LOGIN");
      const list = this.threadsOf(b.pageId);
      if (b.action === "threads") return ok({ threads: list.map(c => this.toThread(c)) });
      const c = list.find(x => x.id === b.threadId);
      if (b.action === "messages") {
        const lg = c.msgs.filter(m => !m.mine).slice(-1)[0];
        return ok({ messages: c.msgs, guestId: c.psid, within24h: Date.now() - new Date(lg.at) < 864e5, lastGuestAt: lg.at });
      }
      if (b.action === "send") { c.msgs.push({ id: "n" + Date.now(), text: b.text, mine: true, at: new Date().toISOString(), files: [] }); return ok({ messageId: "demo" }); }
      fail("Không rõ yêu cầu");
    }
  };

  start();
})();
