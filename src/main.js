// ================= CẤU HÌNH HỆ THỐNG =================
const CONFIG = {
  SHEET_NAME: "Queue",
  KNOWLEDGE_SHEET_NAME: "Kiến thức",
  DRIVE_FOLDER_ID: "1QwGH7uTqMG2_epuJvqw42fmRUmlsFd1_", // Thư mục lưu ảnh tải về từ Zalo
  
  // Thư mục kho ảnh mẫu Vinhomes Smart City: từ 27/12/2026 KHÔNG còn dùng để đăng (tin không ảnh thì đăng chữ)
  FALLBACK_IMAGE_FOLDER_ID: "1S510iW-MtVcjWAwPuWubvdHE8Bjj-byp",
  FALLBACK_IMAGE_COUNT: 3,
  
  // ===== FANPAGE ĐĂNG TỰ ĐỘNG =====
  // Danh sách page đích và token quản lý ở sheet "PAGE" (xem 50_PageSheet.js). Các ID dưới đây chỉ dùng
  // để tạo sheet đó lần đầu; sau đó thêm bớt page trong sheet, không sửa ở đây.
  // Token mỗi page lưu ở Script Properties với tên cố định:
  //   TOKEN_PAGE_MAI  = page "Vinhomes Smart City - Mai BĐS" (tin chuyển nhượng)
  //   TOKEN_PAGE_LUMI = page "Cho thuê căn hộ Lumi Hà Nội" (tin cho thuê, nhóm Zalo AI ĐĂNG THUÊ)
  // Tạo hoặc thay token: dán token vào cột Token của sheet "PAGE".
  MAX_VIDEO_MB: 45,
  // Đăng lỗi thì tự thử lại ở lượt chạy sau (1 phút/lượt), tối đa ngần này lần, rồi mới báo lỗi
  MAX_PUBLISH_RETRIES: 2,
  MAI_PAGE_ID: "153864567804865",
  MAI_TOKEN_PROP: "TOKEN_PAGE_MAI",
  // Tin BÁN (không phải tin cho thuê) đăng đồng thời lên các page phụ này, ngoài page Mai BĐS.
  // Nhiều page cách nhau dấu phẩy. Token mỗi page ở Script Property TOKEN_PAGE_<id>.
  // Sheet "CONFIG" khoá SALE_EXTRA_PAGE_IDS ghi đè được ("NONE" = tắt). Tên hiển thị: khoá LABEL_PAGE_<id>.
  SALE_EXTRA_PAGE_IDS: "1046688345188157",
  LUMI_PAGE_ID: "987983447742669",
  LUMI_TOKEN_PROP: "TOKEN_PAGE_LUMI",
  // Tin CHO THUÊ đến từ các nhóm RENTAL_EXTRA_GROUP_IDS đăng thêm lên các page này, ngoài page Lumi.
  // Tin cho thuê từ nguồn khác KHÔNG lên các page này. Token ở TOKEN_PAGE_<id>; chưa có token thì tạm bỏ qua page.
  // Phải là Page ID của Graph API, không phải số trong link profile.php?id=615...
  // Sheet "CONFIG" ghi đè được cả hai khoá ("NONE" = tắt). Tên hiển thị: khoá LABEL_PAGE_<id>.
  RENTAL_EXTRA_PAGE_IDS: "1454434891095124", // page "Cho Thuê Căn Hộ Vinhomes Smart City"
  RENTAL_EXTRA_GROUP_IDS: "8492728004877607449,5501720262934519199",
  // Dự án mặc định của từng nhóm cho thuê khi tin gốc không ghi tên dự án: <ID nhóm>=<tên dự án>, cách nhau
  // dấu phẩy. Nhóm không có ở đây: Lumi Hà Nội. Sheet "CONFIG" ghi đè được.
  RENTAL_GROUP_PROJECTS: "5501720262934519199=Vinhomes Smart City,6790329011507079673=Vinhomes Smart City",
  // Tên biến cũ: chỉ đọc tạm khi chưa có tên mới; taoTokenPage() tự xoá sau khi lưu tên mới.
  OLD_TOKEN_PROPS: { TOKEN_PAGE_MAI: "FB_PAGE_TOKEN", TOKEN_PAGE_LUMI: "PAGE_CHO_THUE_TOKEN" },

  // Tin lên page Lumi: mọi tin từ nhóm Zalo cho thuê (RENTAL_GROUP_IDS, nhiều nhóm cách nhau
  // dấu phẩy) + tin có chữ "cho thuê" từ nhóm khác. Tin bán lên page Mai BĐS.
  RENTAL_GROUP_IDS: "8492728004877607449", // nhóm Zalo "AI ĐĂNG THUÊ"
  RENTAL_GROUP_IDS_PROP: "RENTAL_GROUP_IDS",  // Script Property (nếu có) thay cho danh sách trên
  RENTAL_TAG: "[TARGET:RENTAL_PAGE]",
  RENTAL_HOTLINE: "0963.453.610 (em Mai)",
  RENTAL_HASHTAGS: "#ChoThueChungCu #CanHoChoThue #ChoThueCanHoHaNoi #MaiBDS",
  
  // Tin thông báo quỹ căn / bảng hàng (thường kèm ảnh chụp bảng): bỏ qua, không đăng.
  // Từ khoá cách nhau dấu phẩy; sheet "CONFIG" khoá SKIP_KEYWORDS ghi đè được ("NONE" = tắt bộ lọc này).
  SKIP_KEYWORDS: "quỹ căn,quỹ hàng,bảng hàng,giỏ hàng,danh sách căn",

  // Hashtag cho tin BÁN căn thuộc dự án ngoài Vinhomes Smart City. Sheet "CONFIG" ghi đè được.
  // Không đặt #VinhomesSmartCity ở đây: code dựa vào hashtag đó để biết bài thuộc Smart City hay không.
  SALE_OTHER_HASHTAGS: "#ChuyenNhuongChungCu #CanHoHaNoi #MaiBDS",

  // Model Vertex AI soạn tin (bán + thuê). Sheet "CONFIG" khoá VERTEX_MODEL ghi đè được.
  // 01/01/2027: chuyển sang Flash-Lite để giảm chi phí (theo lời anh Chiến). Model này bị gỡ (404) thì tự dùng model dự phòng.
  VERTEX_MODEL: "gemini-2.5-flash-lite",
  VERTEX_FALLBACK_MODEL: "gemini-2.5-flash",
  
  // Chế độ đăng bài:
  // false = Xử lý xong để DRAFTED, đợi tích Approve trên Sheet mới đăng
  // true  = Xử lý xong tự động đăng thẳng lên Fanpage luôn
  AUTO_PUBLISH: true,
  
  // Cấu hình gửi Email thông báo
  ENABLE_EMAIL_NOTIFY: true,
  NOTIFY_EMAIL: "chiennv2311@gmail.com",
  
  // Thời gian đợi gom tin nhắn cùng người gửi (GIÂY). Chỉ là giá trị mặc định:
  // sheet "CONFIG" (cột A = khoá, cột B = giá trị) ghi đè được mà không cần sửa code.
  WAIT_SECONDS_TO_MERGE: 15,

  // Số ảnh tối đa trong 1 bài (bỏ ảnh thừa để tránh lỗi giới hạn gọi API)
  MAX_PHOTOS_PER_POST: 10,

  // Một người gửi nhiều tin rao liền nhau: mỗi tin text là 1 bài riêng,
  // lấy lần lượt N ảnh theo thứ tự gửi, các bài sau cách nhau M phút.
  // Ghi đè được trong sheet "CONFIG".
  PHOTOS_PER_LISTING: 3,
  LISTING_GAP_MINUTES: 5
};

const LAST_SPLIT_LISTING_KEY = "LAST_SPLIT_LISTING_AT";

/**
 * Đọc tham số nghiệp vụ từ sheet "CONFIG" (A = khoá, B = giá trị).
 * Không có sheet hoặc không có khoá thì dùng giá trị mặc định trong code.
 */
/** Model soạn tin: sheet CONFIG (khoá VERTEX_MODEL) nếu có, không thì CONFIG.VERTEX_MODEL. */
function getVertexModel_() {
  return String(getSheetConfig_("VERTEX_MODEL", CONFIG.VERTEX_MODEL) || CONFIG.VERTEX_MODEL).trim();
}

function getSheetConfig_(key, fallback) {
  try {
    const sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName("CONFIG");
    if (!sh) return fallback;
    const rows = sh.getDataRange().getValues();
    for (let i = 0; i < rows.length; i++) {
      if (String(rows[i][0]).trim() === key && rows[i][1] !== "") return rows[i][1];
    }
  } catch (e) {
    Logger.log("Không đọc được sheet CONFIG: " + e.message);
  }
  return fallback;
}

/**
 * Lấy giá trị biến bảo mật đã khai báo trong Script Properties
 */
function getScriptProp_(key) {
  const val = PropertiesService.getScriptProperties().getProperty(key);
  if (!val) {
    throw new Error(`Chưa khai báo "${key}" trong Script Properties!`);
  }
  return val.trim();
}

/**
 * Token page theo tên mới (TOKEN_PAGE_MAI / TOKEN_PAGE_LUMI), chưa có thì đọc tạm tên cũ.
 * Trả "" nếu chưa có token nào.
 */
function getPageTokenOrEmpty_(prop) {
  const props = PropertiesService.getScriptProperties();
  const val = props.getProperty(prop) || props.getProperty((CONFIG.OLD_TOKEN_PROPS || {})[prop] || "") || "";
  return cleanToken_(val);
}

function getPageToken_(prop) {
  const val = getPageTokenOrEmpty_(prop);
  if (!val) throw new Error(`Chưa có "${prop}" trong Script Properties. Dán token vào sheet PAGE.`);
  return val;
}

/**
 * Tìm dòng trống thực sự tiếp theo dựa trên cột A (tránh lỗi nhảy dòng do dropdown/checkbox)
 */
function getNextEmptyRow_(sheet) {
  const colAValues = sheet.getRange("A:A").getValues();
  for (let i = colAValues.length - 1; i >= 1; i--) {
    if (colAValues[i][0] !== "") {
      return i + 2;
    }
  }
  return 2;
}

/**
 * Đọc toàn bộ dữ liệu chuẩn từ tab "Kiến thức" để cung cấp cho AI
 */
function getKnowledgeBaseText_() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const kSheet = ss.getSheetByName(CONFIG.KNOWLEDGE_SHEET_NAME);
  if (!kSheet) {
    throw new Error(`Không tìm thấy trang tính "${CONFIG.KNOWLEDGE_SHEET_NAME}"!`);
  }

  const lastRow = kSheet.getLastRow();
  const lastCol = kSheet.getLastColumn();
  if (lastRow < 2 || lastCol < 1) {
    throw new Error(`Trang tính "${CONFIG.KNOWLEDGE_SHEET_NAME}" chưa có dữ liệu!`);
  }

  const data = kSheet.getRange(1, 1, lastRow, lastCol).getValues();
  const headers = data[0].map(h => String(h || "").trim());
  const blocks = [];

  for (let i = 1; i < data.length; i++) {
    const row = data[i];
    if (row.every(cell => String(cell || "").trim() === "")) continue;

    const lines = [];
    for (let c = 0; c < headers.length; c++) {
      const val = String(row[c] || "").trim();
      if (val) {
        lines.push(`${headers[c] || "Cột " + (c + 1)}: ${val}`);
      }
    }
    if (lines.length > 0) {
      blocks.push(lines.join("\n"));
    }
  }

  return blocks.join("\n----------------------------------------\n");
}

/**
 * 1. WEBHOOK NHẬN DỮ LIỆU TỪ CẦU NỐI ZALO (zca-js)
 */
function doPost(e) {
  // Bước 0 (nhanh, chưa giữ khoá chính): xác thực rồi qua cổng nguồn (xem 20_SourceGate.js).
  // Nguồn chưa duyệt bị trả "ignored" ngay: không lưu tin, không tải ảnh, không đợi gom tin.
  let data;
  try {
    if (!e || !e.postData || !e.postData.contents) {
      return createJsonResponse({ status: "error", message: "Empty payload" });
    }
    data = JSON.parse(e.postData.contents);
    // Trang chat.maihome.net (xem 70_ChatApi.js): có xác thực riêng bằng Facebook Login, không qua cổng Zalo
    if (data && data.chat === 1) return handleChatRequest_(data);
    if (data.secret !== getScriptProp_("SECRET_TOKEN")) {
      return createJsonResponse({ status: "unauthorized" });
    }
    const gate = checkSource_(resolveSourceKey_(data), data);
    if (!gate.on) {
      return createJsonResponse({ status: "ignored", reason: gate.reason });
    }
    data.groupId = gate.key; // cột B của Queue lưu khoá nguồn (nhóm hoặc DM:<id>)
  } catch (gateErr) {
    return createJsonResponse({ status: "error", message: gateErr.message });
  }

  const lock = LockService.getScriptLock();
  lock.tryLock(30000);
  let response;

  try {
    const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(CONFIG.SHEET_NAME);
    if (!sheet) {
      throw new Error("Không tìm thấy trang tính: " + CONFIG.SHEET_NAME);
    }

    let driveFileId = "";
    let note = "";

    // Tải ảnh về Google Drive ngay lập tức để tránh chết link Zalo
    if (data.imageUrl) {
      try {
        let response = UrlFetchApp.fetch(data.imageUrl, { muteHttpExceptions: true });
        // Zalo đôi khi trả ảnh rỗng (0 byte): tải lại 1 lần, vẫn rỗng thì không lưu file hỏng (30/12/2026)
        if (response.getResponseCode() === 200 && response.getContent().length === 0) {
          Utilities.sleep(1500);
          response = UrlFetchApp.fetch(data.imageUrl, { muteHttpExceptions: true });
        }
        if (response.getResponseCode() === 200 && response.getContent().length === 0) {
          note = "Ảnh Zalo tải về bị rỗng (0 byte), bỏ ảnh này";
        } else if (response.getResponseCode() === 200) {
          const contentType = response.getHeaders()["Content-Type"] || "image/jpeg";
          const ext = contentType.includes("png") ? "png" : "jpg";
          const fileName = `zalo_${Utilities.formatDate(new Date(), "GMT+7", "yyyyMMdd_HHmmss")}_${Math.floor(Math.random() * 1000)}.${ext}`;
          const blob = response.getBlob().setName(fileName);
          const file = DriveApp.getFolderById(CONFIG.DRIVE_FOLDER_ID).createFile(blob);
          driveFileId = file.getId();
        } else {
          note = `Lỗi tải ảnh (HTTP ${response.getResponseCode()})`;
        }
      } catch (imgErr) {
        note = "Lỗi tải ảnh: " + imgErr.message;
      }
    }

    const nextRow = getNextEmptyRow_(sheet);
    sheet.getRange(nextRow, 1, 1, 12).setValues([[
      new Date(),                  // A: Timestamp
      String(data.groupId || ""),  // B: Group_ID
      String(data.senderId || ""), // C: Sender_ID
      data.msgType || "text",      // D: Msg_Type
      data.text || "",             // E: Raw_Text
      data.imageUrl || "",         // F: Image_URL
      driveFileId,                 // G: Drive_File_ID
      "NEW",                       // H: Status
      "",                          // I: AI_Draft
      false,                       // J: Approve (Checkbox)
      "",                          // K: FB_Post_ID
      note                         // L: Note
    ]]);
    sheet.getRange(nextRow, 10).insertCheckboxes();

    response = createJsonResponse({ status: "ok", row: nextRow, driveFileId: driveFileId });
  } catch (err) {
    return createJsonResponse({ status: "error", message: err.message });
  } finally {
    lock.releaseLock();
  }

  // Xử lý ngay trong chính request này thay vì chờ trigger: đợi hết cửa sổ gom
  // rồi chạy pipeline. Nếu trong lúc chờ có tin mới của cùng người gửi thì cụm
  // chưa "đủ tuổi", request của tin mới nhất sẽ là request xử lý cụm đó.
  // Tắt bằng INLINE_PROCESS = FALSE trong sheet CONFIG nếu cầu nối bị timeout.
  const inline = String(getSheetConfig_("INLINE_PROCESS", true)).toUpperCase() !== "FALSE";
  if (inline) {
    try {
      const waitSec = Number(getSheetConfig_("WAIT_SECONDS_TO_MERGE", CONFIG.WAIT_SECONDS_TO_MERGE));
      Utilities.sleep(waitSec * 1000 + 1500);
      runAutomationPipeline(45000);
    } catch (pipeErr) {
      // Tin đã lưu an toàn ở trên; trigger mỗi phút sẽ vớt lại.
      Logger.log("Lỗi xử lý ngay trong doPost: " + pipeErr.message);
    }
  }
  return response;
}

/**
 * 2. HÀM CHÍNH: chạy ngay từ doPost và được trigger MỖI 1 PHÚT vớt lại (xem installTriggers)
 */
function runAutomationPipeline(lockWaitMs) {
  // Không để lỗi thoát ra ngoài: lỗi thoát ra thì Google gửi email "Summary of failures" (29/12/2026).
  // Lỗi lẻ tẻ (máy chủ Google bận) thì lượt sau 1 phút tự chạy lại; chỉ báo email khi lỗi liên tiếp nhiều lượt.
  try {
    runAutomationPipelineCore_(lockWaitMs);
    notePipelineResult_(null);
  } catch (e) {
    Logger.log("Lượt chạy lỗi, lượt sau chạy lại: " + (e && e.message || e));
    notePipelineResult_(e);
  }
}

const PIPELINE_FAIL_STREAK_KEY = "PIPELINE_FAIL_STREAK";
const PIPELINE_FAIL_ALERT_AFTER = 10; // 10 lượt liên tiếp (khoảng 10 phút) mới báo

/** Đếm số lượt lỗi liên tiếp; đủ PIPELINE_FAIL_ALERT_AFTER lượt thì gửi 1 email, sau đó mỗi 6 giờ nếu vẫn lỗi. */
function notePipelineResult_(err) {
  try {
    const props = PropertiesService.getScriptProperties();
    const prev = Number(props.getProperty(PIPELINE_FAIL_STREAK_KEY) || 0);
    if (!err) {
      if (prev) props.setProperty(PIPELINE_FAIL_STREAK_KEY, "0");
      return;
    }
    const streak = prev + 1;
    props.setProperty(PIPELINE_FAIL_STREAK_KEY, String(streak));
    const due = streak === PIPELINE_FAIL_ALERT_AFTER ||
      (streak > PIPELINE_FAIL_ALERT_AFTER && (streak - PIPELINE_FAIL_ALERT_AFTER) % 360 === 0);
    if (!due || !CONFIG.ENABLE_EMAIL_NOTIFY || !CONFIG.NOTIFY_EMAIL) return;
    MailApp.sendEmail({
      to: CONFIG.NOTIFY_EMAIL,
      subject: `[Bot BĐS] Lỗi liên tiếp ${streak} lượt chạy`,
      body: `Bot đăng bài fanpage BĐS đã lỗi ${streak} lượt chạy liên tiếp (mỗi lượt 1 phút), bài mới đang chưa lên page.\n\n` +
        `Lỗi gần nhất: ${err && err.message || err}\n\n` +
        "Lỗi lẻ tẻ của Google (máy chủ bận) bot tự bỏ qua và chạy lại, không báo. Email này chỉ gửi khi lỗi kéo dài."
    });
  } catch (e2) {
    Logger.log("Không ghi được trạng thái lượt chạy: " + e2.message);
  }
}

function runAutomationPipelineCore_(lockWaitMs) {
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(typeof lockWaitMs === "number" ? lockWaitMs : 5000)) return;
  // Apps Script dừng ở 6 phút: quá 4,5 phút thì không nhận việc mới, lượt sau (1 phút) làm tiếp
  PIPELINE_DEADLINE_ = Date.now() + 270000;

  try {
    try {
      syncPageTokens_(); // sheet PAGE: cất token vừa dán
    } catch (pageSheetErr) {
      Logger.log("Lỗi xử lý sheet PAGE: " + pageSheetErr.message); // không chặn việc đăng bài
    }
    processNewMessagesWithAI();
    processWaitingListings_();
    try {
      ensurePublishReport_(); // sheet NHAT_KY_DANG + BAO_CAO (tạo lần đầu, kèm số liệu cũ từ Queue)
    } catch (reportErr) {
      Logger.log("Lỗi tạo sheet báo cáo: " + reportErr.message); // không chặn việc đăng bài
    }
    publishApprovedPostsToFacebook();
    try {
      processPostEdits_(); // Status SUA_BAI: sửa nội dung bài đã đăng theo cột I
      processPostDeletes_(); // Status GO_BAI: gỡ bài đã đăng ở cột K khỏi page
    } catch (editErr) {
      Logger.log("Lỗi sửa bài đã đăng: " + editErr.message);
    }
    try {
      maybeSendDailyReport_(); // email báo cáo đăng bài hằng ngày (giờ và người nhận ở sheet BAO_CAO)
    } catch (dailyErr) {
      Logger.log("Lỗi gửi email báo cáo ngày: " + dailyErr.message);
    }
    try {
      maybeRefreshSourceStats_(); // sheet NGUON cột G:I: số tin đăng theo nguồn (10 phút/lần)
    } catch (srcStatErr) {
      Logger.log("Lỗi cập nhật số bài theo nguồn: " + srcStatErr.message);
    }
  } finally {
    try { lock.releaseLock(); } catch (relErr) { Logger.log("Không nhả được khóa: " + relErr.message); }
  }
}

let PIPELINE_DEADLINE_ = 0;

/** Đã gần hết 6 phút cho phép của 1 lượt chạy: dừng nhận việc mới, để lượt sau làm tiếp. */
function outOfTime_() {
  return PIPELINE_DEADLINE_ > 0 && Date.now() > PIPELINE_DEADLINE_;
}

/** Lỗi tạm thời của Google (máy chủ bận, quá tải): chạy lại lượt sau là được. */
function isTransientGoogleError_(e) {
  return /server error occurred|service invoked too many times|temporarily unavailable|backend error|internal error|address unavailable|timed out|try again|failed while accessing document|service spreadsheets|service error|lock timeout/i
    .test(String(e && e.message || e));
}

/**
 * Gom các dòng NEW của cùng Sender_ID (đợi hết cửa sổ gom, mặc định 15 giây):
 * - Tin bắt đầu bằng "TTD fanpage": bỏ qua (không còn đăng page TTĐ)
 * - Tin BĐS -> Vertex AI soạn bài; tin cho thuê lên page Lumi, tin chuyển nhượng lên page Mai BĐS
 */
function processNewMessagesWithAI() {
  const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(CONFIG.SHEET_NAME);
  const lastRow = sheet.getLastRow();
  if (lastRow < 2) return;

  const range = sheet.getRange(2, 1, lastRow - 1, 12);
  const values = range.getValues();
  const now = new Date().getTime();
  const waitMs = Number(getSheetConfig_("WAIT_SECONDS_TO_MERGE", CONFIG.WAIT_SECONDS_TO_MERGE)) * 1000;

  const clusters = {};
  for (let i = 0; i < values.length; i++) {
    const status = String(values[i][7] || "").trim();
    if (status !== "NEW") continue;

    const timestamp = new Date(values[i][0]).getTime();
    const key = `${values[i][1]}_${values[i][2]}`;

    if (!clusters[key]) clusters[key] = [];
    clusters[key].push({
      rowIndex: i + 2,
      timestamp: timestamp,
      text: String(values[i][4] || "").trim(),
      driveFileId: String(values[i][6] || "").trim()
    });
  }

  let knowledgeBase = null;

  for (const key in clusters) {
    if (outOfTime_()) break; // để lượt sau soạn tiếp
    const items = clusters[key];
    const lastMsgTime = Math.max(...items.map(it => it.timestamp));
    if (now - lastMsgTime < waitMs) {
      continue;
    }

    const combinedText = items.map(it => it.text).filter(Boolean).join("\n").trim();
    let imageIds = items.map(it => it.driveFileId).filter(id => id && !id.startsWith("ERR"));
    const mainRow = items[0].rowIndex;

    // Kiểm tra cú pháp bắt đầu bằng "TTD fanpage" hoặc "ttd fanpage" (cho phép kèm dấu : hoặc - hoặc xuống dòng)
    const ttdMatch = combinedText.match(/^ttd\s+fanpage\s*[:\-–]?\s*([\s\S]*)$/i);

    if (ttdMatch) {
      // Không còn đăng page Tân Thời Đại: bỏ qua tin "TTD fanpage"
      items.forEach(it => {
        sheet.getRange(it.rowIndex, 8).setValue("IGNORED");
        sheet.getRange(it.rowIndex, 12).setValue("Tin TTD fanpage: không còn đăng page TTĐ");
      });
      continue;
    }

    // Tin quỹ căn / bảng hàng: bỏ qua cả cụm (chữ + ảnh bảng), không soạn, không đăng
    if (isStockTableMessage_(combinedText)) {
      items.forEach(it => {
        sheet.getRange(it.rowIndex, 8).setValue("IGNORED");
        sheet.getRange(it.rowIndex, 12).setValue("Tin quỹ căn / bảng hàng: bỏ qua, không đăng");
      });
      continue;
    }

    // ================= LUỒNG TIN RAO BĐS (VINHOMES) =================
    // Tin ngắn vẫn đi tiếp nếu có đủ giá và loại căn (vd "2N Mas B NB — 10,5tr")
    if (combinedText.length < 25 && !looksLikeListing_(combinedText)) {
      items.forEach(it => {
        sheet.getRange(it.rowIndex, 8).setValue("IGNORED");
        sheet.getRange(it.rowIndex, 12).setValue("Tin quá ngắn / không phải tin rao BĐS");
      });
      continue;
    }

    if (knowledgeBase === null) {
      knowledgeBase = getKnowledgeBaseText_();
    }

    // Nhiều tin rao (text dài) gửi liền nhau: mỗi tin là 1 bài riêng, chia ảnh theo thứ tự
    const listings = items.filter(it => it.text.length >= 25 || looksLikeListing_(it.text));
    if (listings.length > 1) {
      splitMultiListingCluster_(sheet, items, listings);
      PropertiesService.getScriptProperties().setProperty(LAST_SPLIT_LISTING_KEY, String(Date.now()));
      const firstIds = parseDriveIds_(sheet.getRange(listings[0].rowIndex, 7).getValue());
      draftListingRow_(sheet, listings[0].rowIndex, listings[0].text, firstIds, knowledgeBase);
      continue;
    }

    if (items.length > 1) {
      for (let j = 1; j < items.length; j++) {
        sheet.getRange(items[j].rowIndex, 8).setValue("MERGED");
        sheet.getRange(items[j].rowIndex, 12).setValue(`Gộp vào dòng ${mainRow}`);
      }
    }

    draftListingRow_(sheet, mainRow, combinedText, imageIds, knowledgeBase);
  }
}

/**
 * Chia 1 cụm có nhiều tin rao thành nhiều bài: tin thứ k lấy ảnh thứ k*N+1 đến (k+1)*N.
 * Tin đầu xử lý ngay; các tin sau để WAITING, mỗi lượt chạy soạn + đăng 1 tin khi đủ khoảng cách.
 * Ảnh thừa (nhiều hơn N ảnh/tin) để IGNORED. Text ngắn gộp vào tin đầu.
 */
function splitMultiListingCluster_(sheet, items, listings) {
  const per = Number(getSheetConfig_("PHOTOS_PER_LISTING", CONFIG.PHOTOS_PER_LISTING));
  const gapMin = Number(getSheetConfig_("LISTING_GAP_MINUTES", CONFIG.LISTING_GAP_MINUTES));
  const images = items.filter(it => it.driveFileId && !it.driveFileId.startsWith("ERR"));
  const listingRows = listings.map(l => l.rowIndex);
  const imageRows = images.map(im => im.rowIndex);

  items.forEach(it => {
    if (listingRows.indexOf(it.rowIndex) >= 0 || imageRows.indexOf(it.rowIndex) >= 0) return;
    sheet.getRange(it.rowIndex, 8).setValue("MERGED");
    sheet.getRange(it.rowIndex, 12).setValue(`Gộp vào dòng ${listings[0].rowIndex}`);
  });

  listings.forEach((lst, k) => {
    const mine = images.slice(k * per, (k + 1) * per);
    mine.forEach(im => {
      sheet.getRange(im.rowIndex, 8).setValue("MERGED");
      sheet.getRange(im.rowIndex, 12).setValue(`Gộp vào dòng ${lst.rowIndex}`);
    });
    if (mine.length > 0) {
      sheet.getRange(lst.rowIndex, 7).setValue(mine.map(im => im.driveFileId).join(","));
    }
    let note = `Tin rao ${k + 1}/${listings.length}, ${mine.length} ảnh`;
    if (k > 0) {
      sheet.getRange(lst.rowIndex, 8).setValue("WAITING");
      note += `, chờ ${gapMin} phút sau tin trước rồi mới soạn và đăng`;
    }
    appendNote_(sheet, lst.rowIndex, note);
  });

  images.slice(listings.length * per).forEach(im => {
    sheet.getRange(im.rowIndex, 8).setValue("IGNORED");
    sheet.getRange(im.rowIndex, 12).setValue(`Ảnh thừa: mỗi tin rao chỉ lấy ${per} ảnh`);
  });
}

/**
 * Mỗi lượt chạy: soạn + đăng tối đa 1 tin WAITING (sớm nhất), khi đã cách tin trước đủ LISTING_GAP_MINUTES.
 */
function processWaitingListings_() {
  const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(CONFIG.SHEET_NAME);
  const lastRow = sheet.getLastRow();
  if (lastRow < 2) return;

  const values = sheet.getRange(2, 1, lastRow - 1, 12).getValues();
  let target = -1;
  for (let i = 0; i < values.length; i++) {
    if (String(values[i][7] || "").trim() === "WAITING") { target = i; break; }
  }
  if (target < 0) return;

  const gapMs = Number(getSheetConfig_("LISTING_GAP_MINUTES", CONFIG.LISTING_GAP_MINUTES)) * 60000;
  const props = PropertiesService.getScriptProperties();
  const last = Number(props.getProperty(LAST_SPLIT_LISTING_KEY) || 0);
  if (Date.now() - last < gapMs) return;

  props.setProperty(LAST_SPLIT_LISTING_KEY, String(Date.now()));
  const rowNum = target + 2;
  const text = String(values[target][4] || "").trim();
  const ids = parseDriveIds_(values[target][6]);
  draftListingRow_(sheet, rowNum, text, ids, getKnowledgeBaseText_());
}

/**
 * Soạn bài AI cho 1 tin rao (không ảnh thì đăng chữ) rồi để READY (tự đăng) hoặc DRAFTED.
 */
function draftListingRow_(sheet, rowNum, text, imageIds, knowledgeBase) {
  // Tin Zalo không kèm ảnh thì đăng bài chỉ có chữ (không lấy ảnh từ kho ảnh mẫu nữa)
  const ids = imageIds.slice();
  if (ids.length > 0) {
    sheet.getRange(rowNum, 7).setValue(ids.join(","));
  }

  const groupId = String(sheet.getRange(rowNum, 2).getValue() || "").trim();
  let rentalPageId = "";
  const fromRentalGroup = isRentalGroup_(groupId);
  if (fromRentalGroup || isRentalListing_(text)) {
    try {
      rentalPageId = getRentalPageId_(groupId, text);
    } catch (rentErr) {
      appendNote_(sheet, rowNum, "Không đăng được page cho thuê, tạm soạn như tin thường: " + rentErr.message);
    }
  }

  try {
    const compose = force => rentalPageId
      ? callGeminiRewriteRental(text, knowledgeBase, fromRentalGroup,
          detectRentalProject_(text, groupId) || getRentalGroupProject_(groupId), force)
      : callGeminiRewriteBDS(text, knowledgeBase, force);
    let aiResult = compose(false);
    // AI loại nhưng tin có đủ giá + loại căn: bắt soạn lại (cả bán và thuê, kể cả dự án ngoài Smart City).
    // Riêng tin của người CẦN MUA thì không ép. Vẫn bị loại thì báo email để người quyết định.
    // Tin của người đi tìm mua / tìm thuê ("khách em tìm 2N, tài chính 9tr") thì không ép soạn, không báo email.
    const buyer = isBuyerRequest_(text);
    const suspicious = aiResult.startsWith("SKIP_NOT_BDS") && looksLikeListing_(text) && !buyer;
    if (suspicious) aiResult = compose(true);
    // Bài cụt (thiếu dòng liên hệ 📞): soạn lại 1 lần, vẫn cụt thì báo lỗi, không đăng (29/12/2026)
    const truncated = r => !r.startsWith("SKIP_NOT_BDS") && r.indexOf("📞") < 0;
    if (truncated(aiResult)) aiResult = compose(true);
    if (truncated(aiResult)) throw new Error("bài AI soạn bị cụt (thiếu dòng liên hệ), không đăng");
    if (rentalPageId && !aiResult.startsWith("SKIP_NOT_BDS")) {
      appendNote_(sheet, rowNum, `${CONFIG.RENTAL_TAG} Tin cho thuê, đăng lên page cho thuê`);
    }
    if (aiResult.startsWith("SKIP_NOT_BDS")) {
      sheet.getRange(rowNum, 8).setValue("IGNORED");
      appendNote_(sheet, rowNum, buyer ? "Tin tìm mua / tìm thuê: không đăng" : "AI xác định không phải tin rao BĐS" +
        (suspicious ? " | CẦN XEM LẠI: tin có đủ giá và loại căn" : ""));
      if (suspicious) notifySkippedListing_(rowNum, text);
    } else {
      // Cuối bài luôn có hashtag loại căn + dự án (vd #2pnvinhomessmartcity); không xác định được thì bỏ qua
      const project = detectListingProject_(aiResult, text, !!rentalPageId, groupId);
      aiResult = movePriceUnderTitle_(aiResult); // giá ngay dưới tiêu đề
      aiResult = appendUnitProjectHashtag_(aiResult, text, project);
      sheet.getRange(rowNum, 9).setValue(aiResult);
      if (CONFIG.AUTO_PUBLISH) {
        sheet.getRange(rowNum, 8).setValue("READY");
        sheet.getRange(rowNum, 10).setValue(true);
      } else {
        sheet.getRange(rowNum, 8).setValue("DRAFTED");
      }
    }
  } catch (aiErr) {
    sheet.getRange(rowNum, 8).setValue("ERROR");
    appendNote_(sheet, rowNum, "Lỗi Vertex AI: " + aiErr.message);
  }
}

/**
 * Tin có đủ dấu hiệu rao MỘT căn: có giá và có loại căn hoặc diện tích. Loại bài báo dài và bảng nhiều giá.
 */
function looksLikeListing_(text) {
  const t = String(text || "").toLowerCase();
  if (t.length > 700) return false;
  const prices = t.match(/\d+([.,]\d+)?\s*(tỷ|tỉ|ty|triệu|trieu|tr)(?!\p{L})/giu) || [];
  const labeledPrice = /giá[^\n\d]{0,20}\d/u.test(t);
  const unit = /(^|[^\p{L}\d])(\d\s*(pn|n|ngủ|phòng ngủ)|stu|studio)(?!\p{L})|\d\s*(pn|n)\s*\d|\d{2,3}([.,]\d+)?\s*m[2²]?(?![\p{L}\d])/iu.test(t);
  return (prices.length > 0 || labeledPrice) && prices.length <= 4 && unit;
}

/** Tin của người đi tìm mua / tìm thuê (vd "cần mua 2PN tài chính 3 tỷ", "khách em tìm thuê studio"), không phải tin rao. */
function isBuyerRequest_(text) {
  return /(cần|muốn|tìm|hỏi)\s+(mua|thuê)|(cần|đang)\s+tìm\s+(căn|nhà|chung cư|\d)|khách\s+(em\s+|mình\s+|bên\s+em\s+)?(cần\s+|đang\s+)?tìm|tài chính\s*:?\s*(tầm|khoảng|dưới|tối đa|\d)|(ace|ae|anh chị|bác|bác nào|ai)\s+(nào\s+)?(có|còn)\s+(căn|\d)/iu.test(String(text || ""));
}

/** Báo email khi AI loại một tin trông giống tin rao thật, để không mất tin trong im lặng. */
function notifySkippedListing_(rowNum, text) {
  if (!CONFIG.ENABLE_EMAIL_NOTIFY || !CONFIG.NOTIFY_EMAIL) return;
  try {
    MailApp.sendEmail({
      to: CONFIG.NOTIFY_EMAIL,
      subject: `[Cần xem] AI không đăng tin rao ở dòng ${rowNum}`,
      body: "AI loại tin này nhưng tin có đủ giá và loại căn (có thể là tin cần mua, hoặc AI vẫn loại sau khi soạn lại).\n" +
        "Muốn đăng: ở sheet Queue, viết nội dung vào cột AI_Draft, đổi Status thành DRAFTED rồi tích Approve.\n\n" + text
    });
  } catch (e) {
    Logger.log("Không gửi được email báo tin bị loại: " + e.message);
  }
}

function appendNote_(sheet, rowNum, text) {
  const cur = String(sheet.getRange(rowNum, 12).getValue() || "").trim();
  sheet.getRange(rowNum, 12).setValue(cur ? `${cur} | ${text}` : text);
}

function parseDriveIds_(raw) {
  return String(raw || "").split(",").map(x => x.trim()).filter(id => id && !id.startsWith("ERR"));
}

/**
 * Gọi Vertex AI biên tập tin rao BĐS dựa trên dữ liệu chuẩn từ tab "Kiến thức"
 */
function callGeminiRewriteBDS(rawText, knowledgeBase, forceListing) {
  const otherHashtags = getSheetConfig_("SALE_OTHER_HASHTAGS", CONFIG.SALE_OTHER_HASHTAGS);
  const skipRules = forceListing
    ? "- ĐÃ XÁC NHẬN tin này rao một căn cụ thể: bắt buộc soạn bài, KHÔNG trả SKIP_NOT_BDS."
    : `- Nếu [TIN NHẮN GỐC TỪ ZALO] KHÔNG phải tin rao bán, chuyển nhượng hoặc cho thuê căn hộ/BĐS, trả về duy nhất cụm từ: SKIP_NOT_BDS
- Nếu tin chỉ là thông báo/cập nhật quỹ căn, bảng hàng, bảng giá hoặc danh sách nhiều căn (thường kèm ảnh chụp bảng) mà không nêu một căn cụ thể (tòa, mã căn, diện tích, giá), trả về duy nhất cụm từ: SKIP_NOT_BDS`;
  const prompt = `Bạn là chuyên viên tư vấn bất động sản chuyển nhượng căn hộ khu phía Tây Hà Nội, chuyên Vinhomes Smart City (Tây Mỗ, Nam Từ Liêm, Hà Nội) và nhận cả căn hộ dự án khác, đại diện cho kênh "Vinhomes Smart City - Chuyển Nhượng Căn Hộ Giá Tốt Mai BĐS".

NGUYÊN TẮC CỐT LÕI (CHỐNG BỊA ĐẶT - BẮT BUỘC TUÂN THỦ 100%):
1. Chỉ được sử dụng thông số thực tế trong [TIN NHẮN GỐC TỪ ZALO] và kiến thức chuẩn trong [CƠ SỞ KIẾN THỨC DỰ ÁN] dưới đây để viết bài.
2. TUYỆT ĐỐI KHÔNG tự ý bịa đặt, suy diễn hoặc gán ghép sai phân khu, sai chủ đầu tư, sai vị trí hoặc tiện ích không có trong [CƠ SỞ KIẾN THỨC DỰ ÁN] (Ví dụ: Sola Park là Imperia Smart City giai đoạn 2 của MIK Group gần cổng số 1 Đại lộ Thăng Long, tuyệt đối không nhầm sang phân khu khác).
3. Nếu trong tin gốc không nhắc tới số tầng, hướng ban công hay diện tích cụ thể (m2), tuyệt đối không tự bịa con số. Nếu loại căn ghi là 2N2 thì hiểu là 2PN 2WC, 2N1 là 2PN 1WC, 1N+ là 1PN+1, 1N / 2N / 3N là 1PN / 2PN / 3PN, Stu là Studio, NB là nguyên bản chủ đầu tư, tv là thu về. Các cách viết tắt này CHỈ để hiểu chữ có trong tin gốc: tin gốc không có chữ "NB" thì không được viết nguyên bản chủ đầu tư.
4. Mã tòa, mã căn, loại sổ (sổ hồng, sổ đỏ, HĐMB) ở tiêu đề và thân bài phải đúng như tin gốc. KHÔNG tự suy mã tòa từ tên phân khu (vd tin gốc ghi "Sakura" thì không được viết "SA1"); tin gốc chỉ ghi "Sổ" thì viết "sẵn sổ", không đổi thành sổ đỏ hay sổ hồng. Không thêm bất kỳ chi tiết nào tin gốc không có.
5. Không bỏ sót tên tòa và mọi điều kiện phí có trong tin gốc (bao phí, phí dịch vụ, miễn phí dịch vụ, phí sang tên...).

QUY TẮC ĐỊNH DẠNG BẮT BUỘC:
- KHÔNG IN ĐẬM, KHÔNG DÙNG MARKDOWN: Tuyệt đối không dùng dấu sao (*), hai dấu sao (**), dấu gạch dưới (_), dấu ngã (~) hay dấu gạch đầu dòng (-).
- KHÔNG DÙNG KÝ TỰ LẠ: Không dùng các ký tự *, /, @, \\, |, [ ], { } trong nội dung bài viết (trừ dấu / trong cụm viết tắt quen thuộc như 1PN/2PN, Sổ/HĐMB hoặc 24/7).
- BẮT ĐẦU MỖI ĐOẠN / Ý BẰNG ICON (EMOJI) DỄ NHẬN DIỆN: Mở đầu mỗi dòng nội dung bằng 1 icon rõ ràng (🏢, 📐, 🛋️, 💰, 📄, 🌳, ✨).
- ĐỘ DÀI NGHIÊM NGẶT: Toàn bộ bài viết (tính cả tiêu đề, liên hệ và hashtag) PHẢI NGẮN GỌN, TỐI ĐA KHÔNG QUÁ 85 TỪ.
- XÓA LIÊN HỆ CŨ: Xóa sạch tên và SĐT của môi giới gốc trong tin nhắn.

NHIỆM VỤ:
${skipRules}
- Căn thuộc dự án KHÁC Vinhomes Smart City (vd Thăng Long Victory, Thăng Long Capital) hoặc không có trong [CƠ SỞ KIẾN THỨC DỰ ÁN] VẪN LÀ tin rao hợp lệ: phải soạn bài, KHÔNG được loại vì lý do này. Với căn dự án khác:
  + Tiêu đề và dòng 🏢 ghi tên dự án, tòa đúng như tin gốc (chỉ sửa lỗi chính tả hiển nhiên). Dòng 🏢 đổi nhãn thành "Dự án:", chỉ ghi vị trí nếu tin gốc có nêu.
  + KHÔNG lấy vị trí, phân khu, tiện ích từ [CƠ SỞ KIẾN THỨC DỰ ÁN], KHÔNG viết căn này thuộc Vinhomes Smart City.
  + Thay dòng hashtag cuối bài bằng: ${otherHashtags}
- Các tòa sau đều thuộc dự án Vinhomes Smart City: G1, G2, G3 (phân khu Sola Park, mới bàn giao); GS; SA; TK hoặc Tonkin; Mas hoặc Masteri; I1 đến I5; S1 đến S4; A1 đến A3 (phân khu Lumiere Evergreen); TC (The Canopy).
- Tin có chữ "Lumi" (không phải Lumiere, Lumière) kèm tòa S hoặc P (vd Lumi S1, Lumi S5, Lumi P1) là căn dự án Lumi Hà Nội, KHÔNG thuộc Vinhomes Smart City: soạn như căn dự án khác (ghi Dự án: Lumi Hà Nội). Tòa S1 đến S4 không kèm chữ Lumi là The Sapphire của Vinhomes Smart City.
- Tin không ghi tên dự án thì coi là căn ở Vinhomes Smart City; mã tòa không có trong cơ sở kiến thức thì giữ nguyên như tin gốc, không tự suy ra phân khu.
- Nếu ĐÚNG là tin rao BĐS, hãy đối chiếu mã tòa/phân khu trong tin gốc với [CƠ SỞ KIẾN THỨC DỰ ÁN] và trình bày theo đúng bố cục sau:

🔥 [TIÊU ĐỀ IN HOA NGẮN GỌN NÊU BẬT MÃ TÒA, LOẠI CĂN VÀ ĐIỂM MẠNH GIÁ/TÌNH TRẠNG]
💰 Giá bán / Giá thuê: [Ghi chính xác mức giá trong tin gốc]

🏢 Phân khu & Vị trí: [Lấy đúng thông tin Phân khu, Vị trí và Định vị từ Cơ sở kiến thức tương ứng với tòa trong tin gốc, ngắn gọn]
⭐ Thiết kế căn hộ: [Nêu đúng mã căn, loại căn, diện tích nếu có và công năng phù hợp]
🔰 Hiện trạng & Pháp lý: [Nêu đúng hiện trạng nội thất, tình trạng nhận nhà, pháp lý Sổ/HĐMB, hỗ trợ vay nếu có trong tin gốc]

📞 Liên hệ xem nhà thực tế & nhận bảng giá chi tiết: 0963.453.610 (em Mai)
#VinhomesSmartCity #ChuyenNhuongVinhomesSmartCity #MaiBDS

Chỉ xuất ra nội dung bài đăng hoàn chỉnh, không viết lời dẫn hay giải thích.

[CƠ SỞ KIẾN THỨC DỰ ÁN]
${knowledgeBase}

[TIN NHẮN GỐC TỪ ZALO]
"""
${rawText}
"""`;

  const response = callVertexAIGemini_(prompt, getVertexModel_(), "bds-soan-tin-ban");

  let textResult = "";
  if (typeof response === "string") {
    textResult = response;
  } else if (response && response.text) {
    textResult = response.text;
  } else if (response && response.candidates && response.candidates[0]) {
    textResult = response.candidates[0].content.parts[0].text;
  } else {
    throw new Error("Định dạng trả về từ callVertexAIGemini_ không xác định");
  }

  textResult = textResult
    .replace(/\*+/g, "")
    .replace(/[@\\|~`]/g, "")
    .replace(/^\s*[-•]\s*/gm, "")
    .replace(/\n{3,}/g, "\n\n")
    .trim();

  return textResult;
}

/**
 * Tin cho thuê: có dấu hiệu cho thuê (cho thuê, giá thuê, .../tháng), hoặc giá ghi bằng triệu dưới
 * RENTAL_MAX_PRICE_TRIEU (mặc định 30 triệu, vd "12,5tr", "12tr5", "9 triệu") vì căn bán luôn tính bằng tỷ.
 * Có dấu hiệu bán (bán, tỷ, chuyển nhượng, sổ đỏ, HĐMB, thu về) thì không phải tin thuê.
 */
function isRentalListing_(text) {
  const t = String(text || "").toLowerCase();
  const sale = /(^|[^\p{L}])(bán|tỷ|tỉ|ty)([^\p{L}]|$)|chuyển\s*nhượng|sổ\s*đỏ|hđmb|thu\s*về/u.test(t);
  if (sale) return false;
  const rental = /cho\s*thu[eê]|giá\s*thu[eê]|cần\s*thu[eê]|thu[eê]\s*(dài|ngắn)\s*hạn|\d\s*(tr|triệu|trieu)\s*\/\s*(th|tháng)|\/\s*tháng/u.test(t);
  if (rental) return true;
  const maxTrieu = Number(getSheetConfig_("RENTAL_MAX_PRICE_TRIEU", 30)) || 30;
  return listPricesTrieu_(t).some(v => v > 0 && v < maxTrieu);
}

/** Các mức giá ghi bằng triệu trong tin: "12,5tr" -> 12.5, "12tr5" -> 12.5, "9 triệu" -> 9. */
function listPricesTrieu_(text) {
  const out = [];
  const re = /(\d+(?:[.,]\d+)?)\s*(?:tr|triệu|trieu)(\d)?(?![\p{L}])/giu;
  let m;
  while ((m = re.exec(String(text || ""))) !== null) {
    let v = parseFloat(m[1].replace(",", "."));
    if (m[2]) v = Math.floor(v) + Number(m[2]) / 10;
    if (!isNaN(v)) out.push(v);
  }
  return out;
}

/**
 * Tin thông báo quỹ căn / bảng hàng: có từ khoá (SKIP_KEYWORDS) và KHÔNG nêu giá cụ thể của một căn.
 * Tin rao thật dù có nhắc "quỹ căn" thì có giá ("3,2 tỷ", "10tr") nên vẫn đi tiếp.
 */
function isStockTableMessage_(text) {
  const raw = String(getSheetConfig_("SKIP_KEYWORDS", CONFIG.SKIP_KEYWORDS) || "").trim();
  if (!raw || raw.toUpperCase() === "NONE") return false;
  const t = String(text || "").toLowerCase();
  const hit = raw.split(",").map(k => k.trim().toLowerCase()).filter(Boolean).some(k => t.indexOf(k) >= 0);
  if (!hit) return false;
  const hasPrice = /\d+([.,]\d+)?\s*(tỷ|tỉ|ty|triệu|tr)(?![\p{L}])/iu.test(t);
  return !hasPrice;
}

/**
 * Nhóm Zalo chuyên tin cho thuê: mọi tin từ nhóm này đăng lên page cho thuê.
 * Danh sách ID nhóm ở Script Property RENTAL_GROUP_IDS (cách nhau dấu phẩy).
 */
function isRentalGroup_(groupId) {
  return isRentalSource_(groupId);
}

/**
 * Danh sách cũ (chỉ dùng khi sheet NGUON chưa có nguồn đó): Script Property RENTAL_GROUP_IDS.
 */
function isLegacyRentalGroup_(groupId) {
  if (!groupId) return false;
  const raw = PropertiesService.getScriptProperties().getProperty(CONFIG.RENTAL_GROUP_IDS_PROP) || CONFIG.RENTAL_GROUP_IDS;
  return raw.split(",").map(s => s.trim()).filter(Boolean).includes(String(groupId).trim());
}

/**
 * ID page cho thuê đầu tiên nhận được tin này (đã có token), không có thì "" (soạn như tin thường).
 */
function getRentalPageId_(groupId, text) {
  // Cùng cách chọn page như lúc đăng: nhóm chưa gắn page cho thuê nào mà tin là căn Smart City
  // thì vẫn lên page cho thuê Smart City (trước đây trả "" nên tin thuê bị soạn như tin bán).
  const targets = getRentalTargets_(groupId, detectRentalProject_(text, groupId)).targets;
  return targets.length ? targets[0].pageId : "";
}

/**
 * Dự án mặc định của nhóm cho thuê theo RENTAL_GROUP_PROJECTS; không khai báo thì "" (= Lumi Hà Nội).
 */
function getRentalGroupProject_(groupId) {
  const raw = String(getSheetConfig_("RENTAL_GROUP_PROJECTS", CONFIG.RENTAL_GROUP_PROJECTS) || "");
  const hit = raw.split(",").map(x => x.split("=")).find(kv => kv[0].trim() === String(groupId).trim());
  return hit && hit[1] ? hit[1].trim() : "";
}

/**
 * Gọi Vertex AI soạn bài CHO THUÊ căn hộ cho page cho thuê.
 * groupProject: dự án mặc định của nhóm Zalo, "" = Lumi Hà Nội.
 */
function callGeminiRewriteRental(rawText, knowledgeBase, fromRentalGroup, groupProject, forceListing) {
  const projectRule = groupProject
    ? `- Nhóm này là căn hộ dự án ${groupProject}: nếu tin gốc không ghi tên dự án khác thì dự án là ${groupProject}, tên tòa/phân khu đúng như tin gốc. KHÔNG ghi Lumi Hà Nội nếu tin gốc không nhắc tới Lumi. Tên tòa viết tắt không có trong [CƠ SỞ KIẾN THỨC DỰ ÁN] thì giữ nguyên, không tự suy ra phân khu.\n`
    : "- Nhóm này là căn hộ dự án Lumi Hà Nội: nếu tin gốc không ghi tên dự án khác thì dự án là Lumi Hà Nội, tòa đúng như tin gốc (vd S1, S6). KHÔNG gán tòa S1, S2... sang Vinhomes Smart City hay The Sapphire, và KHÔNG lấy vị trí từ [CƠ SỞ KIẾN THỨC DỰ ÁN] vì cơ sở đó là của Vinhomes Smart City.\n";
  const skipRules = forceListing
    ? "- ĐÃ XÁC NHẬN tin này rao một căn cụ thể: bắt buộc soạn bài, KHÔNG trả SKIP_NOT_BDS."
    : `- Nếu [TIN NHẮN GỐC TỪ ZALO] KHÔNG phải tin cho thuê căn hộ/BĐS, trả về duy nhất cụm từ: SKIP_NOT_BDS
- Nếu tin chỉ là thông báo/cập nhật quỹ căn, bảng hàng, bảng giá hoặc danh sách nhiều căn (thường kèm ảnh chụp bảng) mà không nêu một căn cụ thể (tòa, mã căn, diện tích, giá), trả về duy nhất cụm từ: SKIP_NOT_BDS`;
  const hotline = getSheetConfig_("RENTAL_HOTLINE", CONFIG.RENTAL_HOTLINE);
  const hashtags = getSheetConfig_("RENTAL_HASHTAGS", CONFIG.RENTAL_HASHTAGS);
  const prompt = `Bạn là chuyên viên cho thuê căn hộ chung cư cao cấp khu phía Tây Hà Nội, viết bài cho fanpage "${groupProject ? "Cho thuê căn hộ " + groupProject : "Chung cư cao cấp giá tốt Lumi Hà Nội"}".

NGUYÊN TẮC CỐT LÕI (CHỐNG BỊA ĐẶT - BẮT BUỘC TUÂN THỦ 100%):
1. Chỉ dùng thông tin có trong [TIN NHẮN GỐC TỪ ZALO]. Chỉ lấy thêm phân khu, vị trí từ [CƠ SỞ KIẾN THỨC DỰ ÁN] khi tên tòa/dự án trong tin gốc khớp đúng với dữ liệu ở đó; không khớp thì chỉ ghi tên dự án/tòa như tin gốc.
2. TUYỆT ĐỐI KHÔNG bịa số tầng, hướng, diện tích, giá, thời hạn thuê, tiền cọc, phí dịch vụ nếu tin gốc không nêu.
3. 2N2 là 2PN 2WC, 2N1 là 2PN 1WC, 1N+ là 1PN+1, 1N / 2N / 3N là 1PN / 2PN / 3PN, Stu là Studio, NB là nguyên bản chủ đầu tư, tr là triệu đồng. "3c1" là đóng tiền 3 tháng một lần, cọc 1 tháng; "2c1" là đóng 2 cọc 1; "3c2" là đóng 3 cọc 2 (số trước chữ c là số tháng đóng, số sau là số tháng cọc). Các cách viết tắt này CHỈ để hiểu chữ có trong tin gốc, không phải thông tin của căn: tin gốc không có chữ "NB" thì không được viết nguyên bản, không có "3c1" thì không được viết điều kiện đóng cọc.
4. Tên tòa, mã căn ở tiêu đề và thân bài phải đúng như tin gốc (vd "i2", "toà D"): KHÔNG tự thêm hay suy ra mã tòa, mã căn; không thêm bất kỳ chi tiết nào tin gốc không có. "mpdv" là miễn phí dịch vụ.
5. Không bỏ sót tên tòa và mọi điều kiện phí có trong tin gốc (miễn phí dịch vụ, phí dịch vụ, phí gửi xe...): tòa ghi ở dòng 🏢, điều kiện phí ghi ở dòng 💰 hoặc 📄.

QUY TẮC ĐỊNH DẠNG BẮT BUỘC:
- KHÔNG IN ĐẬM, KHÔNG DÙNG MARKDOWN: không dùng *, **, _, ~ hay gạch đầu dòng (-).
- Không dùng các ký tự @, \\, |, [ ], { } trong bài (được dùng dấu / trong 1PN/2PN, triệu/tháng, 24/7).
- Mở đầu mỗi dòng nội dung bằng 1 icon rõ ràng.
- Toàn bộ bài (tính cả tiêu đề, liên hệ, hashtag) TỐI ĐA 85 TỪ.
- XÓA SẠCH tên và SĐT của môi giới gốc.

NHIỆM VỤ:
- Các tòa sau đều thuộc dự án Vinhomes Smart City: G1, G2, G3 (phân khu Sola Park, mới bàn giao); GS; SA; TK hoặc Tonkin; Mas hoặc Masteri; I1 đến I5; S1 đến S4; A1 đến A3 (phân khu Lumiere Evergreen); TC (The Canopy). Tin có các tòa này là tin cho thuê căn hộ Vinhomes Smart City hợp lệ, phải soạn bài, không ghi Lumi Hà Nội.
- Giá ghi bằng triệu dưới 30 triệu (vd "12,5tr", "12tr5", "9 triệu") là giá thuê mỗi tháng: đây là tin cho thuê hợp lệ, phải soạn bài, kể cả khi tin rất ngắn (vd "A1: 1N, Full đồ, 12,5tr").
${fromRentalGroup ? "- Tin này đến từ nhóm Zalo chuyên tin CHO THUÊ: coi là tin cho thuê, số tiền dạng \"10,5tr\" là giá thuê mỗi tháng (kể cả khi ghi \"giảm\"). Chỉ trả SKIP_NOT_BDS khi tin không nói gì về một căn hộ (vd chào hỏi, ok, cảm ơn).\n" + projectRule : ""}${skipRules}
- Nếu đúng là tin cho thuê, trình bày theo bố cục:

🔥 CHO THUÊ [TIÊU ĐỀ IN HOA NGẮN: TÒA/DỰ ÁN, LOẠI CĂN, ĐIỂM MẠNH GIÁ HOẶC NỘI THẤT]
💰 Giá thuê: [đúng mức giá trong tin gốc, kèm đơn vị theo tháng]

🏢 Dự án & Vị trí: [tên dự án/tòa, vị trí nếu khớp cơ sở kiến thức]
📐 Căn hộ: [loại căn, diện tích, view, ban công nếu có]
🛋️ Nội thất: [đúng như tin gốc; tin gốc không nói nội thất thì bỏ dòng này]
📄 Điều kiện: [thời hạn, cọc, ngày vào ở nếu tin gốc có; không có thì bỏ dòng này]

📞 Liên hệ xem nhà: ${hotline}
${hashtags}

Chỉ xuất nội dung bài đăng hoàn chỉnh, không viết lời dẫn hay giải thích.

[CƠ SỞ KIẾN THỨC DỰ ÁN]
${knowledgeBase}

[TIN NHẮN GỐC TỪ ZALO]
"""
${rawText}
"""`;

  const response = callVertexAIGemini_(prompt, getVertexModel_(), "bds-soan-tin-thue");
  let textResult = "";
  if (typeof response === "string") {
    textResult = response;
  } else if (response && response.text) {
    textResult = response.text;
  } else if (response && response.candidates && response.candidates[0]) {
    textResult = response.candidates[0].content.parts[0].text;
  } else {
    throw new Error("Định dạng trả về từ callVertexAIGemini_ không xác định");
  }

  return textResult
    .replace(/\*+/g, "")
    .replace(/[@\\|~`]/g, "")
    .replace(/^\s*[-•]\s*/gm, "")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

/**
 * 3. ĐĂNG CÁC BÀI ĐÃ DUYỆT LÊN ĐÚNG FANPAGE & GỬI EMAIL THÔNG BÁO
 */
function publishApprovedPostsToFacebook() {
  const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(CONFIG.SHEET_NAME);
  const lastRow = sheet.getLastRow();
  if (lastRow < 2) return;

  const range = sheet.getRange(2, 1, lastRow - 1, 12);
  const values = range.getValues();

  for (let i = 0; i < values.length; i++) {
    if (outOfTime_()) break; // để lượt sau đăng tiếp
    const rowNum = i + 2;
    const status = String(values[i][7] || "").trim();      // H: Status
    const draftText = String(values[i][8] || "").trim();   // I: AI_Draft
    const isApproved = values[i][9] === true;              // J: Approve
    const driveIdsRaw = String(values[i][6] || "").trim(); // G: Drive_File_ID
    const noteRaw = String(values[i][11] || "").trim();    // L: Note

    if (status.toUpperCase() === "POSTED" || status === "IGNORED" || status === "MERGED" || status === "WAITING") continue;
    if (/^(SUA_BAI|GO_BAI|DA_GO|LOI_SUA_BAI|LOI_GO_BAI|HOLD)$/i.test(status)) continue; // bài đã đăng đang sửa/gỡ: không đăng lại
    if (!isApproved && status !== "READY") continue;

    const fileIds = driveIdsRaw
      ? driveIdsRaw.split(",").map(s => s.trim()).filter(id => id && !id.startsWith("ERR"))
      : [];

    if (!draftText && fileIds.length === 0) continue;

    // Fanpage đích lấy từ sheet PAGE theo loại tin (BAN / THUE) và nhóm nguồn.
    if (noteRaw.includes("[TARGET:TTD_FANPAGE]")) continue; // tin cũ của page TTĐ: không đăng nữa
    const groupIdRaw = String(values[i][1] || "").trim();  // B: Group_ID
    const isRentalPage = noteRaw.includes(CONFIG.RENTAL_TAG) || isRentalGroup_(groupIdRaw);
    const route = isRentalPage
      ? getRentalTargets_(groupIdRaw, detectRentalProject_(String(values[i][4] || ""), groupIdRaw))
      : getPageTargets_("BAN", groupIdRaw);
    const targets = route.targets;

    // Số lần đã tự thử lại (thẻ [RETRY:n] trong Note)
    const retryMatch = noteRaw.match(/\[RETRY:(\d+)\]/);
    const prevRetries = retryMatch ? parseInt(retryMatch[1], 10) : 0;
    const rentalTag = noteRaw.includes(CONFIG.RENTAL_TAG) ? CONFIG.RENTAL_TAG : "";

    // Page nào đã đăng xong ở lượt trước (thẻ [PAGE_OK:<pageId>=<postId>]) thì lượt thử lại bỏ qua,
    // chỉ đăng page còn thiếu: không bao giờ đăng trùng lên page đã đăng được.
    PUBLISH_WARNINGS_ = [];
    repairEmptyRowImage_(sheet, rowNum, fileIds, String(values[i][5] || "").trim()); // ảnh rỗng: tải lại từ link Zalo
    const doneMap = parsePageOk_(noteRaw);
    const posted = [];  // { label, postId }
    const failed = [];  // { label, message }
    if (targets.length === 0) {
      failed.push({
        label: "Sheet PAGE",
        message: route.noToken.length
          ? "chưa có token cho " + route.noToken.join(", ")
          : `không có page nào đang Bật nhận tin ${isRentalPage ? "THUE" : "BAN"} từ nguồn này`
      });
    }
    targets.forEach(t => {
      if (doneMap[t.pageId]) {
        posted.push({ label: t.label, postId: doneMap[t.pageId] });
        return;
      }
      try {
        const postId = publishToPage_(t, draftText, fileIds);
        doneMap[t.pageId] = postId;
        posted.push({ label: t.label, postId: postId });
        logPublishEvent_({ pageId: t.pageId, label: t.label, rowNum: rowNum, ok: true, detail: postId });
      } catch (pageErr) {
        failed.push({ pageId: t.pageId, label: t.label, message: pageErr.message });
      }
    });

    // Thẻ phải giữ lại khi chưa xong hết: thẻ page cho thuê + các page đã đăng được
    const okTags = Object.keys(doneMap).map(id => `[PAGE_OK:${id}=${doneMap[id]}]`).join(" ");
    const keptTags = [rentalTag, okTags].filter(Boolean).join(" ");
    const timeStr = Utilities.formatDate(new Date(), "GMT+7", "HH:mm dd/MM/yyyy");

    if (failed.length === 0) {
      sheet.getRange(rowNum, 8).setValue("POSTED");
      sheet.getRange(rowNum, 11).setNumberFormat("@").setValue(posted.map(p => p.postId).join(","));

      const latencySec = Math.round((Date.now() - new Date(values[i][0]).getTime()) / 1000);
      const retryNote = prevRetries > 0 ? ` (được ở lần thử thứ ${prevRetries + 1})` : "";
      const pagesNote = posted.length > 1 ? ` lên ${posted.length} page` : "";
      const postNote = `Đăng thành công${pagesNote} lúc ${timeStr}${retryNote} (trễ ${latencySec} giây từ tin đầu)` +
        (route.noToken.length ? ` | Bỏ qua page chưa có token: ${route.noToken.join(", ")}` : "") +
        (PUBLISH_WARNINGS_.length ? ` | ${PUBLISH_WARNINGS_.filter((w, k, a) => a.indexOf(w) === k).join(", ")}` : "");
      const baseNote = prevRetries > 0 ? rentalTag : stripPageOk_(noteRaw);
      sheet.getRange(rowNum, 12).setValue(baseNote ? `${baseNote} | ${postNote}` : postNote);

      // Không gửi email khi đăng thành công (tốn hạn mức gửi mail chung của tài khoản). Xem sheet BAO_CAO.
    } else {
      const errText = failed.map(f => `${f.label}: ${f.message}`).join(" ; ");
      sheet.getRange(rowNum, 8).setValue("ERROR");

      // Còn lượt thử: giữ tích Approve để lượt chạy sau (1 phút) tự đăng lại page còn thiếu, chưa gửi email
      if (prevRetries < CONFIG.MAX_PUBLISH_RETRIES) {
        const n = prevRetries + 1;
        const retryNote = `[RETRY:${n}] Lỗi đăng FB lần ${n}: ${errText} | Tự thử lại sau 1 phút`;
        sheet.getRange(rowNum, 12).setValue(keptTags ? `${keptTags} ${retryNote}` : retryNote);
        continue;
      }

      // Hết lượt: bỏ tích Approve, báo email. Tích lại Approve thì chỉ đăng nốt page còn thiếu.
      sheet.getRange(rowNum, 10).setValue(false);
      failed.forEach(f => logPublishEvent_({ pageId: f.pageId || "", label: f.label, rowNum: rowNum, ok: false, detail: f.message }));
      const errNote = `Lỗi đăng FB (đã thử ${prevRetries + 1} lần): ${errText} | Tích lại Approve để đăng lại`;
      sheet.getRange(rowNum, 12).setValue(keptTags ? `${keptTags} ${errNote}` : errNote);

      sendPublishNotificationEmail_({
        pageLabel: failed.map(f => f.label).join(" + "),
        okLabels: posted.map(p => p.label).join(" + "),
        rowNum: rowNum,
        errorMessage: errText,
        imageCount: fileIds.length,
        content: draftText || "(Bài đăng chỉ có hình ảnh)",
        timeStr: timeStr
      });
    }
  }
}

function getExtraPageIds_(key) {
  return getIdListConfig_(key).filter(id => id !== CONFIG.MAI_PAGE_ID && id !== CONFIG.LUMI_PAGE_ID);
}

/** Danh sách ID (chỉ chữ số, bỏ trùng) từ sheet CONFIG, không có thì lấy mặc định trong code. "NONE" = rỗng. */
function getIdListConfig_(key) {
  const raw = String(getSheetConfig_(key, CONFIG[key]) || "").trim();
  if (!raw || raw.toUpperCase() === "NONE") return [];
  return raw.split(",").map(x => x.trim()).filter((id, i, a) => /^\d+$/.test(id) && a.indexOf(id) === i);
}

let PUBLISH_WARNINGS_ = [];

/**
 * Ảnh của chính dòng này bị rỗng (0 byte) mà link Zalo ở cột F còn: tải lại, thay file trong danh sách
 * và cột G. Link chết hoặc vẫn rỗng thì để nguyên, usableDriveFiles_ sẽ bỏ ảnh đó (30/12/2026).
 */
function repairEmptyRowImage_(sheet, rowNum, fileIds, imageUrl) {
  // Chỉ dòng có đúng 1 ảnh: chắc chắn ảnh đó là ảnh của link cột F (dòng gộp nhiều ảnh thì không đoán)
  if (!imageUrl || !/^https:\/\//.test(imageUrl) || fileIds.length !== 1) return;
  fileIds.forEach((id, k) => {
    try {
      const file = DriveApp.getFileById(id);
      if (file.getSize() > 0) return;
      const res = UrlFetchApp.fetch(imageUrl, { muteHttpExceptions: true });
      if (res.getResponseCode() !== 200 || res.getContent().length === 0) return;
      const fresh = DriveApp.getFolderById(CONFIG.DRIVE_FOLDER_ID).createFile(res.getBlob().setName(file.getName()));
      fileIds[k] = fresh.getId();
      sheet.getRange(rowNum, 7).setValue(fileIds.join(","));
      PUBLISH_WARNINGS_.push("đã tải lại ảnh rỗng từ Zalo");
    } catch (e) {
      Logger.log(`Không tải lại được ảnh ${id}: ${e.message}`);
    }
  });
} // cảnh báo của lượt đăng (vd bỏ ảnh hỏng), ghi vào cột Note

/** File Drive dùng được để đăng: còn đọc được và không rỗng (0 byte). File hỏng bị bỏ, ghi cảnh báo. */
function usableDriveFiles_(fileIds) {
  return fileIds.filter(id => {
    try {
      if (DriveApp.getFileById(id).getSize() > 0) return true;
      PUBLISH_WARNINGS_.push(`bỏ ảnh rỗng ${id}`);
    } catch (e) {
      PUBLISH_WARNINGS_.push(`bỏ file không đọc được ${id}`);
    }
    return false;
  });
}

/**
 * Đăng 1 bài (text / video / ảnh) lên 1 page. Lỗi thì ném ngoại lệ, người gọi quyết định thử lại.
 */
function publishToPage_(target, draftText, fileIds) {
  const pageAccessToken = getPageToken_(target.tokenProp);
  fileIds = usableDriveFiles_(fileIds); // bỏ file rỗng/không đọc được; hết file thì đăng chữ
  if (fileIds.length === 0) {
    return postTextToPage(target.pageId, draftText, pageAccessToken);
  }
  // Tin có video (sales gửi kèm): đăng thành bài video kèm nội dung. Facebook không cho
  // trộn video và ảnh trong 1 bài, nên khi có video thì ảnh đi kèm không đăng.
  const videoId = findFirstVideoId_(fileIds);
  if (videoId) {
    return postVideoToPage(target.pageId, draftText, videoId, pageAccessToken);
  }
  return postPhotosToPage(target.pageId, draftText, fileIds, pageAccessToken);
}

function parsePageOk_(note) {
  const map = {};
  const re = /\[PAGE_OK:(\d+)=([^\]]*)\]/g;
  let m;
  while ((m = re.exec(String(note || ""))) !== null) map[m[1]] = m[2];
  return map;
}

function stripPageOk_(note) {
  return String(note || "").replace(/\[PAGE_OK:[^\]]*\]\s*/g, "").trim();
}

/**
 * 4. HÀM KÍCH HOẠT NGAY KHI TÍCH Ô APPROVE TRÊN SHEET
 */
function onEditTrigger(e) {
  if (!e || !e.range) return;
  
  const sheet = e.range.getSheet();
  if (sheet.getName() === SOURCE_SHEET_NAME) {
    CacheService.getScriptCache().remove(SOURCE_CACHE_KEY); // sửa NGUON có hiệu lực ngay
    return;
  }
  if (sheet.getName() === PAGE_SHEET_NAME) {
    const pageLock = LockService.getScriptLock();
    if (!pageLock.tryLock(10000)) return; // đang bận: lượt chạy mỗi phút sẽ xử lý
    try {
      syncPageTokens_();
    } finally {
      pageLock.releaseLock();
    }
    return;
  }
  if (sheet.getName() !== CONFIG.SHEET_NAME) return;
  if (e.range.getColumn() !== 10 || e.range.getRow() < 2) return;
  if (e.value !== "TRUE") return;

  const lock = LockService.getScriptLock();
  if (!lock.tryLock(10000)) return;

  try {
    publishApprovedPostsToFacebook();
  } catch (e) {
    // Lỗi tạm của máy chủ Google: bỏ qua lượt này, lượt sau tự làm tiếp (không gửi email báo lỗi)
    if (isTransientGoogleError_(e)) {
      Logger.log("Lỗi tạm của Google, để lượt sau chạy lại: " + e.message);
      return;
    }
    throw e;
  } finally {
    try { lock.releaseLock(); } catch (relErr) { Logger.log("Không nhả được khóa: " + relErr.message); }
  }
}


/**
 * Gửi email báo lỗi đăng bài (chỉ gửi khi đã thử hết lượt mà vẫn lỗi). Đăng thành công không gửi email.
 */
function sendPublishNotificationEmail_(info) {
  if (!CONFIG.ENABLE_EMAIL_NOTIFY || !CONFIG.NOTIFY_EMAIL) return;

  try {
    const sheetUrl = SpreadsheetApp.getActiveSpreadsheet().getUrl();
    const subject = `[Thất bại] Lỗi đăng bài lên ${info.pageLabel} (Dòng ${info.rowNum})`;
    const body = `Quá trình tự động đăng bài lên ${info.pageLabel} gặp sự cố, vui lòng kiểm tra lại.\n\n` +
           `• Thời gian: ${info.timeStr}\n` +
           `• Dòng dữ liệu trên Sheet: Dòng ${info.rowNum}\n` +
           `• Chi tiết lỗi: ${info.errorMessage}\n` +
           (info.okLabels ? `• Đã đăng được (không đăng lại): ${info.okLabels}\n` : "") +
           `• Link Google Sheet quản lý: ${sheetUrl}\n\n` +
           `---------------- NỘI DUNG BÀI CHƯA ĐĂNG ĐƯỢC ----------------\n` +
           `${info.content}`;

    MailApp.sendEmail({
      to: CONFIG.NOTIFY_EMAIL,
      subject: subject,
      body: body
    });
  } catch (mailErr) {
    Logger.log("Lỗi gửi email thông báo: " + mailErr.message);
  }
}

/**
 * Đăng bài chỉ có text lên Fanpage
 */
function postTextToPage(pageId, message, pageAccessToken) {
  const url = `https://graph.facebook.com/v21.0/${pageId}/feed`;
  const res = UrlFetchApp.fetch(url, {
    method: "post",
    payload: {
      message: message,
      access_token: pageAccessToken
    },
    muteHttpExceptions: true
  });

  const json = JSON.parse(res.getContentText());
  if (json.error) throw new Error(json.error.message);
  return json.id;
}

/**
 * Trả về ID file video đầu tiên trong danh sách file Drive (theo mimeType), hoặc "" nếu không có.
 */
function findFirstVideoId_(driveFileIds) {
  for (const id of driveFileIds) {
    try {
      if (String(DriveApp.getFileById(id).getMimeType()).indexOf("video/") === 0) return id;
    } catch (e) {
      // file lỗi/không đọc được: bỏ qua, để luồng ảnh xử lý như cũ
    }
  }
  return "";
}

/**
 * Đăng 1 video từ Drive lên Fanpage kèm nội dung bài (description).
 * Apps Script chỉ gửi được tệp dưới khoảng 50MB, nên video lớn hơn 45MB sẽ báo lỗi để đăng tay.
 */
function postVideoToPage(pageId, message, videoFileId, pageAccessToken) {
  const file = DriveApp.getFileById(videoFileId);
  const sizeMb = file.getSize() / (1024 * 1024);
  if (sizeMb > CONFIG.MAX_VIDEO_MB) {
    throw new Error(`Video ${sizeMb.toFixed(1)}MB lớn hơn ${CONFIG.MAX_VIDEO_MB}MB, script chưa đăng được. Anh đăng tay video này.`);
  }
  const blob = file.getBlob().setName("video.mp4");
  const payload = { source: blob, access_token: pageAccessToken };
  if (message) payload.description = message;

  const res = UrlFetchApp.fetch(`https://graph-video.facebook.com/v21.0/${pageId}/videos`, {
    method: "post",
    payload: payload,
    muteHttpExceptions: true
  });
  const json = JSON.parse(res.getContentText());
  if (json.error) throw new Error(`Lỗi đăng video: ${json.error.message}`);
  return json.id;
}

/**
 * Upload từng ảnh từ Drive lên FB (unpublished) rồi gộp thành 1 bài đăng nhiều ảnh
 */
function postPhotosToPage(pageId, message, driveFileIds, pageAccessToken) {
  const uploadUrl = `https://graph.facebook.com/v21.0/${pageId}/photos`;

  // Upload lần lượt từng ảnh, nghỉ 1 giây giữa các lần gọi.
  // (Bản upload song song bằng fetchAll bị Google chặn "urlfetch protected host rateMax" khi bài có nhiều ảnh.)
  const maxPhotos = Number(getSheetConfig_("MAX_PHOTOS_PER_POST", CONFIG.MAX_PHOTOS_PER_POST));
  const ids = driveFileIds.slice(0, maxPhotos);
  const attachedMedia = [];
  const skipped = []; // ảnh lỗi bị bỏ qua, để ghi log
  ids.forEach((fileId, idx) => {
    if (idx > 0) Utilities.sleep(1000);
    try {
      const res = UrlFetchApp.fetch(uploadUrl, {
        method: "post",
        payload: {
          source: toFacebookImageBlob_(fileId),
          published: "false",
          access_token: pageAccessToken
        },
        muteHttpExceptions: true
      });
      const uploadJson = JSON.parse(res.getContentText());
      if (uploadJson.error) throw new Error(uploadJson.error.message);
      attachedMedia.push({ media_fbid: uploadJson.id });
    } catch (e) {
      // 1 ảnh hỏng không được làm hỏng cả bài: bỏ ảnh đó, đăng các ảnh còn lại
      skipped.push(`${fileId}: ${e.message}`);
      Logger.log(`Bỏ qua ảnh lỗi (${fileId}): ${e.message}`);
    }
  });

  // Không ảnh nào lên được thì báo lỗi (để cơ chế thử lại/email xử lý), không đăng bài trống
  if (attachedMedia.length === 0) {
    // Ảnh hỏng thật (Facebook báo file rỗng, sai định dạng): đăng chữ thay vì bỏ cả bài (30/12/2026).
    // Lỗi khác (quyền, máy chủ bận) thì vẫn báo lỗi để lượt sau thử lại đủ ảnh.
    const badFile = /#324|requires upload file|invalid parameter|không đọc|unsupported|image.*(format|type)/i;
    if (skipped.length && skipped.every(x => badFile.test(x))) {
      PUBLISH_WARNINGS_.push("ảnh hỏng, đăng bài chữ");
      return postTextToPage(pageId, message, pageAccessToken);
    }
    throw new Error(`Lỗi upload ảnh, không ảnh nào lên được. ${skipped.join(" | ")}`);
  }

  const feedUrl = `https://graph.facebook.com/v21.0/${pageId}/feed`;
  const payload = {
    attached_media: JSON.stringify(attachedMedia),
    access_token: pageAccessToken
  };
  if (message) {
    payload.message = message;
  }

  const feedRes = UrlFetchApp.fetch(feedUrl, {
    method: "post",
    payload: payload,
    muteHttpExceptions: true
  });

  const feedJson = JSON.parse(feedRes.getContentText());
  if (feedJson.error) throw new Error(feedJson.error.message);
  return feedJson.id;
}

/**
 * Chuẩn hoá file Drive thành blob ảnh Facebook nhận được (JPG/PNG/GIF/BMP/TIFF).
 * Facebook trả "Invalid parameter" khi ảnh là WebP/HEIC hoặc blob thiếu đuôi/loại tệp đúng,
 * nên: ảnh định dạng lạ → đổi sang PNG; luôn đặt tên có đuôi khớp loại tệp.
 */
function toFacebookImageBlob_(fileId) {
  const file = DriveApp.getFileById(fileId);
  let blob = file.getBlob();
  let mime = String(blob.getContentType() || "").toLowerCase();
  const okMimes = { "image/jpeg": "jpg", "image/jpg": "jpg", "image/png": "png", "image/gif": "gif", "image/bmp": "bmp", "image/tiff": "tiff" };

  if (!okMimes[mime]) {
    // WebP, HEIC, octet-stream... : thử đổi sang PNG; không đổi được thì ném lỗi rõ ràng
    try {
      blob = blob.getAs("image/png");
      mime = "image/png";
    } catch (e) {
      throw new Error(`định dạng ảnh không hỗ trợ (${mime || "không rõ"})`);
    }
  }
  return blob.setName(`anh_${fileId}.${okMimes[mime]}`);
}

/**
 * Lấy ngẫu nhiên N file ảnh từ một thư mục Google Drive chỉ định
 */
function getRandomImagesFromFolder_(folderId, count) {
  const folder = DriveApp.getFolderById(folderId);
  const files = folder.getFiles();
  const imageIds = [];

  while (files.hasNext()) {
    const file = files.next();
    if (file.isTrashed()) continue;
    const mime = file.getMimeType();
    if (mime === "image/jpeg" || mime === "image/png" || mime === "image/webp" || mime === "image/jpg") {
      imageIds.push(file.getId());
    }
  }

  if (imageIds.length === 0) return [];

  for (let i = imageIds.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [imageIds[i], imageIds[j]] = [imageIds[j], imageIds[i]];
  }

  return imageIds.slice(0, Math.min(count, imageIds.length));
}

function createJsonResponse(obj) {
  return ContentService
    .createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

/**
 * Hàm kiểm tra toàn bộ kết nối: Token 2 Fanpage (Mai, Lumi), tab Kiến thức và 2 Folder ảnh
 */
function testPermissions() {
  const secretToken = getScriptProp_("SECRET_TOKEN");
  const maiToken = getPageTokenOrEmpty_(CONFIG.MAI_TOKEN_PROP);
  const lumiToken = getPageTokenOrEmpty_(CONFIG.LUMI_TOKEN_PROP);
  const kb = getKnowledgeBaseText_();
  const folder = DriveApp.getFolderById(CONFIG.DRIVE_FOLDER_ID);
  const fallbackFolder = DriveApp.getFolderById(CONFIG.FALLBACK_IMAGE_FOLDER_ID);
  Logger.log(
    "OK! SECRET len: " + secretToken.length +
    " | TOKEN_PAGE_MAI len: " + maiToken.length +
    " | TOKEN_PAGE_LUMI len: " + lumiToken.length +
    " | KB len: " + kb.length +
    " | Folder Zalo: " + folder.getName() +
    " | Kho ảnh mẫu: " + fallbackFolder.getName()
  );

  kiemTraTokenPage(); // token từng page trong sheet PAGE
}

/**
 * Cài trigger một lần, chạy lại bao nhiêu lần cũng được (xoá cái cũ rồi tạo mới).
 * Trigger mỗi 1 phút chỉ là lưới vớt tin khi doPost xử lý ngay bị lỗi.
 */
function installTriggers() {
  ScriptApp.getProjectTriggers()
    .filter(t => t.getHandlerFunction() === "runAutomationPipeline")
    .forEach(t => ScriptApp.deleteTrigger(t));
  ScriptApp.newTrigger("runAutomationPipeline").timeBased().everyMinutes(1).create();
  Logger.log("Đã cài trigger runAutomationPipeline mỗi 1 phút.");
}
