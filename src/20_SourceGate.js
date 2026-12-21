// ================= L2: CỔNG NGUỒN TIN =================
// Cầu nối (L1) gửi MỌI tin về đây. Cổng này quyết định tin nào được giữ lại, dựa vào sheet "NGUON".
// Nguồn lạ: tự thêm 1 dòng chờ duyệt (Bật = FALSE), KHÔNG lưu nội dung, KHÔNG tải ảnh, trả lời ngay.
// Muốn nhận một nhóm / một người: tích ô "Bật" trong sheet NGUON, chọn Loại BAN hoặc THUE.

const SOURCE_SHEET_NAME = "NGUON";
const SOURCE_HEADERS = ["Source_ID", "Tên nguồn", "Loại", "Bật", "Lần đầu thấy", "Ghi chú"];
const SOURCE_CACHE_KEY = "NGUON_MAP_V1";
const SOURCE_CACHE_SEC = 60; // sửa sheet NGUON có hiệu lực trong tối đa ngần này giây

/**
 * Khoá nguồn: nhóm = ID nhóm; tin nhắn riêng = "DM:" + ID người gửi (duyệt từng người).
 * Cầu nối cũ chỉ gửi groupId = "DIRECT_MESSAGE" thì vẫn được quy về "DM:<senderId>".
 */
function resolveSourceKey_(data) {
  const explicit = String(data.sourceKey || "").trim();
  if (explicit) return explicit;
  const gid = String(data.groupId || "").trim();
  if (gid === "DIRECT_MESSAGE") {
    const sid = String(data.senderId || "").trim();
    return sid ? "DM:" + sid : "";
  }
  return gid;
}

/**
 * Lấy sheet NGUON. create = true thì tạo mới (kèm tiêu đề, ô tích, danh sách chọn Loại).
 * Trả null nếu chưa có sheet và không được phép tạo.
 */
function getSourceSheet_(create) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sh = ss.getSheetByName(SOURCE_SHEET_NAME);
  if (sh || !create) return sh;

  sh = ss.insertSheet(SOURCE_SHEET_NAME);
  sh.getRange(1, 1, 1, SOURCE_HEADERS.length).setValues([SOURCE_HEADERS]).setFontWeight("bold");
  sh.setFrozenRows(1);
  // Cột A phải là văn bản: ID nhóm dài hơn 15 chữ số, để dạng số sẽ bị làm tròn mất.
  sh.getRange("A:A").setNumberFormat("@");
  sh.getRange("C2:C").setDataValidation(
    SpreadsheetApp.newDataValidation().requireValueInList(["BAN", "THUE"], true).setAllowInvalid(false).build()
  );
  sh.getRange("D2:D").insertCheckboxes();
  sh.setColumnWidth(1, 190);
  sh.setColumnWidth(2, 240);
  sh.setColumnWidth(6, 320);
  return sh;
}

/**
 * Bản đồ nguồn { khoá: { on, type } } đọc từ sheet, cache SOURCE_CACHE_SEC giây.
 * Trả null nếu chưa có sheet NGUON (chưa khởi tạo) để cổng chạy chế độ cũ, không chặn nhầm.
 */
function loadSourceMap_(forceReload) {
  const cache = CacheService.getScriptCache();
  if (!forceReload) {
    const raw = cache.get(SOURCE_CACHE_KEY);
    if (raw) return JSON.parse(raw);
  }
  const sh = getSourceSheet_(false);
  if (!sh) return null;

  const map = {};
  const last = sh.getLastRow();
  if (last >= 2) {
    sh.getRange(2, 1, last - 1, 4).getValues().forEach(r => {
      const id = String(r[0] || "").trim();
      if (!id) return;
      map[id] = {
        on: r[3] === true || String(r[3]).toUpperCase() === "TRUE",
        type: String(r[2] || "").trim().toUpperCase()
      };
    });
  }
  cache.put(SOURCE_CACHE_KEY, JSON.stringify(map), SOURCE_CACHE_SEC);
  return map;
}

/**
 * Thêm nguồn lạ vào sheet, chờ duyệt. Chỉ ghi ID, tên và giờ; không ghi nội dung tin.
 */
function registerSource_(key, data) {
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(10000)) return;
  try {
    const map = loadSourceMap_(true); // đọc lại trong khoá để không thêm trùng
    if (!map || map[key]) return;
    const sh = getSourceSheet_(false);
    const row = sh.getLastRow() + 1;
    const name = String(data.sourceName || "").trim();
    const isDm = key.indexOf("DM:") === 0;
    sh.getRange(row, 1, 1, SOURCE_HEADERS.length).setValues([[
      key, name, "", false, new Date(),
      "CHỜ DUYỆT" + (isDm ? " (tin nhắn riêng)" : "")
    ]]);
    sh.getRange(row, 3).setDataValidation(
      SpreadsheetApp.newDataValidation().requireValueInList(["BAN", "THUE"], true).setAllowInvalid(false).build()
    );
    sh.getRange(row, 4).insertCheckboxes();
    CacheService.getScriptCache().remove(SOURCE_CACHE_KEY);
  } finally {
    lock.releaseLock();
  }
}

/**
 * Cổng chính, gọi đầu doPost. Trả { on, key, reason }.
 * on = false: doPost trả "ignored" ngay, không lưu gì.
 */
function checkSource_(key, data) {
  if (!key) return { on: false, key: key, reason: "no_source" };

  const map = loadSourceMap_(false);
  if (map === null) {
    // Chưa chạy khoiTaoNguon(): giữ hành vi cũ (cầu nối tự lọc), không chặn.
    return { on: true, key: String(data.groupId || key), reason: "legacy" };
  }
  if (!map[key]) {
    registerSource_(key, data);
    return { on: false, key: key, reason: "pending" };
  }
  if (!map[key].on) return { on: false, key: key, reason: "off" };
  return { on: true, key: key, reason: "ok" };
}

/**
 * Nguồn thuộc loại THUE (đăng page cho thuê)? Sheet NGUON là nguồn đúng; chưa có dòng thì
 * dùng danh sách RENTAL_GROUP_IDS cũ.
 */
function isRentalSource_(key) {
  const k = String(key || "").trim();
  if (!k) return false;
  try {
    const map = loadSourceMap_(false);
    if (map && map[k]) return map[k].type === "THUE";
  } catch (e) {
    Logger.log("Không đọc được sheet NGUON: " + e.message);
  }
  return isLegacyRentalGroup_(k);
}

/**
 * CHẠY TAY 1 LẦN, TRƯỚC KHI ĐỔI CẦU NỐI: tạo sheet NGUON và nạp nguồn đang chạy từ sheet Queue.
 * - Nguồn đã có tin ĐĂNG THÀNH CÔNG: bật sẵn. Nguồn còn lại: tắt, chờ anh duyệt.
 * - Tin nhắn riêng được tách theo từng người gửi ("DM:<id>").
 * Chạy lại bao nhiêu lần cũng được, chỉ thêm nguồn còn thiếu.
 */
function khoiTaoNguon() {
  const sh = getSourceSheet_(true);
  const queue = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(CONFIG.SHEET_NAME);
  const existing = loadSourceMap_(true) || {};

  const stats = {};
  const last = queue ? queue.getLastRow() : 0;
  if (last >= 2) {
    queue.getRange(2, 1, last - 1, 12).getValues().forEach(r => {
      const gid = String(r[1] || "").trim();
      const sid = String(r[2] || "").trim();
      if (!gid || gid === "test_group") return;
      const key = gid === "DIRECT_MESSAGE" ? (sid ? "DM:" + sid : "") : gid;
      if (!key) return;
      if (!stats[key]) stats[key] = { total: 0, posted: 0 };
      stats[key].total++;
      if (String(r[7] || "").trim().toUpperCase() === "POSTED") stats[key].posted++;
    });
  }

  const rows = [];
  Object.keys(stats).forEach(key => {
    if (existing[key]) return;
    const s = stats[key];
    const on = s.posted > 0;
    rows.push([
      key, "", isLegacyRentalGroup_(key) ? "THUE" : "BAN", on, new Date(),
      "Nạp từ Queue: " + s.total + " dòng, " + s.posted + " tin đã đăng" +
        (on ? "" : " | chưa từng đăng, cần duyệt") +
        (key.indexOf("DM:") === 0 ? " | tin nhắn riêng, kiểm tra lại" : "")
    ]);
  });

  if (rows.length) {
    const start = sh.getLastRow() + 1;
    sh.getRange(start, 1, rows.length, SOURCE_HEADERS.length).setValues(rows);
    sh.getRange(start, 3, rows.length, 1).setDataValidation(
      SpreadsheetApp.newDataValidation().requireValueInList(["BAN", "THUE"], true).setAllowInvalid(false).build()
    );
    sh.getRange(start, 4, rows.length, 1).insertCheckboxes();
  }
  CacheService.getScriptCache().remove(SOURCE_CACHE_KEY);
  Logger.log("Đã nạp " + rows.length + " nguồn mới vào sheet NGUON. Mở sheet, điền cột Tên nguồn và kiểm tra cột Bật.");
}
