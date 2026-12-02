# LexiQuest — Gamified English Learning RPG

**Live Demo:** [https://lexiquest-lwfr.onrender.com](https://lexiquest-lwfr.onrender.com)  
*(Lưu ý: Server chạy gói Render Free nên nếu không có truy cập trong 15 phút sẽ tự tạm ngủ; lần mở lại đầu tiên cần chờ khoảng 30–50 giây để khởi động.)*

**LexiQuest** là web game nhập vai (RPG) kết hợp luyện 4 kỹ năng Tiếng Anh (**Nghe – Nói – Đọc – Viết**), hệ thống ôn tập ngắt quãng (**SRS SM-2**) và đồng bộ tiến độ đám mây qua **Supabase**.

## Tính năng chính

- **Chiến đấu theo lượt & 4 cơ chế hành động:**
  - **Đòn Thường / Trọng Kích:** Trả lời câu hỏi Đọc hiểu, Nghe hiểu hoặc đặt câu Viết tiếng Anh được AI chấm điểm ngữ pháp & từ vựng theo thời gian thực.
  - **Đỡ đòn (Parry) & Né đòn (Dodge):** Phản xạ giải nhanh trong thời gian giới hạn khi quái tung chiêu.
  - **Tuyệt Kỹ Nói (Speaking Skill):** Luyện phát âm trực tiếp qua micro trình duyệt để tung đòn sát thương lớn.
- **Chiến dịch 3 Chương — 108 Ải:** Lộ trình tăng dần từ **A1 đến B2** kèm cơ chế Boss đa giai đoạn.
- **Sổ Từ Vựng & Flashcard SRS (SM-2):** Tự động lưu từ vựng gặp trong trận, tính lịch ôn tập ngắt quãng và săn **Quái Bóng Tối** để thanh tẩy các từ từng trả lời sai.
- **Nhiệm Vụ Ngày & Chuỗi Lửa (Streak):** Tự động làm mới mỗi ngày để nhận Vàng, Mảnh Cổ Ngữ và Cuộn Gợi Ý.
- **Tháp Vô Tận & Bảng Xếp Hạng:** Leo tầng vô hạn với độ khó tăng tiến, ghi danh Top 15 lên Supabase.
- **Đồng bộ Cloud (Supabase):** Lưu và khôi phục toàn bộ file save giữa nhiều thiết bị bằng mã đồng bộ cá nhân.

## Công nghệ sử dụng

- **Frontend:** React, TypeScript, Vite, Tailwind CSS, Lucide Icons
- **Backend:** Node.js, Express (`tsx server.ts`), Google Gemini API (chấm điểm Viết & phát âm TTS)
- **Database / Cloud:** Supabase (`hero_saves`, `tower_leaderboard`)
- **Deploy:** Render

## Cài đặt & Chạy cục bộ

1. Cài đặt thư viện:
   ```bash
   npm install