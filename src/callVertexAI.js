/**
 * Gọi API Gemini qua endpoint của Vertex AI một cách an toàn.
 * Đây là hàm dùng chung cho tất cả các yêu cầu tạo văn bản.
 * @param {string} prompt - Nội dung câu lệnh gửi cho Gemini.
 * @param {string} model - Tên model muốn sử dụng (ví dụ: "gemini-2.5-flash-lite").
 * @returns {string} - Văn bản do Gemini tạo ra. Lỗi thì ném ngoại lệ.
 */
function callVertexAIGemini_(prompt, model, nhiemVu) {
  // Project trả tiền AI: Script Property VERTEX_PROJECT, mặc định project BĐS hiện tại.
  const PROJECT_ID = PropertiesService.getScriptProperties().getProperty("VERTEX_PROJECT") || "gen-lang-client-0438581918";
  const LOCATION = "us-central1";

  const urlFor = m => `https://${LOCATION}-aiplatform.googleapis.com/v1/projects/${PROJECT_ID}/locations/${LOCATION}/publishers/google/models/${m}:generateContent`;
  let url = urlFor(model);
  // Model dự phòng khi model chính bị gỡ hoặc không có ở vùng này (HTTP 404). Lỗi 404 không tính tiền.
  const fallbackModel = (typeof CONFIG !== "undefined" && CONFIG.VERTEX_FALLBACK_MODEL) || "";

  const body = {
    // Nhãn tách chi phí theo nhiệm vụ trong báo cáo billing (27/12/2026)
    labels: { nhiem_vu: nhiemVu || "bds-soan-tin" },
    contents: [{
      "role": "user",
      "parts": [{ "text": prompt }]
    }],
    // Soạn tin BĐS không cần "suy nghĩ": tắt để không bị tính tiền token suy nghĩ (27/12/2026, theo lời anh Chiến)
    generationConfig: { thinkingConfig: { thinkingBudget: 0 } }
  };

  const options = {
    method: "post",
    contentType: "application/json",
    headers: {
      "Authorization": "Bearer " + ScriptApp.getOAuthToken()
    },
    payload: JSON.stringify(body),
    muteHttpExceptions: true // Bắt lỗi thủ công để có log chi tiết
  };

  // Lỗi thì thử lại 1 lần rồi NÉM LỖI. Không trả câu báo lỗi dạng văn bản: câu đó sẽ bị đăng lên page như bài viết.
  let lastError = "";
  for (let attempt = 1; attempt <= 2; attempt++) {
    if (attempt > 1) Utilities.sleep(3000);
    try {
      let response = UrlFetchApp.fetch(url, options);
      if (response.getResponseCode() === 404 && fallbackModel && model !== fallbackModel) {
        Logger.log(`⚠️ Model ${model} không dùng được (404), chuyển sang ${fallbackModel}`);
        model = fallbackModel;
        url = urlFor(model);
        response = UrlFetchApp.fetch(url, options);
      }
      if (response.getResponseCode() === 400 && body.labels && /label/i.test(response.getContentText())) {
        delete body.labels;                       // Vertex không nhận nhãn → gửi lại không nhãn
        options.payload = JSON.stringify(body);
        response = UrlFetchApp.fetch(url, options);
      }
      if (response.getResponseCode() === 400 && body.generationConfig && /thinking/i.test(response.getContentText())) {
        delete body.generationConfig;             // model không cho tắt suy nghĩ → gửi lại như cũ
        options.payload = JSON.stringify(body);
        response = UrlFetchApp.fetch(url, options);
      }
      const code = response.getResponseCode();
      const text = response.getContentText();
      if (code === 200) {
        // Ghép mọi phần trả về; bài dừng giữa chừng (MAX_TOKENS, SAFETY...) thì coi là lỗi, không đăng bài cụt (29/12/2026)
        const cand = JSON.parse(text).candidates?.[0];
        const out = (cand?.content?.parts || []).map(p => p.text || "").join("").trim();
        const finish = cand?.finishReason || "";
        if (out && (!finish || finish === "STOP")) return out;
        lastError = out ? `Gemini dừng giữa chừng (${finish}), bài bị cụt` : "Gemini không trả về nội dung";
      } else {
        lastError = `HTTP ${code}: ${text.slice(0, 200)}`;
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
  const MODEL_TO_TEST = CONFIG.VERTEX_MODEL;
  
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