# Hướng Dẫn Nạp Spritesheet PNG & Nền Parallax Cho LexiQuest

LexiQuest hỗ trợ nạp **spritesheet PNG thật** (ví dụ tải từ itch.io như *Legacy Fantasy*, *Pixel Crawler*, *Medieval Warrior Pack*) và tự động dự phòng sang đồ họa Pixel Code nếu thiếu file ảnh.

## 1. Quy Ước Thư Mục (`public/sprites/`)

```text
public/sprites/
├── manifest.json          # Khai báo đường dẫn & khung cắt spritesheet
├── hero/
│   └── knight.png         # Spritesheet Hiệp Sĩ (khóa: "hero" hoặc "knight")
├── monsters/
│   ├── slime.png          # Theo mã sprite quái (slime, goblin, wolf, chronos, obsidian_dragon...)
│   └── goblin.png
├── companions/
│   └── ink_dragon.png     # Theo mã Linh Thú (ink_dragon, chronos_owl, lexicon_fox, ink_slime)
└── bg/
    ├── meadow_night/
    │   ├── layer0.png     # Bầu trời (depth 0.08)
    │   ├── layer1.png     # Núi xa (depth 0.25)
    │   ├── layer2.png     # Cây / bia đá trung cảnh (depth 0.55)
    │   └── layer3.png     # Đường đá / cỏ mặt đất (depth 1.0)
    ├── clockwork_dusk/
    ├── obsidian_citadel/
    └── astral_raid/
```

## 2. Cấu Hình Mẫu `public/sprites/manifest.json`

Bạn có thể mở **🎨 Đồ Họa & Spritesheet** ngay trong thanh công cụ trên cùng của game để tải ảnh PNG từ máy, cắt khung trực tiếp và bấm **Copy JSON cho manifest.json**.

```json
{
  "version": 1,
  "sprites": {
    "hero": {
      "id": "hero",
      "src": "/sprites/hero/knight.png",
      "frameWidth": 64,
      "frameHeight": 64,
      "anchorX": 0.5,
      "anchorY": 1,
      "scale": 1,
      "offsetY": 0,
      "animations": {
        "idle": { "row": 0, "startCol": 0, "frames": 4, "fps": 6, "loop": true },
        "slash": { "row": 1, "startCol": 0, "frames": 5, "fps": 12, "loop": false },
        "hurt": { "row": 2, "startCol": 0, "frames": 3, "fps": 10, "loop": false }
      }
    },
    "slime": {
      "id": "slime",
      "src": "/sprites/monsters/slime.png",
      "frameWidth": 32,
      "frameHeight": 32,
      "anchorX": 0.5,
      "anchorY": 1,
      "scale": 1.25,
      "animations": {
        "idle": { "row": 0, "startCol": 0, "frames": 4, "fps": 6, "loop": true },
        "attack": { "row": 1, "startCol": 0, "frames": 4, "fps": 10, "loop": false },
        "hurt": { "row": 2, "startCol": 0, "frames": 2, "fps": 8, "loop": false }
      }
    }
  },
  "backgrounds": {
    "meadow_night": {
      "layer0": "/sprites/bg/meadow_night/layer0.png",
      "layer1": "/sprites/bg/meadow_night/layer1.png",
      "layer2": "/sprites/bg/meadow_night/layer2.png",
      "layer3": "/sprites/bg/meadow_night/layer3.png"
    }
  }
}
```
