// Cầu nối Zalo -> Apps Script (L1). Chạy trên VM zalo-bridge bằng pm2.
// Vai trò: nghe MỌI nhóm / Cộng đồng / tin nhắn riêng và chuyển về Apps Script.
// KHÔNG lọc ở đây: sheet NGUON trong Apps Script (src/20_SourceGate.js) quyết định nguồn nào được dùng.
// URL Apps Script và secret đọc từ ./secrets.json hoặc biến môi trường, không nằm trong code (repo public).

import fs from "fs";
import { Zalo, ThreadType } from "zca-js";
import { SocksProxyAgent } from "socks-proxy-agent";
import fetch from "node-fetch";

// Tạo agent SOCKS5 qua Cloudflare WARP (cổng 40000)
const socksAgent = new SocksProxyAgent("socks5h://127.0.0.1:40000");

// ================= CẤU HÌNH =================
function loadSecrets() {
  let file = {};
  if (fs.existsSync("./secrets.json")) {
    file = JSON.parse(fs.readFileSync("./secrets.json", "utf8"));
  }
  const gasUrl = process.env.GAS_WEBHOOK_URL || file.gasUrl;
  const secret = process.env.SECRET_TOKEN || file.secret;
  if (!gasUrl || !secret) {
    throw new Error('Thiếu gasUrl/secret: tạo ./secrets.json {"gasUrl": "...", "secret": "..."}');
  }
  return { gasUrl, secret };
}
const { gasUrl: GAS_WEBHOOK_URL, secret: SECRET_TOKEN } = loadSecrets();

const SESSION_FILE = "./session.json";
// Nguồn bị Apps Script từ chối (chưa duyệt / đang tắt) thì im lặng ngần này phút rồi mới thử lại,
// để nhóm đông tin không gọi Apps Script hàng trăm lần mỗi giờ. Duyệt xong tối đa trễ ngần này phút.
const MUTE_MINUTES = 10;
const SEND_RETRIES = 3;       // gửi sang Apps Script lỗi mạng thì thử lại
const RESOLVE_NAMES = true;   // lấy tên nhóm một lần để người duyệt dễ nhận ra
// ============================================

const mutedUntil = new Map();   // sourceKey -> mốc thời gian hết im lặng
const groupNames = new Map();   // groupId -> tên nhóm ("" nếu không lấy được)

async function loginZalo() {
  const zalo = new Zalo({
    agent: socksAgent,
    polyfill: fetch
  });

  if (fs.existsSync(SESSION_FILE)) {
    try {
      console.log("Đang đăng nhập bằng session đã lưu...");
      const savedSession = JSON.parse(fs.readFileSync(SESSION_FILE, "utf8"));
      return await zalo.login(savedSession);
    } catch (err) {
      console.log("Session cũ hết hạn hoặc lỗi:", err.message);
    }
  }

  console.log("Đang tạo mã QR tại ./qr.png ...");
  const api = await zalo.loginQR({ qrPath: "./qr.png" });

  const ctx = api.getContext();
  const cookie = api.getCookie();
  fs.writeFileSync(
    SESSION_FILE,
    JSON.stringify({ cookie, imei: ctx.imei, userAgent: ctx.userAgent }, null, 2),
    { mode: 0o600 }
  );
  console.log("Đã lưu phiên đăng nhập vào session.json!");
  return api;
}

async function getGroupName(api, groupId) {
  if (!RESOLVE_NAMES) return "";
  if (groupNames.has(groupId)) return groupNames.get(groupId);
  let name = "";
  try {
    const info = await api.getGroupInfo(groupId);
    name = String(info?.gridInfoMap?.[groupId]?.name || "");
  } catch (err) {
    console.log("Không lấy được tên nhóm", groupId, "-", err.message);
  }
  groupNames.set(groupId, name);
  return name;
}

async function postToGas(payload) {
  let lastErr;
  for (let i = 1; i <= SEND_RETRIES; i++) {
    try {
      const res = await fetch(GAS_WEBHOOK_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        agent: socksAgent,
        body: JSON.stringify(payload)
      });
      return await res.text();
    } catch (err) {
      lastErr = err;
      await new Promise(r => setTimeout(r, 2000 * i));
    }
  }
  throw lastErr;
}

async function startBridge() {
  const api = await loginZalo();
  console.log("Đăng nhập thành công! Đang lắng nghe mọi nhóm, Cộng đồng và tin nhắn riêng (Apps Script lọc)...");

  api.listener.on("message", async (message) => {
    try {
      if (message.isSelf) return;

      const isGroup = message.type === ThreadType.Group;
      const isDirect = message.type === ThreadType.User;
      if (!isGroup && !isDirect) return;

      const senderId = String(message.data.uidFrom || "");
      // Nhóm / Cộng đồng: ID luồng chat. Tin nhắn riêng: "DM:" + ID người gửi (duyệt từng người).
      const sourceKey = isGroup ? String(message.threadId) : "DM:" + senderId;
      if (!sourceKey || sourceKey === "DM:") return;

      // Nguồn đang bị từ chối: im lặng, không ghi log nội dung.
      const until = mutedUntil.get(sourceKey);
      if (until && Date.now() < until) return;

      const content = message.data.content;
      let text = "";
      let imageUrl = "";
      let msgType = "text";

      if (typeof content === "string") {
        text = content;
      } else if (content && typeof content === "object") {
        if (content.href) {
          imageUrl = content.href;
          msgType = "image";
        }
        if (content.title || content.description) {
          text = [content.title, content.description].filter(Boolean).join("\n");
        }
      }
      if (!text && !imageUrl) return;

      const sourceName = isGroup
        ? await getGroupName(api, sourceKey)
        : String(message.data.dName || "");

      const resultText = await postToGas({
        secret: SECRET_TOKEN,
        sourceKey,
        sourceName,
        groupId: isGroup ? sourceKey : "DIRECT_MESSAGE", // giữ cho Apps Script bản cũ
        senderId,
        msgType,
        text,
        imageUrl
      });

      let result = {};
      try { result = JSON.parse(resultText); } catch (e) { /* không phải JSON */ }

      if (result.status === "ignored") {
        mutedUntil.set(sourceKey, Date.now() + MUTE_MINUTES * 60000);
        if (result.reason === "pending") {
          console.log(`Nguồn mới chờ duyệt: ${sourceKey} ${sourceName ? "(" + sourceName + ")" : ""}`);
        }
        return;
      }
      // Chỉ nguồn đã duyệt mới ghi log nội dung (rút gọn).
      console.log(`[${sourceKey}] Từ ${senderId} | ${(text || "(ảnh)").slice(0, 60).replace(/\n/g, " ")} -> GAS:`, resultText);
    } catch (err) {
      console.error("Lỗi xử lý tin nhắn:", err.message);
    }
  });

  api.listener.on("error", (err) => {
    console.error("Lỗi WebSocket Zalo:", err);
  });

  api.listener.start();
}

startBridge();
