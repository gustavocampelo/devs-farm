import enc from 'gifenc';
import { PNG } from 'pngjs';
import { readFileSync, writeFileSync } from 'node:fs';
const { GIFEncoder, quantize, applyPalette } = enc;
const root = 'public/valley/';
const load = (name) => PNG.sync.read(readFileSync(root + name + '.png'));
const art = Object.fromEntries(
  [
    'meadow',
    'rail',
    'soil0',
    'soil1',
    'soil2',
    'cottage',
    'pool',
    'orchard',
    'harvest',
  ].map((k) => [k, load(k)]),
);
const width = 224,
  height = 116;
for (let topic = 0; topic < 10; topic++) {
  const gif = GIFEncoder();
  for (let f = 0; f < 12; f++) {
    const img = new PNG({ width, height });
    function paste(key, x, y, w, frame) {
      const src = art[key],
        size = frame === undefined ? src.width : 64,
        h = Math.round((w * (frame === undefined ? src.height : 64)) / size);
      for (let j = 0; j < h; j++)
        for (let i = 0; i < w; i++) {
          const u = Math.floor(x + i - w / 2),
            v = Math.floor(y + j - h / 2);
          if (u < 0 || v < 0 || u >= width || v >= height) continue;
          const at =
            (Math.floor((j * size) / w) * src.width +
              Math.floor((i * size) / w) +
              (frame ?? 0) * 64) *
            4;
          if (src.data[at + 3])
            img.data.writeUInt32BE(
              src.data.readUInt32BE(at),
              (u + v * width) * 4,
            );
        }
    }
    function dot(x, y, r, c) {
      for (let j = -r; j <= r; j++)
        for (let i = -r; i <= r; i++)
          if (
            i * i + j * j <= r * r &&
            x + i >= 0 &&
            x + i < width &&
            y + j >= 0 &&
            y + j < height
          )
            img.data.writeUInt32BE(
              c * 256 + 255,
              ((y + j) * width + x + i) * 4,
            );
    }
    paste('meadow', 112, 58, 384);
    const bounce = Math.round(4 * Math.sin(f * 0.52));
    let x = 112,
      y = 70;
    if (topic === 0 || topic === 9) {
      paste('cottage', 112, 57, 128);
      x = 101;
    }
    if (topic === 1 || topic === 4) {
      for (let i = 0; i < 5; i++) {
        paste(i * 2 <= f ? 'soil1' : 'soil0', 42 + i * 35, 39 + i * 10, 45);
      }
      x = 42 + Math.min(4, Math.floor(f / 2)) * 35;
      y = 39 + Math.min(4, Math.floor(f / 2)) * 10;
    }
    if (topic === 2 || topic === 3) {
      paste(
        topic === 3 || f > 7 ? 'soil2' : f > 3 ? 'soil1' : 'soil0',
        112,
        75,
        122,
      );
      if (topic === 3 || f > 5)
        paste(
          'harvest',
          112,
          48,
          76,
          topic === 3 ? Math.floor(f / 2) : Math.floor((f - 6) / 2),
        );
    }
    if (topic === 5) {
      paste('orchard', 112 + bounce, 58, 97);
      for (let i = 0; i < 3; i++)
        dot(87 + i * 24, Math.min(100, 42 + f * 7 + i * 3), 4, 0xe43c26);
    }
    if (topic === 6) {
      paste('pool', 112, 60, 165);
      dot(70 + f * 7, 57 + bounce, 8, 0xe46433);
      dot(73 + f * 7, 55 + bounce, 2, 0x382f34);
    }
    if (topic === 7 || topic === 8) {
      for (let i = 0; i < 4; i++)
        for (let j = 0; j < 2; j++)
          if (topic === 8 || f >= 2 * i + j) {
            paste('rail', 50 + i * 34 + j * 7, 27 + i * 12 + j * 22, 45);
          }
      if (topic === 8 || f >= 9)
        for (let i = 0; i < 2; i++) {
          dot(93 + i * 46 + bounce, 53 + i * 11, 11, 0xffedbb);
          dot(102 + i * 46 + bounce, 54 + i * 11, 6, 0x593839);
        }
    }
    for (let i = 0; i < 15; i++)
      for (let j = 0; j <= i * 0.75; j++)
        dot(
          x + j,
          y + i + bounce,
          1,
          j === 0 || j + 1 > i * 0.75 || i === 14 ? 0x402734 : 0xfffce3,
        );
    const data = new Uint8Array(img.data),
      palette = quantize(data, 96);
    gif.writeFrame(applyPalette(data, palette), width, height, {
      palette,
      delay: 155,
      repeat: 0,
    });
  }
  gif.finish();
  writeFileSync(root + 'guide' + topic + '.gif', gif.bytes());
}
