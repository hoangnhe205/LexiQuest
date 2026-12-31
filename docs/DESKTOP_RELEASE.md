# 🖥️ Phát Hành LexiQuest Desktop (Tauri v2 — Windows `.exe` / `.msi`)

Tài liệu này hướng dẫn cách build, kiểm thử và phân phối phiên bản Desktop Windows của **LexiQuest** đóng gói bằng **Tauri v2** (WebView2, tối ưu release siêu nhẹ).

---

## 1. Cách Chạy Build Tự Động Trên GitHub Actions (Khuyên Dùng)

Không cần cài Rust cục bộ — toàn bộ quy trình đóng gói chạy trên `windows-latest` qua workflow [`.github/workflows/release-desktop.yml`](../.github/workflows/release-desktop.yml):

### A. Build thử nghiệm ra Artifact (an toàn, không tạo Release)
1. Mở tab **Actions** trên GitHub.
2. Chọn workflow **Release Desktop (Tauri v2 Windows)**.
3. Bấm **Run workflow**:
   - Để `publish_release` = `false` (mặc định).
4. Chờ workflow hoàn tất (~5–8 phút lần đầu, nhanh hơn ở các lần sau nhờ `swatinem/rust-cache@v2`).
5. Tải bộ cài ở mục **Artifacts → `lexiquest-windows-installers`** (lưu 14 ngày):
   - `LexiQuest_3.0.0_x64-setup.exe` (NSIS Installer)
   - `LexiQuest_3.0.0_x64_en-US.msi` (WiX MSI Installer)

### B. Phát hành chính thức qua Git Tag (`v*`)
```bash
git tag v3.0.0
git push origin v3.0.0
```
Workflow sẽ tự build cả `.exe` và `.msi`, tạo **GitHub Release** đính kèm file cài đặt và đồng thời lưu Artifact dự phòng.

> **Lưu ý API & CORS:** Bản Desktop tự động trỏ API về `https://lexiquest-1.onrender.com` qua `resolveApiUrl()` (`src/utils/desktopRuntime.ts`) và biến môi trường `VITE_API_BASE_URL` trong workflow. Backend đã mở CORS cho các origin Tauri v2: `http://tauri.localhost`, `https://tauri.localhost`, `tauri://localhost`.

---

## 2. Build Cục Bộ (Khi Muốn Cài Rust)

Yêu cầu trên Windows:
- **Node.js 22+**
- **Rust stable** (`winget install Rustlang.Rustup` hoặc [rustup.rs](https://rustup.rs))
- **Visual Studio C++ Build Tools** (Desktop development with C++)
- **WebView2 Runtime** (có sẵn trên Windows 10/11 mới)

Các lệnh tiện ích trong `package.json`:

```bash
# Build frontend dùng đường dẫn tương đối ./ cho Tauri (tắt Service Worker PWA)
npm run build:desktop

# Chạy dev mode cửa sổ Desktop Tauri v2
npm run desktop:dev

# Build bộ cài Windows (.exe / .msi) cục bộ
npm run desktop:build
```

Đầu ra bộ cài nằm tại:
- `src-tauri/target/release/bundle/nsis/*.exe`
- `src-tauri/target/release/bundle/msi/*.msi`

Nếu muốn tạo lại bộ icon pixel từ `scripts/generate-desktop-icons.mjs`:
```bash
node scripts/generate-desktop-icons.mjs
```

---

## 3. Đẩy Bản Windows Lên itch.io Qua Butler

Sau khi tải artifact từ GitHub Actions (hoặc build cục bộ), giải nén hoặc trỏ Butler tới thư mục chứa bộ cài/file `.exe` Windows:

```bash
# Đăng nhập lần đầu
butler login

# Đẩy bản Windows lên channel :win của dự án hoangnhe205/lexiquest
butler push ./path-to-windows-build hoangnhe205/lexiquest:win --userversion 3.0.0
```

Trên trang quản trị itch.io (**Edit Game → Uploads**):
- Đánh dấu bản upload channel `win` là **Windows** (Executable).
- Khuyến nghị ghi chú: người chơi có thể **Xuất file Save (`.json`)** từ bản Web trong mục **Âm Thanh & Điều Khiển → Sao Lưu & Khôi Phục Save Cục Bộ**, sau đó **Nhập file Save (`.json`)** vào bản Desktop.

---

## 4. Checklist Chuẩn Bị Đóng Gói **Steam Free Demo** (Steamworks / SteamPipe)

- [ ] Đăng ký tài khoản **Steamworks Partner** và tạo App ID cho *LexiQuest* + App ID **Free Demo**.
- [ ] Tải **Steamworks SDK** (`tools/ContentBuilder/builder/steamcmd.exe`).
- [ ] Tạo tệp kịch bản `app_build_<APPID>.vdf` và `depot_build_<DEPOTID>.vdf` trỏ `ContentRoot` vào thư mục chứa file thực thi `lexiquest.exe` (build portable hoặc giải nén từ bản NSIS).
- [ ] Cấu hình **Steam Launch Option**:
  - Executable: `lexiquest.exe`
  - OS: `Windows 64-bit`
- [ ] Bật **Steam Auto-Cloud** (tùy chọn) cho thư mục dữ liệu WebView2 hoặc hướng dẫn người chơi dùng tính năng **Sao Lưu & Khôi Phục Save Cục Bộ (`.json`)** / **Cloud Save 6 ký tự** sẵn có.
- [ ] Chạy thử bản **Demo** trên máy Windows sạch (không có Node/Rust) để kiểm chứng:
  - Phím tắt `F11` toàn màn hình & nút **Toàn MH** trên TopBar.
  - Kết nối backend Render (`https://lexiquest-1.onrender.com`) không bị lỗi CORS cho TTS, AI Giải Thích Tại Sao, Đấu Trường Lớp Học, Từ Bắt Web & Cloud Save.
  - Chế độ Offline vẫn chơi tốt Chiến dịch 108 ải & Gói ngôn ngữ (EN / JA / ZH).
- [ ] Upload build lên nhánh `default` (hoặc `staging` để QA) bằng:
  ```bash
  steamcmd.exe +login <STEAM_USER> +run_app_build ./app_build_<APPID>.vdf +quit
  ```
- [ ] Hoàn thiện Store Page (capsule art, 5+ screenshots 1920×1080, trailer gameplay, mô tả song ngữ EN/VI) trước khi bấm **Release Demo**.
