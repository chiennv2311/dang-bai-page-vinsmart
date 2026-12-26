# Cầu nối Zalo → Apps Script (L1)

Chạy trên VM `zalo-bridge` (Google Cloud, `us-central1-c`) bằng pm2, đi qua Cloudflare WARP (SOCKS5 `127.0.0.1:40000`).

**Vai trò:** nghe mọi nhóm, Cộng đồng và tin nhắn riêng, chuyển hết về Apps Script. Không lọc ở đây.
Nguồn nào được dùng do sheet `NGUON` quyết định (`src/20_SourceGate.js`). Thêm nhóm mới không cần sửa file này.

## Bí mật không nằm trong repo

File `secrets.json` (cạnh `index.js` trên VM, quyền 600) chứa URL Apps Script và secret. Repo public nên file này và `session.json` đã nằm trong `.gitignore`.

```json
{ "gasUrl": "https://script.google.com/macros/s/.../exec", "secret": "..." }
```

## Triển khai (làm SAU khi Apps Script mới đã chạy và `khoiTaoNguon()` đã chạy)

Thứ tự bắt buộc: Apps Script trước, cầu nối sau. Làm ngược thì tin chưa duyệt lọt qua.

Trên VM, trong `~/zalo-gas-bridge`:

```bash
cd ~/zalo-gas-bridge && cp index.js index.js.bak-truoc-doi-cong
```

Tạo `secrets.json` từ file cũ, không in giá trị ra màn hình:

```bash
GAS=$(grep -oP 'GAS_WEBHOOK_URL = "\K[^"]+' index.js); SEC=$(grep -oP 'SECRET_TOKEN = "\K[^"]+' index.js); printf '{"gasUrl":"%s","secret":"%s"}' "$GAS" "$SEC" > secrets.json && chmod 600 secrets.json && wc -c secrets.json
```

Tải bản mới (repo public):

```bash
curl -fsSL https://raw.githubusercontent.com/chiennv2311/dang-bai-page-vinsmart/main/bridge/index.js -o index.js && node --check index.js && echo CU_PHAP_OK
```

Khởi động lại và xem log:

```bash
pm2 restart zalo-bridge && sleep 15 && pm2 logs zalo-bridge --lines 12 --nostream | cut -c1-160
```

Phải thấy "Đăng nhập thành công! Đang lắng nghe mọi nhóm...".

## Quay lại bản cũ

```bash
cd ~/zalo-gas-bridge && cp index.js.bak-truoc-doi-cong index.js && pm2 restart zalo-bridge
```

## Hành vi

- Nhóm / Cộng đồng: khoá nguồn là ID luồng chat. Tin nhắn riêng: `DM:<ID người gửi>` (duyệt từng người).
- Apps Script trả `ignored` (nguồn chưa duyệt hoặc đang tắt) thì cầu nối im lặng nguồn đó 10 phút, không ghi nội dung tin vào log.
- Gửi lỗi mạng thì tự thử lại tối đa 3 lần.
- Tên nhóm lấy một lần cho mỗi nhóm để người duyệt dễ nhận ra (tắt bằng `RESOLVE_NAMES = false`).

`package.json` và `node_modules` giữ nguyên bản đang có trên VM (cần `zca-js`, `socks-proxy-agent`, `node-fetch`).

## Lấy bù tin của nhóm vừa duyệt

Nguồn chưa duyệt thì nội dung tin không được lưu, nên bật ô trong `NGUON` chỉ nhận tin **mới**. Muốn lấy tin đã
trôi qua: `backfill.mjs` đọc lịch sử nhóm từ Zalo rồi gửi về đúng webhook. Đặt ở thư mục riêng vì cần
`zca-js` 2.4.0 trở lên, không đụng vào thư viện của cầu nối đang chạy.

Cài 1 lần:

```bash
mkdir -p ~/zalo-backfill && cd ~/zalo-backfill && npm init -y >/dev/null && npm i zca-js@2.4.0 socks-proxy-agent node-fetch && curl -fsSL https://raw.githubusercontent.com/chiennv2311/dang-bai-page-vinsmart/main/bridge/backfill.mjs -o backfill.mjs
```

Xem thử (không gửi gì):

```bash
cd ~/zalo-backfill && node backfill.mjs --nhom=<id>,<id> --tu="2026-12-25 00:00"
```

Gửi thật (tự đăng lên page): thêm `--gui`, và `--den="YYYY-MM-DD HH:mm"` = ngay trước tin đầu tiên của nhóm đó
trong sheet `Queue`, để không đăng trùng tin mà cầu nối đã nhận. Chạy lại không gửi trùng (`backfill-sent.json`).

Vào VM từ Cloud Shell (VM chỉ có IPv6 nên phải đi qua IAP): `gcloud compute ssh zalo-bridge --project=<project> --zone=us-central1-c --tunnel-through-iap`.

Gửi xong nhớ đối chiếu sheet `Queue`. Tin nào sót (không có dòng nào trong `Queue`) thì gửi lại riêng tin đó:
thêm `--chua="<đoạn chữ có trong tin>,<...>" --gui-lai`.
