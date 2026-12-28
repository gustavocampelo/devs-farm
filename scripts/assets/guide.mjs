import { lessons } from '../../src/content/guide.ts';
// Run with Node. Render the guide from the same sheets, poses and effects as the field.
import { createServer } from 'vite';
import { chromium } from 'playwright';
import { writeFileSync } from 'node:fs';
const vite = await createServer({
  configFile: false,
  server: { host: '127.0.0.1', port: 5199, open: false },
  appType: 'custom',
});
vite.middlewares.use('/guide.html', (_, res) => {
  res.setHeader('Content-Type', 'text/html');
  res.end('<!doctype html><meta charset="UTF-8">');
});
await vite.listen();
let browser;
try {
  browser = await chromium.launch();
  const page = await browser.newPage();
  await page.goto(vite.resolvedUrls.local[0] + 'guide.html');
  await page.evaluate(async () => {
    const { farmer } = await import('/src/game/farmer.ts');
    const { drawAnimal } = await import('/src/game/companion.ts');
    const { defaultAppearance } = await import('/src/core/game.ts');
    const { landscape } = await import('/src/game/habitat.ts');
    const { line, paintPond } = await import('/src/game/pond.ts');
    const { sheets } = await import('/src/game/garden.ts');
    const { GIFEncoder, quantize, applyPalette } =
      await import('/node_modules/gifenc/dist/gifenc.esm.js');
    const W = 560,
      H = 264,
      canvas = document.createElement('canvas');
    canvas.width = W;
    canvas.height = H;
    const c = canvas.getContext('2d', { willReadFrequently: true });
    const imgs = {};
    await Promise.all(
      [
        'meadow',
        'hearth',
        'stable',
        'habitats',
        'kit',
        'lagoon',
        'shoal',
        'grove',
        'land',
        'produce',
        'sprouts',
        'grounds',
        'hayloft',
        'parlor',
      ].map(async (key) => {
        const img = new Image();
        img.src = '/valley/' + key + (key === 'meadow' ? '.png' : '.webp');
        await img.decode();
        imgs[key] = img;
      }),
    );
    const sprites = farmer(defaultAppearance);
    const wardrobe = [
      defaultAppearance,
      { ...defaultAppearance, hair: 2, hat: 0, primary: 8 },
      { ...defaultAppearance, hair: 3, hat: 2, primary: 11 },
    ].map((a) => farmer(a, true));
    const npc = farmer(
      { ...defaultAppearance, poncho: true, hat: 0, accessory: 0 },
      true,
    );
    const rod = farmer(defaultAppearance, false, false, false, 9, 8, false);
    const layers = [false, true].map((front) =>
      landscape({ itemId: 'pen', tier: 0 }, front, imgs.habitats),
    );
    const pine = '#245949',
      cream = '#fff6da',
      brown = '#68412a';
    const rect = (x, y, w, h, r, color, border) => {
      c.fillStyle = color;
      c.beginPath();
      c.roundRect(x, y, w, h, r);
      c.fill();
      if (border) {
        c.lineWidth = 2;
        c.strokeStyle = border;
        c.stroke();
      }
    };
    const shadow = (x, y, w) => {
      c.fillStyle = '#3750265e';
      c.beginPath();
      c.ellipse(x, y, w, w * 0.27, 0, 0, 7);
      c.fill();
    };
    const stamp = (key, i, x, y, w, h = w) => {
      const [cols, , s] = key === 'kit' ? [4, 12, 144] : sheets[key];
      c.drawImage(
        imgs[key],
        (i % cols) * s,
        Math.floor(i / cols) * s,
        s,
        s,
        Math.round(x - w / 2),
        Math.round(y - h / 2),
        w,
        h,
      );
    };
    const icon = (i, x, y, w = 36) => stamp('kit', i, x, y, w);
    const tree = (x, y, w, id = 12) => {
      shadow(x, y - 4, w * 0.3);
      stamp('grove', id, x, y - w * 0.41, w);
    };
    const label = (str, x, y, size = 19, color = pine) => {
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.font = 'bold ' + size + 'px system-ui';
      c.fillStyle = color;
      c.fillText(str, x, y);
    };
    const clamp = (x) => Math.min(1, Math.max(0, x));
    function frame(topic, f) {
      const k = f % 12,
        bob = Math.sin((k * Math.PI) / 6),
        part = Math.floor(f / 16);
      const tap = (x, y, at = 0) => {
        const age = f - at;
        if (age < 0 || age > 12) return;
        c.save();
        c.translate(x, y);
        if (age > 2) {
          c.strokeStyle = '#fffde4';
          c.lineWidth = 3;
          c.beginPath();
          c.arc(0, 0, age * 2.4, 0, 7);
          c.stroke();
        }
        c.scale(
          age >= 3 && age <= 6 ? 0.86 : 1,
          age >= 3 && age <= 6 ? 0.86 : 1,
        );
        c.beginPath();
        c.moveTo(0, 0);
        for (const [a, b] of [
          [2, 26],
          [9, 20],
          [15, 32],
          [22, 28],
          [15, 17],
          [26, 16],
        ])
          c.lineTo(a, b);
        c.closePath();
        c.fillStyle = '#ffffed';
        c.fill();
        c.strokeStyle = '#352937';
        c.lineWidth = 2.6;
        c.stroke();
        c.restore();
      };
      const hero = (x, y, pose = 0, dir = 2, scale = 1.4, atlas = sprites) => {
        const h = Math.round(96 * scale),
          w = Math.round(64 * scale);
        shadow(x, y - 5, w * 0.36);
        const idle = atlas !== sprites && atlas !== rod;
        const ph =
          atlas === rod
            ? Math.min(11, Math.floor(clamp((f - 8) / 28) * 12))
            : idle
              ? Math.floor(f / 3) % 6
              : pose
                ? k
                : Math.floor(f / 2) % 12;
        c.drawImage(
          atlas,
          64 * (dir * (idle ? 6 : 12) + ph),
          96 * pose,
          64,
          96,
          Math.round(x - w / 2),
          Math.round(y - h),
          w,
          h,
        );
      };
      const pet = (kind, x, y, act = 0, scale = 1, flip = false) => {
        c.save();
        c.translate(Math.round(x), Math.round(y));
        c.scale(flip ? -scale : scale, scale);
        drawAnimal(c, kind, act * 12 + k);
        c.restore();
      };
      const bed = (x, y, stage = -1, id = 0, soil = 13) => {
        stamp('land', soil, x, y - 17, 122, 96);
        if (stage >= 0) {
          const w = stage === 4 ? 68 : 27 + stage * 9;
          stamp(
            stage === 4 ? 'produce' : 'sprouts',
            stage === 4 ? id : stage * 6,
            x,
            y - w * 0.42,
            w,
          );
        }
      };
      const tag = (text, x, y, w = 132, color = pine) => {
        rect(x - w / 2, y - 16, w, 32, 12, color);
        label(text, x, y - 1, 18, cream);
      };
      const path = (icons, active = part) => {
        const w = icons.length * 54 + 10,
          x = Math.round((W - w) / 2);
        rect(x, 202, w, 56, 16, '#a76235', brown);
        rect(x + 3, 204, w - 6, 49, 14, '#e9b474', '#ffda95');
        icons.forEach((v, i) => {
          const cx = x + 32 + i * 54;
          if (i === active)
            rect(cx - 22, 207, 44, 43, 10, '#fff0af', '#965021');
          icon(v, cx, 228, 35);
        });
        if (active >= 0)
          tap(x + 38 + active * 54, 226, Math.floor(f / 16) * 16);
      };
      const gain = (id, x, y, age) => {
        if (age < 0 || age > 17) return;
        c.save();
        c.globalAlpha = clamp((18 - age) / 5);
        icon(id, x, y - age * 3, 35);
        for (let n = 0; n < 4; n++) {
          const a = (n * Math.PI) / 2 + age * 0.06;
          const u = x + Math.cos(a) * (20 + age),
            v = y - age * 3 + Math.sin(a) * (20 + age);
          rect(u - 4, v - 1, 9, 3, 1, cream);
          rect(u - 1, v - 4, 3, 9, 1, cream);
        }
        c.restore();
      };
      c.imageSmoothingEnabled = false;
      c.drawImage(imgs.meadow, 0, 0, 650, 650);
      tree(22, 93, 178, 14);
      tree(539, 100, 160, 6);
      stamp('grounds', 4, 30, 239, 122);
      stamp('grounds', 2, 527, 232, 104);
      if (topic === 0) {
        c.drawImage(imgs.hearth, 286, -1, 262, 262);
        hero(
          188 + Math.min(f, 21) * 2,
          200 + Math.min(f, 21),
          f < 21 ? 1 : 0,
          f < 21 ? 1 : 2,
          1.37,
        );
        pet(
          'dog',
          94 + Math.min(f, 25) * 2,
          203 + Math.min(f, 25),
          f < 25 ? 1 : 3,
          1.05,
        );
        for (let i = 0; i < 3; i++) {
          const age = (f + i * 16) % 48;
          c.fillStyle = '#fffbed99';
          c.beginPath();
          c.arc(465 + age * 0.48, 69 - age * 0.82, 4 + age * 0.13, 0, 7);
          c.fill();
        }
        gain(43, 152, 164, f - 26);
      } else if (topic === 1) {
        for (let i = 0; i < 4; i++)
          stamp('land', 0, 168 + i * 67, 92 + i * 33, 135, 105);
        const a = clamp((f - 6) / 34);
        hero(
          168 + 201 * a,
          110 + 99 * a,
          a > 0 && a < 1 ? 1 : 0,
          a >= 1 ? 2 : 1,
          1.13,
        );
        tap(369, 208, 1);
        path([0, 5, 12], -1);
      } else if (topic === 2) {
        hero(114, 150);
        for (let i = 0; i < 3; i++) {
          const x = 225 + i * 61,
            y = 97 + i * 30;
          if (f >= i * 16 + 5) bed(x, y, -1, 0, 12);
          else if (i === part) {
            c.save();
            c.globalAlpha = 0.54;
            bed(x, y, -1, 0, 12);
            c.restore();
          }
          tap(x, y - 15, i * 16 + 1);
        }
        path([6, 8, 46], -1);
      } else if (topic === 3 || topic === 4 || topic === 6 || topic === 14) {
        bed(366, 113, 4, 1, 14);
        bed(427, 143, 4, 3, 14);
        bed(366, 173, 4, 4, 14);
        if (topic === 3) {
          bed(
            305,
            143,
            f > 22 ? (f > 38 ? 2 : 0) : -1,
            0,
            f > 38 ? 14 : f > 6 ? 13 : 12,
          );
          hero(220, 118, 2 + part, 1, 1.26);
          path([1, 2, 3]);
          if (part === 2)
            for (let i = 0; i < 7; i++) {
              const a = ((i * 5 + f) % 9) / 9;
              rect(258 + i * 3 + 33 * a, 74 + a * a * 38, 4, 6, 2, '#38b4eb');
            }
        } else if (topic === 4) {
          const ripe = f > 14 && f < 36;
          bed(305, 143, f >= 36 ? -1 : Math.min(4, Math.floor(f / 4)), 0, 14);
          hero(231, 126, f >= 30 && f < 42 ? 4 : 0, 1, 1.3);
          if (f < 36) tag(ripe ? 'Colher' : 15 - f + ' s', 310, 34, 100);
          gain(8, 308, 112, f - 35);
          path([4, 8, 29]);
        } else if (topic === 6) {
          hero(224, 123, 3, 1, 1.31);
          for (let i = 0; i < 3; i++)
            tag(String(i + 1), 372 + (i === 1 ? 62 : 0), 31 + i * 30, 28);
          rect(50, 16, 130, 51, 16, cream, brown);
          icon(18, 74, 43);
          rect(94, 36, 74, 12, 6, '#ecc481');
          rect(94, 36, 73 - part * 12, 12, 6, '#59ab44');
          path([11, 9, 16], part);
          gain(16, 179, 154, f - 30);
        } else {
          hero(171, 145);
          hero(297, 165, 3, 1, 1.2);
          for (let j = 0; j < 7; j++) {
            const d = (f + j * 2) % 9;
            rect(339 + j * 2 + d, 114 + d * 3, 4, 5, 1, '#5fd4ec');
          }
          pet('dog', 138, 163, 3, 0.98);
          gain(43, 260, 104, f - 5);
          gain(43, 404, 86, f - 27);
          path([43, 40, 3], part);
          tag('Equipe', 285, 28);
        }
      } else if (topic === 5) {
        const buy = f < 26;
        rect(100, 22, 360, 165, 15, cream, brown);
        rect(100, 22, 360, 43, 12, pine);
        icon(buy ? 7 : 8, 128, 43, 33);
        label(buy ? 'Loja' : 'Mochila', 197, 42, 21, cream);
        icon(16, 362, 44, 26);
        label(f > 17 ? '245' : '250', 404, 43, 18, cream);
        rect(115, 77, 99, 97, 11, '#fff1bf', pine);
        stamp('produce', 0, 165, 123, 82);
        label('Rabanete', 338, 99, 22);
        rect(230, 126, 212, 40, 11, pine);
        label(
          buy
            ? f > 17
              ? 'Comprou 1'
              : 'Comprar 1 · 5 moedas'
            : 'Plantar Rabanete',
          336,
          145,
          17,
          cream,
        );
        tap(375, 142, 11);
        tap(375, 142, 34);
        path([7, 8, 2], part);
      } else if (topic === 7) {
        const x = 344 + (part === 1 ? bob * 5 : 0);
        tree(x, 191, 214, f < 26 ? 12 : 0);
        hero(202, 156, part === 1 ? 4 : 0, 1);
        tap(355, 74, 0);
        tap(355, 74, 9);
        for (let j = 0; j < 3; j++) {
          const n = f - 22 - j * 3;
          if (n >= 0 && n < 12)
            stamp('produce', 4, x - 47 + j * 38, 76 + n * n * 0.68, 27);
          gain(16, x - 50 + j * 38, 146, n - 10);
        }
        path([12, 30, 16]);
      } else if (topic === 8) {
        c.save();
        c.translate(167, -4);
        c.scale(0.49, 0.49);
        paintPond(c, imgs.lagoon, imgs.shoal, f / 10, 5);
        c.restore();
        hero(174, 163, 0, 1, 1.45, rod);
        c.save();
        c.translate(174, 154);
        c.scale(1.4, 1.4);
        line(c, imgs.shoal, clamp((f - 8) / 28) * 2450, 3, 125, -30);
        c.restore();
        path([12, 31, 15]);
        gain(16, 194, 79, f - 34);
      } else if (topic === 9) {
        const pen = (layer) => c.drawImage(layers[layer], 139, -42, 328, 267);
        pen(0);
        if (f > 3) pet('pen', 254, 145, part === 2 ? 2 : 0, 0.97);
        if (f > 11) pet('pen', 358, 144, part === 2 ? 2 : 3, 0.95, true);
        if (f > 27) pet('pen', 306, 166, 1, 0.66);
        pen(1);
        hero(109, 188, part === 2 ? 4 : 0, 1, 1.14);
        gain(43, 300, 102, f - 27);
        path([6, 12, 25]);
      } else if (topic === 10 || topic === 11) {
        rect(0, 0, W, H, 0, topic === 10 ? '#2d544c' : '#392a27');
        c.drawImage(
          topic === 10 ? imgs.parlor : imgs.hayloft,
          -20,
          -219,
          600,
          600,
        );
        if (topic === 10) {
          hero(
            175 + Math.min(f, 26) * 4,
            183 - Math.min(f, 26) * 1.8,
            f < 26 ? 1 : 0,
            f < 26 ? 1 : 2,
            1.12,
          );
          stamp('grounds', 2, f < 25 ? 373 : 332, f < 25 ? 148 : 173, 92);
          tap(393, 131, 15);
          tap(336, 159, 26);
          path([6, 40, 46]);
        } else {
          hero(204, 156, part === 1 ? 4 : 0, 1, 1.34);
          pet(
            'dog',
            360 - Math.min(f, 22) * 4,
            178 - Math.min(f, 22),
            f < 22 ? 1 : 3,
            1.14,
            true,
          );
          pet('rabbit', 134, 163, 4, 0.93);
          pet('cat', 389, 138, 3, 1.05, true);
          gain(43, 260, 128, f - 25);
          path([6, 26, 42]);
        }
      } else if (topic === 12) {
        rect(126, 12, 308, 177, 19, cream, brown);
        rect(137, 22, 116, 156, 11, '#d6e7be');
        hero(194, 170, 0, 2, 1.46, wardrobe[part]);
        label('Visual', 337, 49, 22);
        for (let i = 0; i < 3; i++) {
          const x = 294 + 43 * i;
          if (part === i) rect(x - 20, 74, 40, 40, 20, pine);
          rect(
            x - 16,
            78,
            32,
            32,
            16,
            ['#4da89c', '#ca6350', '#827ac1'][i],
            cream,
          );
        }
        label(['Clássico', 'Trança', 'Chapéu'][part], 338, 146);
        tap(294 + 43 * part, 97, part * 16);
        path([10, 27, 8]);
      } else if (topic === 13) {
        c.drawImage(imgs.hearth, 319, -36, 233, 233);
        hero(181, 174, 0, 1, 1.4);
        hero(314, 177, 0, 3, 1.42, npc);
        if (part === 0) tag('Vila', 255, 35, 92);
        if (part === 1) tag('Conversar', 255, 35);
        gain(43, 240, 125, f - 20);
        gain(43, 272, 131, f - 26);
        path([43, 0, 43]);
      } else {
        c.drawImage(imgs.hearth, 295, -36, 212, 212);
        if (f >= 24) hero(324, 205);
        rect(32, 51, 250, 114, 14, cream, brown);
        label('Opções', 153, 74, 20);
        rect(58, 101, 190, 39, 10, pine);
        label(f > 24 ? 'Em casa!' : 'Respawn', 152, 119, 19, cream);
        tap(201, 110, 18);
        gain(46, 270, 125, f - 26);
        path([13, 6, 46]);
      }
      return new Uint8Array(c.getImageData(0, 0, W, H).data.buffer);
    }
    window.animateGuide = (i) => {
      const gif = GIFEncoder();
      // One palette per loop avoids flicker. Only pixels that have changed need to be encoded.
      const samples = new Uint8Array(W * H * 4);
      for (let s = 0; s < 12; s++) {
        const colors = frame(i, s * 4 + 2);
        for (let j = s; j < W * H; j += 12)
          samples.set(colors.subarray(j * 4, j * 4 + 4), j * 4);
      }
      const palette = quantize(samples, 255);
      const transparentIndex = palette.length;
      let prev;
      for (let f = 0; f < 48; f++) {
        const indexed = applyPalette(frame(i, f), palette);
        const delta = indexed.slice();
        if (prev)
          for (let j = 0; j < delta.length; j++)
            if (indexed[j] === prev[j]) delta[j] = transparentIndex;
        gif.writeFrame(delta, W, H, {
          palette: f ? undefined : [...palette, [0, 0, 0]],
          delay: 100,
          repeat: 0,
          transparent: f > 0,
          transparentIndex,
          dispose: 1,
        });
        prev = indexed;
      }
      gif.finish();
      let binary = '';
      const bytes = gif.bytes();
      for (let offset = 0; offset < bytes.length; offset += 16384)
        binary += String.fromCharCode(
          ...bytes.subarray(offset, offset + 16384),
        );
      return btoa(binary);
    };
  });
  const selected = process.argv.slice(2).map(Number);
  for (const i of selected.length ? selected : lessons.map((_, i) => i)) {
    const gif = await page.evaluate((i) => window.animateGuide(i), i);
    writeFileSync(
      'public/valley/guide' + i + '.gif',
      Buffer.from(gif, 'base64'),
    );
    console.log('Guia', i, Math.floor((gif.length * 0.75) / 1024), 'KiB');
  }
} finally {
  await browser?.close();
  await vite.close();
}
