/**
 * Gọi API Gemini qua endpoint của Vertex AI một cách an toàn.
 * Đây là hàm dùng chung cho tất cả các yêu cầu tạo văn bản.
 * @param {string} prompt - Nội dung câu lệnh gửi cho Gemini.
 * @param {string} model - Tên model muốn sử dụng (ví dụ: "gemini-2.5-flash-lite").
 * @returns {string} - Văn bản do Gemini tạo ra. Lỗi thì ném ngoại lệ.
 */
function callVertexAIGemini_(prompt, model) {
  const PROJECT_ID = "gen-lang-client-0438581918";
  const LOCATION = "us-central1";

  const url = `https://${LOCATION}-aiplatform.googleapis.com/v1/projects/${PROJECT_ID}/locations/${LOCATION}/publishers/google/models/${model}:generateContent`;

  const payload = JSON.stringify({
    contents: [{
      "role": "user",
      "parts": [{ "text": prompt }]
    }]
  });

  const options = {
    method: "post",
    contentType: "application/json",
    headers: {
      "Authorization": "Bearer " + ScriptApp.getOAuthToken()
    },
    payload: payload,
    muteHttpExceptions: true // Bắt lỗi thủ công để có log chi tiết
  };

  // Lỗi thì thử lại 1 lần rồi NÉM LỖI. Không trả câu báo lỗi dạng văn bản: câu đó sẽ bị đăng lên page như bài viết.
  let lastError = "";
  for (let attempt = 1; attempt <= 2; attempt++) {
    if (attempt > 1) Utilities.sleep(3000);
    try {
      const response = UrlFetchApp.fetch(url, options);
      const code = response.getResponseCode();
      const body = response.getContentText();
      if (code === 200) {
        const text = JSON.parse(body).candidates?.[0]?.content?.parts?.[0]?.text?.trim();
        if (text) return text;
        lastError = "Gemini không trả về nội dung";
      } else {
        lastError = `HTTP ${code}: ${body.slice(0, 200)}`;
      }
    } catch (e) {
      lastError = e.message;
    }
    Logger.log(`❌ Lỗi Vertex AI (${model}), lần ${attempt}: ${lastError}`);
  }
  throw new Error(lastError);
}


/**
 * Hàm dùng để test nhanh các model khác nhau thông qua hàm callVertexAIGemini_ sẵn có.
 */
function testMyGeminiModel() {
  const MODEL_TO_TEST = "gemini-2.5-flash"; 
  
  // Prompt test ngắn gọn
  const testPrompt = "Xin chào! Bạn có thể giúp mình dự báo thời tiết Hà Nội tối nay được không?";

  Logger.log(`🚀 [START TEST] Đang gửi yêu cầu tới model: "${MODEL_TO_TEST}"...`);
  Logger.log(`📝 Câu lệnh (Prompt): "${testPrompt}"`);
  Logger.log("--------------------------------------------------");

  // Gọi trực tiếp hàm sẵn có của dự án
  const result = callVertexAIGemini_(testPrompt, MODEL_TO_TEST);

  Logger.log("--------------------------------------------------");
  Logger.log(`📌 KẾT QUẢ TRẢ VỀ:`);
  Logger.log(result);
  Logger.log("🏁 [END TEST]");
}