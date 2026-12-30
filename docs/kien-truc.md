# Kiến trúc hệ thống

## Framework: ETL + Content Pipeline 6 lớp

Mỗi lớp tách rời, thay được từng mảnh mà không đập cả hệ thống.

| Lớp | Chức năng | Tiêu chí "chạy đúng" |
|---|---|---|
| L1 Ingest | Hút tin từ nhóm Zalo | % tin trong nhóm bắt được |
| L2 Store | Lưu thô, chống trùng | 0 tin mất, 0 tin đăng 2 lần |
| L3 Extract | Bóc trường (toà, DT, PN, giá, hướng...) | % trường bóc đúng |
| L4 Compose | Soạn bài theo template + AI | % bài duyệt được mà không phải sửa |
| L5 Publish | Đăng fanpage + xếp lịch | số bài/ngày, đúng giờ vàng |
| L6 Measure | Reach / tương tác / inbox theo từng bài | inbox/bài, CPL |

**Tiêu chí đánh giá cả hệ:** số tin hàng thu được/ngày · số bài đăng/ngày · số inbox/bài · **thời gian người thật phải bỏ ra mỗi ngày (mục tiêu < 10 phút)**.

## Giới hạn kỹ thuật đã xác minh

### Zalo không cho nghe toàn bộ nhóm

**Zalo Bot API (chính thống, có token + webhook):** tính năng nhóm còn ở Beta, và bot **chỉ nhận tin nhắn có @mention bot hoặc reply bot**. Không có cơ chế nghe thụ động toàn bộ nhóm. Payload phân biệt qua `message.chat.chat_type` (`PRIVATE` / `GROUP`), ID nhóm ở `message.chat.id`. Long polling (`getUpdates`) và webhook loại trừ nhau — đăng ký webhook thì `getUpdates` ngừng hoạt động.

**zca-js / zalo-api (không chính thống):** giả lập Zalo Web bằng cookie tài khoản cá nhân, nghe được mọi tin nhóm, phân biệt qua `ThreadType`. Chính tác giả cảnh báo **có thể bị khoá/ban tài khoản**.

### Apps Script không giữ kết nối thường trực

GAS chạy theo request (`doPost`) hoặc theo trigger định kỳ, không giữ được websocket. Vì vậy:

> **Apps Script là bộ não (L2→L6), không thể là cái tai (L1).**

Mọi phương án nghe liên tục đều cần cầu nối ngoài GAS: VPS, Cloud Run, hoặc một máy Android cắm sạc.

### Facebook thì thuận

Graph API hiện tại **v27.0** (04/11/2026). Đăng text/link qua `POST /{page-id}/feed`, ảnh qua `POST /{page-id}/photos` (tối đa 10MB/ảnh). Hẹn giờ bằng `published=false` + `scheduled_publish_time`. Cần Page Access Token với `pages_manage_posts` + `pages_read_engagement` + `pages_show_list`. `UrlFetchApp` gọi được thẳng.

Graph API **chỉ** đăng được lên Page — không đăng lên profile cá nhân, và đăng vào Group thực tế đã đóng với app mới.

## Hợp đồng dữ liệu L1 → L2

Đây là ranh giới quan trọng nhất của hệ thống. Đổi cách hút tin (bot → điện thoại → VPS) **không được** ảnh hưởng tới L2-L6. Mọi nguồn L1 đẩy về một webhook duy nhất với đúng payload này:

```json
{
  "source": "zca|macrodroid|zalobot|manual",
  "group_id": "...",
  "group_name": "Chuyển nhượng VH Smart City",
  "sender_id": "...",
  "sender_name": "...",
  "message_id": "...",
  "sent_at": "2026-12-07T09:15:00+07:00",
  "text": "nội dung thô, giữ nguyên",
  "attachments": ["https://..."]
}
```

### Bổ sung: cầu nối gửi mọi tin, cổng nguồn ở L2 quyết định

Cầu nối **không lọc** nhóm/người nữa. Payload thực tế (`doPost`) thêm hai trường để Apps Script nhận diện nguồn:

| Trường | Ý nghĩa |
|---|---|
| `sourceKey` | Nhóm / Cộng đồng: ID luồng chat. Tin nhắn riêng: `DM:<ID người gửi>` |
| `sourceName` | Tên nhóm hoặc tên người gửi (nếu lấy được), chỉ để người duyệt dễ nhận ra |

Cầu nối cũ chỉ gửi `groupId`; `groupId = "DIRECT_MESSAGE"` vẫn được quy thành `DM:<senderId>`.

Cổng nguồn (`src/20_SourceGate.js`) đọc sheet `NGUON` (Source_ID, Tên, Loại BAN/THUE, Bật):

- Nguồn đã bật: xử lý như cũ; cột Loại quyết định lên page bán hay page thuê.
- Nguồn lạ: tự thêm một dòng chờ duyệt (Bật = FALSE). **Không lưu nội dung, không tải ảnh**, trả `{"status":"ignored"}` ngay.
- Nguồn đang tắt: trả `ignored` ngay.
- Tin nhắn riêng duyệt **từng người**, không có "bật hết tin nhắn riêng".
- Chưa có sheet `NGUON` (chưa chạy `khoiTaoNguon()`): cổng không chặn gì, giữ hành vi cũ.

Thêm một nhóm mới: đợi nhóm có người nhắn, mở `NGUON`, chọn Loại, tích Bật. Không sửa code, không SSH vào VM.

`message_id` là khoá chống trùng. Không có `message_id` thì L2 tự sinh hash từ `group_id + sender_id + text`.

## Tin không đăng: quỹ căn / bảng hàng (L3)

Tin thông báo quỹ căn, bảng hàng (chữ ngắn kèm ảnh chụp bảng) không phải tin rao một căn, nên bỏ qua cả cụm chữ và ảnh, không gọi AI, không đăng.

- Lớp 1, cứng, không tốn lượt AI: `isStockTableMessage_()`. Có từ khoá trong `SKIP_KEYWORDS` (CONFIG, cách nhau dấu phẩy, `NONE` = tắt) và **không** có giá cụ thể (vd "3,2 tỷ", "10tr"). Tin rao thật có nhắc "quỹ căn" kèm giá vẫn đi tiếp.
- Lớp 2, mềm: prompt soạn bài dặn AI trả `SKIP_NOT_BDS` với bảng hàng không nêu một căn cụ thể.
- Thêm từ khoá mới = sửa CONFIG, không sửa code.
- AI loại một tin có đủ giá và loại căn (`looksLikeListing_()`): bắt AI soạn lại, cả tin bán và tin thuê. Tin của người cần mua (`isBuyerRequest_()`) thì không ép. Vẫn bị loại thì gửi email "Cần xem".
- Tin có câu mời môi giới ("ai có khách nhắn em", "ace có khách thì gọi em"...) kèm loại căn hoặc giá là tin rao bán / cho thuê (`isBrokerOffer_()`): bắt AI soạn ngay từ lần đầu, bỏ câu mời và SĐT gốc, thay hotline. Không áp dụng cho bảng nhiều căn (hơn 4 mức giá) và tin đi tìm ("em có khách tìm 2N, ai có căn ib em"). Thêm cụm từ khác: khoá CONFIG `BROKER_OFFER_KEYWORDS`.
- Tin bán căn **ngoài Smart City** (vd Thăng Long Victory) vẫn đăng lên các page BAN: chỉ dùng thông tin trong tin gốc, không lấy tab Kiến thức, hashtag ở khoá CONFIG `SALE_OTHER_HASHTAGS`. Tin không kèm ảnh thì đăng chữ, không ghép ảnh mẫu Smart City.
- Mọi tin không kèm ảnh (bán hay thuê) đều đăng bài chỉ có chữ, không lấy ảnh từ kho ảnh mẫu (từ 27/12/2026).
- Dòng giá (💰) luôn nằm ngay dưới tiêu đề, trước phần vị trí: prompt đặt sẵn và code `movePriceUnderTitle_()` chỉnh lại sau khi AI soạn (từ 27/12/2026).
- Cuối bài luôn thêm 1 hashtag loại căn + dự án, viết liền không dấu (vd `#2pnvinhomessmartcity`, `#1pnlumihanoi`, `#1pn1vinhomessmartcity` cho 1PN+1, `#studio...`), do code thêm sau khi AI soạn (`src/40_Hashtag.js`). Không xác định được loại căn hoặc dự án thì không thêm. Bí danh dự án: khoá CONFIG `PROJECT_ALIASES`.

## Đăng nhiều page (L5)

Page đích và token quản lý ở sheet `PAGE` (`src/50_PageSheet.js`), mỗi dòng 1 page. Sheet tự tạo ở lượt chạy đầu.

- Một tin đăng lên mọi page đang **Bật** có cùng Loại tin (BAN / THUE); cột "Chỉ nhận từ nhóm" để trống = nhận mọi nhóm.
- Thêm page = thêm dòng. Ngừng đăng = bỏ tích Bật hoặc xoá dòng. Không sửa code.
- Token: dán vào cột Token của dòng bất kỳ, trong khoảng 1 phút script tự xử lý. User token thì lấy token cho mọi page trong sheet; token page thì lưu cho dòng đó. Token chuyển vào Script Properties (`TOKEN_PAGE_<id>`), ô chỉ còn 4 ký tự cuối.
- Page chưa có token thì bỏ qua, ghi vào Note, không làm lỗi các page khác. Không còn page nào nhận tin thì báo lỗi qua email.
- Email chỉ gửi khi có lỗi (đăng lỗi sau 3 lần thử, tin rao bị AI loại). Đăng thành công không gửi email vì mỗi bài 1 email làm cạn hạn mức gửi mail chung của tài khoản (các script báo cáo khác cùng dùng). Kết quả đăng xem ở sheet `BAO_CAO` (theo từng page: hôm nay, tháng này, thất bại), chi tiết ở `NHAT_KY_DANG` (`src/60_Measure.js`).
- Page ID là ID của Graph API, **không phải** số trong link `profile.php?id=615...`. Không biết thì để trống, gõ đúng tên page, script tự điền khi dán user token.
- `SALE_EXTRA_PAGE_IDS`, `RENTAL_EXTRA_PAGE_IDS`, `RENTAL_EXTRA_GROUP_IDS` trong code chỉ dùng để tạo sheet lần đầu.
- Dự án mặc định của nhóm thuê khi soạn bài: `RENTAL_GROUP_PROJECTS` (`<ID nhóm>=<tên dự án>`), không khai báo = Lumi Hà Nội.
- Mỗi page đăng độc lập: page này lỗi không chặn page kia. Page nào đã đăng được ghi vào cột Note dạng `[PAGE_OK:<id>=<postId>]`, nên tự thử lại hoặc tích lại Approve chỉ đăng page còn thiếu, không đăng trùng.
- Các lần gọi Facebook chạy lần lượt trong cùng một lượt, không phải song song thật.

## Nguyên tắc tái sử dụng

Tách cấu hình khỏi code. Mọi thứ thay đổi theo dự án nằm ở sheet, không nằm trong `.gs`:

- Sheet `CONFIG` — tên phân khu, từ khoá lọc, giờ đăng, Page ID, ngưỡng giá hợp lý
- Sheet `TEMPLATE` — khung bài đăng, hashtag, câu CTA

Đổi từ Smart City sang Ocean Park hay Gamuda = sửa 2 sheet, không sửa code.

## Quyết định còn mở

1. **Chọn L1** — VPS + zca-js tài khoản phụ / máy Android + MacroDroid / bán tự động forward vào bot.
2. **Cổng duyệt ở L5** — duyệt 1 tick rồi tự đăng / tự đăng hoàn toàn / chỉ soạn không đăng.
3. **Số liên hệ trên bài** — thay bằng hotline của mình / giữ số môi giới gốc. Lưu ý: đăng công khai số điện thoại người khác khi chưa có đồng ý là rủi ro về dữ liệu cá nhân.

## Nguồn tham chiếu

- [Zalo Bot API — giới hạn tin nhóm (ghi nhận 01/12/2026)](https://github.com/ductrong-grb/zalo-group-bot-nodejs)
- [Hướng dẫn tạo bot Zalo — Tino](https://tino.vn/blog/tao-bot-zalo-ca-nhan/)
- [zca-js trên npm](https://npmjs.com/package/zca-js)
- [Facebook Graph API — đăng bài lên Page](https://www.postzen.dev/blog/facebook-graph-api-post-to-page)
- [Meta Graph API — phiên bản, giới hạn](https://data365.co/blog/meta-graph-api)
- [google/clasp](https://github.com/google/clasp)

## Trang chat inbox (chat.maihome.net)

Nhiệm vụ: một chỗ xem và trả lời inbox mọi page trong sheet `PAGE`, không phải mở từng page trên Facebook.

| Phần | Nằm ở đâu |
|---|---|
| Giao diện tĩnh | `chat/` → GitHub Pages (workflow `chat-pages`), tên miền `chat.maihome.net` (CNAME tới `chiennv2311.github.io`) |
| API | `src/70_ChatApi.js`, đi qua `doPost` của chính project này với `{ chat: 1, action }` |
| Token page | Dùng chung Script Properties của bot (sheet `PAGE`), không bao giờ trả ra trình duyệt |
| Tin nhắn mẫu | Sheet `TIN_MAU` (tự tạo), dùng chung; `{ten}` = tên khách |

- **Xác thực**: trình duyệt không đọc được phiên facebook.com, nên "đã đăng nhập page trên trình duyệt này" = người dùng đăng nhập
  Facebook Login trên trang (quyền `pages_show_list`); API gọi `me/accounts` bằng user token đó và chỉ cho dùng page họ
  quản lý (có task MESSAGING hoặc MANAGE). Page khác hiện nút Đăng nhập. Kết quả kiểm quyền cache 10 phút.
- **Quyền token page**: đọc inbox cần thêm `pages_messaging` + `pages_manage_metadata`. Tạo lại user token có các quyền này
  rồi dán vào sheet `PAGE` như cũ; luồng đăng bài không đổi.
- **App Meta**: Script Property `CHAT_FB_APP_ID` (hoặc `FB_APP_ID`). App ở chế độ Development thì chỉ người có vai trò
  trong app (Admin/Developer/Tester) đăng nhập được.
- **Mật khẩu page (không cần Facebook Login)**: gõ mật khẩu (từ 6 ký tự) vào cột H "Mật khẩu chat" của sheet `PAGE`;
  lần mở trang kế tiếp script băm cất vào Script Property `CHAT_PIN_<id>`, ô chỉ còn "ĐÃ ĐẶT"; gõ `XOA` để bỏ. Trình duyệt nhớ
  mật khẩu đã nhập. Sai 10 lần/giờ thì page đó tạm khoá 1 giờ. Nút Đăng nhập Facebook chỉ hiện khi `chat/config.js`
  có `FB_LOGIN_CONFIG_ID` (app loại Business dùng Facebook Login for Business).
- **Page chỉ dùng cho chat** (vd page mới nhận về): thêm dòng vào sheet `PAGE`, để **Bật = FALSE** để bot không đăng bài lên
  page đó; cột I "Chat từ ngày" (dd/MM/yyyy) ẩn hội thoại cũ hơn ngày đó trên trang chat.
- **Số in đậm cạnh page** = số khách mà tin cuối cùng là của khách (page chưa trả lời).
- **Giới hạn 24 giờ** của Messenger: quá 24 giờ từ tin cuối của khách thì Facebook chặn tin thường, kể cả tin mẫu; trang báo rõ.
- **Hạn mức**: danh sách hội thoại cache 30 giây/page (dùng chung mọi người), tin nhắn 8 giây; trang chỉ tự tải khi tab đang mở.
- Bấm tin mẫu: gửi sau 2 giây, kịp bấm Hủy. Chuột phải vào tin mẫu: đưa vào ô soạn để sửa trước.
- Xem giao diện không cần Facebook: mở trang với `?demo=1`.

## Sửa bài đã đăng (29/12/2026)
- Sheet Queue: viết nội dung đúng vào cột I, giữ cột K, bỏ tích J, đổi Status thành SUA_BAI. Lượt chạy kế tiếp bot sửa mọi bài trong cột K (src/45_EditPost.js), xong đổi về POSTED; lỗi thì LOI_SUA_BAI.
- Gỡ bài đã đăng: bỏ tích J, đổi Status thành GO_BAI. Bot xóa mọi bài ở cột K khỏi page, xong đổi DA_GO; lỗi thì LOI_GO_BAI.
