# ⚔️ LexiQuest — Game RPG Pixel Học Từ Vựng Tiếng Anh

![Status](https://img.shields.io/badge/Status-Live%20on%20Render-10b981?style=for-the-badge)
![Tests](https://img.shields.io/badge/Vitest-Passed-38bdf8?style=for-the-badge)
![TypeScript](https://img.shields.io/badge/TypeScript-0%20Errors-3178c6?style=for-the-badge&logo=typescript&logoColor=white)
![PWA](https://img.shields.io/badge/PWA-Ready-a78bfa?style=for-the-badge)

**LexiQuest** là ứng dụng web game nhập vai phong cách **Pixel RPG** kết hợp **AI (Google Gemini)** và **Supabase**, biến việc học và rèn luyện tiếng Anh toàn diện 4 kỹ năng (**Nghe – Nói – Đọc – Viết**) theo chuẩn CEFR (A1–B2) thành hành trình chiến đấu, rèn trang bị, triệu hồi linh thú, leo Tháp Vô Tận và đua top bảng xếp hạng mỗi ngày.

🌐 **Trải nghiệm trực tiếp:** [https://lexiquest-1.onrender.com](https://lexiquest-1.onrender.com)  
🩺 **Health Check:** [https://lexiquest-1.onrender.com/health](https://lexiquest-1.onrender.com/health)

---

## ✨ Tính Năng Nổi Bật

### 🎮 1. Lối Chơi RPG Cốt Lõi & 4 Kỹ Năng (Nghe – Nói – Đọc – Viết)
* **Chiến Đấu Học Tiếng Anh:** Hạ gục quái vật bằng cách trả lời nghĩa từ, đọc hiểu ngữ cảnh, nghe hội thoại, đỡ đòn (**Parry**), né đòn (**Dodge**) và tung đòn **Trọng Kích (Crit)** bằng cách viết câu tiếng Anh được Gemini AI chấm điểm & phản hồi tức thì.
* **Luyện Nói Chiến Đấu (*Voice Chant*):** Tích hợp **Web Speech API (`SpeechRecognition`)** để đọc to từ hoặc câu tiếng Anh kích hoạt đòn Cộng Hưởng & Chí Mạng; luôn có chế độ **Gõ Nhanh** dự phòng khi chơi ở nơi ồn hoặc thiết bị không có micro.
* **Ghép Cổ Ngữ (*Syntax Weaver*):** Mini-game sắp xếp mảnh từ/cấu trúc câu trong giới hạn thời gian để phá vỡ **Giáp Cổ Ngữ**, gây sát thương nổ và làm choáng Quái Tinh Anh cũng như Boss.
* **Lò Rèn & Khảm Ngọc:** Cường hóa Vũ khí, Giáp, Mũ, Cổ vật; tẩy dòng thuộc tính, khảm Ngọc tăng chỉ số và lưu sẵn các bộ trang bị (**Loadout Presets**).
* **Đa Dạng Chế Độ Chơi:** Chiến dịch 3 chương × 36 ải (108 ải), **Tháp Vô Tận (Endless Tower)**, **World Boss**, **Flashcard Blitz** và ôn tập ngắt quãng (**SRS Flashcard**).

### 📖 2. Cốt Truyện 3 Hồi, Cảnh Phim & Chiều Sâu Thế Giới (*Bản Giao Ước Câm Lặng*)
* **In-Engine Pixel Cutscene:** Hệ thống cảnh phim điện ảnh khung Letterbox, chữ chạy Typewriter kèm âm thanh 8-bit, hiệu ứng rung màn hình/chớp sáng, hỗ trợ **Bỏ qua (Skip)** và xem lại trong **Thư Viện Ký Ức**.
* **Cốt Truyện 3 Hồi Sâu Sắc:** Theo chân Hiệp Sĩ Học Giả qua *Thảo Nguyên Thì Thầm* (sắc lệnh cướp động từ của Vua Slime Gelato), *Chợ Đồng Hồ Cổ* (ám ảnh hiệu suất và tội lỗi sau vụ sập Tháp Trung Tâm của Chúa Tể Chronos) và *Thành Trì Hắc Diện Thạch* (cuộc đối thoại triết lý với Rồng Cổ Ngữ Malakor về bản chất của ngôn ngữ sống).
* **Đa Kết Cục (3 Endings):** Chọn phán quyết cuối cùng sau khi hạ Malakor (*Ánh Sáng — Ngôn Ngữ Sống*, *Trật Tự — Vương Miện Tĩnh Lặng*, và *Kết Cục Ẩn — Người Khắc Chữ Thứ Hai* khi thu thập đủ 9/9 Mảnh Nhật Ký và thanh tẩy sạch từ bị nguyền).
* **9 Mảnh Nhật Ký Thất Lạc & Tuyến Thoại NPC:** Nhặt nhật ký song ngữ Anh – Việt rơi từ Quái Tinh Anh/Boss để mở khóa **3 cảnh phim ký ức ẩn**; theo dõi tiến trình hội thoại của **Ông Thợ Rèn** (giảm 15% chi phí Vàng tại Lò Rèn khi lấy lại giọng nói) và **Thủ Thư Lưu Đày** tại Thị Trấn.

### 🎰 3. Đài Triệu Hồi Cổ Ngữ (Gacha) & Linh Thú Cổ Ngữ
* **Cơ Chế "Học Để Quay":** Sử dụng Cuộn Triệu Hồi (kiếm qua Daily Dungeon, hạ Boss chương, mốc Streak hoặc quy đổi Vàng) để quay **x1** hoặc **x10** (bảo hiểm tối thiểu bậc `Rare`).
* **Soft Pity, Hard Pity & Tách Đồ Trùng:** Tăng dần tỉ lệ từ mốc 40, **chắc chắn nổ Huyền Thoại ở lượt thứ 50**, và tự động quy đổi trang bị/linh thú trùng lặp thành Mảnh Cổ Ngữ (`runeShards`).
* **4 Trang Bị Huyền Thoại & 4 Linh Thú Đồng Hành:** Triệu hồi và xuất trận cùng *Tiểu Long Mực*, *Cú Đồng Hồ Chronos*, *Hồ Ly Từ Điển* hoặc *Slime Mực Xanh* với các nội tại hỗ trợ sát thương, thời gian Parry/Né, hồi HP, gợi ý miễn phí và thưởng Vàng/EXP.

### 🏆 4. Daily Dungeon, Bảng Xếp Hạng & Endgame
* **Hầm Ngục Ngày & Bảng Xếp Hạng (Supabase + Anti-Cheat):** Sinh đề theo hạt giống ngày (**Mulberry32**, múi giờ `UTC+7`), đua top điểm Hầm Ngục Ngày và kỷ lục tầng Tháp Vô Tận theo tuần (`YYYY-Www`), hỗ trợ **"Soi Đồ"** `loadout_snapshot` và kiểm duyệt chống gian lận phía server dưới **Row Level Security**.
* **Hầm Ngục Tự Tạo Bằng Gemini AI (*Biển Vô Tự*):** Nhập chủ đề hoặc dán đoạn văn tiếng Anh để AI sinh Hầm Ngục + Boss riêng (lưu tối đa 10 bộ cục bộ, tự động nạp từ vựng vào từ điển cá nhân và nối mạch ngoại truyện *Biển Vô Tự*).
* **Boss Rush (*Tử Chiến Thức Tỉnh*):** Đấu liên tiếp 3 Boss Thức Tỉnh không tự hồi máu giữa các trận, chọn **Bùa Chú (Augments)** sau mỗi chiến thắng và lưu kỷ lục cá nhân.
* **Lộ Trình Mục Tiêu 30 Ngày:** Chọn mục tiêu (*TOEIC 650+*, *IELTS Band 7.0*, *Phỏng vấn IT*) với 3 nhiệm vụ mỗi ngày và phần thưởng mốc tuần (7 / 14 / 21 / 30 ngày).

### 🔊 5. Âm Thanh 8-Bit, PWA, Cloud Save & Tối Ưu Hệ Thống
* **Chiptune SFX & Đóng Gói PWA:** Tổng hợp âm thanh 8-bit trực tiếp qua Web Audio API (không cần file MP3 ngoài); cài đặt ứng dụng toàn màn hình (`standalone`) qua `vite-plugin-pwa` (Workbox) với quy tắc loại trừ `/api/*` và `/health` khỏi cache.
* **Cloud Save Đa Thiết Bị:** Đồng bộ trạng thái nhân vật giữa PC và điện thoại qua Supabase bằng **Mã Đồng Bộ 6 ký tự**.
* **Bảng Phân Tích Học Tập & Tối Ưu Backend:** Biểu đồ nhiệt hoạt động 12 tuần (kiểu GitHub), chuỗi ngày học (**Streak**), **Top 5 từ hay sai nhất** (kèm nút ôn nhanh Flashcard Blitz), kết hợp **TTS LRU Cache** (header `X-TTS-Cache: HIT/MISS`) và **Sliding Window Rate Limiter**.

---

## 🏗️ Kiến Trúc Hệ Thống

```text
┌─────────────────────────────────────────────────────────────────┐
│                     Frontend (React + Vite + PWA)               │
│  Pixel RPG UI • Cutscene Engine • Voice/Syntax • Gacha • Cloud  │
└───────────────────────────────┬─────────────────────────────────┘
                                │ REST API (/api/*)
┌───────────────────────────────▼─────────────────────────────────┐
│                    Backend (Node.js + Express)                  │
│  • Anti-Cheat Validator & Seeded Daily Dungeon (Mulberry32)     │
│  • Gemini AI Integration (Custom Dungeon, Writing Eval, TTS)    │
│  • LRU Cache (TTS), Rate Limiter & Cloud Save Sync              │
│  • Healthcheck Endpoint (/health) ← UptimeRobot (5-min ping)    │
└───────────────────────────────┬─────────────────────────────────┘
                                │ Service Role Key (Server-side)
┌───────────────────────────────▼─────────────────────────────────┐
│                     Database (Supabase Postgres)                │
│  • daily_dungeon_runs (RLS: Public Read, Server Write)          │
│  • tower_leaderboard  (RLS: Public Read, Server Write)          │
│  • hero_saves         (RLS Enabled, Server-side Sync Code)      │
└─────────────────────────────────────────────────────────────────┘
```

---

## 🛠️ Công Nghệ Sử Dụng

| Lớp | Công nghệ |
| :--- | :--- |
| **Frontend** | React, TypeScript, Tailwind CSS, Vite, `vite-plugin-pwa`, Web Audio API, Web Speech API |
| **Backend** | Node.js, Express, TypeScript |
| **AI & Database** | Google Gemini API, Supabase (PostgreSQL + Row Level Security) |
| **Kiểm thử & CI/CD** | Vitest, Postman Collections, GitHub Actions |
| **Triển khai & Giám sát** | Render (Web Service), UptimeRobot (`/health`) |

---

## 🚀 Hướng Dẫn Cài Đặt & Chạy Cục Bộ

### 1. Clone dự án & cài đặt thư viện
```bash
git clone https://github.com/hoangnhe205/LexiQuest.git
cd LexiQuest
npm install
```

### 2. Cấu hình biến môi trường
Tạo file `.env` ở thư mục gốc (tham khảo `.env.example`):

```env
PORT=3000
GEMINI_API_KEY=your_gemini_api_key

# Supabase (bắt buộc cho Daily Dungeon, Leaderboard & Cloud Save)
SUPABASE_URL=https://your-project-id.supabase.co
SUPABASE_SERVICE_ROLE_KEY=your_supabase_secret_or_service_role_key
```

### 3. Khởi tạo bảng trên Supabase
Mở **Supabase Dashboard → SQL Editor** và chạy script tạo các bảng `daily_dungeon_runs`, `tower_leaderboard` và `hero_saves` kèm chính sách RLS và quyền `GRANT` phù hợp cho `service_role` / `anon` / `authenticated`.

### 4. Chạy môi trường phát triển
```bash
npm run dev
```
Truy cập ứng dụng tại `http://localhost:3000`.

---

## 📡 Danh Sách API Chính

| Method | Endpoint | Mô tả |
| :--- | :--- | :--- |
| `GET` | `/health` | Kiểm tra trạng thái server (`status`, `uptime`, `timestamp`) dùng cho Render & UptimeRobot. |
| `GET` | `/api/daily-dungeon` | Lấy cấu hình Hầm Ngục Ngày (`seed`, `modifier`, đếm ngược reset) và Top 20 bảng xếp hạng. |
| `POST` | `/api/daily-dungeon/submit` | Nộp điểm Hầm Ngục Ngày (có kiểm duyệt anti-cheat trước khi ghi vào Supabase). |
| `GET` | `/api/leaderboard/tower` | Lấy Top 20 bảng xếp hạng Tháp Vô Tận của tuần hiện tại (`YYYY-Www`). |
| `POST` | `/api/leaderboard/tower` | Cập nhật kỷ lục tầng cao nhất Tháp Vô Tận kèm `loadoutSnapshot`. |
| `POST` | `/api/dungeon/generate` | Gọi Gemini AI sinh Hầm Ngục & bộ từ vựng từ chủ đề hoặc đoạn văn bản. |
| `POST` | `/api/audio/tts` | Phát âm từ vựng (tích hợp LRU Cache trả header `X-TTS-Cache: HIT/MISS` và Rate Limit). |
| `POST` | `/api/cloud-save/push` | Đồng bộ trạng thái nhân vật lên Supabase và trả về mã đồng bộ 6 ký tự. |
| `GET` | `/api/cloud-save/:code` | Tải dữ liệu save nhân vật từ Supabase theo mã đồng bộ 6 ký tự. |

---

## 🧪 Kiểm Thử & Chất Lượng Mã Nguồn

Dự án tích hợp bộ kiểm thử đơn vị bằng **Vitest** cùng **Postman Collections** nằm trong thư mục `src/postman/`:

```bash
# Chạy toàn bộ unit test (healthcheck, dailyDungeon, sfx8bit, customDungeon, ttsCache, cutscenes, lore, gacha, endgame...)
npm test

# Kiểm tra lỗi kiểu TypeScript
npm run lint

# Build bản production (kèm PWA manifest & Service Worker)
npm run build
```

---

## ☁️ Triển Khai & Giám Sát

* **Hosting:** Tự động deploy lên **Render** mỗi khi push code lên nhánh `main`.
* **Health Check Path:** Cấu hình `/health` trong phần **Settings → Health Checks** của Render.
* **Uptime Monitoring:** Giám sát 24/7 bằng **UptimeRobot** với chu kỳ 5 phút/lần vào `https://lexiquest-1.onrender.com/health` để nhận cảnh báo sự cố qua email và duy trì server luôn sẵn sàng.

---

## 📄 Giấy Phép

Dự án được phát triển cho mục đích học tập và nghiên cứu cá nhân bởi **Nguyễn Việt Hoàng ([@hoangnhe205](https://github.com/hoangnhe205))**.