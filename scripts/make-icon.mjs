import { createWriteStream } from "node:fs";
import { deflateSync, crc32 } from "node:zlib";

const SIZE = 512;

function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const typeBuf = Buffer.from(type, "ascii");
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])) >>> 0, 0);
  return Buffer.concat([len, typeBuf, data, crcBuf]);
}

function makePng(width, height, rgba) {
  const sig = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr.writeUInt8(8, 8); // bit depth
  ihdr.writeUInt8(6, 9); // color type RGBA
  ihdr.writeUInt8(0, 10);
  ihdr.writeUInt8(0, 11);
  ihdr.writeUInt8(0, 12);

  const rowSize = width * 4 + 1;
  const raw = Buffer.alloc(rowSize * height);
  for (let y = 0; y < height; y++) {
    raw[y * rowSize] = 0; // filter: none
    for (let x = 0; x < width; x++) {
      const off = y * rowSize + 1 + x * 4;
      const [r, g, b, a] = rgba(x, y);
      raw[off] = r;
      raw[off + 1] = g;
      raw[off + 2] = b;
      raw[off + 3] = a;
    }
  }
  const idat = deflateSync(raw);
  return Buffer.concat([sig, chunk("IHDR", ihdr), chunk("IDAT", idat), chunk("IEND", Buffer.alloc(0))]);
}

// Morgen-ish purple gradient with rounded corners, placeholder only.
const R = 80; // corner radius
const cx = SIZE / 2;
const cy = SIZE / 2;

const png = makePng(SIZE, SIZE, (x, y) => {
  const inRoundedRect = (() => {
    const leftEdge = x < R && y < R ? Math.hypot(R - x, R - y) > R : false;
    const rightTop = x >= SIZE - R && y < R ? Math.hypot(x - (SIZE - R - 1), R - y) > R : false;
    const leftBot = x < R && y >= SIZE - R ? Math.hypot(R - x, y - (SIZE - R - 1)) > R : false;
    const rightBot = x >= SIZE - R && y >= SIZE - R ? Math.hypot(x - (SIZE - R - 1), y - (SIZE - R - 1)) > R : false;
    return !(leftEdge || rightTop || leftBot || rightBot);
  })();
  if (!inRoundedRect) return [0, 0, 0, 0];
  const t = (x + y) / (SIZE * 2);
  const r = Math.round(99 + (126 - 99) * t);
  const g = Math.round(102 + (87 - 102) * t);
  const b = Math.round(241 + (255 - 241) * t);
  // Simple "M" glyph
  const stroke = 28;
  const top = 140;
  const bot = 372;
  const midY = 256;
  const x1 = 150;
  const x4 = 362;
  const x2 = 216;
  const x3 = 296;
  const onM =
    (Math.abs(x - x1) < stroke && y >= top && y <= bot) ||
    (Math.abs(x - x4) < stroke && y >= top && y <= bot) ||
    (y >= top && y <= midY && Math.abs(y - (top + ((x - x1) * (midY - top)) / (x2 - x1))) < stroke && x >= x1 && x <= x2) ||
    (y >= top && y <= midY && Math.abs(y - (midY + ((x - x3) * (top - midY)) / (x4 - x3))) < stroke && x >= x3 && x <= x4);
  if (onM) return [255, 255, 255, 255];
  return [r, g, b, 255];
});

const out = createWriteStream(new URL("../assets/command-icon.png", import.meta.url));
out.end(png);
