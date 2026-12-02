# ⚔️ LexiQuest — Game RPG Học Tiếng Anh

**LexiQuest** là web game nhập vai (RPG) kết hợp rèn luyện 4 kỹ năng tiếng Anh (**Nghe – Nói – Đọc – Viết**) theo chuẩn CEFR (A1 – B2). Người chơi hóa thân thành Hiệp sĩ Học giả, chinh phục 108 ải chiến dịch, đối đầu các Boss có cơ chế riêng, ôn tập từ vựng bằng thuật toán lặp lại ngắt quãng (SRS) và leo Tháp Vô Tận đua top cùng người chơi khác.

---

## ✨ Tính năng nổi bật

- **🗺️ Chiến dịch 108 ải (3 Chương A1 – B2):**
  - *Chương 1: Thảo Nguyên Thì Thầm (A1 – A2)*
  - *Chương 2: Thành Phố Bánh Răng (A2 – B1)*
  - *Chương 3: Thành Cổ Bóng Tối (B1 – B2)*
- **⚔️ Chiến đấu theo lượt kết hợp 4 kỹ năng:**
  - **Đòn Thường / Trọng Kích:** Trả lời câu hỏi Đọc hiểu, Nghe hiểu hoặc Viết câu (AI chấm điểm ngữ pháp & từ khóa).
  - **Phản Đòn (Parry) & Né Tránh (Dodge):** Phản xạ có giới hạn thời gian trước đòn tấn công của quái.
  - **🎙️ Tuyệt Kỹ Nói (Speaking Skill):** Phát âm chuẩn câu tiếng Anh qua micro để tung đòn kết liễu.
  - **👑 Cơ chế Boss đặc biệt:** 3 Boss cuối chương với hiệu ứng và thử thách riêng biệt.
- **📚 Sổ Từ Vựng & Ôn tập SRS (SM-2):**
  - Tự động lưu từ vựng gặp trong trận chiến kèm phiên âm, nghĩa tiếng Việt, ví dụ và phát âm TTS.
  - Chế độ **Ôn Flashcard SRS** tự tính lịch ôn (10 phút, 1 ngày, 4 ngày...) và thưởng Vàng + EXP.
  - Săn **Quái Bóng Tối** để thanh tẩy các từ từng trả lời sai.
- **🔥 Nhiệm Vụ Ngày & Chuỗi Lửa (Daily Quests & Streak):**
  - Tự động làm mới 3 nhiệm vụ mỗi ngày và theo dõi chuỗi ngày học liên tiếp.
- **🗼 Tháp Vô Tận & Bảng Xếp Hạng (Endless Tower):**
  - Leo tầng vô hạn với quái vật mạnh dần theo từng tầng và lưu kỷ lục lên Bảng Xếp Hạng Supabase.
- **☁️ Đồng bộ Cloud Save (Supabase):**
  - Lưu và tải toàn bộ tiến độ nhân vật, trang bị, 108 ải và Sổ từ vựng giữa nhiều thiết bị bằng **Mã Đồng Bộ cá nhân**.

---

## 🛠️ Công nghệ sử dụng

- **Frontend:** React, TypeScript, Vite, Tailwind CSS, Lucide Icons
- **Backend / AI:** Node.js (`tsx`), Google Gemini API (chấm điểm Viết, tạo quái AI, TTS)
- **Database / Cloud:** Supabase (PostgreSQL + Row Level Security)

---

## 🚀 Hướng dẫn cài đặt & chạy Local

### 1. Clone dự án & cài đặt thư viện
```bash
git clone https://github.com/<username>/LexiQuest-Web.git
cd LexiQuest-Web
npm install --legacy-peer-deps
```

### 2. Cấu hình biến môi trường (`.env`)
Tạo file `.env` ở thư mục gốc và điền các key của bạn:
```env
GEMINI_API_KEY=your_gemini_api_key
VITE_SUPABASE_URL=https://your-project.supabase.co
VITE_SUPABASE_ANON_KEY=your_supabase_anon_key
```

### 3. Khởi tạo bảng trên Supabase (SQL Editor)
Chạy đoạn SQL sau trong **Supabase → SQL Editor** để bật Cloud Save và Bảng Xếp Hạng:
```sql
-- Bảng lưu tiến độ Cloud Save
create table if not exists hero_saves (
  sync_code text primary key,
  save_data jsonb not null,
  updated_at timestamptz default now()
);
alter table hero_saves enable row level security;
create policy "Allow public read/write by sync_code"
on hero_saves for all using (true) with check (true);

-- Bảng Xếp Hạng Tháp Vô Tận
create table if not exists tower_leaderboard (
  player_name text primary key,
  best_floor int not null default 0,
  hero_level int not null default 1,
  updated_at timestamptz default now()
);
alter table tower_leaderboard enable row level security;
create policy "Allow public read/write leaderboard"
on tower_leaderboard for all using (true) with check (true);
```

### 4. Chạy server phát triển
```bash
npm run dev
```
Mở trình duyệt tại **`http://localhost:3000`** để bắt đầu chơi.

---

## 📄 Giấy phép
Dự án phục vụ mục đích học tập và rèn luyện tiếng Anh.