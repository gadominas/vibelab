// A tiny PNG writer for the palette mark (favicon, touch icon, link-preview card): rounded squares on a
// flat ground, antialiased by 4×4 supersampling. Node's zlib only; output is deterministic.

import zlib from 'node:zlib';

const CRC_TABLE = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
function crc32(buf) {
  let c = 0xffffffff;
  for (const b of buf) c = CRC_TABLE[(c ^ b) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const td = Buffer.concat([Buffer.from(type, 'latin1'), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(td));
  return Buffer.concat([len, td, crc]);
}
const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));

function insideRounded(px, py, s) {
  const { x, y, w, h, r } = s;
  if (px < x || py < y || px > x + w || py > y + h) return false;
  const cx = Math.min(Math.max(px, x + r), x + w - r);
  const cy = Math.min(Math.max(py, y + r), y + h - r);
  return (px - cx) ** 2 + (py - cy) ** 2 <= r * r;
}

// shapes: [{ x, y, w, h, r, color }] in pixels; later shapes paint over earlier ones.
export function renderPng(width, height, ground, shapes) {
  const g = rgb(ground);
  const fills = shapes.map((s) => ({ ...s, rgb: rgb(s.color) }));
  const row = width * 3 + 1;
  const raw = Buffer.alloc(row * height);
  const SS = 4;
  for (let y = 0; y < height; y++) {
    raw[y * row] = 0;
    const near = fills.filter((s) => y + 1 >= s.y && y <= s.y + s.h);
    for (let x = 0; x < width; x++) {
      let acc = [0, 0, 0];
      for (let sy = 0; sy < SS; sy++) {
        for (let sx = 0; sx < SS; sx++) {
          const px = x + (sx + 0.5) / SS;
          const py = y + (sy + 0.5) / SS;
          let c = g;
          for (const s of near) if (insideRounded(px, py, s)) c = s.rgb;
          acc[0] += c[0]; acc[1] += c[1]; acc[2] += c[2];
        }
      }
      const o = y * row + 1 + x * 3;
      raw[o] = Math.round(acc[0] / (SS * SS));
      raw[o + 1] = Math.round(acc[1] / (SS * SS));
      raw[o + 2] = Math.round(acc[2] / (SS * SS));
    }
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; ihdr[9] = 2; ihdr[10] = 0; ihdr[11] = 0; ihdr[12] = 0;
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('IDAT', zlib.deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}
