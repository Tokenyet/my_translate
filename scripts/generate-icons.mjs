import { mkdir, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { deflateSync } from 'node:zlib';

const outputDirectory = resolve('public/icons');
await mkdir(outputDirectory, { recursive: true });
for (const size of [16, 32, 48, 128]) {
  await writeFile(resolve(outputDirectory, `icon-${size}.png`), createIcon(size));
}

function createIcon(size) {
  const pixels = Buffer.alloc(size * size * 4);
  const radius = size * 0.23;
  const inset = Math.max(1, Math.round(size * 0.04));
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      const index = (y * size + x) * 4;
      const inside = insideRoundedRect(x, y, inset, inset, size - inset * 2, size - inset * 2, radius);
      if (!inside) continue;
      const top = [32, 127, 191];
      const bottom = [20, 83, 139];
      const ratio = y / Math.max(1, size - 1);
      pixels[index] = Math.round(top[0] * (1 - ratio) + bottom[0] * ratio);
      pixels[index + 1] = Math.round(top[1] * (1 - ratio) + bottom[1] * ratio);
      pixels[index + 2] = Math.round(top[2] * (1 - ratio) + bottom[2] * ratio);
      pixels[index + 3] = 255;
    }
  }
  const stroke = Math.max(2, Math.round(size * 0.09));
  drawRect(pixels, size, Math.round(size * 0.27), Math.round(size * 0.27), Math.round(size * 0.46), stroke, [255, 255, 255, 255]);
  drawRect(pixels, size, Math.round(size * 0.46), Math.round(size * 0.27), stroke, Math.round(size * 0.49), [255, 255, 255, 255]);
  return encodePng(size, size, pixels);
}

function insideRoundedRect(x, y, left, top, width, height, radius) {
  const right = left + width - 1;
  const bottom = top + height - 1;
  const cx = Math.max(left + radius, Math.min(x, right - radius));
  const cy = Math.max(top + radius, Math.min(y, bottom - radius));
  return (x - cx) ** 2 + (y - cy) ** 2 <= radius ** 2;
}

function drawRect(pixels, size, left, top, width, height, color) {
  for (let y = Math.max(0, top); y < Math.min(size, top + height); y += 1) {
    for (let x = Math.max(0, left); x < Math.min(size, left + width); x += 1) {
      const index = (y * size + x) * 4;
      pixels.set(color, index);
    }
  }
}

function encodePng(width, height, pixels) {
  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const header = Buffer.alloc(13);
  header.writeUInt32BE(width, 0); header.writeUInt32BE(height, 4);
  header[8] = 8; header[9] = 6;
  const scanlines = Buffer.alloc((width * 4 + 1) * height);
  for (let y = 0; y < height; y += 1) pixels.copy(scanlines, y * (width * 4 + 1) + 1, y * width * 4, (y + 1) * width * 4);
  return Buffer.concat([signature, chunk('IHDR', header), chunk('IDAT', deflateSync(scanlines)), chunk('IEND', Buffer.alloc(0))]);
}

function chunk(type, data) {
  const name = Buffer.from(type);
  const result = Buffer.alloc(data.length + 12);
  result.writeUInt32BE(data.length, 0); name.copy(result, 4); data.copy(result, 8);
  result.writeUInt32BE(crc32(Buffer.concat([name, data])), data.length + 8);
  return result;
}

function crc32(buffer) {
  let crc = 0xffffffff;
  for (const byte of buffer) {
    crc ^= byte;
    for (let bit = 0; bit < 8; bit += 1) crc = (crc >>> 1) ^ (0xedb88320 & -(crc & 1));
  }
  return (crc ^ 0xffffffff) >>> 0;
}
