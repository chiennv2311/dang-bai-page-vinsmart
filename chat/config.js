// Cấu hình trang chat.maihome.net. Không chứa token: token page nằm ở Script Properties của bot.
window.CHAT_CONFIG = {
  // Link ứng dụng web của project Apps Script "Bot đăng bài fanpage BĐS of Mai" (kết thúc bằng /exec)
  API_URL: "https://script.google.com/macros/s/AKfycbw0UFxdSuGOHxdxIk_A8PTmZjbtkIdty4QG48fwNXgOytXN5WhTOK8QVAMs_qKFoNFI/exec",
  // App ID của app Meta dùng cho Facebook Login. Để trống thì lấy từ Script Property CHAT_FB_APP_ID / FB_APP_ID.
  FB_APP_ID: "1260086035911036", // app FAPC (đã có pages_messaging), anh Chiến chốt 27/12/2026
  // App FAPC là loại Business: dán Configuration ID của Facebook Login for Business (quyền pages_show_list)
  FB_LOGIN_CONFIG_ID: ""
};
