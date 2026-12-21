# Hướng dẫn cho Claude khi làm việc trong repo này

## Bối cảnh

Repo chứa code Google Apps Script cho hệ thống: lắng nghe nhóm Zalo → lấy tin
chuyển nhượng căn hộ Vinhomes Smart City → soạn bài → đăng lên fanpage BĐS.

Đọc [`docs/kien-truc.md`](docs/kien-truc.md) **trước khi** đề xuất thay đổi kiến trúc.
File đó đã ghi các giới hạn kỹ thuật đã xác minh — đừng đề xuất lại phương án
đã bị loại ở đó mà không có bằng chứng mới.

## Quy ước code

- Toàn bộ code Apps Script nằm trong `src/`. Không đặt file `.gs` ở thư mục gốc.
- Đặt tên file có tiền tố số theo lớp kiến trúc: `10_Ingest.gs`, `20_Store.gs`,
  `30_Extract.gs`, `40_Compose.gs`, `50_Publish.gs`, `60_Measure.gs`,
  `00_Config.gs`, `90_Utils.gs`. Apps Script không có `import`, thứ tự tên file
  giúp người đọc định vị nhanh.
- Comment và log bằng tiếng Việt. Tên hàm, biến bằng tiếng Anh.
- Đơn vị tiền luôn là **VNĐ**.

## Tuyệt đối không

- Không hardcode token, API key, cookie, Spreadsheet ID vào code.
  Dùng `PropertiesService.getScriptProperties()`. **Repo này đang public.**
- Không commit `.clasp.json` hoặc `.clasprc.json`.
- Không đặt tham số nghiệp vụ (tên phân khu, từ khoá lọc, giờ đăng, template bài)
  vào code — chúng thuộc sheet `CONFIG` và `TEMPLATE`.

## Khi thêm tính năng

Trả lời được ba câu trước khi viết code:

1. Nó thuộc lớp nào trong 6 lớp L1-L6?
2. Việc này tự động hoá tối đa được tới đâu, chỗ nào buộc phải có người?
3. Nếu lặp lại ở dự án khác (Ocean Park, Gamuda), có phải sửa code hay chỉ sửa sheet?

## Triển khai

Git là bản gốc. Push vào `main` → workflow `push-to-gas` tự đẩy lên Apps Script và cập nhật bản triển khai webhook
(secret `GAS_DEPLOYMENT_ID`). Workflow xanh nhưng có cảnh báo thiếu secret nghĩa là webhook vẫn chạy code cũ.
Không hướng dẫn người dùng copy-paste code vào editor GAS như quy trình thường xuyên.
