# LexiQuest — Ứng dụng Web Học Tiếng Anh Nhập Vai (RPG) Tích Hợp AI

**Live Demo:** https://lexiquest-1.onrender.com/

## 1. Giới thiệu
LexiQuest là ứng dụng học tiếng Anh 4 kỹ năng (**Nghe, Nói, Đọc, Viết**) kết hợp cơ chế chiến đấu nhập vai theo lượt (Turn-based RPG), thuật toán lặp lại ngắt quãng (**SRS**) và trí tuệ nhân tạo đa phương thức (**Google Gemini AI**).

## 2. Kiến trúc Hệ thống & Công nghệ
* **Frontend:** React, TypeScript, Vite, Tailwind CSS, Web Speech API (nhận diện giọng nói & chấm phát âm từng từ), Web Audio API (nhạc nền Chiptune & SFX), PWA Manifest.
* **Backend:** Node.js, Express, RESTful API (JSON/HTTP), Rate Limiting & Graceful Fallback.
* **AI Integration:** Google Gemini 2.5 Flash (chấm điểm câu viết tự luận, chuyển văn bản thành giọng nói TTS, trích xuất từ vựng từ ảnh OCR, từ điển ngữ cảnh trong trận).
* **Database & Cloud:** Supabase (PostgreSQL, Row Level Security, RPC Functions), GitHub Actions CI, triển khai trên Render.

## 3. Cấu trúc Thư mục Chính
```text
├── src/
│   ├── components/       # Giao diện đấu trường (BattleArena), Lò rèn, Tháp Vô Tận, Bang hội
│   ├── utils/            # Logic tính chỉ số RPG, SRS, chấm phát âm, Boss Phase 2
│   └── data/             # Bộ 108 ải & kho từ vựng theo chuẩn CEFR (A1 - B2)
├── server.ts             # Express REST API & tích hợp Google Gemini AI
├── supabase/             # Lược đồ PostgreSQL, RLS policies, RPC & SQL audit queries
├── postman/              # Bộ Postman Collection & automated test scripts
├── docs/                 # Tài liệu QA Test Cases & Bug Report log
└── .github/workflows/    # CI/CD pipeline kiểm tra TypeScript & Build tự động