# Hướng Dẫn Đóng Gói & Phát Hành (Web/PWA Render & HTML5 itch.io)

Tài liệu này hướng dẫn phát hành **LexiQuest** trên hai kênh chính: **Web/PWA (Render)** và **HTML5 (itch.io + Butler)**, dùng chung backend Render (`https://lexiquest-1.onrender.com`).

---

## A. Web / PWA (Render)

1. **Build & Kiểm Tra Trước Khi Deploy:**
   ```bash
   npm test
   npm run lint
   npm run build
   npm run test:smoke
   ```
   - `VitePWA` tự bật ở chế độ web mặc định (`BUILD_TARGET=web`), sử dụng Workbox (`cleanupOutdatedCaches: true`, `clientsClaim: true`, `skipWaiting: true`) và loại trừ `/api/*`, `/health` khỏi cache.
   - Cơ chế tự phục hồi chunk cũ (`src/utils/pwaRecovery.ts`) tự dọn Service Worker/cache cũ và reload tối đa 1 lần trong 30 giây nếu người dùng mở tab cũ gặp `vite:preloadError` hoặc `ChunkLoadError` (giữ nguyên toàn bộ `localStorage` Save Game).
   - Khi có bản cập nhật mới, `PwaUpdateBanner` hiển thị thông báo nổi để người chơi tải lại ngay.

2. **Chạy Production Server:**
   ```bash
   npm start
   ```

---

## B. HTML5 (itch.io & Tự Động Hóa Qua Butler)

1. **Build & Đóng Gói Thủ Công:**
   ```bash
   npm run build:itch
   ```
   Lệnh này sẽ:
   - Đặt `BUILD_TARGET=itch` (dùng `base: './'` và tắt Service Worker PWA để không vướng sandbox iframe).
   - Đặt `VITE_API_BASE_URL=https://lexiquest-1.onrender.com` để mọi lời gọi `/api/...` trỏ thẳng về backend Render.
   - Chạy `scripts/package-itch.mjs` kiểm tra `dist/index.html`, dùng `tar` trên Windows (hoặc `zip` trên Linux/macOS) tạo `lexiquest-itch-html5.zip` (> 100 KB) ở thư mục gốc.

2. **Cấu Hình Trang Dự Án itch.io (Lần Đầu):**
   - Truy cập trang chỉnh sửa dự án trên itch.io (`hoangnhe205/lexiquest`).
   - Ở mục **Kind of project**, chọn **HTML**.
   - Upload `lexiquest-itch-html5.zip` (hoặc để CI Butler đẩy trực tiếp thư mục `dist/`) và tick **This file will be played in the browser**.
   - **Viewport dimensions:** **`1280` x `720`** (khuyến nghị bật **Automatically start on page load** và **Fullscreen button**).
   - Backend Render đã mở CORS cho `*.itch.io`, `*.itch.zone` và `*.ssl.hwcdn.net`.

3. **Tự Động Đẩy Lên itch.io Bằng GitHub Actions + Butler:**
   - Workflow `.github/workflows/ci-and-itch.yml` chạy trên `ubuntu-latest` (Node 22) mỗi khi `push` hoặc `pull_request` vào `main`:
     `npm ci` → `npm test` → `npm run lint` → `npm run build` → `npm run test:smoke` → `npm run build:itch`.
   - Khi `push` lên `main` và repository có secret `BUTLER_API_KEY`, CI tự tải `butler` và đẩy thẳng lên kênh `hoangnhe205/lexiquest:html5` với version là short commit SHA.
