// ================= CÔNG CỤ TẠO TOKEN FANPAGE (L5 Publish) =================
// Lấy 1 user token từ Graph API Explorer (tick page Mai BĐS, page Lumi và các page phụ trong
// SALE_EXTRA_PAGE_IDS, RENTAL_EXTRA_PAGE_IDS), dán vào Script Properties với khoá FB_USER_TOKEN, rồi chạy hàm taoTokenPage().
// Script lưu token CỦA TỪNG PAGE (không hết hạn) vào TOKEN_PAGE_MAI, TOKEN_PAGE_LUMI, TOKEN_PAGE_<id>,
// rồi xoá các biến tên cũ. Token không bao giờ được in ra log.
// Lưu ý: token người dùng KHÔNG đăng được bài của page (Facebook báo lỗi #200). Phải là token page
// lấy qua me/accounts, hàm này làm đúng việc đó.

const FB_GRAPH_VERSION_ = "v21.0";
const USER_TOKEN_PROP_ = "FB_USER_TOKEN";
const REQUIRED_PAGE_SCOPES_ = ["pages_show_list", "pages_read_engagement", "pages_manage_posts"];

/**
 * Chạy tay trong editor. Đọc FB_USER_TOKEN, lưu token page Mai vào TOKEN_PAGE_MAI và
 * page Lumi vào TOKEN_PAGE_LUMI (luôn ghi đè), xoá FB_USER_TOKEN và các biến tên cũ.
 * - Có FB_APP_ID + FB_APP_SECRET thì tự gia hạn user token (khỏi bấm Extend ở Access Token Tool).
 */
function taoTokenPage() {
  const props = PropertiesService.getScriptProperties();
  let userToken = cleanToken_(props.getProperty(USER_TOKEN_PROP_)); // chỉ lấy đúng đoạn token, bỏ chữ thừa lỡ dán kèm
  if (!userToken) {
    throw new Error(`Chưa có "${USER_TOKEN_PROP_}" trong Script Properties. Dán user token vào đó rồi chạy lại.`);
  }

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
  }

  const userExp = tokenExpiry_(userToken, userToken);
  // Token ngắn hạn (khoảng 1-2 giờ) tạo ra token page cũng hết hạn theo: dừng, không ghi đè token đang chạy
  if (userExp.expiresAt > 0 && userExp.expiresAt * 1000 - Date.now() < 7 * 24 * 3600 * 1000) {
    throw new Error("User token là token NGẮN HẠN (" + userExp.label + "), chưa lưu gì. " +
      "Dán token vào Access Token Debugger (developers.facebook.com/tools/debug/accesstoken), bấm " +
      "'Gia hạn mã truy cập' (Extend Access Token), copy token mới vào FB_USER_TOKEN rồi chạy lại.");
  }

  // 3. Lấy token page Mai và page Lumi, lưu vào 2 biến cố định
  const pages = graphGet_("me/accounts", {
    fields: "id,name,access_token,tasks",
    limit: 100,
    access_token: userToken
  }).data || [];

  const targets = {};
  targets[CONFIG.MAI_PAGE_ID] = CONFIG.MAI_TOKEN_PROP;
  targets[CONFIG.LUMI_PAGE_ID] = CONFIG.LUMI_TOKEN_PROP;
  getAllExtraPageIds_().forEach(id => { targets[id] = "TOKEN_PAGE_" + id; });

  const lines = [];
  const saved = {};
  pages.forEach(p => {
    const prop = targets[p.id];
    if (!prop) return; // page khác: không dùng
    const canPost = (p.tasks || []).indexOf("CREATE_CONTENT") >= 0;
    if (!canPost) {
      lines.push(`- ${p.name}: BỎ QUA, tài khoản không có quyền tạo nội dung trên page này`);
      return;
    }
    props.setProperty(prop, p.access_token);
    saved[prop] = true;
    lines.push(`- ${p.name}: ĐÃ LƯU ${prop} | ${tokenExpiry_(p.access_token, userToken).label}`);
  });
  Object.keys(targets).map(id => targets[id]).forEach(prop => {
    if (!saved[prop]) lines.push(`- ${prop}: KHÔNG có trong token, giữ nguyên (lúc tạo token nhớ tick page này)`);
  });

  // 4. Dọn biến tên cũ (tên mới đã có thì tên cũ không còn dùng)
  const removed = donBienCu_(props);
  props.deleteProperty(USER_TOKEN_PROP_);
  Logger.log("Kết quả tạo token page:\n" + lines.join("\n") +
    (removed.length ? "\nĐã xoá biến cũ: " + removed.join(", ") : "") +
    `\nĐã xoá ${USER_TOKEN_PROP_} khỏi Script Properties.`);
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
 * Chạy tay trong editor: kiểm tra token các page (Mai, Lumi, page phụ) còn dùng được, đúng page, đủ quyền đăng.
 */
function kiemTraTokenPage() {
  const checks = [
    { prop: CONFIG.MAI_TOKEN_PROP, pageId: CONFIG.MAI_PAGE_ID },
    { prop: CONFIG.LUMI_TOKEN_PROP, pageId: CONFIG.LUMI_PAGE_ID }
  ];
  getAllExtraPageIds_().forEach(id => checks.push({ prop: "TOKEN_PAGE_" + id, pageId: id }));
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
