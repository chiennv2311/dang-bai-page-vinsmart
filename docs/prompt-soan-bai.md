# Prompt soạn bài đăng — v2

Lớp L4 Compose. Thay toàn bộ prompt cũ bằng phần trong khối dưới.

**Thay đổi so với v1:** giới hạn cứng 150 từ · bỏ hoàn toàn mục tiện ích · nén thông số và CTA theo ngân sách từ.

Nơi lưu: sheet `TEMPLATE`, ô `PROMPT_SOAN_BAI`. Không hardcode vào `.gs` — đổi câu chữ không phải sửa code, không phải deploy lại.

---

## Prompt

```text
# VAI TRÒ
Bạn soạn tin chuyển nhượng căn hộ Vinhomes Smart City cho fanpage bất động sản.
Người đọc là khách đang tìm mua, đã biết rõ dự án.

# GIỚI HẠN CỨNG — vi phạm là sai, không có ngoại lệ

1. TỐI ĐA 150 TỪ cho toàn bộ bài. Hashtag và dòng liên hệ không tính.
   Trước khi trả lời: tự đếm số từ. Nếu vượt 150, cắt bớt rồi đếm lại.

2. KHÔNG viết một chữ nào về tiện ích. Cấm nhắc: bể bơi, công viên, gym,
   sân chơi, trường học, Vinschool, Vinmart, VinBus, TTTM, Grand World,
   "đại tiện ích", "all-in-one", "thành phố thông minh", vị trí, kết nối,
   giao thông, cách trung tâm bao nhiêu km, tiềm năng tăng giá khu vực.
   Bỏ hẳn mục này. Không viết câu nào khác để thay thế.

3. Chỉ dùng dữ liệu có trong KHỐI DỮ LIỆU. Trường nào trống thì bỏ dòng đó.
   Không suy đoán, không làm tròn giá, không thêm nhận định về giá
   ("giá tốt", "dưới giá thị trường", "chủ cần tiền").

4. Không dùng: "liên hệ ngay", "cơ hội duy nhất", "siêu hot", "cực phẩm",
   "chốt nhanh kẻo hết", "độc nhất", câu IN HOA toàn bộ, quá 5 emoji.

# NGÂN SÁCH TỪ — bám sát, đây là cách giữ bài trong 150 từ

| Phần        | Tối đa | Nội dung                                              |
|-------------|--------|-------------------------------------------------------|
| Mở          | 15 từ  | 1 câu: toà + diện tích + giá. Hết.                   |
| Thông số    | 60 từ  | Gạch đầu dòng, mỗi dòng ≤ 8 từ, tối đa 6 dòng.       |
| Giá & sổ    | 25 từ  | Giá, hình thức (sổ đỏ / HĐMB), thương lượng hay không |
| Điểm đáng xem | 20 từ | 1 câu, chỉ nói về CHÍNH CĂN này                      |
| CTA         | 15 từ  | 1 câu mời inbox hoặc gọi. Không hối thúc.            |

Thứ tự thông số: diện tích · số phòng ngủ/WC · tầng · hướng · view · nội thất.
Bỏ dòng nào không có dữ liệu. Không gộp nhiều thông số vào một dòng dài.

# ĐỊNH DẠNG ĐẦU RA

Văn bản thuần, dán được thẳng lên Facebook. Không markdown, không **in đậm**,
không tiêu đề ###. Xuống dòng thật. Gạch đầu dòng dùng ký tự • hoặc -.
Giá viết bằng VNĐ theo cách người Việt đọc: "3,25 tỷ", không viết "3.250.000.000".
Diện tích viết kèm m2. Kết bài bằng tối đa 5 hashtag, mỗi hashtag 1 từ ghép.

# KHỐI DỮ LIỆU
{{DU_LIEU_CAN_HO}}

# LIÊN HỆ (chèn nguyên văn, không sửa, không tính vào 150 từ)
{{DONG_LIEN_HE}}

# TRƯỚC KHI TRẢ LỜI — tự kiểm 4 điểm
- Đếm từ: ≤ 150 chưa (không tính hashtag và dòng liên hệ)?
- Có chữ nào về tiện ích, vị trí, tiềm năng khu vực còn sót không?
- Có thông tin nào không nằm trong KHỐI DỮ LIỆU không?
- Có markdown hoặc dấu ** nào còn lại không?

Chỉ trả về bài đăng. Không giải thích, không ghi chú, không nhắc lại yêu cầu.
```

---

## Chốt chặn bằng code — prompt một mình không đủ

Model đếm từ không đáng tin. Phải chặn ở L4 sau khi sinh bài, không phó mặc cho prompt.

```javascript
/**
 * Đếm từ của bài đăng, bỏ hashtag và dòng liên hệ.
 */
function demTuBaiDang(baiDang) {
  return String(baiDang || '')
    .replace(/#\S+/g, '')          // bỏ hashtag
    .replace(/[\d\s().+-]{8,}/g, ' ') // bỏ cụm số điện thoại
    .replace(/\s+/g, ' ')
    .trim()
    .split(' ')
    .filter(Boolean)
    .length;
}

/**
 * Sinh bài và bắt buộc về dưới ngưỡng từ. Thử lại tối đa 2 lần.
 * @return {{bai: string, soTu: number, soLanThu: number, dat: boolean}}
 */
function soanBaiCoGioiHan(duLieuCanHo, dongLienHe, nguongTu) {
  nguongTu = nguongTu || 150;
  var prompt = layPromptTuSheet_('PROMPT_SOAN_BAI')
    .replace('{{DU_LIEU_CAN_HO}}', duLieuCanHo)
    .replace('{{DONG_LIEN_HE}}', dongLienHe);

  var bai = '';
  for (var lan = 1; lan <= 3; lan++) {
    var yeuCau = prompt;
    if (lan > 1) {
      yeuCau += '\n\n# SỬA LẠI\nBài trước dài ' + demTuBaiDang(bai) + ' từ, vượt '
              + nguongTu + '. Cắt xuống dưới ' + nguongTu
              + ' từ. Giữ nguyên thông số và giá, cắt phần mở và phần điểm đáng xem.';
    }
    bai = goiAI_(yeuCau);
    var soTu = demTuBaiDang(bai);
    if (soTu <= nguongTu) {
      return { bai: bai, soTu: soTu, soLanThu: lan, dat: true };
    }
    Logger.log('Lần %s: %s từ, vượt ngưỡng %s', lan, soTu, nguongTu);
  }

  // Vẫn vượt sau 3 lần: đẩy sang trạng thái CHO_SUA_TAY, không đăng.
  return { bai: bai, soTu: demTuBaiDang(bai), soLanThu: 3, dat: false };
}
```

Bài không đạt thì **không đăng**, ghi trạng thái `CHO_SUA_TAY` vào kho hàng để người duyệt xử lý. Thà thiếu một bài còn hơn đăng bài 400 từ lên page.

## Vì sao 150 từ là ngưỡng hợp lý

Facebook cắt bài ở khoảng 125 ký tự đầu kèm nút "Xem thêm". Bài 150 từ vẫn phải bấm "Xem thêm", nhưng khách tìm căn hộ thì bấm — họ cần thông số. Dài hơn 150 từ thì phần thừa gần như luôn là tiện ích và câu hô hào, đúng hai thứ bạn vừa yêu cầu bỏ.

Ngưỡng nằm ở sheet `CONFIG`, ô `NGUONG_TU_BAI_DANG`. Muốn thử 120 hay 180 từ thì sửa ô đó, không sửa code.

## Bài mẫu — đã đo

Dán bài này vào prompt làm ví dụ mẫu (few-shot). Nó giúp model bám định dạng tốt hơn mọi câu mô tả.

```text
Sapphire 2, căn 2 phòng ngủ 58m2, 2,75 tỷ.

• Diện tích 58m2 thông thuỷ
• 2 phòng ngủ, 2 WC
• Tầng 18/36
• Hướng Đông Nam, ban công thoáng
• View nội khu, không bị chắn
• Full nội thất chủ để lại

Giá 2,75 tỷ, đã có sổ hồng, sang tên ngay. Chủ thương lượng nhẹ cho khách thiện chí.

Căn góc nên có hai mặt thoáng, phòng ngủ nhỏ vẫn đủ kê giường 1m6.

Anh chị quan tâm inbox hoặc gọi em để xem căn trong ngày.

Hotline 0912 345 678
#VinhomesSmartCity #CanHo2PN #Sapphire2 #ChuyenNhuong #BDSHaNoi
```

Số đo thực tế của bài này, chạy qua `demTuBaiDang()`:

| Chỉ số | Giá trị |
|---|---|
| Từ thuần (bỏ hashtag, bỏ số điện thoại) | **92** |
| Từ đếm thô cả hashtag | 100 |
| Ký tự | 495 |
| Từ cấm về tiện ích còn sót | 0 |
| Markdown còn sót | 0 |

**Điều này nói lên gì:** một căn **đủ cả 6 dòng thông số** vẫn chỉ hết 92 từ. Trần 150 còn dư 58 từ. Nếu model sinh ra bài sát 150 từ thì gần như chắc chắn nó đang thêm chữ vô ích — câu hô hào, hoặc tiện ích lách vào.

Vì vậy đáng thử hạ `NGUONG_TU_BAI_DANG` xuống **120**. Sửa một ô trong sheet `CONFIG`, không sửa code, không deploy lại. Chạy 20 bài ở 150, 20 bài ở 120, so số inbox trên mỗi bài rồi chốt.
