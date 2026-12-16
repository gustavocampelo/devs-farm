import type { Appearance } from '../core/types';
import { ramps } from '../data/palette';
/** One 64 × 96 cell per pose. Draw only the equipped costume. */
export function farmer(
  a: Appearance,
  idleOnly = false,
  thumbnail = false,
  riding = false,
) {
  const canvas = document.createElement('canvas');
  canvas.width = 64 * (thumbnail ? 1 : 24);
  canvas.height = 96 * (idleOnly ? 1 : 8);
  const ctx = canvas.getContext('2d')!;
  const ink = '#372637',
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
          side = dir !== 2,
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
        if (!riding) oval(32, 89, 22, 5, '#38452b44');
        for (const sign of [-1, 1]) {
          if (riding && sign < 0) continue;
          const x = riding ? 34 : 32 + sign * (side ? 6 + step * 2 : 8),
            y = riding
              ? 85
              : 83 +
                Math.min(0, step * sign * 2) +
                (side ? sign * (back ? 2 : -2) : 0);
          stroke(riding ? 32 : 27 + sign * 6, 65, x - 5, y - 6, 11, ink);
          stroke(
            riding ? 33 : 28 + sign * 6,
            65,
            x - 4,
            y - 6,
            9,
            a.bottom === 1 || a.bottom === 6 ? skin[2] : shirt[1],
          );
          if (a.bottom === 7) rect(x - 4, 72, 8, 4, boots[2]);
          if (a.bottom === 4) rect(x - 6, y - 10, 13, 8, trim[1]);
          const shoe = [boots, trim, ramps[0], shirt, skin, ramps[3]][a.shoes]!;
          oval(x + 1, y + 2, 7, 5, ink);
          rect(x - 6, y - 5, 12, 9, ink);
          rect(x - 4, y - 4, 8, 7, shoe[1]);
          oval(x + 2, y + 2, 5, 3, shoe[2]);
          rect(x, y, 5, 2, shoe[3]);
          rect(x - 5, y - 5, 10, 2, shoe[2]);
          rect(x - 5, y + 5, 13, 2, ink);
          if (a.shoes === 1) rect(x - 5, y + 4, 13, 2, '#ffefcf');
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
        if (a.hair === 3) {
          oval(14 + step, 34, 8, 15, ink);
          oval(14 + step, 34, 7, 13, hair[1]);
          rect(10, 20, 8, 4, '#e45338');
        }
        const outfit = a.dress ? trim : shirt;
        for (const sign of [-1, 1]) {
          if (side && sign === -1) continue;
          const x =
              32 +
              sign * (side ? 12 : 15 + 2 * a.body) -
              (side ? 2 * step * sign : 0),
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
        if (!a.dress && [0, 5].includes(a.top)) {
          const bib = ramps[8]!;
          rect(20, 56, 24, 10, bib[0]);
          rect(21, 57, 21, 8, bib[1]);
          rect(22, 57, 17, 3, bib[2]);
          for (const x of [23, 38]) {
            rect(x, 47, 4, 16, shirt[0]);
            rect(x + 1, 48, 2, 13, shirt[1]);
            rect(x + 1, 55, 2, 2, '#ffe18c');
          }
          rect(28, 58, 9, 5, shirt[1]);
          rect(28, 58, 9, 1, shirt[3]);
        }
        if (!a.dress && a.top === 9) {
          for (const y of [52, 57, 62]) rect(31, y, 2, 2, '#ffdf7b');
        }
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
          const lace = [
            '',
            '#fff2bf',
            '#ffb4ab',
            '#a9e9e3',
            '#ffe378',
            '#fd8e55',
            '#b0d2fc',
          ][a.dress]!;
          for (let x = 18; x < 47; x += 5) {
            const y = 65 + Math.round(2 * Math.sin(x * a.dress));
            rect(x, y, 3, 3, lace);
            if (a.dress % 2 === 0) rect(x + 1, 61, 1, 9, shirt[1]);
          }
          rect(17, 70, 30, 2, lace);
          rect(32, 55, 6, 5, lace);
        }
        if (a.bottom === 3 && !a.dress) {
          rect(15, 68, 34, 9, shirt[0]);
          rect(17, 68, 30, 7, shirt[1]);
          rect(17, 73, 30, 2, trim[3]);
        }
        if ((a.accessory === 3 && back) || (a.accessory === 5 && !back)) {
          rect(21, 48, 22, 22, ink);
          rect(23, 49, 18, 19, back ? boots[2] : trim[3]);
          rect(26, 58, 12, 7, back ? boots[1] : trim[2]);
          rect(28, 58, 7, 2, '#ffe4a8');
        }
        if (side) {
          const x = 18 + step * 2;
          stroke(15, 50, x - 4, 60, 10, ink);
          stroke(16, 50, x - 3, 60, 8, outfit[1]);
          rect(17, 51, 6, 5, outfit[3]);
          oval(x, 64, 5, 5, ink);
          oval(x, 64, 4, 4, a.accessory === 4 ? boots[2] : skin[2]);
        }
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
        // Three-quarter face with stepped jaw, shaded temples and catchlights.
        oval(32, 30, 18, 17, ink);
        oval(32, 31, 16, 15, skin[1]);
        oval(32, 31, 15, 14, skin[2]);
        oval(30, 30, 13, 12, skin[3]);
        if (!back) {
          const shift = side ? 5 : 0;
          for (const x of side ? [29, 44] : [24, 40]) {
            rect(x - 3, 28, 6, 2, hair[0]);
            if (f === 5 && row === 0) rect(x - 2, 35, 5, 2, ink);
            else {
              rect(x - 3, 32, 6, 6, skin[1]);
              rect(x - 2, 30, 5, 8, ink);
              rect(x - 1, 35, 3, 2, '#785042');
              rect(x - 1, 31, 2, 2, '#fffadc');
            }
            rect(x - 3, 38, 6, 2, a.skin < 5 ? '#ed9071' : '#ad6047');
            rect(x - 4, 38, 2, 1, skin[1]);
            if (a.accessory === 1) {
              rect(x - 6, 30, 12, 2, ink);
              rect(x - 5, 38, 10, 1, ink);
              rect(x - 6, 31, 2, 7, ink);
              rect(x + 4, 31, 2, 7, ink);
              rect(x - 4, 32, 2, 2, '#fffce0');
              rect(29 + shift, 32, 5, 2, ink);
            }
          }
          rect(31 + shift, 36, 3, 2, skin[1]);
          rect(30 + shift, 41, 5, 1, '#843d38');
          rect(35 + shift, 40, 1, 1, '#843d38');
          oval(side ? 17 : 15, 35, 4, 5, ink);
          oval(side ? 18 : 16, 35, 3, 4, skin[2]);
        }
        if (a.hair !== 7) {
          oval(31, back ? 29 : 20, 20, back ? 17 : 12, ink);
          oval(31, back ? 28 : 20, 18, back ? 16 : 11, hair[1]);
          for (let i = 0; i < 8; i++) {
            const x = 12 + i * 5;
            const y = back
              ? 37 + Math.round(4 * Math.sin(i * 0.46))
              : 19 + [7, 4, 2, 0, 3, 1, 0, 3][i]!;
            stroke(x + 2, 16, x - 2, y, 5, hair[0]);
            stroke(x + 3, 14, x, y - 2, 4, hair[1]);
            rect(x + 1, 17 + (i % 3), 3, 3, hair[2]);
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
          for (const x of side ? [14, 18] : [14, 50]) {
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
        if (back && a.hair !== 7) {
          for (let j = 0; j < 6; j++) {
            const x = 17 + 5 * j;
            stroke(x, 22, x - 2, 34 + (j % 3), 3, hair[2]);
          }
        }
        if (a.hat) {
          const kind = a.hat;
          const straw = [1, 6, 7, 8].includes(kind);
          const cloth = kind === 4 ? ramps[6]! : kind === 5 ? trim : shirt;
          const w = kind === 7 ? 30 : kind === 3 ? 25 : straw ? 27 : 20;
          oval(32, 21, w, 6, ink);
          oval(32, 20, w - 2, 5, straw ? '#b56931' : cloth[1]);
          oval(31, 19, w - 3, 4, straw ? '#f8bf55' : cloth[2]);
          if (kind === 2 && !back) {
            oval(side ? 48 : 32, 22, 14, 4, ink);
            oval(side ? 47 : 32, 21, 14, 3, cloth[2]);
          }
          if (kind === 4) {
            stroke(14, 18, 6, 33, 5, cloth[1]);
            stroke(13, 20, 10, 39, 4, cloth[2]);
          }
          if (kind === 5) {
            oval(33, 6, 6, 6, ink);
            oval(33, 6, 5, 5, cloth[3]);
          }
          const top = kind === 8 ? 2 : kind === 5 ? 7 : 5;
          for (let y = top; y < 21; y++) {
            const k = y - top;
            const width =
              kind === 8
                ? 15
                : kind === 3
                  ? 14 + Math.floor(k / 3)
                  : ([9, 12, 14, 15, 16, 17][k] ?? 18);
            rect(32 - width, y, width * 2, 1, ink);
            if (k < 2) continue;
            rect(34 - width, y, width * 2 - 4, 1, straw ? '#c98536' : cloth[1]);
            rect(34 - width, y, width * 2 - 9, 1, straw ? '#ffcc61' : cloth[2]);
            rect(
              36 - width,
              y,
              Math.min(12, width - 3),
              1,
              straw ? '#ffe59a' : cloth[3],
            );
          }
          if (straw)
            for (let j = 0; j < 3; j++)
              for (let i = 0; i < 6; i++)
                rect(20 + i * 4 + (j % 2), 9 + 2 * j, 2, 1, '#db9344');
          rect(15, 16, 34, 5, straw ? '#942e29' : cloth[0]);
          rect(15, 16, 30, 3, straw ? '#ec4c32' : cloth[1]);
          if (kind === 5)
            for (let x = 15; x < 49; x += 4) rect(x, 16, 2, 6, cloth[3]);
          if (kind === 3) rect(31, 15, 5, 5, '#ffd474');
          if (straw && !back) {
            stroke(16, 15, 12, 10, 3, '#447149');
            stroke(18, 14, 23, 9, 2, '#749641');
            for (const x of kind === 6 ? [17, 26, 35, 44] : [17]) {
              for (const [u, v] of [
                [0, -3],
                [0, 3],
                [-3, 0],
                [3, 0],
              ] as const)
                oval(x + u, 17 + v, 2, 2, '#fff8d6');
              oval(x, 17, 2, 2, '#ffad29');
            }
          }
        }
        if (riding && row === 0) {
          stroke(31, 65, 40, 72, 11, ink);
          stroke(40, 72, 34, 81, 10, ink);
          stroke(31, 65, 40, 72, 8, shirt[1]);
          stroke(40, 72, 34, 81, 7, shirt[1]);
          stroke(26, 75, 29, 88, 2, '#be874b');
          stroke(41, 77, 41, 88, 2, '#be874b');
          stroke(25, 50, 32, 60, 8, ink);
          stroke(26, 51, 33, 60, 6, outfit[2]);
          stroke(33, 60, 45, 54, 6, ink);
          stroke(34, 60, 45, 55, 4, skin[2]);
          oval(48, 56, 4, 4, ink);
          oval(48, 56, 3, 3, skin[2]);
          rect(27, 89, 16, 2, '#ffc560');
        }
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
