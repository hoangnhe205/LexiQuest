# Hướng Dẫn Đóng Gói & Phát Hành Đa Nền Tảng (itch.io & Android Capacitor)

Tài liệu này hướng dẫn xuất bản **LexiQuest** dưới dạng game HTML5 trên **itch.io** và ứng dụng **Android (`.apk` / `.aab`)** thông qua **Capacitor**, kết nối chung về backend Render (`https://lexiquest-1.onrender.com`).

---

## A. Đóng Gói & Upload HTML5 Lên itch.io

1. **Build gói HTML5 tương đối & nén ZIP tự động:**
   ```bash
   npm run build:itch
   ```
   Lệnh này sẽ:
   - Đặt `BUILD_TARGET=itch` (dùng `base: './'` và tắt Service Worker PWA để không vướng sandbox iframe).
   - Đặt `VITE_API_BASE_URL=https://lexiquest-1.onrender.com` để mọi lời gọi `/api/...` trỏ thẳng về backend Render (có thể ghi đè bằng biến môi trường `VITE_API_BASE_URL` nếu bạn dùng domain khác).
   - Chạy `scripts/package-itch.mjs` kiểm tra `dist/index.html` và tạo file `lexiquest-itch-html5.zip` ở thư mục gốc.

2. **Upload lên itch.io:**
   - Truy cập trang tạo/chỉnh sửa dự án trên itch.io.
   - Ở mục **Kind of project**, chọn **HTML**.
   - Upload file `lexiquest-itch-html5.zip` và tick **This file will be played in the browser**.
   - **Viewport dimensions:** nhập **`1280` x `720`** (khuyến nghị bật **Automatically start on page load**).
   - Tick bật **Fullscreen button** (và **Mobile friendly** nếu muốn hỗ trợ chạm trên điện thoại).
   - Bấm **Save & view page** để kiểm tra. Backend Render đã mở sẵn CORS cho `*.itch.io`, `*.itch.zone` và `*.ssl.hwcdn.net`.

---

## B. Đóng Gói Android (`.apk` / `.aab`) Bằng Capacitor & Android Studio

### Yêu cầu trước khi bắt đầu
- Đã cài **Node.js 18+** và **Android Studio** (kèm Android SDK & JDK 17+).
- File cấu hình gốc `capacitor.config.ts` đã được thiết lập sẵn (`appId: 'vn.lexiquest.rpg'`, `appName: 'LexiQuest'`, `webDir: 'dist'`, `server.androidScheme: 'https'`).

### Các bước thực hiện

1. **Cài đặt các gói Capacitor vào dự án (chỉ cần làm 1 lần):**
   ```bash
   npm install @capacitor/core
   npm install -D @capacitor/cli @capacitor/android
   ```

2. **Build bản web tối ưu cho Android (tắt Service Worker, trỏ API về Render):**
   ```bash
   npm run build:android
   ```

3. **Khởi tạo nền tảng Android (chỉ cần chạy lần đầu):**
   ```bash
   npx cap add android
   ```

4. **Đồng bộ mã nguồn `dist/` sang dự án Android mỗi khi cập nhật code:**
   ```bash
   npm run build:android
   npx cap sync android
   ```

5. **Mở Android Studio để chạy thử & xuất `.apk` / `.aab`:**
   ```bash
   npx cap open android
   ```
   Trong Android Studio:
   - Chạy thử trên máy ảo hoặc điện thoại thật bằng nút **Run (▶)**.
   - Để xuất file cài đặt thử nghiệm: **Build → Build Bundle(s) / APK(s) → Build APK(s)**.
   - Để phát hành lên Google Play Store: **Build → Generate Signed Bundle / APK → Android App Bundle (`.aab`)** và ký bằng Keystore của bạn.
