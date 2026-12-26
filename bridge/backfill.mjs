// Lấy bù tin cũ của các nhóm Zalo vừa được duyệt trong sheet NGUON (L1). Chạy tay trên VM zalo-bridge.
// Vì sao cần: nguồn chưa duyệt bị cổng L2 trả "ignored", nội dung không được lưu. Duyệt xong chỉ nhận tin MỚI.
// Cách làm: đọc lịch sử nhóm từ Zalo rồi gửi về đúng webhook đang dùng, nên lọc / soạn / đăng y như tin mới.
// Mặc định CHỈ XEM. Thêm --gui mới gửi (AUTO_PUBLISH đang bật nên gửi = đăng lên page).
// Không mở websocket nên không đá phiên của cầu nối đang chạy. Cần zca-js >= 2.4.0 (xem README).
//
//   node backfill.mjs --nhom=<id>,<id> --tu="2026-12-25 00:00" [--den="2026-12-26 13:00"] [--gui]
//
// Gửi lại đúng vài tin bị sót (đã kiểm tra trong Queue là CHƯA có): thêm --chua="STT- 3695,STT- 3697" --gui-lai

import fs from "fs";
import path from "path";
import { Zalo } from "zca-js";
import { SocksProxyAgent } from "socks-proxy-agent";
import fetch from "node-fetch";

const args = Object.fromEntries(process.argv.slice(2).map(a => {
  const m = a.match(/^--([^=]+)(?:=([\s\S]*))?$/);
  if (!m) throw new Error("Tham số không hiểu: " + a);
  return [m[1], m[2] ?? true];
}));

const BRIDGE_DIR = String(args["thu-muc-cau-noi"] || path.join(process.env.HOME, "zalo-gas-bridge"));
const STATE_FILE = "./backfill-sent.json"; // msgId đã gửi: chạy lại không đăng trùng
const BURST_GAP_MS = 15000; // cùng người gửi, cách nhau quá ngần này = tin khác (bằng WAIT_SECONDS_TO_MERGE)
const STAGGER_MS = 1500;    // giãn các tin trong 1 cụm để giữ đúng thứ tự chữ / ảnh
const MAX_PAGES = 40;       // 50 tin/trang

const sleep = ms => new Promise(r => setTimeout(r, ms));
const fmt = ms => new Date(ms).toLocaleString("vi-VN", { timeZone: "Asia/Ho_Chi_Minh", hour12: false });

/** Giờ Việt Nam "YYYY-MM-DD HH:mm" -> mili giây. */
function parseVnTime(value, name) {
  if (!/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}$/.test(String(value))) {
    throw new Error(`--${name} phải có dạng "YYYY-MM-DD HH:mm" (giờ Việt Nam)`);
  }
  const ms = Date.parse(String(value).replace(" ", "T") + ":00+07:00");
  if (Number.isNaN(ms)) throw new Error(`--${name} không phải ngày giờ hợp lệ`);
  return ms;
}

/** Bóc chữ và ảnh, giữ GIỐNG index.js để tin lấy bù được xử lý như tin mới. */
function extract(data) {
  const content = data.content;
  let text = "", imageUrl = "", msgType = "text";
  if (typeof content === "string") {
    text = content;
  } else if (content && typeof content === "object") {
    if (content.href) { imageUrl = content.href; msgType = "image"; }
    if (content.title || content.description) {
      text = [content.title, content.description].filter(Boolean).join("\n");
    }
  }
  return { text, imageUrl, msgType };
}

async function fetchHistory(api, groupId, from, to) {
  const found = new Map();
  let cursor, isOld = 0, complete = false;
  for (let i = 0; i < MAX_PAGES; i++) {
    let page;
    try {
      page = await api.getCloudMessage(groupId, cursor, { isOld });
    } catch (err) {
      if (Number(err.code) === -69) { complete = true; break; } // Zalo báo đã hết tin
      throw err;
    }
    let oldest = Infinity;
    for (const msg of page.groupMsgs) {
      const ts = Number(msg.data.ts);
      oldest = Math.min(oldest, ts);
      if (msg.isSelf || ts < from || ts > to) continue;
      const body = extract(msg.data);
      if (!body.text && !body.imageUrl) continue;
      found.set(String(msg.data.msgId), {
        msgId: String(msg.data.msgId), groupId, senderId: String(msg.data.uidFrom || ""), ts, ...body
      });
    }
    if (oldest < from || !page.hasMore) { complete = true; break; }
    if (!page.lastMsgId || page.lastMsgId === cursor || (!page.groupMsgs.length && page.isFiltered)) {
      complete = true;
      break;
    }
    cursor = page.lastMsgId;
    isOld = page.isOld;
    await sleep(1000);
  }
  if (!complete) console.log(`  CẢNH BÁO: nhóm ${groupId} quá nhiều tin, chưa lấy tới mốc --tu.`);
  return [...found.values()].sort((a, b) => a.ts - b.ts);
}

/** Gom tin liền nhau của cùng người gửi thành 1 cụm, như Apps Script gom tin mới. */
function toBursts(messages) {
  const bursts = [], open = new Map();
  for (const m of messages) {
    const cur = open.get(m.senderId);
    if (cur && m.ts - cur[cur.length - 1].ts <= BURST_GAP_MS) { cur.push(m); continue; }
    const burst = [m];
    open.set(m.senderId, burst);
    bursts.push(burst);
  }
  return bursts;
}

async function postToGas(secrets, agent, m) {
  // Không tự gửi lại khi lỗi mạng: tin có thể đã được lưu, gửi lại sẽ đăng trùng.
  const res = await fetch(secrets.gasUrl, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    agent,
    body: JSON.stringify({
      secret: secrets.secret, sourceKey: m.groupId, sourceName: "", groupId: m.groupId,
      senderId: m.senderId, msgType: m.msgType, text: m.text, imageUrl: m.imageUrl
    })
  });
  const raw = await res.text();
  try { return JSON.parse(raw); } catch (e) { return { status: "khong_ro", message: `HTTP ${res.status}` }; }
}

async function main() {
  const groups = String(args.nhom || "").split(",").map(s => s.trim()).filter(Boolean);
  if (!groups.length || !groups.every(g => /^\d+$/.test(g))) throw new Error("Thiếu hoặc sai --nhom=<id>,<id>");
  const from = parseVnTime(args.tu, "tu");
  const to = args.den ? parseVnTime(args.den, "den") : Date.now();
  const send = args.gui === true;
  const only = String(args.chua || "").split(",").map(s => s.trim()).filter(Boolean);
  const resend = args["gui-lai"] === true; // bỏ qua sổ backfill-sent.json, chỉ cho phép kèm --chua
  if (resend && !only.length) throw new Error("--gui-lai phải đi kèm --chua để không đăng trùng cả loạt");

  const readJson = f => JSON.parse(fs.readFileSync(f, "utf8"));
  const secrets = readJson(path.join(BRIDGE_DIR, "secrets.json"));
  if (!secrets.gasUrl || !secrets.secret) throw new Error("secrets.json thiếu gasUrl/secret");
  const sent = new Set(fs.existsSync(STATE_FILE) ? readJson(STATE_FILE) : []);

  const agent = new SocksProxyAgent("socks5h://127.0.0.1:40000");
  const api = await new Zalo({ agent, polyfill: fetch, checkUpdate: false })
    .login(readJson(path.join(BRIDGE_DIR, "session.json")));

  let failures = 0;
  for (const groupId of groups) {
    console.log(`\n=== Nhóm ${groupId}: ${fmt(from)} -> ${fmt(to)}`);
    let messages;
    try {
      messages = (await fetchHistory(api, groupId, from, to)).filter(m => resend || !sent.has(m.msgId));
    } catch (err) {
      failures++;
      console.log("  LỖI đọc lịch sử:", err.message);
      continue;
    }
    const bursts = toBursts(messages)
      .filter(b => !only.length || only.some(k => b.some(m => m.text.includes(k))));
    console.log(`  ${bursts.flat().length} tin nhắn, ${bursts.length} cụm`);

    for (const [i, burst] of bursts.entries()) {
      const text = burst.map(m => m.text).filter(Boolean).join(" / ").replace(/\s+/g, " ");
      const images = burst.filter(m => m.imageUrl).length;
      console.log(`  [${i + 1}/${bursts.length}] ${fmt(burst[0].ts)} | ${images} ảnh | ${text.slice(0, 160) || "(không có chữ)"}`);
      if (!send) continue;

      const results = await Promise.all(burst.map(async (m, k) => {
        await sleep(k * STAGGER_MS);
        sent.add(m.msgId); // ghi trước khi gửi: thà sót còn hơn đăng trùng
        fs.writeFileSync(STATE_FILE, JSON.stringify([...sent]));
        try { return await postToGas(secrets, agent, m); }
        catch (err) { return { status: "loi_mang", message: err.message }; }
      }));
      const bad = results.filter(r => r.status !== "ok");
      if (bad.length) {
        failures++;
        console.log("     CẦN XEM LẠI trong sheet Queue:", JSON.stringify(bad));
      }
      if (bad.some(r => r.status === "ignored" || r.status === "unauthorized")) {
        console.log("     Dừng nhóm này: Apps Script từ chối nguồn (kiểm tra ô Bật trong NGUON).");
        break;
      }
    }
  }
  console.log(send ? "\nĐã gửi xong." : "\nMới XEM THỬ, chưa gửi gì. Thêm --gui để gửi và đăng.");
  process.exit(failures ? 1 : 0);
}

main().catch(err => { console.error("LỖI:", err.message); process.exit(1); });
