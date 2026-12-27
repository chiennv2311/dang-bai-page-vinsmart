// ================= L6: ĐO KẾT QUẢ ĐĂNG BÀI =================
// Thay cho email "[Thành công]" (mỗi bài 1 email làm cạn hạn mức gửi mail chung của tài khoản):
//   - Sheet NHAT_KY_DANG: mỗi lần đăng lên 1 page ghi 1 dòng (thành công), hoặc khi đã thử hết lượt
//     mà vẫn lỗi thì ghi 1 dòng thất bại cho page đó.
//   - Sheet BAO_CAO: công thức đếm theo từng trang đích trong sheet PAGE: hôm nay, tháng này, thất bại.
// Lần chạy đầu tiên tự nạp số liệu cũ từ Queue (đọc Note + FB_Post_ID). Muốn nạp lại từ đầu: chạy taoLaiNhatKyDang().

const PUBLISH_LOG_SHEET_NAME = "NHAT_KY_DANG";
const PUBLISH_LOG_HEADERS = ["Thời gian", "Page_ID", "Trang đích", "Dòng Queue", "Kết quả", "FB_Post_ID / Lỗi"];
const REPORT_SHEET_NAME = "BAO_CAO";
const PUBLISH_LOG_BACKFILL_KEY = "PUBLISH_LOG_BACKFILLED_V1";
const LOG_OK = "Thành công";
const LOG_FAIL = "Thất bại";

let publishReportReady_ = false; // đã kiểm tra trong lượt chạy này thì không kiểm tra lại

/** Tạo 2 sheet nếu chưa có; lần đầu nạp số liệu cũ từ Queue. Gọi mỗi lượt, rẻ sau lần đầu. */
function ensurePublishReport_() {
  if (publishReportReady_) return;
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const log = getPublishLogSheet_(ss);
  const props = PropertiesService.getScriptProperties();
  if (!props.getProperty(PUBLISH_LOG_BACKFILL_KEY)) {
    backfillPublishLog_(log);
    props.setProperty(PUBLISH_LOG_BACKFILL_KEY, new Date().toISOString());
  }
  if (!ss.getSheetByName(REPORT_SHEET_NAME)) buildReportSheet_(ss);
  publishReportReady_ = true;
}

function getPublishLogSheet_(ss) {
  let sh = ss.getSheetByName(PUBLISH_LOG_SHEET_NAME);
  if (sh) return sh;
  sh = ss.insertSheet(PUBLISH_LOG_SHEET_NAME, ss.getNumSheets());
  sh.getRange("A:A").setNumberFormat("dd/MM/yyyy HH:mm");
  sh.getRange("B:B").setNumberFormat("@"); // Page_ID dài: để dạng số sẽ bị làm tròn
  sh.getRange("F:F").setNumberFormat("@");
  sh.getRange(1, 1, 1, PUBLISH_LOG_HEADERS.length).setValues([PUBLISH_LOG_HEADERS]).setFontWeight("bold");
  sh.setFrozenRows(1);
  [130, 150, 330, 90, 90, 420].forEach((w, i) => sh.setColumnWidth(i + 1, w));
  return sh;
}

/** Ghi 1 dòng nhật ký. ev = { pageId, label, rowNum, ok, detail, time? }. Lỗi ghi log không được chặn việc đăng. */
function logPublishEvent_(ev) {
  try {
    ensurePublishReport_();
    const sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(PUBLISH_LOG_SHEET_NAME);
    const row = toLogRow_(ev);
    // appendRow đọc giá trị như người gõ: Page_ID 15 chữ số bị đổi thành số, công thức BAO_CAO không khớp.
    // Dấu ' ở đầu giữ nguyên dạng chữ.
    row[1] = row[1] ? "'" + row[1] : "";
    row[5] = row[5] ? "'" + row[5] : "";
    sh.appendRow(row);
  } catch (e) {
    Logger.log("Không ghi được nhật ký đăng bài: " + e.message);
  }
}

function toLogRow_(ev) {
  return [ev.time || new Date(), String(ev.pageId || ""), ev.label || "", ev.rowNum || "",
    ev.ok ? LOG_OK : LOG_FAIL, String(ev.detail || "").slice(0, 500)];
}

/** Chạy tay khi cần: xoá nhật ký và nạp lại toàn bộ từ Queue. Số liệu chỉ đúng tới mức Note trong Queue còn giữ. */
function taoLaiNhatKyDang() {
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(30000)) throw new Error("Pipeline đang chạy, thử lại sau 1 phút.");
  try {
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const log = getPublishLogSheet_(ss);
    if (log.getLastRow() > 1) log.getRange(2, 1, log.getLastRow() - 1, PUBLISH_LOG_HEADERS.length).clearContent();
    backfillPublishLog_(log);
    PropertiesService.getScriptProperties().setProperty(PUBLISH_LOG_BACKFILL_KEY, new Date().toISOString());
    if (!ss.getSheetByName(REPORT_SHEET_NAME)) buildReportSheet_(ss);
  } finally {
    lock.releaseLock();
  }
}

/**
 * Dựng nhật ký từ Queue:
 * - Dòng POSTED: mỗi mã trong FB_Post_ID là 1 bài trên 1 page. Mã dạng <pageId>_<postId> cho biết page;
 *   mã video không có tiền tố thì suy theo thứ tự page đích của tin (BAN/THUE + nhóm nguồn).
 *   Thời gian lấy từ "Đăng thành công ... lúc HH:mm dd/MM/yyyy" trong Note, không có thì lấy cột Timestamp.
 * - Note có "Lỗi đăng FB (đã thử n lần): ..." là 1 lần thất bại cho mỗi page nêu trong lỗi (thời gian = Timestamp).
 * - Dòng chưa POSTED nhưng có thẻ [PAGE_OK:...]: page đó đã đăng được.
 */
function backfillPublishLog_(log) {
  const queue = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(CONFIG.SHEET_NAME);
  const last = queue.getLastRow();
  if (last < 2) return;
  const pages = getPageRows_().filter(p => /^\d+$/.test(p.id));
  const nameOf = {};
  pages.forEach(p => { nameOf[p.id] = p.name || "Page " + p.id; });
  const idByName = {};
  pages.forEach(p => { if (p.name) idByName[p.name.trim().toLowerCase()] = p.id; });

  const values = queue.getRange(2, 1, last - 1, 12).getValues();
  const out = [];
  values.forEach((r, i) => {
    const rowNum = i + 2;
    const status = String(r[7] || "").trim().toUpperCase();
    const postIds = String(r[10] || "").split(",").map(x => x.trim()).filter(Boolean);
    const note = String(r[11] || "");
    const groupId = String(r[1] || "").trim();
    const ts = r[0] instanceof Date ? r[0] : (r[0] ? new Date(r[0]) : null);
    const baseTime = ts && !isNaN(ts.getTime()) ? ts : null;

    // Thất bại đã hết lượt thử
    const failRe = /Lỗi đăng FB \(đã thử \d+ lần\): (.*?) \| Tích lại Approve/g;
    let m;
    while ((m = failRe.exec(note)) !== null) {
      m[1].split(" ; ").forEach(part => {
        const cut = part.indexOf(": ");
        const label = cut > 0 ? part.slice(0, cut).trim() : part.trim();
        const byId = label.match(/^Page (\d+)$/);
        const pageId = idByName[label.toLowerCase()] || (byId ? byId[1] : "");
        out.push(toLogRow_({ time: baseTime, pageId: pageId, label: pageId ? nameOf[pageId] : label,
          rowNum: rowNum, ok: false, detail: cut > 0 ? part.slice(cut + 2) : part }));
      });
    }

    if (status === "POSTED" && postIds.length) {
      const okTime = parseSuccessTime_(note) || baseTime;
      const isRental = note.indexOf(CONFIG.RENTAL_TAG) >= 0 || isRentalGroup_(groupId);
      const sameType = pages.filter(p => p.on && p.type === (isRental ? "THUE" : "BAN"));
      let route = sameType.filter(p => !p.groups.length || p.groups.indexOf(groupId) >= 0).map(p => p.id);
      // Cấu hình nhóm của page đã đổi từ lúc đăng (bài có nhiều mã hơn số page khớp nhóm): lấy mọi page cùng loại
      if (route.length < postIds.length) route = sameType.map(p => p.id);
      postIds.forEach((pid, k) => {
        const pre = pid.match(/^(\d+)_/);
        const pageId = pre ? pre[1] : (route[k] || ""); // mã video không có tiền tố page: suy theo thứ tự page đích
        out.push(toLogRow_({ time: okTime, pageId: pageId, label: nameOf[pageId] || (pageId ? "Page " + pageId : "Không rõ page"),
          rowNum: rowNum, ok: true, detail: pid }));
      });
    } else if (status !== "POSTED") {
      const okMap = parsePageOk_(note);
      Object.keys(okMap).forEach(pageId => {
        out.push(toLogRow_({ time: baseTime, pageId: pageId, label: nameOf[pageId] || "Page " + pageId,
          rowNum: rowNum, ok: true, detail: okMap[pageId] }));
      });
    }
  });

  const rows = out.filter(r => r[0] instanceof Date && !isNaN(r[0].getTime()));
  rows.sort((a, b) => a[0] - b[0]);
  if (rows.length) log.getRange(log.getLastRow() + 1, 1, rows.length, PUBLISH_LOG_HEADERS.length).setValues(rows);
}

/** "Đăng thành công ... lúc 22:05 25/12/2026" → Date (lần xuất hiện cuối). */
function parseSuccessTime_(note) {
  const re = /Đăng thành công[^|]*?lúc (\d{1,2}):(\d{2}) (\d{1,2})\/(\d{1,2})\/(\d{4})/g;
  let m, hit = null;
  while ((m = re.exec(String(note || ""))) !== null) hit = m;
  if (!hit) return null;
  return new Date(Number(hit[5]), Number(hit[4]) - 1, Number(hit[3]), Number(hit[1]), Number(hit[2]));
}

/**
 * Sheet BAO_CAO: toàn bộ là công thức, tự cập nhật khi nhật ký có dòng mới, danh sách page lấy từ sheet PAGE.
 * Page_ID so khớp kiểu chữ (không dùng COUNTIFS vì ID dài bị đổi sang số và làm tròn).
 * File để ngôn ngữ Việt Nam thì công thức phải ngăn tham số bằng ";" (dấu "," báo lỗi cú pháp): thử trước rồi đổi.
 */
function buildReportSheet_(ss) {
  const sh = ss.insertSheet(REPORT_SHEET_NAME, 0);
  const probe = sh.getRange("A1").setFormula("=SUM(1,1)");
  SpreadsheetApp.flush();
  const sep = probe.getValue() === 2 ? "," : ";";
  probe.clearContent();
  const fx = f => sep === "," ? f : f.replace(/,/g, sep); // công thức dưới đây không có dấu "," trong chuỗi
  const L = PUBLISH_LOG_SHEET_NAME;
  const today = `(${L}!$A$2:$A>=TODAY())*(${L}!$A$2:$A<TODAY()+1)`;
  const month = `(${L}!$A$2:$A>=EOMONTH(TODAY(),-1)+1)*(${L}!$A$2:$A<EOMONTH(TODAY(),0)+1)`;
  const ok = `(${L}!$E$2:$E="${LOG_OK}")`;
  const fail = `(${L}!$E$2:$E="${LOG_FAIL}")`;
  const byPage = cond => `=BYROW(A7:A30,LAMBDA(id,IF(id="","",SUMPRODUCT((TO_TEXT(${L}!$B$2:$B)=TO_TEXT(id))*${cond}))))`;

  sh.getRange("A1").setValue("BÁO CÁO ĐĂNG BÀI THEO TRANG ĐÍCH").setFontWeight("bold").setFontSize(14);
  sh.getRange("A2").setFormula(fx(`="Hôm nay "&TEXT(TODAY(),"dd/mm/yyyy")&" · Tháng "&TEXT(TODAY(),"mm/yyyy")`));
  sh.getRange("D4:G4").setValues([["Hôm nay: thành công", "Hôm nay: thất bại",
    "Tháng này: thành công", "Tháng này: thất bại"]]).setFontWeight("bold");
  sh.getRange("B5").setValue("TỔNG TẤT CẢ PAGE").setFontWeight("bold");
  sh.getRange("D5:G5").setFontWeight("bold");
  sh.getRange("D5:G5").setFormulas([[
    `=SUMPRODUCT(${ok}*${today})`, `=SUMPRODUCT(${fail}*${today})`,
    `=SUMPRODUCT(${ok}*${month})`, `=SUMPRODUCT(${fail}*${month})`
  ].map(fx)]);
  sh.getRange("A6:G6").setValues([["Page_ID", "Trang đích", "Loại tin", "Hôm nay: thành công", "Hôm nay: thất bại",
    "Tháng này: thành công", "Tháng này: thất bại"]]).setFontWeight("bold").setBackground("#e8f0fe");
  sh.getRange("A7:A30").setNumberFormat("@");
  sh.getRange("A7").setFormula(fx(`=IFERROR(FILTER(${PAGE_SHEET_NAME}!A2:A31,${PAGE_SHEET_NAME}!A2:A31<>""),"")`));
  sh.getRange("B7").setFormula(fx(`=IFERROR(FILTER(${PAGE_SHEET_NAME}!B2:B31,${PAGE_SHEET_NAME}!A2:A31<>""),"")`));
  sh.getRange("C7").setFormula(fx(`=IFERROR(FILTER(${PAGE_SHEET_NAME}!C2:C31,${PAGE_SHEET_NAME}!A2:A31<>""),"")`));
  sh.getRange("D7").setFormula(fx(byPage(`${ok}*${today}`)));
  sh.getRange("E7").setFormula(fx(byPage(`${fail}*${today}`)));
  sh.getRange("F7").setFormula(fx(byPage(`${ok}*${month}`)));
  sh.getRange("G7").setFormula(fx(byPage(`${fail}*${month}`)));
  sh.getRange("B31").setValue("Khác / không rõ page (tổng trừ các page trên)").setFontStyle("italic");
  sh.getRange("D31:G31").setFormulas([["=D5-SUM(D7:D30)", "=E5-SUM(E7:E30)", "=F5-SUM(F7:F30)", "=G5-SUM(G7:G30)"]]);
  sh.getRange("A32").setValue("Thành công: mỗi bài lên 1 page tính 1. Thất bại: bài đã tự thử lại 3 lần vẫn không lên page đó " +
    "(có email báo lỗi). Chi tiết từng lần đăng ở sheet " + L + ".").setFontStyle("italic");
  sh.setFrozenRows(6);
  [150, 380, 80, 150, 140, 160, 150].forEach((w, i) => sh.setColumnWidth(i + 1, w));
  sh.getRange("D4:G31").setHorizontalAlignment("center");
  ensureDailyReportCells_(sh);
}

// ================= EMAIL BÁO CÁO HẰNG NGÀY =================
// Mỗi ngày 1 lần (mặc định 23:45, cả T7, CN) gửi email HTML số bài đăng hôm nay và tháng này theo từng page.
// Không cần trigger riêng: pipeline chạy mỗi phút sẽ gửi khi tới giờ, và chỉ gửi 1 lần/ngày (Script Property).
// Người nhận, giờ gửi và ô gửi thử nằm ở cột I:J sheet BAO_CAO (không ghi email vào code vì repo công khai).

const DAILY_REPORT_SENT_KEY = "DAILY_REPORT_SENT_DATE";
const DAILY_CELLS = { TITLE: "I1", TO: "J2", TIME: "J3", TEST: "J4", LAST: "J5" };

/** Thêm khối cài đặt email vào BAO_CAO nếu chưa có. */
function ensureDailyReportCells_(sh) {
  if (String(sh.getRange(DAILY_CELLS.TITLE).getValue()).trim()) return;
  sh.getRange("I1").setValue("EMAIL BÁO CÁO HẰNG NGÀY").setFontWeight("bold");
  sh.getRange("I2:I5").setValues([["Người nhận (cách nhau dấu phẩy)"], ["Giờ gửi (HH:mm)"],
    ["Gửi thử ngay (chỉ tới người nhận đầu tiên)"], ["Lần gửi gần nhất"]]);
  sh.getRange("J2:J3").setNumberFormat("@");
  sh.getRange(DAILY_CELLS.TO).setValue(CONFIG.NOTIFY_EMAIL || "");
  sh.getRange(DAILY_CELLS.TIME).setValue("23:45");
  sh.getRange(DAILY_CELLS.TEST).insertCheckboxes().setValue(false);
  sh.setColumnWidth(9, 270);
  sh.setColumnWidth(10, 360);
}

/** Gọi mỗi lượt pipeline: tới giờ thì gửi báo cáo ngày; ô gửi thử được tích thì gửi thử rồi bỏ tích. */
function maybeSendDailyReport_() {
  const sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(REPORT_SHEET_NAME);
  if (!sh) return;
  ensureDailyReportCells_(sh);
  const recipients = String(sh.getRange(DAILY_CELLS.TO).getValue() || "")
    .split(/[,;\s]+/).map(x => x.trim()).filter(x => /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(x));
  if (!recipients.length) return;
  const now = new Date();
  const tz = "Asia/Ho_Chi_Minh";

  if (sh.getRange(DAILY_CELLS.TEST).getValue() === true) {
    sh.getRange(DAILY_CELLS.TEST).setValue(false); // bỏ tích trước để lỗi cũng không gửi lặp mỗi phút
    sendDailyReport_([recipients[0]], now, true);
    sh.getRange(DAILY_CELLS.LAST).setValue("Gửi thử tới " + recipients[0] + " lúc " + Utilities.formatDate(now, tz, "HH:mm dd/MM/yyyy"));
    return;
  }

  const hm = String(sh.getRange(DAILY_CELLS.TIME).getDisplayValue() || "23:45").match(/(\d{1,2}):(\d{2})/);
  const sendMin = hm ? Number(hm[1]) * 60 + Number(hm[2]) : 23 * 60 + 45;
  const nowMin = Number(Utilities.formatDate(now, tz, "H")) * 60 + Number(Utilities.formatDate(now, tz, "m"));
  if (nowMin < sendMin) return;
  const today = Utilities.formatDate(now, tz, "yyyy-MM-dd");
  const props = PropertiesService.getScriptProperties();
  if (props.getProperty(DAILY_REPORT_SENT_KEY) === today) return;
  props.setProperty(DAILY_REPORT_SENT_KEY, today); // ghi trước: lỗi gửi thì không thử lại mỗi phút
  sendDailyReport_(recipients, now, false);
  sh.getRange(DAILY_CELLS.LAST).setValue("Gửi tới " + recipients.join(", ") + " lúc " + Utilities.formatDate(now, tz, "HH:mm dd/MM/yyyy"));
}

/** Đếm từ NHAT_KY_DANG theo page: hôm nay và tháng này, thành công / thất bại. */
function computePublishStats_(now) {
  const dayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const dayEnd = new Date(dayStart.getTime() + 24 * 3600 * 1000);
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
  const monthEnd = new Date(now.getFullYear(), now.getMonth() + 1, 1);
  const pages = getPageRows_().filter(p => /^\d+$/.test(p.id));
  const rows = {};
  pages.forEach(p => { rows[p.id] = { name: p.name || "Page " + p.id, type: p.type, d: [0, 0], m: [0, 0] }; });
  const other = { name: "Khác / không rõ page", type: "", d: [0, 0], m: [0, 0] };
  const total = { d: [0, 0], m: [0, 0] };
  const failsToday = [];

  const log = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(PUBLISH_LOG_SHEET_NAME);
  const last = log ? log.getLastRow() : 1;
  const data = last > 1 ? log.getRange(2, 1, last - 1, PUBLISH_LOG_HEADERS.length).getValues() : [];
  data.forEach(r => {
    const t = r[0] instanceof Date ? r[0] : null;
    if (!t || t < monthStart || t >= monthEnd) return;
    const k = r[4] === LOG_OK ? 0 : r[4] === LOG_FAIL ? 1 : -1;
    if (k < 0) return;
    const isToday = t >= dayStart && t < dayEnd;
    const bucket = rows[String(r[1]).trim()] || other;
    bucket.m[k]++; total.m[k]++;
    if (isToday) {
      bucket.d[k]++; total.d[k]++;
      if (k === 1) failsToday.push({ page: bucket.name, row: r[3], detail: String(r[5] || "") });
    }
  });
  const list = pages.map(p => rows[p.id]);
  if (other.m[0] || other.m[1]) list.push(other);
  return { list: list, total: total, failsToday: failsToday };
}

function sendDailyReport_(recipients, now, isTest) {
  const tz = "Asia/Ho_Chi_Minh";
  const dateStr = Utilities.formatDate(now, tz, "dd/MM/yyyy");
  const monthStr = Utilities.formatDate(now, tz, "MM/yyyy");
  const s = computePublishStats_(now);
  const esc = x => String(x).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  const td = (x, extra) => `<td style="padding:8px 10px;border:1px solid #d6dbe4;${extra || ""}">${x}</td>`;
  const num = (x, bad) => td(x, "text-align:center;" + (bad && x > 0 ? "color:#c62828;font-weight:bold;" : ""));
  const typeLabel = t => t === "BAN" ? "Bán" : t === "THUE" ? "Cho thuê" : "";

  const bodyRows = s.list.map(r => "<tr>" + td(esc(r.name)) + td(typeLabel(r.type), "text-align:center;") +
    num(r.d[0]) + num(r.d[1], true) + num(r.m[0]) + num(r.m[1], true) + "</tr>").join("");
  const totalRow = `<tr style="background:#eef3fb;font-weight:bold;">` + td("Tổng tất cả page") + td("") +
    num(s.total.d[0]) + num(s.total.d[1], true) + num(s.total.m[0]) + num(s.total.m[1], true) + "</tr>";
  const th = x => `<th style="padding:8px 10px;border:1px solid #d6dbe4;background:#1f4e8c;color:#fff;">${x}</th>`;
  const fails = s.failsToday.length
    ? `<p style="margin:18px 0 6px;font-weight:bold;">Bài đăng lỗi hôm nay</p><ul style="margin:0;padding-left:20px;">` +
      s.failsToday.map(f => `<li>${esc(f.page)} (dòng ${esc(f.row)} sheet Queue): ${esc(f.detail.slice(0, 200))}</li>`).join("") + "</ul>"
    : "";
  const sources = getSourceRowsForReport_(now);
  const srcRows = sources.map(r => {
    const color = r.level === 0 ? "#fdecea" : r.level === 1 ? "#fff4e5" : "";
    return `<tr${color ? ` style="background:${color};"` : ""}>` + td(esc(r.name) + (r.on ? "" : " (đang tắt)")) +
      td(typeLabel(r.type), "text-align:center;") + num(r.today) + num(r.total) +
      td(r.lastStr, "text-align:center;") + td(esc(r.status)) + "</tr>";
  }).join("");
  const srcTable = sources.length
    ? `<p style="margin:22px 0 6px;font-weight:bold;">Số tin đăng theo nguồn</p>
<p style="margin:0 0 8px;color:#555;font-size:13px;">Mỗi tin tính 1 dù lên nhiều page. Nguồn chưa có tin hoặc im từ 3 ngày xếp lên đầu.</p>
<table style="border-collapse:collapse;width:100%;font-size:14px;">
<tr>${th("Nguồn")}${th("Loại tin")}${th("Hôm nay")}${th("Từ trước đến nay")}${th("Lần đăng cuối")}${th("Tình trạng")}</tr>
${srcRows}
</table>`
    : "";
  const sheetUrl = SpreadsheetApp.getActiveSpreadsheet().getUrl();

  const html = `<div style="font-family:Arial,sans-serif;font-size:15px;color:#222;max-width:760px;">
<p style="font-size:18px;font-weight:bold;margin:0 0 4px;">Báo cáo đăng tin fanpage BĐS của Mai ngày ${dateStr}</p>
<p style="margin:0 0 14px;color:#555;">Hôm nay: ${s.total.d[0]} bài đăng thành công, ${s.total.d[1]} bài lỗi. Tháng ${monthStr}: ${s.total.m[0]} bài thành công, ${s.total.m[1]} bài lỗi.</p>
<table style="border-collapse:collapse;width:100%;font-size:14px;">
<tr>${th("Trang đích")}${th("Loại tin")}${th("Hôm nay: thành công")}${th("Hôm nay: lỗi")}${th("Tháng này: thành công")}${th("Tháng này: lỗi")}</tr>
${bodyRows}${totalRow}
</table>${fails}${srcTable}
<p style="margin:18px 0 0;color:#777;font-size:13px;">Bảng trang đích: mỗi bài lên 1 page tính 1. Bài lỗi là bài đã tự thử lại 3 lần vẫn không lên page đó.
Số liệu tính đến ${Utilities.formatDate(now, tz, "HH:mm")} ngày ${dateStr}. <a href="${sheetUrl}">Xem sheet quản lý</a>.</p>
</div>`;

  const subject = (isTest ? "[Gửi thử] " : "") + `Báo cáo đăng tin fanpage BĐS của Mai ngày ${dateStr}`;
  const plain = `Báo cáo đăng tin fanpage BĐS của Mai ngày ${dateStr}\n` +
    s.list.map(r => `- ${r.name}: hôm nay ${r.d[0]} thành công, ${r.d[1]} lỗi; tháng này ${r.m[0]} thành công, ${r.m[1]} lỗi`).join("\n") +
    `\nTổng: hôm nay ${s.total.d[0]} thành công, ${s.total.d[1]} lỗi; tháng này ${s.total.m[0]} thành công, ${s.total.m[1]} lỗi`;
  MailApp.sendEmail({ to: recipients.join(","), subject: subject, body: plain, htmlBody: html, name: "Báo cáo fanpage BĐS Mai" });
}

// ================= SỐ BÀI ĐĂNG THEO NGUỒN (sheet NGUON, cột G:I) =================
// Để biết nguồn nào đang "chết". Đơn vị là TIN: 1 tin lên 2 page vẫn tính 1.
// G = số tin đăng thành công hôm nay, H = từ trước đến nay, I = lần đăng cuối. Cột A:F do 20_SourceGate quản lý, không đụng.
// Đọc NHAT_KY_DANG (dòng Queue) nối sang Queue cột B (khoá nguồn). Cập nhật tối đa 10 phút/lần để không làm chậm luồng đăng.

const SOURCE_STATS_HEADERS = ["Đăng thành công hôm nay", "Đăng thành công từ trước đến nay", "Lần đăng cuối"];
const SOURCE_STATS_COL = 7; // cột G
const SOURCE_STATS_AT_KEY = "SOURCE_STATS_AT";
const SOURCE_STATS_EVERY_MS = 10 * 60 * 1000;

function maybeRefreshSourceStats_() {
  const props = PropertiesService.getScriptProperties();
  const lastAt = Number(props.getProperty(SOURCE_STATS_AT_KEY) || 0);
  if (Date.now() - lastAt < SOURCE_STATS_EVERY_MS) return;
  props.setProperty(SOURCE_STATS_AT_KEY, String(Date.now()));
  refreshSourceStats_();
}

/** Chạy tay được: tính lại ngay 3 cột số bài theo nguồn. */
function capNhatSoBaiTheoNguon() {
  refreshSourceStats_();
}

function refreshSourceStats_() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const src = ss.getSheetByName(SOURCE_SHEET_NAME);
  const queue = ss.getSheetByName(CONFIG.SHEET_NAME);
  const log = ss.getSheetByName(PUBLISH_LOG_SHEET_NAME);
  if (!src || !queue || !log) return;

  // Khoá nguồn của từng dòng Queue (tin nhắn riêng cũ "DIRECT_MESSAGE" quy về DM:<người gửi>)
  const qLast = queue.getLastRow();
  const qKeys = qLast > 1 ? queue.getRange(2, 2, qLast - 1, 2).getValues() : [];
  const keyOfRow = rowNum => {
    const r = qKeys[rowNum - 2];
    if (!r) return "";
    const g = String(r[0] || "").trim();
    return g === "DIRECT_MESSAGE" ? (String(r[1] || "").trim() ? "DM:" + String(r[1]).trim() : "") : g;
  };

  // Mỗi dòng Queue có ít nhất 1 lần đăng thành công = 1 tin; ghi lần thành công sớm nhất hôm nay và muộn nhất
  const now = new Date();
  const dayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const dayEnd = new Date(dayStart.getTime() + 24 * 3600 * 1000);
  const lLast = log.getLastRow();
  const logRows = lLast > 1 ? log.getRange(2, 1, lLast - 1, 5).getValues() : [];
  const perRow = {}; // rowNum -> { today: bool, last: Date }
  logRows.forEach(r => {
    if (r[4] !== LOG_OK || !(r[0] instanceof Date)) return;
    const rowNum = Number(r[3]);
    if (!rowNum) return;
    const cur = perRow[rowNum] || (perRow[rowNum] = { today: false, last: null });
    if (r[0] >= dayStart && r[0] < dayEnd) cur.today = true;
    if (!cur.last || r[0] > cur.last) cur.last = r[0];
  });
  const stats = {}; // key -> { today, total, last }
  Object.keys(perRow).forEach(rowNum => {
    const key = keyOfRow(Number(rowNum));
    if (!key) return;
    const s = stats[key] || (stats[key] = { today: 0, total: 0, last: null });
    s.total++;
    if (perRow[rowNum].today) s.today++;
    if (!s.last || perRow[rowNum].last > s.last) s.last = perRow[rowNum].last;
  });

  const sLast = src.getLastRow();
  src.getRange(1, SOURCE_STATS_COL, 1, SOURCE_STATS_HEADERS.length).setValues([SOURCE_STATS_HEADERS]).setFontWeight("bold");
  if (sLast < 2) return;
  const ids = src.getRange(2, 1, sLast - 1, 1).getValues();
  const out = ids.map(r => {
    const key = String(r[0] || "").trim();
    if (!key) return ["", "", ""];
    const s = stats[key] || { today: 0, total: 0, last: null };
    return [s.today, s.total, s.last || "chưa có"];
  });
  src.getRange(2, SOURCE_STATS_COL, out.length, SOURCE_STATS_HEADERS.length).setValues(out);
  src.getRange(2, SOURCE_STATS_COL + 2, out.length, 1).setNumberFormat("dd/MM/yyyy HH:mm");
}

/**
 * Bảng nguồn cho email báo cáo ngày: tính lại cột G:I sheet NGUON rồi đọc ra, xếp nguồn có vấn đề lên đầu.
 * level 0 = chưa có tin nào, 1 = im từ 3 ngày, 2 = hôm nay chưa có tin, 3 = đang chạy.
 */
function getSourceRowsForReport_(now) {
  try {
    refreshSourceStats_();
  } catch (e) {
    Logger.log("Không tính lại được số tin theo nguồn: " + e.message);
  }
  const sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(SOURCE_SHEET_NAME);
  if (!sh || sh.getLastRow() < 2) return [];
  const tz = "Asia/Ho_Chi_Minh";
  const dayMs = 24 * 3600 * 1000;
  const today0 = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  return sh.getRange(2, 1, sh.getLastRow() - 1, 9).getValues()
    .filter(r => String(r[0] || "").trim())
    .map(r => {
      const last = r[8] instanceof Date ? r[8] : null;
      const total = Number(r[7]) || 0;
      const today = Number(r[6]) || 0;
      const lastDay = last ? new Date(last.getFullYear(), last.getMonth(), last.getDate()) : null;
      const idleDays = lastDay ? Math.round((today0 - lastDay) / dayMs) : null;
      let level, status;
      if (!total) { level = 0; status = "Chưa có tin nào"; }
      else if (idleDays >= 3) { level = 1; status = `Im ${idleDays} ngày`; }
      else if (!today) { level = 2; status = "Hôm nay chưa có tin"; }
      else { level = 3; status = "Đang chạy"; }
      return {
        name: String(r[1] || r[0]), type: String(r[2] || "").toUpperCase(),
        on: r[3] === true || String(r[3]).toUpperCase() === "TRUE",
        today: today, total: total, level: level, status: status, last: last,
        lastStr: last ? Utilities.formatDate(last, tz, "dd/MM/yyyy") : "chưa có"
      };
    })
    .sort((a, b) => a.level - b.level || (a.last ? a.last.getTime() : 0) - (b.last ? b.last.getTime() : 0) || b.total - a.total);
}
