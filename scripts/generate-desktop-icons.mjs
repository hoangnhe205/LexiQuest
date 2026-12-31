import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '..');
const outDir = path.resolve(rootDir, 'src-tauri', 'icons');

/**
 * 16x16 pixel-art golden sword with sky-blue hilt gem on dark #0b0f19 canvas
 * with #26314c frame — matches extension/icons/icon128.png.
 *
 * Palette:
 *   '.' = outer border (#26314c)
 *   ' ' = dark background (#0b0f19)
 *   'y' = bright gold blade (#ffe066)
 *   'g' = warm gold accent (#f59f00)
 *   'd' = bronze shadow edge (#d97706)
 *   'b' = wood grip (#92400e)
 *   'c' = sky-blue gem (#38bdf8)
 */
const SWORD_GRID = [
  '................',
  '.              .',
  '.           yyg.',
  '.          yyyg.',
  '.         yyyd .',
  '.        yyyd  .',
  '.       yyyd   .',
  '.      yyyd    .',
  '.   g yyyd     .',
  '.   ggyyyd     .',
  '.    gcgd      .',
  '.   ggd g      .',
  '.  gbgg        .',
  '. gbg          .',
  '. gg           .',
  '................',
];

const PALETTE = {
  '.': [0x26, 0x31, 0x4c, 0xff],
  ' ': [0x0b, 0x0f, 0x19, 0xff],
  y: [0xff, 0xe0, 0x66, 0xff],
  g: [0xf5, 0x9f, 0x00, 0xff],
  d: [0xd9, 0x77, 0x06, 0xff],
  b: [0x92, 0x40, 0x0e, 0xff],
  c: [0x38, 0xbd, 0xf8, 0xff],
};

function renderRgba(size) {
  const buf = Buffer.alloc(size * size * 4);
  const gridH = SWORD_GRID.length;
  const gridW = SWORD_GRID[0].length;

  for (let y = 0; y < size; y += 1) {
    const srcY = Math.min(gridH - 1, Math.floor((y * gridH) / size));
    const row = SWORD_GRID[srcY];
    for (let x = 0; x < size; x += 1) {
      const srcX = Math.min(gridW - 1, Math.floor((x * gridW) / size));
      const ch = row[srcX] ?? ' ';
      const [r, g, b, a] = PALETTE[ch] ?? PALETTE[' '];
      const off = (y * size + x) * 4;
      buf[off] = r;
      buf[off + 1] = g;
      buf[off + 2] = b;
      buf[off + 3] = a;
    }
  }
  return buf;
}

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n += 1) {
    let c = n;
    for (let k = 0; k < 8; k += 1) {
      c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
    }
    table[n] = c >>> 0;
  }
  return table;
})();

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i += 1) {
    c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function pngChunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const typeBuf = Buffer.from(type, 'ascii');
  const crcBuf = Buffer.alloc(4);
  const crcInput = Buffer.concat([typeBuf, data]);
  crcBuf.writeUInt32BE(crc32(crcInput), 0);
  return Buffer.concat([len, typeBuf, data, crcBuf]);
}

function encodePngRgba(width, height, rgba) {
  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);

  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // color type: RGBA
  ihdr[10] = 0; // compression
  ihdr[11] = 0; // filter
  ihdr[12] = 0; // interlace

  const stride = width * 4;
  const raw = Buffer.alloc((stride + 1) * height);
  for (let y = 0; y < height; y += 1) {
    raw[y * (stride + 1)] = 0; // filter type None
    rgba.copy(raw, y * (stride + 1) + 1, y * stride, (y + 1) * stride);
  }

  const idat = zlib.deflateSync(raw, { level: 9 });
  return Buffer.concat([
    signature,
    pngChunk('IHDR', ihdr),
    pngChunk('IDAT', idat),
    pngChunk('IEND', Buffer.alloc(0)),
  ]);
}

/**
 * Encodes a 32-bit BGRA bottom-up DIB image (with zeroed 1-bit AND mask)
 * for classic Windows ICO entries (16, 32, 48).
 */
function encodeIcoDibEntry(size, rgba) {
  const headerSize = 40;
  const xorSize = size * size * 4;
  const maskRowBytes = Math.ceil(size / 32) * 4;
  const andSize = maskRowBytes * size;
  const dib = Buffer.alloc(headerSize + xorSize + andSize);

  dib.writeUInt32LE(headerSize, 0); // biSize
  dib.writeInt32LE(size, 4); // biWidth
  dib.writeInt32LE(size * 2, 8); // biHeight (XOR + AND)
  dib.writeUInt16LE(1, 12); // biPlanes
  dib.writeUInt16LE(32, 14); // biBitCount
  dib.writeUInt32LE(0, 16); // biCompression = BI_RGB
  dib.writeUInt32LE(xorSize + andSize, 20); // biSizeImage

  for (let y = 0; y < size; y += 1) {
    const dstY = size - 1 - y; // bottom-up
    for (let x = 0; x < size; x += 1) {
      const srcOff = (y * size + x) * 4;
      const dstOff = headerSize + (dstY * size + x) * 4;
      dib[dstOff] = rgba[srcOff + 2]; // B
      dib[dstOff + 1] = rgba[srcOff + 1]; // G
      dib[dstOff + 2] = rgba[srcOff]; // R
      dib[dstOff + 3] = rgba[srcOff + 3]; // A
    }
  }

  return dib;
}

function encodeMultiResIco(entries) {
  const count = entries.length;
  const dirHeader = Buffer.alloc(6);
  dirHeader.writeUInt16LE(0, 0); // reserved
  dirHeader.writeUInt16LE(1, 2); // type: 1 = ICO
  dirHeader.writeUInt16LE(count, 4);

  const dirEntries = [];
  const payloads = [];
  let offset = 6 + count * 16;

  for (const { size, data } of entries) {
    const entry = Buffer.alloc(16);
    entry[0] = size >= 256 ? 0 : size;
    entry[1] = size >= 256 ? 0 : size;
    entry[2] = 0; // palette count
    entry[3] = 0; // reserved
    entry.writeUInt16LE(1, 4); // planes
    entry.writeUInt16LE(32, 6); // bpp
    entry.writeUInt32LE(data.length, 8);
    entry.writeUInt32LE(offset, 12);
    dirEntries.push(entry);
    payloads.push(data);
    offset += data.length;
  }

  return Buffer.concat([dirHeader, ...dirEntries, ...payloads]);
}

fs.mkdirSync(outDir, { recursive: true });

const pngTargets = [
  { file: '32x32.png', size: 32 },
  { file: '128x128.png', size: 128 },
  { file: '128x128@2x.png', size: 256 },
  { file: 'icon.png', size: 512 },
];

for (const { file, size } of pngTargets) {
  const png = encodePngRgba(size, size, renderRgba(size));
  fs.writeFileSync(path.join(outDir, file), png);
  console.log(`[generate-desktop-icons] Wrote src-tauri/icons/${file} (${png.length} bytes)`);
}

const icoEntries = [
  { size: 16, data: encodeIcoDibEntry(16, renderRgba(16)) },
  { size: 32, data: encodeIcoDibEntry(32, renderRgba(32)) },
  { size: 48, data: encodeIcoDibEntry(48, renderRgba(48)) },
  { size: 256, data: encodePngRgba(256, 256, renderRgba(256)) },
];
const icoBuf = encodeMultiResIco(icoEntries);
fs.writeFileSync(path.join(outDir, 'icon.ico'), icoBuf);
console.log(`[generate-desktop-icons] Wrote src-tauri/icons/icon.ico (${icoBuf.length} bytes)`);
