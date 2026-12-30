// ================= CÔNG CỤ TẠO TOKEN FANPAGE (L5 Publish) =================
// Cách thường dùng: dán token vào sheet PAGE (xem 50_PageSheet.js). taoTokenPage() là cách dự phòng, đọc
// user token từ Script Property FB_USER_TOKEN. Token không bao giờ được in ra log.
// Lưu ý: token người dùng KHÔNG đăng được bài của page (Facebook báo lỗi #200). Phải là token page
// lấy qua me/accounts, file này làm đúng việc đó.

const FB_GRAPH_VERSION_ = "v21.0";
const USER_TOKEN_PROP_ = "FB_USER_TOKEN";
const REQUIRED_PAGE_SCOPES_ = ["pages_show_list", "pages_read_engagement", "pages_manage_posts"];

/**
 * Từ user token lấy danh sách page kèm token page [{ id, name, access_token, tasks }].
 * Thiếu quyền hoặc token ngắn hạn thì ném lỗi, người gọi không lưu gì.
 * Có FB_APP_ID + FB_APP_SECRET thì tự gia hạn user token (khỏi bấm Extend ở Access Token Tool).
 */
function fetchPagesFromUserToken_(userToken) {
  const props = PropertiesService.getScriptProperties();

  // 1. Token phải có đủ quyền đăng bài, thiếu thì dừng, không ghi gì
  const perms = graphGet_("me/permissions", { access_token: userToken }).data || [];
  const granted = perms.filter(p => p.status === "granted").map(p => p.permission);
  const missing = REQUIRED_PAGE_SCOPES_.filter(s => granted.indexOf(s) < 0);
  if (missing.length > 0) {
    throw new Error("Token thiếu quyền: " + missing.join(", ") +
      ". Ở Graph API Explorer thêm các quyền này rồi bấm Generate Access Token lại.");
  }

  // 2. Gia hạn user token nếu có app secret (không có thì dùng token anh đã Extend sẵn)
  const appId = props.getProperty("FB_APP_ID");
  const appSecret = props.getProperty("FB_APP_SECRET");
  if (appId && appSecret) {
    // Token tạo từ app khác (vd app FAPC) thì không gia hạn được bằng app này: bỏ qua, không làm hỏng việc lưu token
    try {
      const ex = graphGet_("oauth/access_token", {
        grant_type: "fb_exchange_token",
        client_id: appId,
        client_secret: appSecret,
        fb_exchange_token: userToken
      });
      if (ex.access_token) {
        userToken = ex.access_token;
        Logger.log("Đã tự gia hạn user token bằng FB_APP_ID/FB_APP_SECRET.");
      }
    } catch (e) {
      Logger.log("Không tự gia hạn được user token (token có thể thuộc app khác FB_APP_ID): " + e.message);
    }
  }

  const userExp = tokenExpiry_(userToken, userToken);
  // Token ngắn hạn (khoảng 1-2 giờ) tạo ra token page cũng hết hạn theo: dừng, không ghi đè token đang chạy
  if (userExp.expiresAt > 0 && userExp.expiresAt * 1000 - Date.now() < 7 * 24 * 3600 * 1000) {
    throw new Error("User token là token NGẮN HẠN (" + userExp.label + "), chưa lưu gì. " +
      "Dán token vào Access Token Debugger (developers.facebook.com/tools/debug/accesstoken), bấm " +
      "'Gia hạn mã truy cập' (Extend Access Token), copy token mới rồi dán lại.");
  }

  // 3. Lấy token của từng page
  return graphGet_("me/accounts", {
    fields: "id,name,access_token,tasks",
    limit: 100,
    access_token: userToken
  }).data || [];
}

/**
 * DỰ PHÒNG, chạy tay trong editor: đọc FB_USER_TOKEN, lưu token cho mọi page trong sheet PAGE,
 * xoá FB_USER_TOKEN và các biến tên cũ. Kết quả từng page xem ở cột "Trạng thái token".
 */
function taoTokenPage() {
  const props = PropertiesService.getScriptProperties();
  const userToken = cleanToken_(props.getProperty(USER_TOKEN_PROP_)); // bỏ chữ thừa lỡ dán kèm
  if (!userToken) {
    throw new Error(`Chưa có "${USER_TOKEN_PROP_}" trong Script Properties. Dán token vào sheet PAGE thì không cần hàm này.`);
  }
  ensurePageSheet_();
  applyUserTokenToSheet_(SpreadsheetApp.getActiveSpreadsheet().getSheetByName(PAGE_SHEET_NAME), userToken);
  const removed = donBienCu_(props);
  props.deleteProperty(USER_TOKEN_PROP_);
  Logger.log("Đã cập nhật sheet PAGE, xem cột Trạng thái token." +
    (removed.length ? "\nĐã xoá biến cũ: " + removed.join(", ") : ""));
}

/**
 * Xoá các biến token tên cũ. Biến cũ của page nào chỉ xoá khi tên mới của page đó đã có.
 */
function donBienCu_(props) {
  const all = props.getProperties();
  const removed = [];
  const drop = k => { if (k in all) { props.deleteProperty(k); removed.push(k); } };
  Object.keys(CONFIG.OLD_TOKEN_PROPS).forEach(newKey => {
    if (all[newKey]) drop(CONFIG.OLD_TOKEN_PROPS[newKey]);
  });
  if (all[CONFIG.MAI_TOKEN_PROP] && all[CONFIG.LUMI_TOKEN_PROP]) {
    Object.keys(all).forEach(k => {
      if (k.indexOf("PAGE_TOKEN_") === 0 || k.indexOf("PAGE_ID_") === 0) drop(k);
    });
    ["RENTAL_PAGE_ID", "RENTAL_PAGE_ID_TOKEN_TAIL", "GHI_DE_TOKEN"].forEach(drop);
  }
  return removed;
}

/**
 * Chạy tay trong editor: kiểm tra token các page trong sheet PAGE còn dùng được, đúng page, đủ quyền đăng.
 */
function kiemTraTokenPage() {
  const checks = getPageRows_().filter(p => /^\d+$/.test(p.id))
    .map(p => ({ prop: pageTokenProp_(p.id), pageId: p.id }));
  const lines = checks.map(c => {
    const token = getPageTokenOrEmpty_(c.prop);
    if (!token) return `- ${c.prop}: CHƯA CÓ`;
    const props = PropertiesService.getScriptProperties();
    const src = props.getProperty(c.prop) ? "" : ` (đang đọc tạm tên cũ ${CONFIG.OLD_TOKEN_PROPS[c.prop]})`;
    let info = "";
    try {
      const d = graphGet_("debug_token", { input_token: token, access_token: token }).data || {};
      const need = ["pages_manage_posts", "pages_read_engagement", "pages_show_list"];
      const missing = need.filter(x => !(d.scopes || []).includes(x));
      info = missing.length ? ` | THIẾU QUYỀN: ${missing.join(", ")}` : " | đủ quyền đăng";
    } catch (e) {
      info = " | không đọc được quyền: " + e.message;
    }
    try {
      const me = graphGet_("me", { fields: "id,name", access_token: token });
      const ok = me.id === c.pageId ? "đúng page" : `SAI PAGE (cần ${c.pageId})`;
      return `- ${c.prop}${src}: ${me.name} | ${ok} | ${tokenExpiry_(token, token).label}${info}`;
    } catch (e) {
      return `- ${c.prop}${src}: LỖI ${e.message}${info}`;
    }
  });
  Logger.log("Token các page:\n" + lines.join("\n"));
}

function tokenExpiry_(inputToken, accessToken) {
  try {
    const d = graphGet_("debug_token", { input_token: inputToken, access_token: accessToken }).data || {};
    if (d.is_valid === false) return { expiresAt: -1, label: "token KHÔNG hợp lệ" };
    const exp = Number(d.expires_at || 0);
    if (!exp) return { expiresAt: 0, label: "không hết hạn" };
    return {
      expiresAt: exp,
      label: "hết hạn lúc " + Utilities.formatDate(new Date(exp * 1000), "GMT+7", "HH:mm dd/MM/yyyy")
    };
  } catch (e) {
    return { expiresAt: -1, label: "không kiểm tra được hạn (" + e.message + ")" };
  }
}

function graphGet_(path, params) {
  const qs = Object.keys(params)
    .map(k => encodeURIComponent(k) + "=" + encodeURIComponent(params[k]))
    .join("&");
  const res = UrlFetchApp.fetch(`https://graph.facebook.com/${FB_GRAPH_VERSION_}/${path}?${qs}`, {
    muteHttpExceptions: true
  });
  const json = JSON.parse(res.getContentText());
  if (json.error) throw new Error(json.error.message);
  return json;
}

/**
 * Lấy đúng đoạn token Facebook (bắt đầu bằng EAA, chỉ chữ và số) trong chuỗi đã dán,
 * bỏ khoảng trắng và chữ thừa lỡ copy kèm. Không phải token FB thì trả lại chuỗi đã bỏ khoảng trắng.
 */
function cleanToken_(raw) {
  const s = String(raw || "");
  const m = s.match(/EAA[A-Za-z0-9]+/);
  return m ? m[0] : s.replace(/\s+/g, "");
}
