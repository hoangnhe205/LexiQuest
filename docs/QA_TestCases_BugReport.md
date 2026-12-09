# Tài liệu Kiểm thử Phần mềm (QA) — Dự án LexiQuest

## 1. Bảng Kịch Bản Kiểm Thử (Test Cases)

| Mã TC | Phân hệ | Tên kịch bản kiểm thử | Điều kiện tiên quyết | Các bước thực hiện | Kết quả mong đợi | Trạng thái |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **TC-01** | Chiến đấu (Combat) | Tung đòn Trọng Kích bằng câu tiếng Anh hợp lệ | Đang trong trận đấu, chọn "Đòn Trọng Kích" (kỹ năng Viết) | 1. Nhập câu tiếng Anh chứa đủ từ khóa mục tiêu.<br>2. Bấm nút "Tung Trọng Kích (AI chấm)". | Hệ thống trả về điểm (0–100), phân loại HIT/CRITICAL, trừ HP quái vật đúng công thức và tích +34% thanh Nộ. | **PASS** |
| **TC-02** | Kiểm thử Biên (Edge Case) | Gửi câu viết quá ngắn (< 3 ký tự) hoặc toàn khoảng trắng | Đang ở màn hình nhập câu Trọng Kích | 1. Nhập `"  "` hoặc `"hi"`.<br>2. Kiểm tra trạng thái nút gửi / gọi trực tiếp API. | Nút gửi bị vô hiệu hóa ở UI; nếu gọi trực tiếp API thì server trả về mã `400` kèm thông báo lỗi rõ ràng. | **PASS** |
| **TC-03** | Phòng thủ (Timer) | Hết thời gian đếm ngược khi Parry / Né đòn | Kẻ địch vào lượt tấn công (Parry 15s hoặc Né 10s) | 1. Không chọn đáp án nào.<br>2. Chờ đồng hồ đếm ngược về `0.0s`. | Tự động xử lý thua lượt đỡ đòn, trừ HP nhân vật theo công thức giảm giáp, hiển thị đáp án đúng và chuyển lượt bình thường. | **PASS** |
| **TC-04** | Tra từ trong trận | Click-to-Translate & Lưu từ vào Sổ từ SRS | Đang ở câu hỏi Đọc hiểu có đoạn văn tiếng Anh | 1. Bấm vào 1 từ bất kỳ trong đoạn văn.<br>2. Xem popup nghĩa + IPA.<br>3. Bấm "Lưu vào Sổ từ". | Hiện đúng nghĩa tiếng Việt + phiên âm; từ được lưu vào `hero.lexicon` và không trừ thêm lượt miễn phí nếu bấm lại chính từ đó. | **PASS** |
| **TC-05** | Bang hội & CSDL | Tạo/Tham gia Bang hội và cộng XP tuần | Đã đăng nhập / đồng bộ Supabase | 1. Tạo Bang hội mới, sao chép mã mời.<br>2. Dùng tài khoản khác nhập mã tham gia.<br>3. Hoàn thành 1 trận thắng. | Mã Bang hội duy nhất; thành viên mới xuất hiện trong danh sách; XP tuần của Bang hội tăng đúng bằng `rewardXp` của trận. | **PASS** |
| **TC-06** | Dự phòng Lỗi (Fallback) | API Gemini gặp lỗi chặn vùng IP / quá tải | Server Render đổi sang dải IP không hỗ trợ Gemini Free Tier | 1. Gửi yêu cầu chấm bài viết hoặc tra từ trong trận. | Hệ thống không treo màn hình đỏ; tự động kích hoạt bộ chấm từ khóa cục bộ / Free Dictionary API để người chơi tiếp tục trận đấu. | **PASS** |

---

## 2. Báo Cáo Lỗi Thực Tế (Bug Report Log)

### BUG-001: Lỗi `400 FAILED_PRECONDITION` khi gọi Gemini API trên môi trường Render Production
* **Mức độ nghiêm trọng (Severity):** High (Chặn luồng hoàn thành đòn Trọng Kích kỹ năng Viết)
* **Môi trường phát hiện:** Web Production trên Render (`https://lexiquest-1.onrender.com/`) — Trình duyệt Cốc Cốc / Chrome trên Windows 10.
* **Các bước tái hiện (Steps to Reproduce):**
  1. Truy cập ứng dụng sau khi container Render vừa khởi động lại từ trạng thái ngủ (cold start).
  2. Vào một ải bất kỳ → Chọn **Đòn Trọng Kích** (câu hỏi Viết câu AI chấm).
  3. Nhập câu tiếng Anh `"I'm ready to practice and do more challenge"` và bấm **Tung Trọng Kích (AI chấm)**.
* **Kết quả thực tế (Actual Result):** Giao diện báo lỗi đỏ: `Không thể chấm câu qua Gemini AI: {"error":{"code":400,"message":"User location is not supported for the API use.","status":"FAILED_PRECONDITION"}}` và người chơi bị kẹt tại lượt đánh.
* **Nguyên nhân gốc rễ (Root Cause):** Container miễn phí của Render cấp phát ngẫu nhiên dải IP đầu ra nằm trong khu vực bị Google Gemini API giới hạn truy cập.
* **Hướng khắc phục & Kết quả kiểm tra lại (Fix & Verification):**
  * Bổ sung khối xử lý dự phòng (Graceful Fallback) trong `server.ts` tại route `POST /api/combat/evaluate-writing` và `POST /api/ai/define-word`.
  * **Verify Fix:** Đã giả lập lại lỗi `User location is not supported` qua Postman và trên giao diện chiến đấu; hệ thống tự động chuyển sang bộ chấm điểm khớp từ khóa & cấu trúc câu, trả về JSON hợp lệ (`200 OK`) và cho phép hoàn tất trận đấu mượt mà.