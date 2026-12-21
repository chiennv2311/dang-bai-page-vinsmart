# dang-bai-page-vinsmart

Tự động hoá luồng: **nhóm Zalo môi giới → kho hàng chuẩn hoá → bài đăng fanpage BĐS** cho mảng chuyển nhượng căn hộ Vinhomes Smart City.

Runtime là Google Apps Script. Repo này là **bản gốc duy nhất** của code; project GAS chỉ là nơi chạy.

- Project Apps Script: `1iZB3K_aa8KYovVwiER36UbeVB4ca0V0HbF7IRiLELFD7cMdQix6Q-w8L`
- Kiến trúc chi tiết và tiêu chí đánh giá: [`docs/kien-truc.md`](docs/kien-truc.md)

## Nhiệm vụ hệ thống

Biến dòng tin nhắn rời rạc trong nhóm Zalo thành nguồn hàng có cấu trúc và nội dung fanpage đều đặn, không phụ thuộc vào việc có ai ngồi copy-paste.

Ba vấn đề cần giải, theo thứ tự giá trị:

1. **Tốc độ** — tin chuyển nhượng sống rất ngắn, ai có data trước thì có khách.
2. **Mất hàng** — nhóm chạy hàng trăm tin/ngày, không ai đọc hết, không tích luỹ thành kho.
3. **Tần suất fanpage** — page BĐS cần nội dung hằng ngày; làm tay thì đứt sau hai tuần.

## Cấu trúc repo

```
src/                      # Toàn bộ code Apps Script (.gs/.js/.html) + appsscript.json
docs/kien-truc.md         # Kiến trúc 6 lớp, hợp đồng dữ liệu, tiêu chí đánh giá
.clasp.json.example       # Mẫu cấu hình clasp — copy thành .clasp.json ở máy bạn
.claspignore              # Chỉ push nội dung trong src/
.github/workflows/        # Đồng bộ hai chiều Git <-> Apps Script
```

`.clasp.json` và `.clasprc.json` **bị gitignore** vì repo này public.

## Cài đặt lần đầu

### 1. Máy cá nhân

```bash
git clone https://github.com/chiennv2311/dang-bai-page-vinsmart.git
```

```bash
cd dang-bai-page-vinsmart && npm install -g @google/clasp@3.4.1 && clasp login
```

```bash
cp .clasp.json.example .clasp.json
```

### 2. Kéo code GAS hiện có về repo

```bash
clasp pull --force && git add -A && git commit -m "feat: nạp code GAS hiện có" && git push
```

### 3. Bật CI đẩy code lên GAS

Vào **Settings → Secrets and variables → Actions → New repository secret**, tạo hai secret:

| Secret | Nội dung |
|---|---|
| `CLASPRC_JSON` | Toàn bộ nội dung file `~/.clasprc.json` (Windows: `%USERPROFILE%\.clasprc.json`) |
| `CLASP_JSON` | Toàn bộ nội dung file `.clasp.json` vừa tạo |
Thêm secret thứ ba để webhook tự chạy code mới sau mỗi lần đẩy:

| Secret | Nội dung |
|---|---|
| `GAS_DEPLOYMENT_ID` | ID bản triển khai **Ứng dụng web** đang dùng (không phải bản "Kiểm thử"/HEAD) |

Lấy ID: trong editor Apps Script bấm **Triển khai → Quản lý bản triển khai**, chọn bản "Ứng dụng web", copy **ID bản triển khai**.
Cũng chính là đoạn dài nằm giữa `/macros/s/` và `/exec` trong địa chỉ webhook.

Vì sao cần: `clasp push` chỉ cập nhật bản nháp trong editor. Webhook `doPost` chạy một phiên bản cố định của bản triển khai,
nên không có bước này code mới vẫn không chạy ở webhook (chỉ trigger và hàm chạy tay trong editor dùng code mới).
Mỗi lần đẩy tạo thêm một phiên bản; Apps Script giới hạn 200 phiên bản mỗi project, gần đầy thì xoá bớt bản cũ.

Lấy nội dung `~/.clasprc.json`:

```bash
cat ~/.clasprc.json
```

## Quy trình làm việc hằng ngày

- **Sửa code ở máy** → commit → push vào `main` → workflow `push-to-gas` tự đẩy lên Apps Script **và cập nhật bản triển khai webhook** (cần secret `GAS_DEPLOYMENT_ID`).
- **Sửa nhanh trong editor GAS** → chạy tay workflow `pull-from-gas` (tab Actions) → nó mở PR mang thay đổi về repo.
- Mỗi sáng thứ Hai `pull-from-gas` tự chạy một lần để phát hiện lệch code âm thầm.

Nguyên tắc: Git là bản gốc. Sửa trong editor GAS chỉ dùng cho việc gấp, và phải kéo về ngay.

## Bảo mật — repo này đang public

Không bao giờ viết trực tiếp vào code:

- Page Access Token của fanpage
- Token Zalo Bot hoặc cookie tài khoản Zalo
- API key Gemini / OpenAI
- ID Spreadsheet chứa dữ liệu khách

Dùng `PropertiesService` thay thế:

```javascript
const token = PropertiesService.getScriptProperties().getProperty('FB_PAGE_TOKEN');
```

Khai báo giá trị tại **Project Settings → Script Properties** trong editor Apps Script. Giá trị nằm ở đó, không nằm trong Git.

Nếu đã từng commit token lên repo public: coi như token đã lộ, phải thu hồi và cấp lại, không chỉ xoá commit.

Nên đổi repo sang **private** (Settings → General → Danger Zone → Change visibility) vì repo chứa logic nghiệp vụ và cấu trúc dữ liệu khách hàng.
