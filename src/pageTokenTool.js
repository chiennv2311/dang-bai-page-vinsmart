// ================= CÔNG CỤ TẠO TOKEN FANPAGE (L5 Publish) =================
// Dùng lại được cho mọi page: lấy 1 user token (đã gia hạn) từ Graph API Explorer,
// dán vào Script Properties với khoá FB_USER_TOKEN, rồi chạy hàm taoTokenPage().
// Script tự đổi sang Page Access Token không hết hạn và lưu vào Script Properties
// với khoá PAGE_TOKEN_<id page>. Token không bao giờ được in ra log.

const FB_GRAPH_VERSION_ = "v21.0";
const USER_TOKEN_PROP_ = "FB_USER_TOKEN";
const REQUIRED_PAGE_SCOPES_ = ["pages_show_list", "pages_read_engagement", "pages_manage_posts"];

/**
 * Chạy tay trong editor. Đọc FB_USER_TOKEN, lưu token từng page anh quản lý,
 * xoá FB_USER_TOKEN sau khi xong.
 * - Page đã có PAGE_TOKEN_<id> thì giữ nguyên, trừ khi Script Properties có GHI_DE_TOKEN = TRUE.
 * - Có FB_APP_ID + FB_APP_SECRET thì tự gia hạn user token (khỏi bấm Extend ở Access Token Tool).
 */
function taoTokenPage() {
  const props = PropertiesService.getScriptProperties();
  let userToken = String(props.getProperty(USER_TOKEN_PROP_) || "").trim();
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
  if (userExp.expiresAt > 0 && userExp.expiresAt * 1000 - Date.now() < 24 * 3600 * 1000) {
    Logger.log("Cảnh báo: user token còn dưới 1 ngày, token page lấy từ nó cũng sẽ hết hạn. " +
      "Nên bấm 'Extend Access Token' ở Access Token Tool rồi dán lại.");
  }

  // 3. Lấy token từng page và lưu
  const overwrite = String(props.getProperty("GHI_DE_TOKEN") || "").toUpperCase() === "TRUE";
  const pages = graphGet_("me/accounts", {
    fields: "id,name,username,access_token,tasks",
    limit: 100,
    access_token: userToken
  }).data || [];

  if (pages.length === 0) {
    throw new Error("Token không thấy page nào. Ở bước đăng nhập Facebook, nhớ tích chọn page cần đăng.");
  }

  const lines = [];
  pages.forEach(p => {
    const key = "PAGE_TOKEN_" + p.id;
    if (p.username) props.setProperty("PAGE_ID_" + String(p.username).toLowerCase(), p.id);
    const canPost = (p.tasks || []).indexOf("CREATE_CONTENT") >= 0;
    if (!canPost) {
      lines.push(`- ${p.name} (${p.id}): BỎ QUA, tài khoản không có quyền tạo nội dung trên page này`);
      return;
    }
    if (props.getProperty(key) && !overwrite) {
      lines.push(`- ${p.name} (${p.id}): đã có ${key}, giữ nguyên (đặt GHI_DE_TOKEN = TRUE nếu muốn thay)`);
      return;
    }
    props.setProperty(key, p.access_token);
    // Các khoá script đăng bài đang đọc: page Mai BĐS dùng FB_PAGE_TOKEN, page cho thuê dùng PAGE_CHO_THUE_TOKEN
    const extra = [];
    if (p.id === CONFIG.FB_PAGE_ID) { props.setProperty(CONFIG.FB_TOKEN_PROP, p.access_token); extra.push(CONFIG.FB_TOKEN_PROP); }
    const rentalId = props.getProperty("RENTAL_PAGE_ID") || CONFIG.RENTAL_FB_PAGE_ID;
    if (rentalId && p.id === rentalId) { props.setProperty(CONFIG.RENTAL_TOKEN_PROP, p.access_token); extra.push(CONFIG.RENTAL_TOKEN_PROP); }
    const exp = tokenExpiry_(p.access_token, userToken);
    lines.push(`- ${p.name} (${p.id}${p.username ? ", " + p.username : ""}): ĐÃ LƯU ${key}${extra.length ? " + " + extra.join(", ") : ""} | ${exp.label}`);
  });

  props.deleteProperty(USER_TOKEN_PROP_);
  props.deleteProperty("GHI_DE_TOKEN");
  Logger.log("Kết quả tạo token page:\n" + lines.join("\n") +
    `\nĐã xoá ${USER_TOKEN_PROP_} khỏi Script Properties.`);
}

/**
 * Chạy tay trong editor: kiểm tra mọi token page đang lưu còn dùng được và hạn tới khi nào.
 */
function kiemTraTokenPage() {
  const all = PropertiesService.getScriptProperties().getProperties();
  const keys = Object.keys(all).filter(k => k === CONFIG.FB_TOKEN_PROP || k === CONFIG.RENTAL_TOKEN_PROP || k.indexOf("PAGE_TOKEN_") === 0);
  const lines = keys.map(k => {
    let info = "";
    try {
      const d = graphGet_("debug_token", { input_token: all[k], access_token: all[k] }).data || {};
      const need = ["pages_manage_posts", "pages_read_engagement", "pages_show_list"];
      const missing = need.filter(x => !(d.scopes || []).includes(x));
      info = ` | app ${d.application || "?"} | hợp lệ ${d.is_valid}` +
        (missing.length ? ` | THIẾU QUYỀN: ${missing.join(", ")}` : " | đủ quyền đăng");
    } catch (e) {
      info = " | không đọc được quyền: " + e.message;
    }
    try {
      const me = graphGet_("me", { fields: "id,name", access_token: all[k] });
      return `- ${k}: ${me.name} (${me.id}) | ${tokenExpiry_(all[k], all[k]).label}${info}`;
    } catch (e) {
      return `- ${k}: LỖI ${e.message}${info}`;
    }
  });
  Logger.log("Token page đang lưu:\n" + (lines.join("\n") || "(chưa có)"));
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
