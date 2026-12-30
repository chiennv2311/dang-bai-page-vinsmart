/**
 * SỬA BÀI ĐÃ ĐĂNG (29/12/2026, theo yêu cầu anh Chiến sửa bài A1 bị cụt)
 * Cách dùng ở sheet Queue: viết nội dung đúng vào cột I (AI_Draft), để nguyên cột K (FB_Post_ID),
 * bỏ tích cột J, đổi cột H (Status) thành SUA_BAI. Lượt chạy kế tiếp bot sửa nội dung mọi bài trong cột K
 * rồi đổi Status về POSTED. Lỗi thì Status thành LOI_SUA_BAI, lý do ghi ở cột L.
 *
 * GỠ BÀI ĐÃ ĐĂNG (29/12/2026): bỏ tích cột J, đổi Status thành GO_BAI. Bot xóa mọi bài trong cột K khỏi page,
 * xong đổi Status thành DA_GO. Lỗi thì LOI_GO_BAI, lý do ở cột L.
 */
const EDIT_POST_STATUS = "SUA_BAI";
const DELETE_POST_STATUS = "GO_BAI";

function processPostEdits_() {
  const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(CONFIG.SHEET_NAME);
  const lastRow = sheet.getLastRow();
  if (lastRow < 2) return;
  const values = sheet.getRange(2, 1, lastRow - 1, 12).getValues();
  for (let i = 0; i < values.length; i++) {
    if (String(values[i][7] || "").trim().toUpperCase() !== EDIT_POST_STATUS) continue;
    const rowNum = i + 2;
    const message = String(values[i][8] || "").trim();
    const postIds = String(values[i][10] || "").split(",").map(s => s.trim()).filter(Boolean);
    const now = Utilities.formatDate(new Date(), Session.getScriptTimeZone(), "HH:mm dd/MM/yyyy");
    if (!message || !postIds.length) {
      sheet.getRange(rowNum, 8).setValue("LOI_SUA_BAI");
      appendNote_(sheet, rowNum, "Sửa bài: thiếu nội dung cột I hoặc mã bài cột K");
      continue;
    }
    const errors = [];
    postIds.forEach(postId => {
      try {
        const pageId = postId.split("_")[0];
        const token = getPageTokenOrEmpty_(pageTokenProp_(pageId));
        if (!token) throw new Error("chưa có token page " + pageId);
        const res = UrlFetchApp.fetch(`https://graph.facebook.com/v21.0/${postId}`, {
          method: "post",
          payload: { message: message, access_token: token },
          muteHttpExceptions: true
        });
        const json = JSON.parse(res.getContentText() || "{}");
        if (json.error) throw new Error(json.error.message);
      } catch (e) {
        errors.push(`${postId}: ${e.message}`);
      }
    });
    if (errors.length) {
      sheet.getRange(rowNum, 8).setValue("LOI_SUA_BAI");
      appendNote_(sheet, rowNum, `Sửa bài lỗi lúc ${now}: ${errors.join("; ")}`);
    } else {
      sheet.getRange(rowNum, 8).setValue("POSTED");
      appendNote_(sheet, rowNum, `Đã sửa nội dung ${postIds.length} bài lúc ${now}`);
    }
  }
}

function processPostDeletes_() {
  const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(CONFIG.SHEET_NAME);
  const lastRow = sheet.getLastRow();
  if (lastRow < 2) return;
  const values = sheet.getRange(2, 1, lastRow - 1, 12).getValues();
  for (let i = 0; i < values.length; i++) {
    if (String(values[i][7] || "").trim().toUpperCase() !== DELETE_POST_STATUS) continue;
    const rowNum = i + 2;
    sheet.getRange(rowNum, 10).setValue(false); // không để lượt đăng bài đăng lại
    const postIds = String(values[i][10] || "").split(",").map(s => s.trim()).filter(Boolean);
    const now = Utilities.formatDate(new Date(), Session.getScriptTimeZone(), "HH:mm dd/MM/yyyy");
    if (!postIds.length) {
      sheet.getRange(rowNum, 8).setValue("LOI_GO_BAI");
      appendNote_(sheet, rowNum, "Gỡ bài: cột K không có mã bài");
      continue;
    }
    const errors = [];
    postIds.forEach(postId => {
      try {
        const pageId = postId.split("_")[0];
        const token = getPageTokenOrEmpty_(pageTokenProp_(pageId));
        if (!token) throw new Error("chưa có token page " + pageId);
        const res = UrlFetchApp.fetch(`https://graph.facebook.com/v21.0/${postId}?access_token=${encodeURIComponent(token)}`, {
          method: "delete",
          muteHttpExceptions: true
        });
        const json = JSON.parse(res.getContentText() || "{}");
        if (json.error) throw new Error(json.error.message);
      } catch (e) {
        errors.push(`${postId}: ${e.message}`);
      }
    });
    if (errors.length) {
      sheet.getRange(rowNum, 8).setValue("LOI_GO_BAI");
      appendNote_(sheet, rowNum, `Gỡ bài lỗi lúc ${now}: ${errors.join("; ")}`);
    } else {
      sheet.getRange(rowNum, 8).setValue("DA_GO");
      appendNote_(sheet, rowNum, `Đã gỡ ${postIds.length} bài khỏi page lúc ${now}`);
    }
  }
}
