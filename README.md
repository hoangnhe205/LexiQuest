# ⚔️ LexiQuest — Game RPG Pixel Học Tiếng Anh 4 Kỹ Năng

[![LexiQuest CI & itch.io Butler Deploy](https://github.com/hoangnhe205/LexiQuest/actions/workflows/ci-and-itch.yml/badge.svg)](https://github.com/hoangnhe205/LexiQuest/actions/workflows/ci-and-itch.yml)
![Status](https://img.shields.io/badge/Status-Live%20on%20Render-10b981?style=for-the-badge)
![Tests](https://img.shields.io/badge/Vitest%20%2B%20Playwright-E2E%20Verified-38bdf8?style=for-the-badge)
![TypeScript](https://img.shields.io/badge/TypeScript-0%20Errors-3178c6?style=for-the-badge&logo=typescript&logoColor=white)
![PWA](https://img.shields.io/badge/PWA-Ready-a78bfa?style=for-the-badge)

**LexiQuest** là ứng dụng web trò chơi nhập vai phong cách **Pixel RPG** kết hợp **AI (Google Gemini)** và **Supabase (PostgreSQL + Realtime)**, biến việc học và rèn luyện tiếng Anh toàn diện 4 kỹ năng (**Nghe – Nói – Đọc – Viết**) theo chuẩn CEFR (A1–B2) thành một hệ sinh thái RPG có chiều sâu: chiến dịch cốt truyện đa kết cục, 300 vật phẩm Gacha, Mê Cung Roguelike, đấu phòng bạn bè 1v1/Co-op thời gian thực, Bang Hội và các công cụ học tập thực chiến.

🌐 **Trải nghiệm trực tiếp (Web/PWA):** [https://lexiquest-1.onrender.com](https://lexiquest-1.onrender.com)  
🎮 **Chơi bản HTML5 trên itch.io:** [https://hoangnhe205.itch.io/lexiquest](https://hoangnhe205.itch.io/lexiquest)  
📚 **Tài liệu API (Swagger UI):** [https://lexiquest-1.onrender.com/api-docs](https://lexiquest-1.onrender.com/api-docs)  
🩺 **Health Check:** [https://lexiquest-1.onrender.com/health](https://lexiquest-1.onrender.com/health)

---

## 🖼️ Showcase Giao Diện & Gameplay v2.0

> 🎬 **Gameplay Preview:** `docs/screenshots/demo-gameplay.gif`

![LexiQuest Gameplay Demo](docs/screenshots/demo-gameplay.gif)

| Ngoại Trang Gacha & Hiệp Sĩ Canvas | Bản Đồ Năng Lực Radar & Heatmap 12 Tuần |
| :---: | :---: |
| ![Ngoại Trang Gacha & Hiệp Sĩ trên Canvas](docs/screenshots/v2-equipment-preview.png) | ![Bản Đồ Năng Lực Radar & Heatmap 12 Tuần](docs/screenshots/v2-analytics-radar.png) |

| Biên Niên Sử Visual Novel (Story Chronicles) | AI Đấu Khẩu Nhập Vai (Voice Roleplay Duel) |
| :---: | :---: |
| ![Biên Niên Sử Visual Novel](docs/screenshots/v2-story-vn.png) | ![AI Đấu Khẩu Nhập Vai](docs/screenshots/v2-roleplay-duel.png) |

---

## ✨ Tính Năng Nổi Bật

### 🎮 1. Chiến Đấu 4 Kỹ Năng & Chiều Sâu Chiến Thuật
* **Chiến Dịch 3 Chương · 108 Ải (A1 – B2):** *Thảo Nguyên Thì Thầm* (A1–A2), *Chợ Đồng Hồ Cổ* (A2–B1) và *Thành Trì Hắc Diện Thạch* (B1–B2), kết hợp **Đánh Thường**, **Trọng Kích** (viết câu tiếng Anh do Gemini AI chấm điểm & phản hồi tức thì), **Parry** và **Né Đòn (Dodge)**.
* **Luyện Nói Chiến Đấu (*Voice Chant*):** Tích hợp **Web Speech API (`SpeechRecognition`)** để đọc to câu/từ tiếng Anh kích hoạt đòn Cộng Hưởng & Chí Mạng; luôn có chế độ **Gõ Nhanh** dự phòng cho nơi ồn hoặc thiết bị không có micro.
* **Ghép Cổ Ngữ (*Syntax Weaver*):** Mini-game sắp xếp mảnh câu trong 12 giây để phá vỡ **Giáp Cổ Ngữ**, gây sát thương nổ và làm choáng Quái Tinh Anh cũng như Boss.
* **3 Chức Nghiệp, Set Bonus & Điểm Yếu Kỹ Năng (*Skill Break*):**
  * Chuyển đổi linh hoạt giữa **Kiếm Sĩ Phản Xạ** (`duelist`), **Pháp Sư Cổ Ngữ** (`arcanist`) và **Học Giả Bền Bỉ** (`scholar`).
  * Kích hoạt **Set Bonus (2/4 món)** theo chủ đề trang bị (*Thảo Nguyên, Đồng Hồ, Hắc Diện, Tinh Tú*) và cơ chế **Phá Vỡ Điểm Yếu Kỹ Năng** (Nghe / Đọc / Viết / Nói) làm choáng kẻ địch và nhân `1.5x` sát thương.
* **Hệ Thống Chiến Đấu Chiến Thuật (Focus Overdrive · Skill Locks & Live Mana · 3 Thế Đứng · Boss Phase 2):**
  * **Focus Overdrive:** Thanh nhịp `0–100` chia 3 vùng *Bình Thường* (`0–34`), *Điểm Ngọt* (`35–74`, `1.25x` ST) và *Quá Nhiệt* (`75–100`, `1.40x` ST nhưng chịu `1.25x` ST); dùng đúng kỹ năng sáng đèn kéo lùi `-22` và xoay gợi ý (có chế độ **Không Mic** bỏ qua kỹ năng Nói).
  * **Skill Locks & Live Mana:** Quái Tinh Anh, Boss và Gói Ngôn Ngữ (`ja-jlpt` / `zh-hsk`) mang `2–4` ổ khóa kỹ năng kèm đếm ngược và cảnh báo `⚠️ KHÔNG THỂ PARRY`. Hấp thụ **Live Mana (`0–3` viên, phím `F` / `LT`)** phá thêm `+1` ổ khóa trong cùng lượt (`+15%` ST/viên); phá sạch để ngắt chiêu, choáng Boss 1 lượt và mở **Thế Dòng Chảy**.
  * **3 Thế Đứng (`Tab` / `Select`):** Chuyển đổi 1 lần/lượt giữa **🛡️ Thủ** (`0.85x` ra / `0.70x` vào, thưởng Khiên khi Parry), **⚔️ Công** (`1.25x` ra / `1.20x` vào) và **✨ Dòng Chảy** (`1.35x` ra, `+1` Live Mana mỗi đòn đúng).
  * **Boss Phase 2 Thay Đổi Luật Chơi (`<50%` HP):** 4 khuôn mẫu xác định — *Kẻ Ăn Thời Gian (`time_eater`)* cắt lượt mỗi 4 hành động, *Kẻ Bôi Mực (`ink_corruptor`)* che ký tự giữa bằng `■` & ẩn phiên âm 2 lượt, *Kẻ Hút Ký Ức (`memory_leech`)* gắn Bom Ký Ức phản sát thương khi thanh tẩy, và *Cai Ngục Sắc Thái (`register_warden`)* dựng Giáp Sắc Thái giảm 50% đòn đánh thường.
* **FSRS-6 Memory Hub · Fluency Blitz · Mechanical Affixes · Unified Daily Loop (Đợt 36):**
  * **Trung Tâm Trí Nhớ Hợp Nhất (`ts-fsrs`, offline 100%):** Lên lịch FSRS-6 theo **1 ý niệm / 1 thẻ** (`request_retention: 0.90`, `enable_fuzz: true`), tự phân loại **Quái Hào Quang Vàng** (`R 75–90%`, `1.5×` EXP & Mảnh), **Quái Bị Nguyền / Hạt Giống Hắc Ám** (thua trận → kết tinh tối đa 5 hạt → thanh tẩy nhận **Bùa Khai Thông** `+1` Live Mana đầu trận kế), và đồng bộ không trùng từ Chrome Extension.
  * **Fluency Blitz (45 giây):** Phòng luyện phản xạ tốc độ dành cho từ đã vững (`S ≥ 14 ngày`), tự bật *Chế độ Khởi Động Độ Trôi Chảy* khi tài khoản mới chưa đủ từ, đo **WPM** & thời gian phản xạ (ms), hỗ trợ phím `1–4` và tay cầm `A/B/X/Y`.
  * **Parallel Elo Minh Bạch & 10 Ấn Biến Đổi Cơ Chế Gacha:** Cập nhật xen kẽ chẵn/lẻ (`ratingEven` / `ratingOdd`) kèm 3 mức thử thách tự chọn (`Tiêu Chuẩn 1.0×` / `Tập Trung +15%` / `Tinh Anh +30%`, không bao giờ giảm chỉ số đồ). Trang bị Bậc 3–5 sở hữu 10 Ấn Cơ Chế tương tác trực tiếp với Thanh Nhịp, Khóa Chiêu, 3 Thế Đứng, Bounty & Elo; hỗ trợ **Tẩy Ấn** tại Lò Rèn với chi phí Vàng lũy tiến (`150 × 1.45^n`).
  * **Thanh Tiến Độ Hôm Nay (0–100 điểm · 15–20 phút):** Gom mọi hoạt động về 1 thanh tiến độ duy nhất kèm 3 mốc rương (`30 / 65 / 100`) và tổ chức lại Thị Trấn thành 4 cụm rõ mục đích (*Chiến Đấu · Rèn Kỹ Năng · Nhân Vật & Kho · Cộng Đồng*).
* **Intrinsic Language Weapons (Morpheme Forge · Rule-of-Three Cloze & Adaptive Scaffolding Fade · Radical Fusion) (Đợt 37):**
  * **Giả Kim Hình Vị & Chuỗi Cụm Từ Tiếng Anh (`morphemeForgeData.ts`, `morphemeForgeEngine.ts`):** `24` công thức Tiền tố + Gốc [+ Hậu tố] phủ 4 nhóm hiệu ứng RPG (`shield`, `dispel_break`, `attack_burn`, `utility_heal`) và `12` chuỗi cụm từ tiền chế 3 bước. Chia tay bài luôn bảo đảm ≥ `2` công thức hợp lệ (chống soft-lock); đúc đủ 3 mảnh thưởng `+25%` hiệu lực và phá thêm `+1` Khóa Chiêu.
  * **Giải Mã Cloze Khóa Bộ Ba & Tự Mờ Dần Giàn Giáo (`clozeEncounters.ts`, `clozeDeductionEngine.ts`):** `12` cổ thư Anh (`8`) / Nhật–Trung (`4`) tuân thủ Định luật Lặp ngữ cảnh. Cơ chế **Rule-of-Three** chỉ mở khóa & hiện bản dịch mượt khi đúng đồng thời cả 3 ô (không tiết lộ ô nào đúng/sai riêng lẻ). Giàn giáo nghĩa/phiên âm tự mờ theo độ ổn định `S` của FSRS-6 (`S < 3`: hiện đủ · `3 ≤ S < 14`: mờ dần · `S ≥ 14`: ẩn mặc định, bấm/giữ `[H / RB]` để soi).
  * **Hợp Thành & Tách Bộ Thủ Nhật/Trung (`radicalFusionData.ts`, `radicalFusionEngine.ts`):** `24` công thức Kanji/Hán tự dùng chung cho `ja-jlpt` và `zh-hsk`, so khớp đa tập (*multiset*) không phụ thuộc thứ tự (`日 + 月` = `月 + 日` = `明`, phân biệt đúng `木 + 木 = 林` và `木 + 木 + 木 = 森`). Hợp thành chữ 3 bộ thủ thưởng `+30%` hiệu lực; chế độ **Tách Giáp** phá vỡ giáp chữ ghép trên Boss (`+35%` ST phá giáp).
  * **3 Ấn Cơ Chế Mới & Phòng Rèn Độc Lập:** Bổ sung `morpheme_alchemist`, `radical_pyromancer` và `deduction_savant` (nâng tổng lên **13 Ấn Cơ Chế**). Mọi lượt đúc Hình Vị, giải mã Cloze (cả từ Thị Trấn lẫn Sự kiện Mê Cung) và Hợp Thành/Tách Bộ Thủ đều đồng bộ trực tiếp vào `fsrsMemoryHub.ts` & `dailyLoopEngine.ts`.
* **Tone-Contour & Pitch-Accent Blade (`pitchy` + Minimal Pairs) & Celestial Brush Stroke Combat (`hanzi-writer` Lazy-Load + `$Q`) (Đợt 38):**
  * **Kiếm Khí Thanh Điệu & Pitch Accent (`toneContourEngine.ts`, `pitchMicCapture.ts`, `minimalPairsData.ts`):** Thu cao độ giọng nói thời gian thực qua `pitchy` (`PitchDetector.forFloat32Array`), chuẩn hóa bán âm (*semitones*) theo trung vị người nói để tương thích mọi giọng nam/nữ, phân loại 4 thanh tiếng Trung (kèm biến điệu thanh 3 `你好 [3,3] → [2,3]`) và 4 mẫu Pitch Accent tiếng Nhật (`heiban / atamadaka / nakadaka / odaka`). Luôn có chế độ **25 Cặp Tối Thiểu** (`13 ZH + 12 JA`, phím `1/2` · Gamepad `A/B`) làm dự phòng mượt mà khi thiếu micro.
  * **Bút Pháp Thiên Giới (`celestialBrushOfflineChars.ts`, `dollarQStrokeMatcher.ts`, `celestialBrushEngine.ts`):** Kho **20 ký tự Offline** N5/HSK1 (`0 ms`, không mạng) kèm **Hybrid Lazy Loader** cache LRU (`lexiquest_brush_char_cache_v1`, tối đa 60 chữ) tải lười **từng tệp JSON riêng lẻ** từ CDN khi cần (`hanzi-writer` import động, **không** cài `hanzi-writer-data` 28 MB). Tích hợp bộ đối khớp nét **`$Q` có hướng** (`N = 32`), cơ chế **Bình Mực (`0..3`)** và **2 Ấn Cơ Chế mới** (`tone_resonance`, `celestial_ink` — nâng tổng lên **15 Ấn Cơ Chế**), mở nhanh trong trận (`[V] / [B]` với `ja-jlpt` / `zh-hsk`) và tại Thị Trấn (*Rèn Kỹ Năng*).

### 📖 2. Cốt Truyện 3 Hồi, Đa Kết Cục & Quán Trọ Nhập Vai AI
* **In-Engine Pixel Cutscene:** Cảnh phim điện ảnh khung Letterbox, chữ chạy Typewriter kèm âm thanh 8-bit, rung màn hình/chớp sáng và lưu lại trong **Thư Viện Ký Ức**.
* **Đa Kết Cục (3 Endings) & 9 Mảnh Nhật Ký Thất Lạc:** Chọn phán quyết cuối cùng trước Rồng Cổ Ngữ Malakor (*Ánh Sáng*, *Trật Tự*, và *Kết Cục Ẩn* khi gom đủ 9/9 Mảnh Nhật Ký + thanh tẩy sạch từ bị nguyền). Gom đủ 3 mảnh mỗi chương mở khóa **3 cảnh phim ký ức ẩn**.
* **Tuyến Thoại NPC Thị Trấn:** Theo dõi tiến trình hội thoại của **Ông Thợ Rèn** (giảm 15% chi phí Vàng tại Lò Rèn khi lấy lại giọng nói) và **Thủ Thư Lưu Đày**.
* **Quán Trọ Nhập Vai AI (*AI Roleplay Tavern*):** Đối thoại **5 lượt liên tiếp** bằng giọng nói hoặc gõ phím với NPC do Gemini đóng vai qua 3 kịch bản (*Thương Nhân Chợ Đồng Hồ*, *Hội Đồng Hiệp Sĩ IT*, *Vệ Binh Cổng Thành*); chấm điểm từng lượt và gợi ý cách diễn đạt tự nhiên hơn.

### 🎰 3. Kho 300 Vật Phẩm Gacha, Linh Thú Thức Tỉnh & Hào Quang
* **Đài Triệu Hồi Cổ Ngữ (300 Vật Phẩm · 5 Bậc):** Phân bổ chuẩn gồm **158 Sơ cấp**, **70 Trung cấp**, **50 Cao cấp**, **20 Sử thi** và **2 Huyền thoại độc nhất** (*Thánh Kiếm Phá Ngữ — Wordbreaker* & *Vương Miện Toàn Tri — Crown of Lexiconia*). Hỗ trợ quay x1/x10, **Soft Pity (45)**, **Hard Pity (60)**, tự động tách đồ trùng thành Mảnh Cổ Ngữ.
* **Bách Khoa Vật Phẩm (X/300) & Lò Hợp Thành (5→1):** Mở khóa chỉ số vĩnh viễn theo các mốc sưu tầm (`30 / 80 / 150 / 250 / 300`) và hợp thành 5 món dư cùng bậc lên bậc cao hơn.
* **Tiến Hóa & Tuyệt Chiêu Linh Thú:** Nâng cấp 4 Linh Thú (*Tiểu Long Mực*, *Cú Đồng Hồ Chronos*, *Hồ Ly Từ Điển*, *Slime Mực Xanh*) qua 3 bậc (*Gốc → Tinh Anh → Thức Tỉnh*) và tích **Thanh Nộ** để tung **Tuyệt Chiêu** trong trận.
* **Hào Quang Ngoại Trang (*Visual Aura*):** Mặc trang bị Huyền Thoại hoặc đủ Set 4/4 sẽ kích hoạt hiệu ứng hạt pixel quanh nhân vật trong trận, ở Thị Trấn và trên thẻ Bóng Ma PvP.

### 🗺️ 4. Endgame: Mê Cung Roguelike, Boss Rush & Tháp Vô Tận
* **Mê Cung Cổ Ngữ (*Lexicon Labyrinth*):** Chế độ Roguelike phân nhánh **3 tầng** kiểu *Slay the Spire* (lưu tiến độ giữa chừng) với 6 loại phòng (*Quái Thường, Tinh Anh, Sự Kiện Tiếng Anh, Lửa Trại, Thương Nhân, Boss Tầng*), **12 Di Vật** (nâng cấp `+1`) và **4 Lời Nguyền**.
* **Boss Rush (*Tử Chiến Thức Tỉnh*):** Đấu liên tiếp 3 Boss Thức Tỉnh không tự hồi máu giữa các trận, chọn **Bùa Chú (Augments)** sau mỗi chiến thắng.
* **Tháp Vô Tận & Daily Dungeon:** Hầm ngục theo hạt giống ngày (**Mulberry32**, `UTC+7`), đua top tuần (`YYYY-Www`) kèm tính năng **"Soi Đồ"** `loadout_snapshot` và kiểm duyệt chống gian lận phía server.

### 🌐 5. Multiplayer Thời Gian Thực & Cộng Đồng (Supabase)
* **Phòng Đấu Bạn Bè 1v1 & Co-op Boss (Supabase Realtime):** Tạo phòng mã 4 ký tự qua **Supabase Realtime (`Presence` + `Broadcast`)** (kèm fallback `BroadcastChannel` để test 2 tab cục bộ). Hỗ trợ **1v1 Tốc Độ** và **Co-op Diệt Boss** có thanh **Combo Hợp Kích (`1.6x`)**.
* **Bang Hội Học Tập (*Study Guilds*):** Lập/gia nhập Bang tối đa 20 người, điểm danh giữ **Guild Streak**, đua Top 20 Bang Hội theo tuần và kích hoạt **Buff toàn bang (+10% → +15% Vàng & EXP)**.
* **Đấu Trường Bóng Ma (Async PvP), Chợ Hầm Ngục AI & Global Raid:** Thách đấu bản sao nhân vật người chơi khác tính điểm Elo, chia sẻ/tải bộ từ vựng AI cộng đồng và cùng toàn server hạ **World Boss tuần (`250,000 HP`)**.

### 🎓 6. Vũ Khí Học Tập Thực Chiến (EdTech) & Tiện Ích
* **Hầm Ngục AI Đa Nguồn (*Biển Vô Tự*):** Tạo hầm ngục + Boss từ chủ đề tự nhập, đoạn văn bản, **Chụp Ảnh Sách / Slide (Gemini Vision OCR)**, hoặc **Nhập trực tiếp file CSV / TSV / Anki / Quizlet** (chạy cục bộ 100%, dùng được offline).
* **Sát Hạch CEFR & Xuất Thẻ Chứng Chỉ PNG:** Thi thử nghiêm túc 10 phút đủ 5 phần (*Đọc – Ngữ pháp – Nghe – Nói – Viết*), xếp hạng `A1 / A2 / B1 / B2 / B2+`, phân tích kỹ năng yếu nhất và xuất **Thẻ Chứng Chỉ Hiệp Sĩ PNG (`1200×675`)** bằng HTML5 Canvas.
* **Nghe Rảnh Tay (*Audio Podcast Mode*):** Tự động đọc nối tiếp từ vựng → dừng nhẩm nghĩa → đọc câu ví dụ (tận dụng TTS LRU Cache + fallback `speechSynthesis` offline), hỗ trợ **Media Session API** trên màn hình khóa điện thoại và hẹn giờ tắt.
* **Lộ Trình Mục Tiêu 30 Ngày, Phân Tích Học Tập & 25 Thành Tựu:** Chọn mục tiêu (*TOEIC 650+*, *IELTS 7.0*, *Phỏng vấn IT*), theo dõi biểu đồ nhiệt 12 tuần, Top 5 từ hay sai và mở khóa **25 Thành Tựu** (ghim tối đa 3 Huy Hiệu).

### 🏫 6b. Đấu Trường Lớp Học (Classroom Arena)
* **Kahoot phiên bản RPG thời gian thực:** Giáo viên tạo phòng mã **6 chữ số** (chọn bộ đề CEFR A1–B2 / IT English / JLPT N5–N3 / HSK 1–3, dán nhanh `word | meaning` hoặc `question | A | B | C | D | correctIndex`, hoặc nạp từ mã Hầm Ngục Chia Sẻ / Từ Bắt Trên Web), chiếu lên màn hình; học viên vào bằng điện thoại (hoặc link `?classroom=123456`) và hợp sức hạ World Boss (HP tự cân bằng theo sĩ số).
* **Đồng bộ lai:** Supabase Realtime (Presence + Broadcast) kèm fallback `BroadcastChannel` để test nhiều tab cục bộ.
* **Báo cáo:** Top 3 MVP, tỷ lệ đúng cả lớp, Top 5 câu sai nhiều nhất và xuất CSV (UTF-8 BOM, chống CSV injection).
* API: `POST /api/classroom/sessions`, `GET /api/classroom/sessions/:roomCode`, `POST /api/classroom/sessions/:roomCode/state` (cần `hostToken`), `POST /api/classroom/sessions/:roomCode/answer` (idempotent), `GET /api/classroom/sessions/:roomCode/report`. Migration: `supabase/migrations/20270101_classroom_sessions.sql`.

### 🌐 6c. Engine Đa Ngôn Ngữ (English CEFR · Japanese JLPT · Chinese HSK · Custom JSON Packs)
* **Kiến trúc tách chunk (Lazy-load):** Dữ liệu Tiếng Nhật **JLPT N5–N3** (`jaJlptPack.ts`, 60 câu kèm Kana/Romaji & trợ từ) và Tiếng Trung **HSK 1–3** (`zhHskPack.ts`, 60 câu kèm Hán tự giản thể & Pinyin chuẩn thanh điệu) được tải động qua `import()`, tự tách thành chunk riêng khi build mà không làm nặng bundle chính.
* **Gói JSON tự tạo:** Hỗ trợ tải file mẫu `.json`, kiểm duyệt chặt định dạng (`validateCustomLanguagePack`: 4–300 câu, đủ 4 đáp án, giới hạn 512 KB) và lưu tiến độ thành thạo riêng theo từng gói (`lexiquest_pack_progress_v1`, tương thích ngược 100% với Save 108 ải tiếng Anh `lexiquest_save_v2`).
* **TTS & AI Giải Thích đa ngôn ngữ:** Hỗ trợ `lang: 'en-US' | 'ja-JP' | 'zh-CN'` ở `/api/audio/tts` + trình duyệt fallback khớp giọng bản xứ; `targetLanguage: 'en' | 'ja' | 'zh'` ở `/api/battle/explain-mistake` tách khóa LRU Cache và giải thích đúng sắc thái trợ từ/Kanji (JA) hoặc Hán tự/Pinyin (ZH).
* **Đấu Trường Lớp Học đa ngôn ngữ:** Bổ sung 2 preset sẵn dùng `ja-jlpt` và `zh-hsk` ngay trong `ClassroomHostView`.

### 🔊 7. Âm Thanh 8-Bit Động, Tay Cầm, Offline Mode, PWA & Cloud Save
* **Nhạc Nền 8-Bit Động (*Dynamic Procedural BGM*) & Bộ Trộn 3 Kênh Âm Thanh (BGM / SFX / Voice):** Tổng hợp trực tiếp bằng Web Audio API với 5 bản phối riêng theo vùng đất/Boss, tự đẩy nhịp độ `1.18x` khi máu dưới 30% và tự giảm âm lượng (ducking) khi phát TTS/Voice Chant. Bảng **Âm Thanh & Điều Khiển** cho phép chỉnh độc lập 3 kênh **BGM / SFX / Voice** (lưu `lexiquest_audio_mixer_v1`), tắt tiếng tổng và nghe thử nhanh.
* **Hỗ Trợ Tay Cầm (*Gamepad API* — Xbox / PlayStation):** Hỗ trợ chuẩn Standard Gamepad (`A/✕, B/○, X/□, Y/△` chọn đáp án/chiêu, `LB/L1` phát lại giọng đọc, `RB/R1` bật/tắt phiên âm Furigana/Pinyin, `D-Pad / Left Stick` điều hướng có lọc deadzone `0.45`, `Start` quay lại). Chỉ chạy vòng lặp `requestAnimationFrame` khi thực sự có tay cầm kết nối (`0%` CPU khi chơi bằng chuột/phím) và chỉ hiển thị huy hiệu `[A] [B] [X] [Y]` lúc cắm tay cầm.
* **Chế Độ Offline Thông Minh & Chống Pause Supabase Free:** Tự phát hiện trạng thái mạng qua `useOnlineStatus` để hiển thị banner **Offline Mode** có thể đóng và khóa mềm các mục cần Internet (`PvP Online`, `Đấu Trường Lớp Học`, `Hầm Ngục Chia Sẻ`, `Cloud Save`) trong khi Chiến dịch 108 ải, Gói ngôn ngữ và Lưu cục bộ vẫn chạy mượt. Backend hỗ trợ `GET /health?db=1` & `GET /api/health/keepalive` (cooldown 10 phút) kết hợp workflow `.github/workflows/supabase-keepalive.yml` (cron 3 ngày/lần lúc `06:00 UTC`) giữ Supabase Free không pause.
* **Giao Diện TopBar Hover Menu & PWA:** Thanh điều hướng gọn gàng dạng Hover Dropdown 2 cột không thanh cuộn; đóng gói PWA (`vite-plugin-pwa` / Workbox) cài đặt toàn màn hình trên PC & điện thoại.
* **Cloud Save Đa Thiết Bị:** Đồng bộ trọn bộ tiến trình giữa các thiết bị qua Supabase bằng **Mã Đồng Bộ 6 ký tự**.

---

## 🏗️ Kiến Trúc Hệ Thống

```text
┌────────────────────────────────────────────────────────────────────────┐
│                      Frontend (React + Vite + PWA)                     │
│  Pixel RPG UI • Cutscene • Voice/Syntax • 300 Gacha • Labyrinth        │
│  Dynamic BGM/SFX • Podcast • CEFR Canvas PNG • Realtime Client         │
└───────────────────┬────────────────────────────────────┬───────────────┘
                    │ REST API (/api/*)                  │ WebSocket
┌───────────────────▼──────────────────────┐   ┌─────────▼───────────────┐
│         Backend (Node.js + Express)      │   │   Supabase Realtime     │
│  • Anti-Cheat & Seeded Daily Dungeon     │   │  • Presence & Broadcast │
│  • Gemini AI (Writing, Vision OCR,       │   │    (Phòng 1v1 & Co-op)  │
│    Roleplay Tavern, Custom Dungeon, TTS) │   └─────────────────────────┘
│  • TTS LRU Cache & Sliding Rate Limiter  │
│  • Cloud Save, PvP, Guilds, Global Raid  │
│  • Healthcheck (/health) ← UptimeRobot   │
└───────────────────┬──────────────────────┘
                    │ Service Role Key (Server-side)
┌───────────────────▼────────────────────────────────────────────────────┐
│                     Database (Supabase PostgreSQL + RLS)               │
│  • daily_dungeon_runs   • tower_leaderboard   • hero_saves             │
│  • pvp_ghosts           • community_dungeons  • global_raid_boss       │
│  • study_guilds         • guild_members                                │
└────────────────────────────────────────────────────────────────────────┘
```

---

## 🛠️ Công Nghệ Sử Dụng

| Lớp | Công nghệ |
| :--- | :--- |
| **Frontend** | React, TypeScript, Tailwind CSS, Vite, `vite-plugin-pwa`, Web Audio API, Web Speech API, HTML5 Canvas, Media Session API |
| **Backend** | Node.js, Express, TypeScript (`tsx`) |
| **AI & Database** | Google Gemini API (Text, Multimodal Vision OCR, TTS), Supabase (PostgreSQL, Row Level Security, Realtime Broadcast/Presence) |
| **Kiểm thử & CI/CD** | Vitest, Playwright E2E (Chromium), Postman Collections, GitHub Actions + itch.io Butler |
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
Tạo file `.env` ở thư mục gốc:

```env
PORT=3000
GEMINI_API_KEY=your_gemini_api_key

# Supabase Server-side (Daily Dungeon, Leaderboard, Cloud Save, PvP, Guilds, Raid)
SUPABASE_URL=https://your-project-id.supabase.co
SUPABASE_SERVICE_ROLE_KEY=your_supabase_service_role_key

# Supabase Client-side Public (Realtime 1v1 & Co-op Boss)
VITE_SUPABASE_URL=https://your-project-id.supabase.co
VITE_SUPABASE_ANON_KEY=your_supabase_public_anon_key
```

### 3. Khởi tạo bảng trên Supabase
Mở **Supabase Dashboard → SQL Editor** và tạo 8 bảng kèm chính sách RLS & quyền `GRANT`:
`daily_dungeon_runs`, `tower_leaderboard`, `hero_saves`, `pvp_ghosts`, `community_dungeons`, `global_raid_boss`, `study_guilds`, `guild_members`.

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
| `GET` | `/api/openapi.json` | Trả về đặc tả OpenAPI 3.0.3 dạng JSON cho toàn bộ API backend. |
| `GET` | `/api-docs` | Giao diện tài liệu tương tác Swagger UI (Dark Theme) cho phép thử trực tiếp mọi endpoint. |
| `POST` | `/api/writing/evaluate` | Chấm điểm câu Trọng Kích & phần Viết Sát Hạch CEFR bằng Gemini AI. |
| `POST` | `/api/audio/tts` | Phát âm từ vựng (tích hợp LRU Cache trả header `X-TTS-Cache: HIT/MISS` và Rate Limit). |
| `POST` | `/api/dungeon/generate` | Gọi Gemini AI sinh Hầm Ngục & bộ từ vựng từ chủ đề hoặc đoạn văn bản. |
| `POST` | `/api/dungeon/generate-from-image` | Gọi Gemini Vision OCR đọc ảnh chụp sách/slide để dựng Hầm Ngục AI. |
| `POST` | `/api/roleplay/turn` | Xử lý lượt đối thoại nhập vai với NPC tại Quán Trọ AI (chấm điểm & gợi ý tự nhiên). |
| `GET/POST` | `/api/daily-dungeon` | Lấy đề Hầm Ngục Ngày (`seed`, `modifier`) và nộp điểm (có Anti-Cheat). |
| `GET/POST` | `/api/leaderboard/tower` | Lấy/cập nhật bảng xếp hạng Tháp Vô Tận theo tuần kèm `loadoutSnapshot`. |
| `POST/GET` | `/api/cloud-save/push`, `/:code` | Đồng bộ và tải dữ liệu nhân vật đa thiết bị qua mã 6 ký tự. |
| `GET/POST` | `/api/pvp/*` | Đăng ký Bóng Ma, tìm đối thủ ngang Elo và ghi nhận kết quả Đấu Trường PvP. |
| `GET/POST` | `/api/community-dungeons/*` | Tìm kiếm, chia sẻ, thả tim và thống kê lượt chơi Hầm Ngục Cộng Đồng. |
| `GET/POST` | `/api/global-raid/*` | Lấy trạng thái World Boss tuần và gửi sát thương trừ máu chung toàn server. |
| `GET/POST` | `/api/guilds/*` | Tạo/gia nhập/rời Bang Hội Học Tập, điểm danh, cống hiến tuần và BXH Top 20 Bang. |

---

## 🧭 Unified 5-Workbench UI Architecture & Quick-Travel Navigation (Đợt 39)

LexiQuest v2.0 tái cấu trúc xương sống điều hướng thành **3 lớp Screen Stack + `inert` (`src/utils/screenStack.ts`, `src/context/ScreenStackContext.tsx`)**:

* **Thanh Đỉnh Tối Giản (`TopBar.tsx`)**: Loại bỏ hoàn toàn hover menu cũ; hiển thị 1 hàng gọn (`h-12` Desktop / `h-10` Mobile) gồm nút về Thị Trấn + `Lv`, 3 tài nguyên cốt lõi (`Vàng · Mảnh · Cuộn`), viên thuốc gói ngôn ngữ (`EN / JA / ZH`), nút **Nhảy Nhanh (`Ctrl+K` / `M`)** và nút **Hệ Thống**.
* **Thị Trấn 5 Trụ Cột (`TownHubView.tsx`) & Mobile Bottom Nav (`MobileBottomNav.tsx`)**: Dải hành động ưu tiên 1 cú bấm (**Tiếp Tục Chiến Đấu** + **Ôn FSRS Đến Hạn** + **Vòng Tiến Độ Ngày 0–100**), lưới 5 công trình đại diện cho đúng 5 Workbench (`Adventure Atlas · Hero & Armory · Scholar Academy · Guild & Arena Hall · Chronicle & Codex`) + 1 `System Quick Drawer` (đúng **6 ranh giới `React.lazy()`**).
* **Lọc Ngữ Cảnh Ngôn Ngữ Đích & Kỷ Luật Thông Báo 3 Tầng**: `workbenchCatalog.ts` tự ẩn công cụ Nhật/Trung khi học `EN` và ngược lại khi học `JA/ZH`; `notificationDiscipline.ts` giới hạn tối đa **1 chấm đỏ khẩn cấp (`#FB7185`)** theo ưu tiên `unfinished_maze > room_invite > save_or_pwa_alert`.

## 🎯 Spatial Battle HUD, Contextual Phase Overlay, itch.io iframe Guards & Mobile VisualViewport Keyboard (Đợt 40)

* **Bố Cục Chiến Đấu 3 Tầng Neo Trực Quan (`battleViewportLayout.ts`, `BattleLeftWing.tsx`, `BattleRightWing.tsx`, `SpatialArenaOverlays.tsx`)**: Khóa khung `1280×720` (`48 + 360 + 312 = 720 px`, **`0 px` cuộn dọc**) với Canvas phóng nguyên bội `2×` (`400×176` → `800×352`), `itch_960_mode_b` (`320×128` @ `2×`), `itch_960_mode_a` (`400×176` @ `1×` cho đoạn đọc dài / Ruby Nhật–Trung), và `mobile_portrait` (`352×176` @ `1×`, hết hẳn tràn ngang `25 px` trên `375×812`).
* **Ghost Preview Arrow & Vòng Cung Nộ Linh Thú**: Rê chuột/focus vào kỹ năng dự báo trước vị trí đích trên thanh *Focus Overdrive* (`previewFocusOverdriveTarget`); Vòng cung SVG ôm chân dung Linh Thú; dải trạng thái nén tối đa 4 icon + nút **`+N`** mở `SmartTooltip` (`@floating-ui/react`) / `BottomSheet` (`subSheet` Đợt 39).
* **Lớp Phủ Làm Mờ Theo Pha (*Contextual Phase Overlay*)**: Khi vào pha ngôn ngữ chuyên sâu (*Bút Pháp*, *Kiếm Khí*, *Giả Kim Hình Vị*, *Hợp Thành Bộ Thủ*, *Trọng Kích viết*, *Voice Chant*, *Syntax Weaver*), hai cánh HUD tự mờ `opacity-20` + `inert` để nhường trọng tâm màn hình.
* **Vá 5 Lỗi `iframe` itch.io & Bàn Phím Ảo Mobile (`iframeGuard.ts`, `useVisualViewportKeyboard.ts`)**: Tự lấy lại focus khi click trong `iframe`, chặn cuộn trang cha với `Space`/`Arrow` khi không gõ input, mở khóa `AudioContext` đúng 1 lần ở cử chỉ đầu tiên, hỗ trợ fullscreen an toàn, và thu gọn sân đấu còn dải mini `48 px` khi bàn phím ảo Mobile mở (`interactive-widget=resizes-content`).

## 🎮 Full Gamepad Ecosystem, 300-Item Virtualized Grid & 5 Controller Fallbacks (Đợt 41)

* **Nhận Diện `VID/PID` & Chống Nhấp Nháy *Steam Input* (`src/utils/inputDeviceManager.ts`, `src/utils/gamepadController.ts`)**: Tự nhận diện **Sony PlayStation (`054c`)**, **Nintendo (`057e`)**, và **Microsoft Xbox (`045e`)** kèm override thủ công cho Safari và công tắc đảo phím Xác nhận/Quay lại (Nintendo); lưu tại `lexiquest_input_prefs_v1` (đồng bộ cùng `desktopRuntime` save bundle). Bỏ qua hoàn toàn `mouse_move` để không nhấp nháy HUD khi chuột xê dịch.
* **Điều Hướng Tiêu Điểm Không Gian (`@noriginmedia/norigin-spatial-navigation`)**: `SpatialNavProvider` làm cầu nối Gamepad → Spatial Navigation / `ScreenStackContext`, chỉ báo đa tín hiệu chuẩn XAG 113 (`.lq-spatial-focused`), tích hợp tại `TownHubView`, `WorkbenchShell`, `QuickTravelDrawer` và bản đồ nhánh DAG 3 tầng `LabyrinthModal`.
* **Ảo Hóa Lưới 300 Món Gacha (`@tanstack/react-virtual`, `src/utils/virtualGridFocus.ts`)**: Ảo hóa theo hàng (`overscan: 3`, 2 cột Mobile → 4–5 cột Desktop) cho Bách Khoa `X/300` & Hành trang Lò Rèn, kèm *Data-Driven Roving Focus* không bọc vòng 4 mép (chuẩn XAG 112) giữ chắc tiêu điểm tới tận món `#300`.
* **5 Phương Án Dự Phòng Tay Cầm (`src/utils/gamepadFallbacks.ts`)**: (1) *Sentence Builder Chunks* cho Viết Trọng Kích, (2) *Guided Reply Blueprints* cho AI Đấu Khẩu, (3) *Stroke-Order Rhythm* trích từ `medians` cho Bút Pháp Thiên Giới, (4) *Analog Tone Contour* bằng cần phải cho Kiếm Khí Thanh Điệu, và (5) *Mobile QR / Sync Code Handoff* (SVG QR thuần TS + nút `RB` làm mới) cho Hầm Ngục Tài Liệu.

---

## 🧪 Kiểm Thử & Chất Lượng Mã Nguồn

Dự án tích hợp hệ thống kiểm thử đơn vị bằng **Vitest**, kiểm thử Smoke chống màn hình đen, bộ kiểm thử trình duyệt thực tế **Playwright E2E (Chromium)** cùng **Postman Collections** trong `src/postman/`:

```bash
# Chạy toàn bộ unit test (chiến đấu, voice/syntax, gacha 300, lore, endgame, build, community, labyrinth, realtime/guilds, OCR/CEFR/BGM...)
npm test

# Kiểm tra lỗi kiểu TypeScript
npm run lint

# Build bản production (kèm PWA manifest & Service Worker)
npm run build

# Chạy smoke test chống màn hình đen trên bản dist/
npm run test:smoke

# Chạy bộ Playwright Responsive & Overlap Layout Guard (Đợt 42)
npm run test:layout

# Chạy bộ kiểm thử Playwright E2E (Chromium headless trên vite preview)
npm run test:e2e

# Tự động chụp lại 4 ảnh Showcase v2.0 vào docs/screenshots/
npm run screenshots:capture

# Đóng gói bản HTML5 cho itch.io
npm run build:itch

# Build frontend tương đối (./) cho Desktop Tauri v2
npm run build:desktop

# Chạy / build ứng dụng Desktop Windows (Tauri v2, yêu cầu Rust cục bộ)
npm run desktop:dev
npm run desktop:build
```

---

## 🎨 Pixel 9-Slice Theme, Multi-Script Typography, WCAG AA/AAA & Playwright Layout Guard (Đợt 42)

* **Khung viền Pixel 9-Slice (`src/styles/pixelTheme.css`):** 3 lớp viền SVG pixel `16×16` sắc nét (`.lq-panel-9slice`, `.lq-panel-9slice-gold`, `.lq-panel-9slice-danger`) cùng họa tiết sọc chéo `.lq-pattern-overheat`.
* **Typography lai đa hệ chữ & `<RubyText />`:** Google Fonts `display=swap` (`unicode-range` subsetting: `DotGothic16`, `Be Vietnam Pro`, `Noto Sans JP/SC`) kèm fallback hệ thống CJK offline và component `src/components/ui/RubyText.tsx` hiển thị Furigana/Pinyin liền mạch, tương thích chế độ Tự Mờ Dần Giàn Giáo.
* **Bảng màu kép WCAG AA/AAA & Trợ năng XAG:** `src/utils/wcagDesignTokens.ts` bảo đảm `>= 4.5:1` AA (nâng bậc Sử Thi từ `#A855F7` lên `#C084FC ✦`), `>= 7.0:1` AAA ở chế độ Tương phản cao, mã hóa kép màu + hình khối/kiểu nét cho Gacha, Khóa Chiêu, Focus Overdrive và Canvas `ToneBladeModal`. Cài đặt trợ năng lưu tại `lexiquest_a11y_prefs_v1` (đồng bộ qua `desktopRuntime.ts`).
* **Playwright Layout Guard (`e2e/layout-guard.spec.ts`):** Tự động kiểm tra `0 px` cuộn dọc trên Battle `1280×720`, `0` giao cắt `boundingBox` giữa các cụm HUD, `0 px` tràn ngang trên itch.io `960×540` & Mobile `375×812` và nút chạm `>= 44×44 px` trên CI.

---

## 🖥️ Desktop App (Tauri v2 — Windows `.exe` / `.msi`)

LexiQuest hỗ trợ đóng gói thành ứng dụng **Desktop Windows** siêu nhẹ bằng **Tauri v2** (WebView2, tối ưu `lto = true`, `opt-level = "s"`, `strip = true`) với:

* **Tự động điều hướng API & CORS:** Lớp `src/utils/desktopRuntime.ts` (thuần TypeScript, không làm nặng bundle web) tự nhận diện môi trường Tauri (`__TAURI_INTERNALS__` / `__TAURI__`) để gọi thẳng backend Render (`https://lexiquest-1.onrender.com`). Backend `server.ts` cho phép đầy đủ origin Tauri v2 (`http://tauri.localhost`, `https://tauri.localhost`, `tauri://localhost`).
* **Toàn màn hình (`F11`) & Sao lưu Save `.json`:** Phím tắt `F11` / nút **Toàn MH** trên TopBar và mục **Sao Lưu & Khôi Phục Save Cục Bộ** (xuất/nhập `lexiquest-save-YYYYMMDD.json` có kiểm duyệt an toàn) trong bảng **Âm Thanh & Điều Khiển**.
* **Pipeline GitHub Actions tự động:** Workflow `.github/workflows/release-desktop.yml` build cả bộ cài NSIS (`.exe`) và WiX (`.msi`) trên `windows-latest` khi đẩy tag `v*` hoặc chạy thủ công `workflow_dispatch`.
* Xem hướng dẫn chi tiết, cách đẩy lên itch.io (`:win`) và checklist **Steam Free Demo** tại [`docs/DESKTOP_RELEASE.md`](docs/DESKTOP_RELEASE.md).

---

## ☁️ Triển Khai & Giám Sát

* **Hosting:** Tự động deploy lên **Render** mỗi khi push code lên nhánh `main`.
* **Health Check Path:** Cấu hình `/health` trong phần **Settings → Health Checks** của Render.
* **Uptime Monitoring:** Giám sát 24/7 bằng **UptimeRobot** với chu kỳ 5 phút/lần vào `https://lexiquest-1.onrender.com/health`.

---

## 📄 Giấy Phép

Dự án được phát triển cho mục đích học tập và nghiên cứu cá nhân bởi **Nguyễn Việt Hoàng ([@hoangnhe205](https://github.com/hoangnhe205))**.