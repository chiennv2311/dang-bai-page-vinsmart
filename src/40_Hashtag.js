// ================= L4: HASHTAG LOẠI CĂN + DỰ ÁN =================
// Cuối mỗi bài thêm 1 hashtag ghép loại căn và tên dự án, viết liền, không dấu, chữ thường:
//   #1pnvinhomessmartcity, #2pnlumihanoi, #1pnthanglongvictory, #studiovinhomessmartcity, #1pn1vinhomessmartcity (1PN+1)
// Không xác định được loại căn hoặc dự án thì không thêm (không đoán).
// Danh sách dự án: sheet CONFIG khoá PROJECT_ALIASES ghi đè được, dạng "Tên dự án=bí danh 1|bí danh 2; Tên khác=..."

const PROJECT_ALIASES_DEFAULT =
  "Vinhomes Smart City=vinhomes smart city|smart city|smartcity|vsc|imperia smart city|sola park|solapark|masteri west heights|lumiere evergreen|the canopy|the sapphire|sapphire|the sakura|the miami;" +
  "Lumi Hà Nội=lumi;" +
  "Thăng Long Victory=thang long victory|tlv;" +
  "Thăng Long Capital=thang long capital;" +
  "Vinhomes Ocean Park=ocean park;" +
  "Vinhomes Green Bay=green bay;" +
  "Gamuda Central Park=gamuda;" +
  "An Lạc Green Symphony=an lac green symphony";

/** Bỏ dấu, chữ thường, chỉ giữ chữ và số. "Lumi Hà Nội" -> "lumihanoi". */
function slugHashtag_(s) {
  return String(s || "").toLowerCase().replace(/đ/g, "d").normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]/g, "");
}

/** Bỏ dấu, chữ thường, giữ khoảng trắng: để dò bí danh dự án trong tin. */
function plainText_(s) {
  return String(s || "").toLowerCase().replace(/đ/g, "d").normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9#]+/g, " ");
}

function getProjectAliases_() {
  const raw = String(getSheetConfig_("PROJECT_ALIASES", PROJECT_ALIASES_DEFAULT) || "");
  const list = [];
  raw.split(";").forEach(item => {
    const eq = item.indexOf("=");
    if (eq < 1) return;
    const name = item.slice(0, eq).trim();
    item.slice(eq + 1).split("|").map(a => plainText_(a).trim()).filter(Boolean)
      .forEach(a => list.push({ name: name, alias: a }));
  });
  return list.sort((a, b) => b.alias.length - a.alias.length); // bí danh dài khớp trước
}

/** Tên dự án ghi rõ trong văn bản (theo danh sách bí danh), không có thì "". */
function findProjectName_(text) {
  const t = " " + plainText_(text) + " ";
  const hit = getProjectAliases_().find(p => t.indexOf(" " + p.alias + " ") >= 0);
  return hit ? hit.name : "";
}

/**
 * Dự án của bài: ưu tiên tên ghi trong tin gốc, rồi trong bài AI soạn.
 * Tin bán không ghi dự án mà bài có #VinhomesSmartCity: Vinhomes Smart City (quy ước của prompt soạn bài bán).
 * Tin thuê không ghi dự án: theo tòa (detectRentalProject_), rồi dự án mặc định của nhóm, cuối cùng Lumi Hà Nội
 * (đúng quy ước của prompt soạn bài thuê).
 */
function detectListingProject_(draft, rawText, isRental, groupId) {
  const named = findProjectName_(rawText);
  if (named) return named;
  if (isRental) {
    return detectRentalProject_(rawText, groupId) || getRentalGroupProject_(groupId) ||
      findProjectName_(stripHashtags_(draft)) || "Lumi Hà Nội";
  }
  const inDraft = findProjectName_(stripHashtags_(draft));
  if (inDraft) return inDraft;
  return /#VinhomesSmartCity(?![\p{L}\d])/iu.test(String(draft || "")) ? "Vinhomes Smart City" : "";
}

function stripHashtags_(s) {
  return String(s || "").replace(/#[\p{L}\d_]+/gu, " ");
}

/** Loại căn: "studio", "1pn", "2pn", "1pn1" (1PN+1)... Đọc bài AI trước (đã chuẩn hoá 2N2 -> 2PN 2WC), rồi tin gốc. */
function detectUnitType_(draft, rawText) {
  const fromDraft = unitFrom_(stripHashtags_(draft), false);
  return fromDraft || unitFrom_(rawText, true);
}

function unitFrom_(text, isRaw) {
  const t = String(text || "");
  const pats = [
    { re: /(\d)\s*(?:pn|phòng ngủ|phong ngu)\s*\+\s*1?(?![\p{L}\d])/iu, v: m => m[1] + "pn1", rank: 0 },
    { re: /(\d)\s*(?:pn|phòng ngủ|phong ngu)(?![\p{L}])/iu, v: m => m[1] + "pn", rank: 1 },
    { re: /(?:^|[^\p{L}])(studio|stu)(?![\p{L}])/iu, v: () => "studio", rank: 1 }
  ];
  if (isRaw) {
    // Cách viết tắt trong tin Zalo: 1N+ (1PN+1), 2N2 / 2N1 / 3N (2PN, 3PN)
    pats.push({ re: /(?:^|[^\p{L}\d])(\d)\s*n\s*\+\s*1?(?![\p{L}\d])/iu, v: m => m[1] + "pn1", rank: 0 });
    pats.push({ re: /(?:^|[^\p{L}\d])(\d)\s*n(?:\s*\d)?(?![\p{L}\d])/iu, v: m => m[1] + "pn", rank: 1 });
  }
  const hits = [];
  pats.forEach(p => {
    const m = p.re.exec(t);
    if (m) hits.push({ at: m.index + m[0].search(/\d|s/i), v: p.v(m), rank: p.rank });
  });
  if (!hits.length) return "";
  // Dấu hiệu xuất hiện sớm nhất (thường ở tiêu đề); trùng vị trí thì ưu tiên 1PN+1
  hits.sort((a, b) => a.at - b.at || a.rank - b.rank);
  return /^[1-9]/.test(hits[0].v) || hits[0].v === "studio" ? hits[0].v : "";
}

/** Thêm hashtag loại căn + dự án vào dòng hashtag cuối bài (hoặc 1 dòng mới). Đã có thì không thêm lại. */
function appendUnitProjectHashtag_(draft, rawText, project) {
  const body = String(draft || "").trim();
  const unit = detectUnitType_(body, rawText);
  const slug = slugHashtag_(project);
  if (!unit || !slug) return body;
  const tag = "#" + unit + slug;
  if (new RegExp(tag + "(?![\\p{L}\\d])", "iu").test(body)) return body;
  const lines = body.split("\n");
  const last = lines[lines.length - 1].trim();
  if (/^#/.test(last)) lines[lines.length - 1] = last + " " + tag;
  else lines.push(tag);
  return lines.join("\n");
}

// ================= L4: BỐ CỤC BÀI: GIÁ NGAY DƯỚI TIÊU ĐỀ =================
/**
 * Đưa dòng giá (dòng bắt đầu bằng 💰) lên ngay dưới dòng tiêu đề, trước phần Phân khu / Dự án.
 * Làm bằng code sau khi AI soạn để bài nào cũng đúng bố cục, kể cả khi AI để giá ở chỗ cũ.
 */
function movePriceUnderTitle_(draft) {
  const lines = String(draft || "").split("\n");
  const titleIdx = lines.findIndex(l => l.trim() !== "");
  const priceIdx = lines.findIndex((l, i) => i > titleIdx && /^\s*💰/u.test(l));
  if (titleIdx < 0 || priceIdx < 0 || priceIdx === titleIdx + 1) return String(draft || "").trim();
  const price = lines.splice(priceIdx, 1)[0].trim();
  lines.splice(titleIdx + 1, 0, price);
  return lines.join("\n").replace(/\n{3,}/g, "\n\n").trim();
}
