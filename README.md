# ⚔️ LexiQuest — Game RPG Pixel Học Từ Vựng Tiếng Anh

![Status](https://img.shields.io/badge/Status-Live%20on%20Render-10b981?style=for-the-badge)
![Tests](https://img.shields.io/badge/Vitest-46%2F46%20Passed-38bdf8?style=for-the-badge)
![TypeScript](https://img.shields.io/badge/TypeScript-0%20Errors-3178c6?style=for-the-badge&logo=typescript&logoColor=white)
![PWA](https://img.shields.io/badge/PWA-Ready-a78bfa?style=for-the-badge)

**LexiQuest** là ứng dụng web game nhập vai phong cách **Pixel RPG** kết hợp **AI (Google Gemini)** và **Supabase**, biến việc học và ôn tập từ vựng tiếng Anh thành hành trình chiến đấu, rèn trang bị, leo Tháp Vô Tận và đua top bảng xếp hạng mỗi ngày.

🌐 **Trải nghiệm trực tiếp:** [https://lexiquest-1.onrender.com](https://lexiquest-1.onrender.com)  
🩺 **Health Check:** [https://lexiquest-1.onrender.com/health](https://lexiquest-1.onrender.com/health)

---

## ✨ Tính Năng Nổi Bật

### 🎮 1. Lối Chơi RPG Cốt Lõi
* **Chiến Đấu Học Từ Vựng:** Hạ gục quái vật bằng cách trả lời nghĩa từ, đỡ đòn (Parry), né đòn (Dodge) và tung đòn **Trọng Kích (Crit)** bằng cách đặt câu tiếng Anh được AI chấm điểm.
* **Lò Rèn & Khảm Ngọc:** Cường hóa Vũ khí, Giáp, Trang sức; khảm Ngọc tăng chỉ số và lưu sẵn các bộ trang bị (**Loadout Presets**).
* **Đa Dạng Chế Độ Chơi:** Chiến dịch 108 ải, **Tháp Vô Tận (Endless Tower)**, **World Boss**, **Flashcard Blitz** và ôn tập ngắt quãng (**SRS Flashcard**).

### 🏆 2. Daily Dungeon & Bảng Xếp Hạng (Supabase + Anti-Cheat)
* **Hầm Ngục Ngày (Daily Dungeon):** Dùng thuật toán sinh số giả ngẫu nhiên theo hạt giống ngày (**Mulberry32**, múi giờ `UTC+7`) để mọi người chơi đối đầu cùng một bộ quái, từ vựng và hiệu ứng môi trường mỗi ngày.
* **Bảng Xếp Hạng Tuần & Ngày:** Đua top điểm Hầm Ngục Ngày và kỷ lục tầng cao nhất Tháp Vô Tận theo tuần (`YYYY-Www`).
* **Tính Năng "Soi Đồ":** Xem trực tiếp `loadout_snapshot` (vũ khí, giáp, trang sức và bộ Ngọc) của Top người chơi trên bảng xếp hạng.
* **Kiểm Duyệt Điểm Phía Server:** Mọi điểm số gửi lên đều đi qua lớp kiểm duyệt chống gian lận trên Express trước khi ghi vào Supabase (bảo vệ bằng **Row Level Security**).

### 🤖 3. Hầm Ngục Tự Tạo Bằng Gemini AI (Custom Deck Dungeon)
* **2 Chế Độ Nhập Liệu:** Nhập chủ đề bất kỳ (*IT & Lập trình*, *IELTS*, *Giao tiếp Công sở*...) hoặc dán trực tiếp một đoạn văn bản/bài báo tiếng Anh.
* **Tự Động Sinh Màn Chơi:** Gemini AI bóc tách 6–12 từ vựng trọng tâm (kèm phiên âm IPA, nghĩa tiếng Việt, 4 đáp án, câu ví dụ) và tạo ra một Hầm Ngục có Boss riêng.
* **Lưu Trữ Cục Bộ:** Lưu tối đa 10 bộ Hầm Ngục tự tạo vào `localStorage` để ôn tập lại bất cứ lúc nào và tự động ghi nhận từ mới vào từ điển cá nhân (`hero.lexicon`).

### 🔊 4. Âm Thanh 8-Bit (Web Audio API) & Đóng Gói PWA
* **Chiptune SFX Không Cần File MP3:** Tổng hợp trực tiếp hiệu ứng âm thanh 8-bit (chém thường, Crit, Parry, rèn đồ, khảm ngọc, thắng/thua, lên cấp) bằng Web Audio API, tải tức thì và không tốn băng thông.
* **Progressive Web App (PWA):** Hỗ trợ cài đặt trực tiếp lên màn hình chính điện thoại và máy tính (`standalone`), cache tài nguyên tĩnh giúp chơi **Flashcard Blitz** ngay cả khi mất mạng.

### 📊 5. Bảng Phân Tích Học Tập & Tối Ưu Backend
* **Learning Analytics:** Thống kê tổng số từ đã học, chuỗi ngày học (**Streak**), tỷ lệ chính xác, **Biểu Đồ Nhiệt 12 tuần** (kiểu GitHub Contribution Graph) và danh sách **Top 5 từ hay sai nhất** kèm nút nhảy thẳng vào ôn nhanh.
* **TTS LRU Cache & Rate Limiter:** Bộ nhớ đệm LRU Cache (120 mục, TTL 24 giờ) cho API phát âm `/api/audio/tts` (header `X-TTS-Cache: HIT/MISS`) kết hợp **Sliding Window Rate Limiter** chống spam và bảo vệ hạn mức API.

---

## 🏗️ Kiến Trúc Hệ Thống

```text
┌─────────────────────────────────────────────────────────────────┐
│                     Frontend (React + Vite + PWA)               │
│  Pixel RPG UI • Web Audio 8-bit • Learning Analytics • Offline  │
└───────────────────────────────┬─────────────────────────────────┘
                                │ REST API (/api/*)
┌───────────────────────────────▼─────────────────────────────────┐
│                    Backend (Node.js + Express)                  │
│  • Anti-Cheat Validator & Seeded Daily Dungeon (Mulberry32)     │
│  • Gemini AI Integration (Custom Dungeon, Writing Eval, TTS)    │
│  • LRU Cache (TTS) & Sliding Window Rate Limiter                │
│  • Healthcheck Endpoint (/health) ← UptimeRobot (5-min ping)    │
└───────────────────────────────┬─────────────────────────────────┘
                                │ Service Role Key (Server-side)
┌───────────────────────────────▼─────────────────────────────────┐
│                     Database (Supabase Postgres)                │
│  • daily_dungeon_runs (RLS: Public Read, Server Write)          │
│  • tower_leaderboard  (RLS: Public Read, Server Write)          │
└─────────────────────────────────────────────────────────────────┘
```

---

## 🛠️ Công Nghệ Sử Dụng

| Lớp | Công nghệ |
| :--- | :--- |
| **Frontend** | React, TypeScript, Tailwind CSS, Vite, `vite-plugin-pwa`, Web Audio API |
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

# Supabase (bắt buộc cho Daily Dungeon & Leaderboard)
SUPABASE_URL=https://your-project-id.supabase.co
SUPABASE_SERVICE_ROLE_KEY=your_supabase_secret_or_service_role_key
```

### 3. Khởi tạo bảng trên Supabase
Mở **Supabase Dashboard → SQL Editor** và chạy script tạo 2 bảng `daily_dungeon_runs` và `tower_leaderboard` kèm chính sách RLS (cho phép `anon`/`authenticated` đọc và `service_role` toàn quyền ghi).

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

---

## 🧪 Kiểm Thử & Chất Lượng Mã Nguồn

Dự án tích hợp bộ kiểm thử đơn vị bằng **Vitest** (7 file test, **46/46 test cases**) và **Postman Collections** nằm trong thư mục `src/postman/`:

```bash
# Chạy toàn bộ unit test (healthcheck, dailyDungeon, sfx8bit, customDungeon, ttsCache...)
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