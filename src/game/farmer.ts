import type { Appearance } from '../core/types';
import { ramps } from '../data/palette';
/** One 64 × 96 cell per pose. Draw only the equipped costume. */
export function farmer(a: Appearance, idleOnly = false, thumbnail = false) {
  const canvas = document.createElement('canvas');
  canvas.width = 64 * (thumbnail ? 1 : 24);
  canvas.height = 96 * (idleOnly ? 1 : 8);
  const ctx = canvas.getContext('2d')!;
  const ink = '#432e36',
    skin = ramps[a.skin + 12]!,
    hair = ramps[a.hairColor]!,
    shirt = ramps[a.primary]!,
    trim = ramps[a.secondary]!,
    boots = ramps[2]!;
  for (let row = 0; row < (idleOnly ? 1 : 8); row++)
    for (let dir = thumbnail ? 2 : 0; dir < (thumbnail ? 3 : 4); dir++)
      for (let f = 0; f < (thumbnail ? 1 : 6); f++) {
        const wave = [0, 2, 3, 0, -2, -3][f]!,
          step = row === 1 ? wave : 0,
          lean = row > 1 ? [0, 2, 6, 8, 4, 2][f]! : 0,
          side = dir % 2 === 1,
          back = dir === 0;
        const dy = lean - (row === 1 ? Math.abs(step) : f === 2 ? 1 : 0),
          dx = side ? Math.floor(lean * 0.7) : 0;
        ctx.save();
        ctx.translate(thumbnail ? 0 : (dir * 6 + f) * 64, row * 96);
        ctx.beginPath();
        ctx.rect(0, 0, 64, 96);
        ctx.clip();
        if (dir === 3) {
          ctx.translate(64, 0);
          ctx.scale(-1, 1);
        }
        function rect(x: number, y: number, w: number, h: number, c: string) {
          ctx.fillStyle = c;
          ctx.fillRect(Math.round(x), Math.round(y), w, h);
        }
        function oval(x: number, y: number, w: number, h: number, c: string) {
          for (let i = -h; i <= h; i++) {
            const d = Math.round(w * Math.sqrt(1 - (i / (h + 0.25)) ** 2));
            rect(x - d, y + i, 2 * d + 1, 1, c);
          }
        }
        function stroke(
          x: number,
          y: number,
          u: number,
          v: number,
          w: number,
          c: string,
        ) {
          const n = Math.max(Math.abs(u - x), Math.abs(v - y), 1);
          for (let j = 0; j <= n; j++)
            rect(x + ((u - x) * j) / n, y + ((v - y) * j) / n, w, w, c);
        }
        oval(32, 89, 22, 5, '#38452b44');
        for (const sign of [-1, 1]) {
          const x = 32 + sign * (side ? 5 + step * 2 : 8),
            y = 83 + Math.min(0, step * sign * 2);
          stroke(27 + sign * 6, 65, x - 5, y - 6, 11, ink);
          stroke(
            28 + sign * 6,
            65,
            x - 4,
            y - 6,
            9,
            a.bottom === 1 || a.bottom === 6 ? skin[2] : shirt[1],
          );
          const shoe = a.shoes % 3 === 0 ? boots : trim;
          oval(x + 1, y + 2, 7, 5, ink);
          rect(x - 6, y - 5, 12, 9, ink);
          rect(x - 4, y - 4, 8, 7, shoe[1]);
          oval(x + 2, y + 2, 5, 3, shoe[2]);
          rect(x, y, 5, 2, shoe[3]);
          rect(x - 5, y - 5, 10, 2, shoe[2]);
          if (a.shoes > 1)
            rect(
              x - 5,
              y - 3,
              10,
              2,
              [shirt[2], trim[2], boots[1], trim[1], skin[2], boots[3]][
                a.shoes
              ]!,
            );
        }
        ctx.translate(dx, dy);
        const outfit = a.dress ? trim : shirt;
        for (const sign of [-1, 1]) {
          const x = 32 + sign * (15 + a.body),
            y = 59 + step * sign - lean;
          stroke(x - 4, 49, x - 4, y, 9, ink);
          stroke(x - 3, 50, x - 3, y, 7, skin[2]);
          oval(x, y + 7, 5, 5, ink);
          oval(x, y + 7, 4, 4, a.accessory === 4 ? boots[2] : skin[2]);
          oval(x, 52, 6, 7, ink);
          oval(x, 52, 5, 6, outfit[1]);
          rect(x - 4, 49, 7, 5, outfit[2]);
          rect(x - 4, 55, 8, 2, outfit[3]);
        }
        oval(32, 57, 15, 16, ink);
        oval(32, 56, 13, 14, outfit[1]);
        oval(30, 55, 11, 12, outfit[2]);
        if (!a.dress && (a.top === 1 || a.top === 2))
          for (let i = 0; i < 3; i++) {
            rect(21, 51 + i * 5, 22, 2, trim[3]);
            if (a.top === 2) rect(24 + i * 7, 49, 2, 16, trim[3]);
          }
        if (a.dress || [2, 3].includes(a.bottom)) {
          for (let i = 0; i < 10; i++) {
            const w = 12 + Math.floor(i / 2);
            rect(32 - w, 61 + i, w * 2, 1, outfit[1]);
            rect(35 - w, 61 + i, w * 2 - 7, 1, outfit[2]);
          }
          rect(16, 71, 32, 2, trim[3]);
        } else {
          rect(19, 64, 26, 6, ink);
          rect(21, 64, 22, 4, boots[1]);
          rect(29, 64, 6, 4, '#ffca60');
        }
        for (const x of [23, 38]) {
          rect(x, 47, 4, 16, shirt[0]);
          rect(x + 1, 48, 2, 13, shirt[1]);
          rect(x + 1, 55, 2, 2, '#ffe18c');
        }
        rect(28, 58, 9, 5, shirt[1]);
        rect(28, 58, 9, 1, shirt[3]);
        if (!a.dress && a.top >= 3) {
          if (a.top === 3) {
            stroke(28, 56, 34, 51, 3, '#69a645');
            stroke(32, 54, 36, 54, 2, '#b3df63');
          }
          if (a.top === 4) {
            oval(32, 54, 5, 5, '#f6a22d');
            oval(31, 53, 3, 3, '#ffeb8b');
          }
          if (a.top === 5) {
            rect(23, 55, 19, 10, shirt[0]);
            rect(26, 56, 12, 6, shirt[1]);
          }
          if (a.top === 6 || a.top === 9) {
            rect(29, 48, 6, 16, trim[2]);
            for (const x of [23, 36])
              rect(x, 49, 4, 14, a.top === 6 ? trim[1] : boots[0]);
          }
          if (a.top === 7 || a.top === 8)
            for (const x of [12, 43])
              rect(x, 49, 9, 13, a.top === 7 ? skin[2] : shirt[2]);
        }
        if (a.dress) {
          rect(21, 58, 22, 3, shirt[1]);
          for (let j = 0; j < a.dress; j++)
            rect(20 + j * 4, 65 + (j % 2) * 2, 3, 3, shirt[3]);
        }
        if (a.bottom === 4 || a.bottom === 5 || a.bottom === 7)
          for (const x of [19, 35])
            rect(x, 74, 12, 3, a.bottom === 5 ? shirt[3] : trim[1]);
        if ((a.accessory === 3 && back) || (a.accessory === 5 && !back))
          oval(32, 58, 12, 12, trim[2]);
        oval(32, 46, 13, 4, ink);
        oval(32, 46, 12, 3, '#d74530');
        rect(21, 44, 19, 2, '#ff9053');
        stroke(24, 46, 20, 52, 4, '#bb3d32');
        if (a.accessory === 2) {
          oval(32, 46, 14, 4, trim[1]);
          rect(38, 46, 5, 11, trim[2]);
        }
        if (a.accessory === 3 && !back)
          for (const x of [17, 44]) rect(x, 48, 4, 13, boots[1]);
        oval(32, 30, 19, 17, ink);
        oval(32, 32, 17, 14, skin[0]);
        oval(32, 31, 16, 13, skin[2]);
        oval(28, 30, 11, 10, skin[3]);
        if (!back) {
          for (const x of side ? [42] : [24, 40]) {
            oval(x, 34, 2, f === 5 && row === 0 ? 0 : 3, ink);
            if (f !== 5 || row !== 0) rect(x - 1, 32, 2, 2, '#fff5cf');
            rect(x - 3, 28, 6, 1, hair[0]);
            rect(x - 3, 38, 6, 2, '#eb8863');
            if (a.accessory === 1) {
              rect(x - 5, 30, 11, 2, ink);
              rect(x - 5, 37, 11, 1, ink);
              rect(x - 5, 31, 1, 6, ink);
              rect(x + 5, 31, 1, 6, ink);
            }
          }
          rect(side ? 44 : 30, 41, 4, 1, ink);
        }
        if (a.hair !== 7) {
          oval(31, back ? 30 : 21, 20, back ? 16 : 10, ink);
          oval(31, back ? 29 : 21, 18, back ? 15 : 9, hair[1]);
          for (let i = 0; i < 7; i++) {
            const x = 15 + i * 5,
              y = 23 + ((i * 5 + a.hair) % 4);
            oval(x, y, 4, 4, hair[0]);
            oval(x, y - 2, 4, 4, hair[1]);
            rect(x - 2, y - 4, 4, 2, hair[2]);
          }
          if (a.hair === 4 || a.hair === 8) {
            const x = a.hair === 4 ? 32 : 22;
            oval(x, 10, 10, 9, hair[0]);
            oval(x, 9, 8, 7, hair[1]);
            oval(x - 2, 6, 4, 2, hair[2]);
          }
          if (a.hair === 5 || a.hair === 6) {
            for (let k = 0; k < 9; k++) {
              const x = 12 + 5 * k,
                y = 12 + Math.round((k - 4) ** 2 * 0.75),
                radius = a.hair === 5 ? 6 : 8;
              oval(x, y, radius, radius, hair[0]);
              oval(x, y - 1, radius - 1, radius - 1, hair[1]);
              oval(x - 2, y - 3, 2, 1, hair[2]);
            }
          }
          if (a.hair === 9 || a.hair === 12) {
            for (let k = 0; k < 7; k++)
              rect(
                14 + 5 * k,
                21,
                5,
                a.hair === 9 ? 9 - (k % 2) : 12 - k * 2,
                hair[1],
              );
          }
          for (const x of side ? [17, 21] : [15, 49]) {
            const length =
              [1, 10, 8, 4, 1, 3, 2, 0, 1, 2, 5, 8, 2, 9][a.hair] ?? 1;
            if ((a.hair === 2 || a.hair === 3) && x === 49) continue;
            for (let i = 0; i <= length; i++) {
              const x0 = x + (a.hair === 10 ? Math.round(3 * Math.sin(i)) : 0);
              oval(x0 + (i % 2), 29 + 3 * i, 4, 5, hair[0]);
              oval(x0, 28 + 3 * i, 3, 4, hair[1]);
              rect(x0 - 2, 26 + 3 * i, 2, 2, hair[2]);
              if (a.hair === 2 || a.hair === 11) {
                rect(x - 3 + (i % 2) * 3, 28 + 3 * i, 4, 2, hair[2]);
                if (i === length) rect(x - 4, 29 + 3 * i, 9, 4, '#d94635');
              }
            }
          }
        }
        if (a.hat) {
          const straw = [1, 6, 7, 8].includes(a.hat),
            rim = straw ? ramps[10]! : trim,
            w = a.hat === 7 ? 29 : a.hat === 5 ? 20 : 26;
          oval(32, 21, w, 7, ink);
          oval(32, 20, w - 1, 6, rim[2]);
          oval(31, 19, w - 3, 5, rim[3]);
          oval(32, 15, 17, 12, ink);
          oval(32, 15, 15, 11, rim[2]);
          oval(29, 11, 12, 6, rim[3]);
          for (let j = 0; j < 4; j++)
            for (let i = 0; i < 7; i++)
              rect(20 + i * 3 + (j % 2), 9 + j * 2, 2, 1, rim[2]);
          oval(32, 18, 16, 4, '#8a3831');
          oval(32, 16, 16, 4, '#e25730');
          oval(32, 14, 15, 3, rim[2]);
          oval(19, 17, 4, 4, '#b63731');
          oval(18, 16, 3, 3, '#fb5034');
          rect(17, 14, 2, 2, '#ffde8b');
          stroke(19, 12, 23, 10, 2, '#43874a');
        }
        if (a.hat === 6)
          for (const x of [21, 29, 37, 45]) {
            oval(x, 18, 3, 3, '#fff2da');
            rect(x, 17, 2, 2, '#f29c36');
          }
        if (a.hat === 8) rect(20, 3, 24, 10, boots[1]);
        if ([2, 3, 4].includes(a.hat))
          rect(
            19,
            14,
            26,
            5,
            a.hat === 2 ? shirt[2] : a.hat === 3 ? boots[2] : trim[1],
          );
        if (row > 1) {
          if (row === 4) {
            oval(49, 65, 10, 8, ink);
            rect(40, 58, 18, 12, '#459da5');
            rect(41, 59, 4, 10, '#a0e3de');
            stroke(55, 65, 61, 60, 3, '#395469');
            rect(61, 63, 2, f + 2, '#cdf8ff');
          } else if (row === 2) {
            const y = 30 + lean * 5;
            stroke(39, 76, 56, y, 4, ink);
            stroke(40, 76, 57, y, 2, '#e8a44d');
            rect(48, y, 15, 6, ink);
            rect(49, y + 1, 13, 3, '#accac8');
          } else {
            oval(47, 67, 12, 8, ink);
            oval(47, 66, 11, 7, '#ab6133');
            rect(36, 62, 22, 3, '#ffcc71');
          }
        }
        ctx.restore();
      }
  return canvas;
}
