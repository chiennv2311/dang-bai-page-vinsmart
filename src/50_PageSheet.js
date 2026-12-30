// ================= L5: SHEET "PAGE" - DANH SÁCH PAGE ĐÍCH VÀ TOKEN =================
// Mỗi dòng là 1 page đích. Thêm page = thêm dòng; ngừng đăng = bỏ tích "Bật" hoặc xoá dòng.
// Dán token vào cột "Token" của dòng BẤT KỲ: trong khoảng 1 phút script tự nhận ra loại token.
//   - User token: lấy token cho MỌI page trong sheet (dán 1 lần là đủ).
//   - Token page: chỉ lưu cho đúng page của dòng đó.
// Token được chuyển vào Script Properties, ô chỉ còn 4 ký tự cuối để đối chiếu.

const PAGE_SHEET_NAME = "PAGE";
const PAGE_HEADERS = ["Page_ID", "Tên page", "Loại tin", "Chỉ nhận từ nhóm", "Bật", "Token", "Trạng thái token"];
const PAGE_COL = { ID: 1, NAME: 2, TYPE: 3, GROUPS: 4, ON: 5, TOKEN: 6, STATUS: 7 };

/** Tên Script Property chứa token của page. Mai và Lumi giữ tên cũ để không phải tạo lại token. */
function pageTokenProp_(pageId) {
  if (pageId === CONFIG.MAI_PAGE_ID) return CONFIG.MAI_TOKEN_PROP;
  if (pageId === CONFIG.LUMI_PAGE_ID) return CONFIG.LUMI_TOKEN_PROP;
  return "TOKEN_PAGE_" + pageId;
}

/** Danh sách page mặc định (từ CONFIG): dùng để tạo sheet PAGE lần đầu, hoặc khi chưa có sheet. */
function defaultPageRows_() {
  const label = (id, name) => String(getSheetConfig_("LABEL_PAGE_" + id, name));
  const mk = (id, name, type, groups) => ({ id: id, name: name, type: type, groups: groups, on: true });
  return [mk(CONFIG.MAI_PAGE_ID, "Fanpage Vinhomes Smart City - Mai BĐS", "BAN", [])]
    .concat(getExtraPageIds_("SALE_EXTRA_PAGE_IDS").map(id =>
      mk(id, label(id, "Chuyển Nhượng Căn Hộ Vinhomes Smart City Giá Tốt - Mai BĐS"), "BAN", [])))
    .concat([mk(CONFIG.LUMI_PAGE_ID, "Fanpage cho thuê Lumi Hà Nội", "THUE", [])])
    .concat(getExtraPageIds_("RENTAL_EXTRA_PAGE_IDS").map(id =>
      mk(id, label(id, "Cho Thuê Căn Hộ Vinhomes Smart City"), "THUE", getIdListConfig_("RENTAL_EXTRA_GROUP_IDS"))));
}

/** Đọc sheet PAGE thành danh sách { row, id, name, type, groups, on, token }. Chưa có sheet thì trả mặc định. */
function getPageRows_() {
  const sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(PAGE_SHEET_NAME);
  if (!sh) return defaultPageRows_();
  const last = sh.getLastRow();
  if (last < 2) return [];
  return sh.getRange(2, 1, last - 1, PAGE_HEADERS.length).getValues().map((r, i) => ({
    row: i + 2,
    id: String(r[0] || "").trim(),
    name: String(r[1] || "").trim(),
    type: String(r[2] || "").trim().toUpperCase(),
    groups: String(r[3] || "").split(/[,;\s]+/).filter(Boolean),
    on: r[4] === true || String(r[4]).toUpperCase() === "TRUE",
    token: String(r[5] || "").trim()
  }));
}

/**
 * Page đích cho 1 tin. type: BAN / THUE; page có ghi nhóm thì chỉ nhận tin từ đúng các nhóm đó.
 * Trả { targets, noToken }: page chưa có token bị bỏ qua để không làm lỗi bài trên các page còn lại.
 */
function getPageTargets_(type, groupId) {
  const targets = [];
  const noToken = [];
  const seen = {};
  getPageRows_().forEach(p => {
    if (!p.on || p.type !== type || !/^\d+$/.test(p.id) || seen[p.id]) return;
    if (p.groups.length && p.groups.indexOf(String(groupId || "").trim()) < 0) return;
    seen[p.id] = true;
    const t = { pageId: p.id, tokenProp: pageTokenProp_(p.id), label: p.name || "Page " + p.id };
    if (getPageTokenOrEmpty_(t.tokenProp)) targets.push(t);
    else noToken.push(t.label);
  });
  return { targets: targets, noToken: noToken };
}

/** Tạo sheet PAGE từ danh sách đang chạy nếu chưa có. Không bao giờ ghi đè sheet đã có. */
function ensurePageSheet_() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  if (ss.getSheetByName(PAGE_SHEET_NAME)) return;
  const pages = defaultPageRows_(); // lấy trước khi tạo sheet
  const sh = ss.insertSheet(PAGE_SHEET_NAME, ss.getNumSheets());
  sh.getRange("A:A").setNumberFormat("@"); // ID dài: để dạng số sẽ bị làm tròn
  sh.getRange("D:D").setNumberFormat("@");
  sh.getRange("F:F").setNumberFormat("@");
  sh.getRange(1, 1, 1, PAGE_HEADERS.length).setValues([PAGE_HEADERS]).setFontWeight("bold");
  sh.getRange(1, PAGE_COL.ID).setNote("Page ID thật của page, KHÔNG phải số 615... trong link profile.php. Không biết thì để trống và gõ đúng tên page, script tự điền khi dán user token.");
  sh.getRange(1, PAGE_COL.GROUPS).setNote("ID nhóm Zalo, cách nhau dấu phẩy. Để trống = nhận tin từ mọi nhóm cùng loại.");
  sh.getRange(1, PAGE_COL.TOKEN).setNote("Dán token vào dòng bất kỳ. User token: tự lấy token cho mọi page trong sheet. Token được cất vào Script Properties, ô chỉ còn 4 ký tự cuối.");
  sh.setFrozenRows(1);
  sh.getRange("C2:C50").setDataValidation(
    SpreadsheetApp.newDataValidation().requireValueInList(["BAN", "THUE"], true).setAllowInvalid(false).build()
  );
  sh.getRange("E2:E50").insertCheckboxes();
  sh.getRange(2, 1, pages.length, PAGE_HEADERS.length).setValues(pages.map(p => {
    const tok = getPageTokenOrEmpty_(pageTokenProp_(p.id));
    return [p.id, p.name, p.type, p.groups.join(","), true, tok ? maskToken_(tok) : "", tok ? "Đang dùng token đã lưu trước đây" : "CHƯA CÓ TOKEN"];
  }));
  [170, 340, 80, 330, 50, 200, 420].forEach((w, i) => sh.setColumnWidth(i + 1, w));
}

function maskToken_(token) {
  return "ĐÃ LƯU ..." + String(token).slice(-4);
}

/**
 * Xử lý token vừa dán vào cột Token. Chạy đầu mỗi lượt pipeline (1 phút) và khi sửa sheet PAGE.
 * Không có token mới thì chỉ đọc sheet rồi thoát.
 */
function syncPageTokens_() {
  ensurePageSheet_();
  const sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(PAGE_SHEET_NAME);
  const setStatus = (row, text) => sh.getRange(row, PAGE_COL.STATUS).setValue(text);

  getPageRows_().filter(p => /EAA[A-Za-z0-9]{20,}/.test(p.token)).forEach(p => {
    const token = cleanToken_(p.token);
    sh.getRange(p.row, PAGE_COL.TOKEN).setValue(""); // xoá khỏi sheet trước, kể cả khi token lỗi
    try {
      const me = graphGet_("me", { fields: "id,name", access_token: token });
      if (p.id && me.id === p.id) {
        const exp = tokenExpiry_(token, token);
        PropertiesService.getScriptProperties().setProperty(pageTokenProp_(p.id), token);
        sh.getRange(p.row, PAGE_COL.TOKEN).setValue(maskToken_(token));
        setStatus(p.row, `OK: ${me.name} | ${exp.label}`);
        return;
      }
      applyUserTokenToSheet_(sh, token);
    } catch (e) {
      setStatus(p.row, "LỖI, chưa lưu gì: " + e.message);
    }
  });
}

/** Từ 1 user token, lưu token cho mọi page trong sheet và ghi trạng thái từng dòng. */
function applyUserTokenToSheet_(sh, userToken) {
  const pages = fetchPagesFromUserToken_(userToken);
  const props = PropertiesService.getScriptProperties();
  getPageRows_().forEach(p => {
    if (!p.id && !p.name) return;
    const hit = p.id
      ? pages.filter(x => x.id === p.id)
      : pages.filter(x => x.name.trim().toLowerCase() === p.name.toLowerCase());
    const status = sh.getRange(p.row, PAGE_COL.STATUS);
    if (hit.length !== 1) {
      const kept = p.id && getPageTokenOrEmpty_(pageTokenProp_(p.id)) ? " Vẫn giữ token cũ." : "";
      status.setValue("KHÔNG thấy page này trong token: chưa tick page lúc tạo token, hoặc sai Page_ID / tên page." + kept);
      return;
    }
    const page = hit[0];
    if ((page.tasks || []).indexOf("CREATE_CONTENT") < 0) {
      status.setValue(`${page.name}: tài khoản không có quyền tạo nội dung trên page này`);
      return;
    }
    props.setProperty(pageTokenProp_(page.id), page.access_token);
    if (!p.id) sh.getRange(p.row, PAGE_COL.ID).setValue(page.id);
    if (!p.name) sh.getRange(p.row, PAGE_COL.NAME).setValue(page.name);
    sh.getRange(p.row, PAGE_COL.TOKEN).setValue(maskToken_(page.access_token));
    status.setValue(`OK: ${page.name} | ${tokenExpiry_(page.access_token, userToken).label}`);
  });
}

// ================= DỰ ÁN CỦA TIN CHO THUÊ (27/12/2026, theo lời anh Chiến) =================
// Tòa thuộc Vinhomes Smart City: G1, G2, G3 (Sola Park); GS; SA; TK/Tonkin; Mas/Masteri; I1-I5; S1-S4;
// A1-A3 (Lumiere Evergreen); TC (Canopy). Nhóm chỉ đăng page Lumi thì S1-S4 vẫn hiểu là tòa Lumi.
const VSC_TOWER_RE_ = /(^|[^\p{L}\d])(g[1-3]|gs\d*|sa\d*|tk\d*|tonkin|mas(teri)?|i[1-5]|a[1-3]|tc\d*|canopy|sola\s*park|sakura|sapphire|lumi[eè]re|smart\s*city|vinsmart|vhsmc)(?![\p{L}\d])/iu;
const S_TOWER_RE_ = /(^|[^\p{L}\d])s[1-4]([.\-]?0\d)?(?![\p{L}\d])/iu; // S4, S403, S4.03
const LUMI_RE_ = /(^|[^\p{L}\d])lumi(?![\p{L}\d])/iu; // "Lumi" nhưng không phải "Lumiere"

/** "Vinhomes Smart City" | "Lumi Hà Nội" | "" (không rõ) theo nội dung tin cho thuê. */
function detectRentalProject_(text, groupId) {
  const t = String(text || "");
  if (LUMI_RE_.test(t)) return "Lumi Hà Nội";
  if (VSC_TOWER_RE_.test(t)) return "Vinhomes Smart City";
  if (S_TOWER_RE_.test(t) && !isLumiOnlyGroup_(groupId)) return "Vinhomes Smart City";
  return "";
}

/**
 * Dự án dùng khi SOẠN tin thuê, cùng quy ước với lúc chọn page (getRentalTargets_): theo nội dung tin, rồi dự án mặc định
 * của nhóm; nhóm chưa gắn page cho thuê nào thì là Vinhomes Smart City. "" = nhóm Lumi (quy ước cũ).
 */
function resolveRentalProject_(text, groupId) {
  return detectRentalProject_(text, groupId) || getRentalGroupProject_(groupId) ||
    (getPageTargets_("THUE", groupId).targets.length ? "" : "Vinhomes Smart City");
}

/** Nhóm chỉ đăng lên page cho thuê Lumi (không nằm trong danh sách nhóm của page cho thuê nào khác). */
function isLumiOnlyGroup_(groupId) {
  const g = String(groupId || "").trim();
  const pages = getPageRows_().filter(p => p.on && p.type === "THUE" && p.groups.indexOf(g) >= 0);
  return pages.length > 0 && pages.every(p => p.id === CONFIG.LUMI_PAGE_ID);
}

/**
 * Page đích cho tin cho thuê theo dự án của tin: căn Vinhomes Smart City không lên page Lumi
 * (nhóm không gắn page cho thuê Smart City nào thì vẫn đưa lên page cho thuê Smart City), căn Lumi chỉ lên page Lumi
 * (nhóm không gắn page Lumi thì vẫn lên page Lumi). Lumi = có chữ "Lumi" (không phải Lumiere); S1–S4 đứng riêng là Smart City.
 */
function getRentalTargets_(groupId, project) {
  const route = getPageTargets_("THUE", groupId);
  // Nhóm chưa gắn page cho thuê nào và tin không rõ dự án: mặc định Smart City (dự án chính của bot)
  if (!project && !route.targets.length) project = "Vinhomes Smart City";
  if (project === "Vinhomes Smart City") {
    let targets = route.targets.filter(t => t.pageId !== CONFIG.LUMI_PAGE_ID);
    if (!targets.length) {
      const all = getPageTargets_("THUE", "");
      targets = getPageRows_().filter(p => p.on && p.type === "THUE" && p.id !== CONFIG.LUMI_PAGE_ID)
        .map(p => ({ pageId: p.id, tokenProp: pageTokenProp_(p.id), label: p.name || "Page " + p.id }))
        .filter(t => getPageTokenOrEmpty_(t.tokenProp));
      if (!targets.length) return all;
    }
    return { targets: targets, noToken: route.noToken };
  }
  if (project === "Lumi Hà Nội") {
    const lumi = route.targets.filter(t => t.pageId === CONFIG.LUMI_PAGE_ID);
    if (lumi.length) return { targets: lumi, noToken: route.noToken };
    // Nhóm chưa gắn vào page Lumi (vd nhóm Smart City có tin Lumi S5): vẫn lên page cho thuê Lumi nếu page đang bật
    const lumiRow = getPageRows_().find(p => p.on && p.type === "THUE" && p.id === CONFIG.LUMI_PAGE_ID);
    if (lumiRow) {
      const t = { pageId: lumiRow.id, tokenProp: pageTokenProp_(lumiRow.id), label: lumiRow.name || "Page " + lumiRow.id };
      if (getPageTokenOrEmpty_(t.tokenProp)) return { targets: [t], noToken: route.noToken };
    }
  }
  return route;
}
