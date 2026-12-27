// ================= CHAT INBOX: API CHO TRANG chat.maihome.net =================
// Trang chat (thư mục chat/ trong repo) gọi vào doPost của project này với { chat: 1, action: ... }.
// Dùng chung token page đã lưu ở Script Properties (sheet PAGE), KHÔNG trả token ra trình duyệt.
//
// Xác thực: người dùng đăng nhập Facebook trên trang chat (Facebook Login, quyền pages_show_list).
// Mỗi request gửi kèm user token đó; ở đây gọi me/accounts để biết người này quản lý page nào và có
// quyền MESSAGING không. Chỉ page vừa có trong sheet PAGE vừa có trong me/accounts mới đọc/gửi được.
// Page còn lại trả "can_login" để giao diện hiện nút đăng nhập.
//
// Token page cần thêm quyền pages_messaging và pages_manage_metadata thì mới đọc được inbox
// (tạo lại user token có các quyền này rồi dán vào sheet PAGE như cũ).
//
// Tin nhắn mẫu dùng chung, lưu ở sheet TIN_MAU (cột A: Tên nút, cột B: Nội dung). {ten} = tên khách.

const CHAT_GRAPH_ = "https://graph.facebook.com/v21.0/";
const CHAT_TEMPLATE_SHEET_ = "TIN_MAU";
const CHAT_CACHE_THREADS_SEC_ = 30;   // danh sách hội thoại mỗi page dùng chung cho mọi người xem
const CHAT_CACHE_MESSAGES_SEC_ = 8;
const CHAT_CACHE_ACCESS_SEC_ = 600;   // kết quả kiểm quyền page theo user token
const CHAT_THREAD_LIMIT_ = 40;

/** Điểm vào từ doPost. Luôn trả JSON, không ném lỗi ra ngoài. */
function handleChatRequest_(req) {
  try {
    const action = String(req.action || "");
    if (action === "config") { chatSyncPins_(); return createJsonResponse(chatConfig_()); }

    const access = chatAccess_(req.fbToken);
    chatAddPinAccess_(access, req.pins);
    if (action === "summary") return createJsonResponse(chatSummary_(access));
    if (action === "templates") return createJsonResponse({ ok: true, templates: chatTemplates_() });
    if (action === "saveTemplates") {
      if (!access.allowedIds.length) return chatError_("Chưa đăng nhập page nào.");
      return createJsonResponse({ ok: true, templates: chatSaveTemplates_(req.templates) });
    }

    const page = chatRequirePage_(access, req.pageId);
    if (action === "threads") return createJsonResponse({ ok: true, threads: chatThreads_(page, req.force) });
    if (action === "messages") return createJsonResponse(chatMessages_(page, req.threadId, req.force));
    if (action === "send") return createJsonResponse(chatSend_(page, req, access));
    return chatError_("Không rõ yêu cầu: " + action);
  } catch (err) {
    return chatError_(err.message, err.code);
  }
}

function chatError_(message, code) {
  return createJsonResponse({ ok: false, error: String(message || "Lỗi"), code: code || "" });
}

/** Danh sách page trong sheet PAGE (bỏ dòng trống, trùng). Không đọc token ở đây. */
function chatSheetPages_() {
  const seen = {};
  return getPageRows_().filter(p => {
    if (!/^\d+$/.test(p.id) || seen[p.id]) return false;
    seen[p.id] = true;
    return true;
  }).map(p => ({ id: p.id, name: p.name || "Page " + p.id }));
}

// Cột I "Chat từ ngày" của sheet PAGE: chỉ hiện hội thoại có tin từ ngày này trở đi (page mới nhận về,
// không muốn thấy hàng nghìn hội thoại cũ). Để trống = hiện tất cả.
const CHAT_SINCE_COL_ = 9;
let chatSinceCache_ = null;

/** { pageId: thời điểm (ms) } đọc từ cột I sheet PAGE. */
function chatSinceMap_() {
  if (chatSinceCache_) return chatSinceCache_;
  chatSinceCache_ = {};
  const sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(PAGE_SHEET_NAME);
  if (!sh || sh.getLastRow() < 2) return chatSinceCache_;
  const n = sh.getLastRow() - 1;
  const ids = sh.getRange(2, 1, n, 1).getValues();
  const vals = sh.getRange(2, CHAT_SINCE_COL_, n, 1).getValues();
  vals.forEach((r, i) => {
    const id = String(ids[i][0] || "").trim();
    const ms = chatParseDate_(r[0]);
    if (/^\d+$/.test(id) && ms) chatSinceCache_[id] = ms;
  });
  return chatSinceCache_;
}

/** Ô ngày của sheet (Date) hoặc chữ dd/MM/yyyy, tính từ 0 giờ giờ Việt Nam. */
function chatParseDate_(v) {
  if (v instanceof Date && !isNaN(v)) return v.getTime();
  const m = String(v || "").trim().match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (!m) return 0;
  return Date.UTC(+m[3], +m[2] - 1, +m[1]) - 7 * 3600 * 1000;
}

/** Không cần đăng nhập: App ID để trang bật Facebook Login + tên các page. */
function chatConfig_() {
  const props = PropertiesService.getScriptProperties();
  return {
    ok: true,
    appId: props.getProperty("CHAT_FB_APP_ID") || props.getProperty("FB_APP_ID") || "",
    pages: chatSheetPages_().map(p => Object.assign({}, p, { pin: chatHasPin_(p.id) }))
  };
}

// ---------- Mật khẩu từng page (phương án không cần Facebook Login) ----------
// Đặt mật khẩu: gõ vào cột H "Mật khẩu chat" của sheet PAGE. Lượt gọi kế tiếp chuyển nó vào Script Properties
// (CHAT_PIN_<id>, chỉ lưu bản băm) và ô chỉ còn "ĐÃ ĐẶT". Xoá mật khẩu: gõ XOA vào ô.
// Trình duyệt nhớ mật khẩu đã nhập (localStorage) nên lần sau mở lại không phải nhập.
const CHAT_PIN_COL_ = 8;
const CHAT_PIN_MAX_FAIL_ = 10; // sai quá số lần này trong 1 giờ thì khoá page đó 1 giờ

function chatPinHash_(pageId, pin) {
  return Utilities.base64EncodeWebSafe(Utilities.computeDigest(
    Utilities.DigestAlgorithm.SHA_256, "mhc|" + pageId + "|" + String(pin).trim()));
}

function chatHasPin_(pageId) {
  return !!PropertiesService.getScriptProperties().getProperty("CHAT_PIN_" + pageId);
}

/** Đọc cột H sheet PAGE: mật khẩu mới thì băm cất vào Script Properties, ô ghi "ĐÃ ĐẶT". */
function chatSyncPins_() {
  const sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(PAGE_SHEET_NAME);
  if (!sh || sh.getLastRow() < 2) return;
  const n = sh.getLastRow() - 1;
  if (!String(sh.getRange(1, CHAT_SINCE_COL_).getValue() || "").trim()) {
    sh.getRange(1, CHAT_SINCE_COL_).setValue("Chat từ ngày").setFontWeight("bold")
      .setNote("Trang chat.maihome.net chỉ hiện hội thoại có tin từ ngày này (dd/MM/yyyy). Để trống = hiện tất cả.");
  }
  if (!String(sh.getRange(1, CHAT_PIN_COL_).getValue() || "").trim()) {
    sh.getRange(1, CHAT_PIN_COL_).setValue("Mật khẩu chat").setFontWeight("bold")
      .setNote("Mật khẩu để mở page này trên chat.maihome.net. Gõ mật khẩu vào ô, script tự cất đi và ghi ĐÃ ĐẶT. Gõ XOA để bỏ.");
  }
  const ids = sh.getRange(2, 1, n, 1).getValues();
  const pins = sh.getRange(2, CHAT_PIN_COL_, n, 1).getValues();
  const props = PropertiesService.getScriptProperties();
  pins.forEach((r, i) => {
    const id = String(ids[i][0] || "").trim();
    const v = String(r[0] || "").trim();
    if (!/^\d+$/.test(id) || !v || v === "ĐÃ ĐẶT") return;
    const cell = sh.getRange(i + 2, CHAT_PIN_COL_);
    if (v.toUpperCase() === "XOA") { props.deleteProperty("CHAT_PIN_" + id); cell.setValue(""); return; }
    if (v.length < 6) { cell.setValue("").setNote("Mật khẩu cần ít nhất 6 ký tự, chưa lưu."); return; }
    props.setProperty("CHAT_PIN_" + id, chatPinHash_(id, v));
    cell.setValue("ĐÃ ĐẶT").setNote(null);
  });
}

/** Thêm các page mà trình duyệt gửi đúng mật khẩu vào danh sách được dùng. */
function chatAddPinAccess_(access, pins) {
  if (!pins || typeof pins !== "object") return;
  const props = PropertiesService.getScriptProperties();
  const cache = CacheService.getScriptCache();
  access.pinOk = []; access.pinBad = [];
  Object.keys(pins).slice(0, 20).forEach(id => {
    if (!/^\d+$/.test(id)) return;
    const saved = props.getProperty("CHAT_PIN_" + id);
    if (!saved) { access.pinBad.push(id); return; }
    const failKey = "chatPinFail_" + id;
    const fails = Number(cache.get(failKey) || 0);
    if (fails >= CHAT_PIN_MAX_FAIL_) { access.pinBad.push(id); return; }
    if (chatPinHash_(id, pins[id]) === saved) {
      access.pinOk.push(id);
      if (access.allowedIds.indexOf(id) < 0) access.allowedIds.push(id);
    } else {
      cache.put(failKey, String(fails + 1), 3600);
      access.pinBad.push(id);
    }
  });
}

/**
 * Từ user token Facebook của người đang mở trang: page nào họ có quyền nhắn tin.
 * Token rỗng / hết hạn thì coi như chưa đăng nhập (không ném lỗi).
 */
function chatAccess_(fbToken) {
  const token = String(fbToken || "").trim();
  const empty = { allowedIds: [], user: null };
  if (!/^EAA[A-Za-z0-9]{20,}$/.test(token)) return empty;

  const cache = CacheService.getScriptCache();
  const key = "chatAcc_" + Utilities.base64EncodeWebSafe(
    Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, token)).slice(0, 40);
  const hit = cache.get(key);
  if (hit) return JSON.parse(hit);

  const me = chatGraph_("GET", "me", { fields: "id,name" }, token);
  if (me.error) return empty;
  const acc = chatGraph_("GET", "me/accounts", { fields: "id,tasks", limit: 100 }, token);
  const ids = ((acc && acc.data) || [])
    .filter(p => !p.tasks || p.tasks.indexOf("MESSAGING") >= 0 || p.tasks.indexOf("MANAGE") >= 0)
    .map(p => String(p.id));
  const result = { allowedIds: ids, user: { id: me.id, name: me.name } };
  cache.put(key, JSON.stringify(result), CHAT_CACHE_ACCESS_SEC_);
  return result;
}

/** Page phải có trong sheet, người dùng phải quản lý page, và bot phải có token của page. */
function chatRequirePage_(access, pageId) {
  const id = String(pageId || "");
  const page = chatSheetPages_().filter(p => p.id === id)[0];
  if (!page) throw chatErr_("Page không có trong danh sách.", "NO_PAGE");
  if (access.allowedIds.indexOf(id) < 0) throw chatErr_("Cần đăng nhập page này.", "LOGIN");
  const token = getPageTokenOrEmpty_(pageTokenProp_(id));
  if (!token) throw chatErr_("Page chưa có token trong sheet PAGE.", "NO_TOKEN");
  return { id: id, name: page.name, token: token };
}

function chatErr_(message, code) {
  const e = new Error(message);
  e.code = code;
  return e;
}

/** Mỗi page: số khách đang chờ trả lời (tin cuối là của khách), hoặc trạng thái cần đăng nhập. */
function chatSummary_(access) {
  const pages = chatSheetPages_().map(p => {
    const item = { id: p.id, name: p.name, status: "login", pending: 0 };
    if (access.allowedIds.indexOf(p.id) < 0) return item;
    const token = getPageTokenOrEmpty_(pageTokenProp_(p.id));
    if (!token) { item.status = "no_token"; return item; }
    try {
      const threads = chatThreads_({ id: p.id, token: token }, false);
      item.status = "ok";
      item.pending = threads.filter(t => t.waiting).length;
    } catch (e) {
      item.status = "error";
      item.error = e.message;
    }
    return item;
  });
  return { ok: true, user: access.user, pages: pages, pinOk: access.pinOk || [], pinBad: access.pinBad || [] };
}

/** Danh sách hội thoại của page, mới nhất trước. Cache ngắn, dùng chung cho mọi người đang mở trang. */
function chatThreads_(page, force) {
  const cache = CacheService.getScriptCache();
  const key = "chatThr_" + page.id;
  if (!force) {
    const hit = cache.get(key);
    if (hit) return JSON.parse(hit);
  }
  const res = chatGraph_("GET", page.id + "/conversations", {
    platform: "messenger",
    fields: "id,updated_time,snippet,unread_count,participants,messages.limit(1){from,created_time}",
    limit: CHAT_THREAD_LIMIT_
  }, page.token);
  if (res.error) throw chatErr_(chatGraphMessage_(res.error), "GRAPH");

  const threads = (res.data || []).map(c => {
    const people = ((c.participants && c.participants.data) || []);
    const guest = people.filter(x => String(x.id) !== page.id)[0] || {};
    const last = ((c.messages && c.messages.data) || [])[0] || {};
    const lastFromGuest = !!(last.from && String(last.from.id) !== page.id);
    return {
      id: c.id,
      psid: guest.id || "",
      name: guest.name || "Khách",
      snippet: String(c.snippet || "").slice(0, 120),
      updated: c.updated_time || "",
      unread: Number(c.unread_count || 0),
      waiting: lastFromGuest,
      lastAt: last.created_time || c.updated_time || ""
    };
  });
  const since = chatSinceMap_()[page.id] || 0;
  const shown = since ? threads.filter(t => new Date(t.updated || t.lastAt).getTime() >= since) : threads;
  chatCachePut_(cache, key, shown, CHAT_CACHE_THREADS_SEC_);
  return shown;
}

/** Tin nhắn của 1 hội thoại (cũ trước, mới sau). */
function chatMessages_(page, threadId, force) {
  const tid = String(threadId || "");
  if (!/^t_[A-Za-z0-9_\-]+$/.test(tid)) throw chatErr_("Mã hội thoại không hợp lệ.", "BAD_THREAD");
  const cache = CacheService.getScriptCache();
  const key = "chatMsg_" + tid.slice(0, 200);
  if (!force) {
    const hit = cache.get(key);
    if (hit) return JSON.parse(hit);
  }
  const res = chatGraph_("GET", tid, {
    fields: "participants,messages.limit(40){id,message,from,created_time,sticker," +
      "attachments{mime_type,name,image_data{url,preview_url},file_url,video_data{url,preview_url}}}"
  }, page.token);
  if (res.error) throw chatErr_(chatGraphMessage_(res.error), "GRAPH");

  const people = ((res.participants && res.participants.data) || []);
  if (!people.some(x => String(x.id) === page.id)) throw chatErr_("Hội thoại không thuộc page này.", "BAD_THREAD");
  const msgs = ((res.messages && res.messages.data) || []).map(m => ({
    id: m.id,
    text: m.message || "",
    mine: !!(m.from && String(m.from.id) === page.id),
    at: m.created_time || "",
    sticker: m.sticker || "",
    files: ((m.attachments && m.attachments.data) || []).map(a => ({
      type: a.image_data ? "image" : (a.video_data ? "video" : "file"),
      url: (a.image_data && (a.image_data.url || a.image_data.preview_url)) ||
        (a.video_data && a.video_data.url) || a.file_url || "",
      preview: (a.image_data && a.image_data.preview_url) || (a.video_data && a.video_data.preview_url) || "",
      name: a.name || ""
    }))
  })).reverse();

  // Còn trong 24 giờ kể từ tin cuối của khách thì Messenger cho trả lời thường
  const lastGuest = msgs.filter(m => !m.mine).slice(-1)[0];
  const lastGuestMs = lastGuest ? new Date(lastGuest.at).getTime() : 0;
  const guest = people.filter(x => String(x.id) !== page.id)[0] || {};
  const out = {
    ok: true,
    guestId: guest.id || "",
    guestName: guest.name || "",
    messages: msgs,
    lastGuestAt: lastGuest ? lastGuest.at : "",
    within24h: !!lastGuestMs && (Date.now() - lastGuestMs < 24 * 3600 * 1000)
  };
  chatCachePut_(cache, key, out, CHAT_CACHE_MESSAGES_SEC_);
  return out;
}

/** Gửi 1 tin chữ cho khách (người dùng bấm gửi hoặc bấm tin mẫu). */
function chatSend_(page, req, access) {
  const text = String(req.text || "").trim();
  if (!text) throw chatErr_("Tin nhắn trống.", "EMPTY");
  if (text.length > 2000) throw chatErr_("Tin nhắn dài quá 2.000 ký tự.", "TOO_LONG");

  // Chỉ gửi cho khách thật sự đang có hội thoại với page (chống gửi bừa theo PSID)
  const thread = chatMessages_(page, req.threadId, true);
  if (!thread.guestId) throw chatErr_("Không tìm thấy khách trong hội thoại.", "BAD_THREAD");

  const res = chatGraph_("POST", page.id + "/messages", {
    recipient: JSON.stringify({ id: thread.guestId }),
    messaging_type: "RESPONSE",
    message: JSON.stringify({ text: text })
  }, page.token);
  if (res.error) {
    const sub = Number(res.error.error_subcode || 0);
    if (sub === 2018278 || (!thread.within24h && Number(res.error.code) === 10)) {
      throw chatErr_("Đã quá 24 giờ kể từ tin cuối của khách, Messenger không cho page nhắn tiếp. Hãy gọi điện hoặc chờ khách nhắn lại.", "OUT_24H");
    }
    throw chatErr_(chatGraphMessage_(res.error), "GRAPH");
  }

  const cache = CacheService.getScriptCache();
  cache.remove("chatThr_" + page.id);
  cache.remove("chatMsg_" + String(req.threadId).slice(0, 200));
  console.log("Chat gửi tin: page " + page.id + " | người gửi " + ((access.user || {}).name || "?"));
  return { ok: true, messageId: res.message_id || "" };
}

/** Tin nhắn mẫu dùng chung. Chưa có sheet thì tạo kèm vài mẫu gợi ý. */
function chatTemplates_() {
  const sh = chatTemplateSheet_();
  const last = sh.getLastRow();
  if (last < 2) return [];
  return sh.getRange(2, 1, last - 1, 2).getValues()
    .map(r => ({ label: String(r[0] || "").trim(), text: String(r[1] || "").trim() }))
    .filter(t => t.text);
}

function chatSaveTemplates_(list) {
  const rows = (Array.isArray(list) ? list : [])
    .map(t => [String((t && t.label) || "").trim().slice(0, 40), String((t && t.text) || "").trim().slice(0, 2000)])
    .filter(r => r[1])
    .slice(0, 30);
  const sh = chatTemplateSheet_();
  const lock = LockService.getScriptLock();
  lock.tryLock(10000);
  try {
    if (sh.getLastRow() > 1) sh.getRange(2, 1, sh.getLastRow() - 1, 2).clearContent();
    if (rows.length) sh.getRange(2, 1, rows.length, 2).setValues(rows);
  } finally {
    lock.releaseLock();
  }
  return chatTemplates_();
}

function chatTemplateSheet_() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sh = ss.getSheetByName(CHAT_TEMPLATE_SHEET_);
  if (sh) return sh;
  sh = ss.insertSheet(CHAT_TEMPLATE_SHEET_, ss.getNumSheets());
  sh.getRange(1, 1, 1, 2).setValues([["Tên nút", "Nội dung tin nhắn ({ten} = tên khách)"]]).setFontWeight("bold");
  sh.setFrozenRows(1);
  sh.getRange(2, 1, 3, 2).setValues([
    ["Chào", "Dạ em chào anh/chị {ten}, em là Mai bên Mai BĐS. Anh/chị đang quan tâm căn nào để em gửi thông tin chi tiết ạ?"],
    ["Xin SĐT", "Anh/chị cho em xin số điện thoại để em gọi tư vấn kỹ hơn và gửi ảnh thực tế căn hộ nhé ạ."],
    ["Hẹn xem nhà", "Anh/chị muốn đi xem nhà vào khung giờ nào ạ? Em sắp xếp lịch và đón anh/chị tại sảnh tòa."]
  ]);
  sh.setColumnWidth(1, 160);
  sh.setColumnWidth(2, 640);
  return sh;
}

function chatCachePut_(cache, key, value, sec) {
  const s = JSON.stringify(value);
  if (s.length < 95000) cache.put(key, s, sec); // CacheService giới hạn 100KB mỗi khoá
}

function chatGraphMessage_(err) {
  const msg = String((err && err.message) || "Lỗi Facebook");
  if (/pages_messaging|pages_manage_metadata|permission/i.test(msg)) {
    return "Token page chưa có quyền đọc inbox (cần pages_messaging, pages_manage_metadata). Tạo lại token có các quyền này rồi dán vào sheet PAGE.";
  }
  return msg;
}

/** Gọi Graph API, trả JSON (có thể chứa .error), không ném lỗi HTTP. */
function chatGraph_(method, path, params, token) {
  const p = Object.assign({}, params, { access_token: token });
  const qs = Object.keys(p).map(k => encodeURIComponent(k) + "=" + encodeURIComponent(p[k])).join("&");
  const opt = { method: method.toLowerCase(), muteHttpExceptions: true };
  let url = CHAT_GRAPH_ + path;
  if (method === "GET") url += "?" + qs;
  else { opt.payload = qs; opt.contentType = "application/x-www-form-urlencoded"; }
  const res = UrlFetchApp.fetch(url, opt);
  try {
    return JSON.parse(res.getContentText());
  } catch (e) {
    return { error: { message: "Facebook trả về dữ liệu lạ (HTTP " + res.getResponseCode() + ")" } };
  }
}
