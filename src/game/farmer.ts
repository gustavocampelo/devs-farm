import type { Appearance } from '../core/types';
import { ramps } from '../data/palette';

export const poses = 12;
export const poseIndex = (row: number, dir: number, frame: number) =>
  row * 4 * poses + dir * poses + (frame % poses);
/** One 64 × 96 cell per pose. Draw only the equipped costume. */
export function farmer(
  a: Appearance & { poncho?: boolean },
  idleOnly = false,
  thumbnail = false,
  riding = false,
  rows = 9,
  onlyRow?: number,
  previewRod = true,
) {
  const canvas = document.createElement('canvas');
  const count = thumbnail ? 1 : idleOnly ? 6 : poses;
  canvas.width = 64 * (thumbnail ? 1 : count * 4);
  canvas.height = 96 * (idleOnly || onlyRow !== undefined ? 1 : rows);
  const ctx = canvas.getContext('2d')!;
  const ink = '#372637',
    skin = ramps[a.skin + 12]!,
    hair = a.poncho
      ? (['#120f1b', '#1c1821', '#302833', '#4b4151'] as const)
      : ramps[a.hairColor]!,
    shirt = ramps[a.primary]!,
    trim = ramps[a.secondary]!,
    boots = ramps[2]!;
  for (
    let row = onlyRow ?? 0;
    row < (onlyRow !== undefined ? onlyRow + 1 : idleOnly ? 1 : rows);
    row++
  )
    for (let dir = thumbnail ? 2 : 0; dir < (thumbnail ? 3 : 4); dir++)
      for (let f = 0; f < count; f++) {
        const phase = (f / count) * Math.PI * 2;
        const wave = Math.sin(phase);
        const reach = (1 - Math.cos(phase)) * 0.5;
        const step = row === 1 ? Math.round(wave * 3) : 0;
        const seated = row === 9,
          lying = row === 10;
        const side = dir !== 2,
          back = dir === 0;
        const lean = Math.round(
          reach *
            ([0, 0, 6, 12, 4, 10, 4, 6, 4, 0, 0, 2, 1, 4, 1, 4, 1, 2][row] ??
              0),
        );
        const dy =
          lean -
          (row === 1
            ? Math.round(Math.abs(step) * 0.65)
            : Math.round(wave * 1.2));
        const dx = side
          ? Math.min(a.hat === 7 ? 1 : 4, Math.round(lean * 0.46))
          : 0;
        const denim = ramps[8]!;
        ctx.save();
        ctx.translate(
          thumbnail ? 0 : (dir * count + f) * 64,
          onlyRow !== undefined ? 0 : row * 96,
        );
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
        if (!riding && !seated && !lying) oval(32, 89, 19, 5, '#38452b44');
        for (const sign of [-1, 1]) {
          if (riding && sign < 0) continue;
          const x = seated
              ? 43 + sign * 7
              : riding
                ? 34
                : 32 + sign * (side ? 5 + step * 3 : 7),
            y = seated
              ? 81 - sign * 3
              : riding
                ? 85
                : 83 +
                  (row === 1
                    ? -Math.round(Math.max(0, Math.cos(phase) * sign) * 7)
                    : 0) +
                  (side ? sign * (back ? 2 : -2) : 0);
          const leg = [1, 6].includes(a.bottom)
            ? skin
            : a.bottom === 7
              ? boots
              : denim;
          const kneeX = seated
            ? x
            : 32 + sign * 6 + (row === 1 ? step * sign : 0);
          const kneeY = seated ? 69 - sign * 3 : 73;
          for (const [width, col] of [
            [11, ink],
            [9, leg[1]],
            [4, leg[2]],
          ] as const) {
            const h = width === 11 ? 5 : width === 9 ? 4 : 3;
            stroke(
              (riding ? 34 : 32 + sign * 6) - h,
              65,
              kneeX - h,
              kneeY - h,
              width,
              col,
            );
            stroke(kneeX - h, kneeY - h, x - h, y - 6, width, col);
          }
          if (!a.dress && ![1, 2, 3, 6].includes(a.bottom)) {
            rect(x - 4, y - 8, 9, 3, a.bottom === 5 ? denim[3] : denim[0]);
            rect(x - 3, y - 8, 4, 1, denim[3]);
          }
          if (a.bottom === 1) rect(x - 5, 70, 11, 5, denim[1]);
          if (a.bottom === 7) rect(x - 4, 72, 8, 4, boots[2]);
          if (a.bottom === 4) rect(x - 6, y - 10, 13, 8, trim[1]);
          const shoe = [boots, ramps[7], ramps[0], shirt, skin, ramps[3]][
            a.shoes
          ]!;
          oval(x + (side ? 2 : 1), y + 2, side ? 8 : 7, 5, ink);
          rect(x - 6, y - 5, 12, 9, ink);
          rect(x - 4, y - 4, 8, 7, shoe[1]);
          oval(x + 2, y + 2, 5, 3, shoe[2]);
          rect(x, y, 5, 2, shoe[3]);
          rect(x - 5, y - 5, 10, 2, shoe[2]);
          rect(x - 5, y + 5, side ? 15 : 13, 2, ink);
          rect(x - 4, y + 4, 13, 1, shoe[0]);
          rect(x - 1, y - 2, 6, 1, shoe[3]);
          if (a.shoes === 1) {
            rect(x - 5, y + 4, 13, 2, '#fff6ee');
            rect(x - 2, y, 6, 2, '#fcdbff');
            rect(x - 5, y - 5, 10, 2, '#b387dc');
            rect(x + 4, y + 2, 3, 2, '#ffeafa');
          }
          if (a.shoes === 3) {
            rect(x - 5, y - 10, 11, 8, shirt[0]);
            rect(x - 4, y - 10, 9, 6, shirt[2]);
            rect(x - 3, y - 9, 2, 5, shirt[3]);
          }
          if (a.shoes === 4)
            for (let n = 0; n < 3; n++)
              rect(x - 2 + n * 3, y + 1, 2, 2, skin[3]);
          if (a.shoes === 5) rect(x + 2, y - 4, 3, 3, '#efb64d');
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
        // The torso folds at the hips while the feet stay planted.
        ctx.translate(32, 65);
        ctx.scale(1, 1 - lean * 0.011);
        ctx.translate(-32, -65);
        if (a.hair === 3) {
          oval(14 + step, 34, 8, 15, ink);
          oval(14 + step, 34, 7, 13, hair[1]);
          rect(10, 20, 8, 4, '#e45338');
        }
        const outfit = a.dress ? trim : shirt;
        for (const sign of [-1, 1]) {
          if ((side || riding || (row >= 2 && row <= 8)) && sign === -1)
            continue;
          const x =
              32 +
              sign * (side ? 12 : 15 + 2 * a.body) -
              (side ? 2 * step * sign : 0),
            y = 59 + step * sign - lean - (riding ? 10 : 0);
          stroke(x - 4, 49, x - 4, y, 9, ink);
          stroke(x - 3, 50, x - 3, y, 7, skin[2]);
          oval(x, y + 7, 5, 5, ink);
          oval(x, y + 7, 4, 4, a.accessory === 4 ? boots[2] : skin[2]);
          oval(x, 52, 6, 7, ink);
          oval(x, 52, 5, 6, outfit[1]);
          rect(x - 4, 49, 7, 5, outfit[2]);
          rect(x - 4, 55, 8, 2, outfit[3]);
        }
        rect(18, 49, 28, 18, ink);
        rect(20, 49, 24, 17, outfit[1]);
        oval(32, 57, 14, 15, ink);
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
        if (!a.dress && a.top === 0) {
          rect(21, 48, 22, 16, shirt[1]);
          rect(23, 48, 17, 16, shirt[2]);
          rect(25, 50, 2, 10, shirt[3]);
          for (const x of [20, 39]) {
            rect(x, 47, 5, 18, '#652f25');
            rect(x + 1, 47, 3, 17, '#bc6032');
            rect(x + 1, 50, 1, 10, '#f19456');
            rect(x + 1, 59, 3, 2, '#ffd480');
          }
          rect(28, 60, 8, 2, shirt[1]);
          rect(30, 49, 4, 3, trim[3]);
        }
        if (!a.dress && a.top === 5) {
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
        // Edge stitches, cuffs and fasteners follow the same torso pivot.
        if (!a.dress && a.top !== 0) {
          for (const x of [21, 41]) {
            rect(x, 49, 1, 15, outfit[0]);
            rect(x + 1, 50, 1, 10, outfit[3]);
            for (let n = 0; n < 4; n++)
              rect(x + 1, 52 + n * 3, 1, 1, outfit[1]);
          }
          if (a.top === 2)
            for (let i = 0; i < 3; i++)
              for (let j = 0; j < 3; j++)
                rect(24 + i * 7, 51 + j * 5, 2, 2, trim[1]);
          if (a.top === 6 || a.top === 9) {
            for (const sign of [-1, 1]) {
              stroke(31, 56, 31 + sign * 8, 48, 2, trim[0]);
              stroke(31, 55, 31 + sign * 7, 48, 1, trim[3]);
            }
            for (let y = 56; y < 64; y += 4) {
              rect(31, y, 3, 3, ink);
              rect(31, y, 2, 2, '#ffe099');
            }
          }
          if (a.top === 3) {
            stroke(29, 58, 34, 52, 1, '#315335');
            rect(29, 55, 2, 1, '#daf889');
          }
          if (a.top === 4)
            for (let j = 0; j < 8; j++)
              rect(
                31 + 7 * Math.cos((j * Math.PI) / 4),
                53 + 7 * Math.sin((j * Math.PI) / 4),
                2,
                2,
                '#ffcf4a',
              );
        }
        if (a.poncho) {
          // Woven shoulders, stepped bands and tassels, drawn on the moving torso.
          for (let x = -17; x <= 17; x++) {
            const d = Math.abs(x),
              lo = 66 - Math.floor(d * 0.35),
              hi = 45 + Math.floor(d * 0.55);
            rect(32 + x, hi, 1, lo - hi + 2, '#451931');
            rect(
              32 + x,
              hi + 1,
              1,
              lo - hi,
              d > 13 ? '#ad2436' : x < 0 ? '#e6433a' : '#cb2b35',
            );
            rect(32 + x, lo - 8, 1, 6, '#173665');
            rect(32 + x, lo - 7, 1, 3, '#2f6eae');
            rect(32 + x, lo - 5 - Math.abs((d % 6) - 3), 1, 2, '#ffcd68');
            if (!(d % 3)) rect(32 + x, lo + 1, 1, 3, '#efb858');
          }
          for (const sign of [-1, 1]) {
            stroke(32, 54, 32 + sign * 10, 45, 3, '#18345a');
            stroke(32, 55, 32 + sign * 10, 46, 1, '#ffdb88');
          }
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
          for (let j = 0; j < 4; j++) {
            const x = 22 + j * 6;
            stroke(x, 61, x + step - 2, 69, 1, trim[1]);
            rect(x, 68, 2, 1, trim[3]);
          }
          for (const sign of [-1, 1]) {
            stroke(31, 58, 31 + sign * 6, 55, 3, lace);
            stroke(31, 58, 31 + sign * 5, 61, 2, lace);
          }
          rect(31, 57, 3, 3, shirt[0]);
          rect(31, 57, 2, 2, shirt[3]);
          if (a.dress === 1 || a.dress === 6)
            for (let x = 17; x < 48; x += 4) rect(x, 71, 2, 2, lace);
          if (a.dress === 2 || a.dress === 4)
            for (let x = 21; x <= 42; x += 7) {
              oval(x, 65, 2, 2, lace);
              rect(x, 65, 1, 1, shirt[1]);
            }
          if (a.dress === 3 || a.dress === 5)
            for (let x = 18; x < 45; x += 3)
              rect(x, 68 + Math.round(wave * Math.cos(x)), 3, 2, lace);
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
          for (const x of [24, 38])
            for (let y = 51; y < 66; y += 3)
              rect(x, y, 1, 2, back ? boots[0] : trim[1]);
          rect(30, 59, 4, 4, back ? boots[0] : trim[0]);
          rect(31, 60, 2, 2, '#ffdb77');
        }
        // Fold and edge-light the work shirt underneath the moving sleeve.
        if (!a.dress && a.top === 0) {
          if (back) {
            for (const d of [-1, 1]) {
              stroke(30 + d * 8, 48, 30 - d * 6, 63, 4, '#602c24');
              stroke(31 + d * 8, 48, 31 - d * 6, 63, 2, '#c76e36');
            }
            rect(30, 55, 5, 4, boots[0]);
            rect(31, 56, 3, 2, '#ffcb6e');
          } else {
            const px = side ? 31 : 27;
            rect(px, 54, 8, 7, shirt[1]);
            rect(px + 1, 55, 6, 5, shirt[2]);
            rect(px, 54, 8, 1, shirt[3]);
            rect(px + 3, 55, 2, 2, '#ffde8c');
            rect(27, 64, 8, 5, '#633925');
            rect(28, 64, 6, 4, '#ffce64');
            rect(29, 65, 4, 2, '#97533b');
          }
        }
        if (side && !riding && row < 8 && ![3, 5].includes(row)) {
          const x = 18 - step * 3;
          stroke(15, 50, x - 4, 60, 10, ink);
          stroke(16, 50, x - 3, 60, 8, outfit[1]);
          rect(17, 51, 6, 5, outfit[3]);
          rect(17, 56, 7, 2, outfit[0]);
          stroke(x - 3, 58, x + 2, 58, 2, outfit[3]);
          oval(x, 64, 5, 5, ink);
          oval(x, 64, 4, 4, a.accessory === 4 ? boots[2] : skin[2]);
        }
        if (!back && !a.dress)
          for (const x of [21, 41]) {
            rect(x, 57, 2, 1, trim[3]);
            rect(x, 62, 2, 1, trim[3]);
          }
        ctx.save();
        const tilt =
          row === 10
            ? -0.14
            : row === 12
              ? 0.1 + wave * 0.035
              : row === 9
                ? wave * 0.035
                : row === 1
                  ? wave * 0.035
                  : row > 1
                    ? 0.11 * reach
                    : wave * 0.016;
        ctx.translate(32, 46);
        ctx.rotate(tilt);
        ctx.translate(-32, -46);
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
        ctx.translate(32, 46);
        ctx.scale(0.98, 0.96);
        ctx.translate(-32, -46);
        // The near cheek is wider in the three-quarter view. Outline the jaw
        // one scanline at a time, keeping the planes crisp below the hat.
        const shift = side ? 5 : 0;
        const blink =
          row === 10 ||
          (!thumbnail &&
            f === count - 1 &&
            (row === 0 || row === 9 || row === 12));
        for (let j = 0; j < 34; j++) {
          const y = j + 13;
          const w =
            j < 7
              ? [10, 13, 15, 16, 17, 18, 18][j]!
              : j < 24
                ? 19
                : [18, 18, 17, 17, 16, 15, 14, 12, 10, 7][j - 24]!;
          const mid = 32 + (side ? Math.max(0, Math.floor((j - 20) / 3)) : 0);
          const left = mid - w;
          rect(left, y, w * 2, 1, ink);
          if (j < 2 || j > 31) continue;
          rect(left + 2, y, w * 2 - 4, 1, skin[0]);
          if (j > 30) continue;
          rect(left + 3, y, w * 2 - 5, 1, skin[1]);
          rect(left + (side ? 7 : 4), y, 2 * w - (side ? 10 : 8), 1, skin[2]);
          if (j > 10 && j < 29)
            rect(
              left + (side ? 9 : 5),
              y,
              2 * w - (side ? 13 : 11),
              1,
              skin[3],
            );
        }
        if (!back) {
          for (const x of side ? [30, 45] : [24, 40]) {
            const far = side && x === 45;
            const brow =
              27 + (row === 17 ? -1 : 0) + (row === 8 && f > 7 ? -1 : 0);
            rect(x - 4, brow, far ? 6 : 8, 2, hair[0]);
            rect(x - 3, brow - 1, far ? 4 : 6, 1, hair[1]);
            if (blink) {
              rect(x - 3, 34, 6, 1, ink);
              rect(x - 2, 35, 4, 1, ink);
            } else {
              const eye = x + (side ? 1 : 0);
              const top = row === 12 ? 33 : 31;
              rect(x - 3, 31, far ? 6 : 8, 6, '#fff2dc');
              rect(x - 3, 30, far ? 6 : 8, 1, ink);
              rect(eye - 2, top, 4, 37 - top, ink);
              rect(eye - 1, 35, 3, 2, '#81503c');
              rect(eye - 1, top, 2, 2, '#fffdf7');
              rect(x - 3, 37, far ? 5 : 7, 1, skin[1]);
            }
            rect(x - 3, 38, 6, 2, a.skin < 5 ? '#ea9678' : '#ad6047');
            if (a.accessory === 1 && !lying) {
              rect(x - 6, 29, 12, 2, ink);
              rect(x - 4, 29, 6, 1, '#77544b');
              rect(x - 6, 30, 2, 8, ink);
              rect(x + 5, 30, 2, 8, ink);
              rect(x - 5, 37, 11, 2, ink);
              rect(x - 4, 31, 2, 2, '#fffefa');
              rect(x - 4, 36, 8, 1, '#90afbb');
              rect(29 + shift, 32, 6, 2, ink);
            }
          }
          const nose = 31 + shift;
          rect(nose + 2, 35, 2, 2, skin[2]);
          rect(nose, 37, 4, 1, skin[0]);
          rect(nose, 36, 2, 1, skin[3]);
          const lip = a.skin < 5 ? '#793c35' : '#492526';
          if (row === 10 || (row === 16 && reach > 0.65))
            oval(nose, 41, 2, 1, lip);
          else {
            rect(nose - 3, 41, 7, 1, lip);
            rect(nose + 4, 40, 1, 1, lip);
            if ((row === 8 && f >= 8) || row === 14) {
              rect(nose - 3, 41, 7, 3, lip);
              rect(nose - 2, 41, 5, 1, '#fff6df');
              rect(nose, 43, 2, 1, '#ef9380');
            }
          }
          oval(15, 35, 5, 5, ink);
          oval(16, 35, 4, 4, skin[2]);
          rect(13, 33, 4, 1, skin[3]);
          rect(15, 35, 2, 3, skin[1]);
          if (a.hair !== 7) {
            for (const x of side ? [18, 21, 23] : [17, 45]) {
              stroke(x - 1, 24, x - 2, 30 + (x % 3), 3, hair[0]);
              stroke(x, 24, x - 1, 29 + (x % 3), 1, hair[2]);
            }
          }
          if (side && a.accessory === 1 && !lying)
            stroke(16, 30, 24, 31, 2, ink);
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
            if ((a.hair === 2 || a.hair === 3) && x === 50) continue;
            for (let i = 0; i <= length; i++) {
              const x0 =
                x +
                Math.round(wave * i * 0.21) +
                (a.hair === 10 ? Math.round(3 * Math.sin(i)) : 0);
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
        if (a.hat && !lying) {
          const kind = a.hat;
          const straw = [1, 6, 7, 8].includes(kind);
          const cloth = kind === 4 ? ramps[6]! : kind === 5 ? trim : shirt;
          const w = kind === 7 ? 30 : kind === 3 ? 25 : straw ? 27 : 20;
          oval(32, 21, w, 6, ink);
          oval(32, 20, w - 2, 5, straw ? '#b56931' : cloth[1]);
          oval(31, 19, w - 3, 4, straw ? '#f8bf55' : cloth[2]);
          if (straw) {
            for (let j = 0; j < 18; j++) {
              const x = 32 + ((j - 9) * (w - 3)) / 9;
              const y = 20 + Math.round(4 * Math.sqrt(1 - ((j - 9) / 9) ** 2));
              rect(x, y, 2, 1, j % 2 ? '#ffebaa' : '#ae652e');
            }
          }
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
          if (kind !== 1 && kind !== 6)
            for (let x = 18; x < 48; x += 4) rect(x, 18, 2, 1, cloth[3]);
          if (kind === 2) {
            stroke(31, 7, 31, 15, 1, cloth[0]);
            oval(31, 6, 2, 1, cloth[0]);
          }
          if (kind === 8) {
            rect(17, 6, 30, 2, ink);
            rect(18, 5, 28, 1, cloth[3]);
          }
          if (kind === 3) rect(31, 15, 5, 5, '#ffd474');
          if (straw && !back) {
            stroke(16, 15, 12, 10, 3, '#447149');
            stroke(18, 14, 23, 9, 2, '#749641');
            for (const x of kind === 6 ? [17, 26, 35, 44] : [45]) {
              for (const [u, v] of [
                [0, -3],
                [0, 3],
                [-3, 0],
                [3, 0],
              ] as const)
                oval(x + u, 17 + v, 2, 2, '#fff8d6');
              oval(x, 17, 3, 3, '#bc6a29');
              oval(x, 16, 2, 2, '#ffce45');
              rect(x - 1, 15, 2, 1, '#fffba3');
            }
          }
        }
        ctx.restore();
        if (riding && row === 0) {
          const sway = Math.round(wave * 2);
          stroke(44, 55 + sway, 62, 62 + sway, 2, '#532b23');
          stroke(45, 56 + sway, 62, 63 + sway, 1, '#de9e64');
          stroke(31, 65, 40, 72, 11, ink);
          stroke(40, 72, 34, 81, 10, ink);
          stroke(31, 65, 40, 72, 8, denim[1]);
          stroke(34, 65, 40, 70, 3, denim[2]);
          stroke(40, 72, 34, 81, 7, denim[1]);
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
        function arm(x: number, y: number, elbowX: number, elbowY: number) {
          const palm = a.accessory === 4 ? boots : skin;
          stroke(16, 48, elbowX - 4, elbowY - 4, 9, ink);
          stroke(17, 49, elbowX - 3, elbowY - 3, 7, outfit[1]);
          stroke(17, 49, elbowX - 3, elbowY - 5, 4, outfit[2]);
          stroke(19, 49, elbowX - 1, elbowY - 6, 2, outfit[3]);
          stroke(elbowX - 3, elbowY - 3, x - 3, y - 3, 7, ink);
          stroke(elbowX - 2, elbowY - 2, x - 2, y - 2, 5, skin[2]);
          stroke(elbowX - 2, elbowY - 2, x - 2, y - 2, 2, skin[3]);
          oval(x, y, 5, 4, ink);
          oval(x, y, 4, 3, palm[2]);
          rect(x - 3, y - 2, 5, 2, palm[3]);
          rect(x + 1, y + 1, 3, 1, palm[1]);
        }
        if (row === 9) {
          arm(32, 66 + wave, 21, 63);
        } else if (row === 10) {
          arm(32, 55 + wave, 21, 61);
        } else if (row === 11) {
          const x = 49 + Math.round(wave * 5),
            y = 48 + Math.round(Math.cos(phase) * 3);
          oval(49, 67, 12, 6, ink);
          rect(37, 61, 25, 7, ink);
          rect(39, 62, 21, 6, '#ac5536');
          rect(40, 63, 7, 5, '#e78a47');
          oval(49, 61, 12, 5, '#503134');
          oval(49, 61, 10, 3, '#ffc458');
          for (let i = 0; i < 3; i++) {
            const u = (f + i * 4) % 12;
            rect(43 + i * 6 + Math.sin(u), 59 - u * 1.5, 2, 3, '#fffee1c9');
            rect(
              41 + i * 6 + wave * 2,
              60 + (i % 2),
              3,
              2,
              i % 2 ? '#86ab4a' : '#da4930',
            );
          }
          stroke(x - 4, y - 6, x, 61, 3, '#542e29');
          stroke(x - 3, y - 5, x + 1, 60, 1, '#eda963');
          arm(x - 4, y + 3, 28, 61);
        } else if (row === 12) {
          for (const sign of [-1, 1]) {
            for (let j = 0; j < 12; j++) {
              const x = 40 + sign * j,
                y = 55 - Math.round(j * 0.34);
              rect(x, y, 1, 14, '#70312a');
              rect(x, y + 1, 1, 10, '#ffebbc');
              if (j > 1 && j < 10)
                for (let k = 0; k < 3; k++)
                  rect(x, y + 3 + 3 * k, 1, 1, '#af8750');
            }
          }
          stroke(
            40,
            54,
            40 + Math.round(Math.cos(phase) * 10),
            50,
            2,
            '#fffcdb',
          );
          arm(29, 62 + wave, 21, 62);
        } else if (row === 13) {
          arm(44 + reach * 10, 57 - reach * 13, 28 + reach * 5, 63 - reach * 7);
        } else if (row === 14) {
          arm(40 + wave * 7, 55 + wave * 6, 26, 61);
          oval(53, 53 - wave * 6, 4, 4, ink);
          oval(53, 53 - wave * 6, 3, 3, skin[2]);
        } else if (row === 15) {
          const x = 44 + wave * 6,
            y = 59 - reach * 8;
          stroke(x - 2, y + 4, x + 8, y - 11, 4, ink);
          stroke(x - 1, y + 5, x + 9, y - 10, 2, '#e5b671');
          stroke(x + 5, y - 12, x + 12, y - 7, 4, ink);
          stroke(x + 6, y - 11, x + 13, y - 6, 2, '#a3bfc8');
          arm(x, y, 25, 62);
        } else if (row === 16) {
          const x = 46 - reach * 6,
            y = 58 - reach * 15;
          oval(x + 5, y, 6, 5, ink);
          oval(x + 5, y, 4, 3, '#ffe4b0');
          rect(x - 6, y - 6, 12, 13, ink);
          rect(x - 5, y - 5, 10, 11, '#398681');
          rect(x - 4, y - 4, 3, 8, '#91d5ba');
          rect(x - 5, y - 6, 11, 2, '#fff1d2');
          arm(x - 6, y + 2, 23, 62);
        } else if (row === 17) {
          const y = 34 + wave * 2;
          stroke(42, 53, 53, y, 4, ink);
          stroke(43, 53, 54, y, 2, '#bf8037');
          oval(52, y, 8, 9, ink);
          oval(52, y, 7, 8, '#ffc160');
          oval(52, y, 6, 7, '#427484');
          oval(51, y - 1, 5, 5, '#91ced0');
          rect(48, y - 4, 4, 2, '#ecfffa');
          arm(44, 50 + wave, 24, 61);
        } else if (row === 8) {
          const lift = f < 3 ? 1 - f / 3 : f > 7 ? (f - 7) / 4 : 0;
          const grip = 58 - lift * 6;
          if (onlyRow === 8 && previewRod) {
            const tip = 21 + 20 * (1 - lift);
            stroke(38, grip, 58, tip, 3, ink);
            stroke(39, grip, 59, tip, 1, '#e9aa53');
            stroke(59, tip, 61, 78, 1, '#fff5cb');
            oval(61, 78, 2, 3, '#fa6135');
          }
          oval(45, grip, 6, 6, ink);
          oval(45, grip, 5, 5, '#c37535');
          oval(45, grip, 4, 4, '#ffce61');
          oval(45, grip, 3, 3, '#366873');
          rect(44, grip - 4, 3, 1, '#fff5be');
          const crankX = 45 + 3 * wave,
            crankY = grip - 3 * Math.cos(phase);
          stroke(45, grip, crankX, crankY, 1, '#ffe6a3');
          oval(crankX, crankY, 1, 1, ink);
          oval(45, grip, 2, 2, '#8c572d');
          arm(40 + wave * 2, grip + wave, 24, 62 - lift * 4);
        } else if (row === 3 || row === 5) {
          const palm = Math.round(57 + reach * 9),
            x = 39 + Math.round(reach * 6);
          stroke(19, 53, 25, palm, 9, ink);
          stroke(20, 54, 26, palm, 6, outfit[2]);
          stroke(28, palm, x, palm, 6, ink);
          stroke(29, palm + 1, x, palm + 1, 4, skin[2]);
          oval(x, palm + 2, 5, 4, ink);
          oval(x, palm + 1, 4, 3, a.accessory === 4 ? boots[2] : skin[2]);
          if (row === 3) {
            const lip = 57 + Math.round(wave * 2);
            oval(29, lip + 8, 8, 7, ink);
            oval(29, lip + 8, 7, 6, '#ac5b2c');
            oval(28, lip + 7, 6, 6, '#e99b48');
            rect(24, lip + 6, 3, 5, '#ffd984');
            oval(29, lip, 7, 3, ink);
            oval(29, lip, 6, 2, '#ffe5ae');
            oval(29, lip - 1, 5, 1, '#885035');
            rect(27, lip - 2, 2, 2, '#ffcb57');
            rect(31, lip - 2, 2, 2, '#ffe281');
            stroke(29, lip + 11, 29, lip + 7, 2, '#376637');
            stroke(29, lip + 8, 26, lip + 6, 2, '#548a35');
            stroke(29, lip + 7, 32, lip + 5, 2, '#477638');
            for (let j = 0; j < 3; j++) {
              const t = (f - 2 - j) / 6;
              if (t < 0 || t > 1) continue;
              const u = 43 + j * 3 + 5 * t,
                v = 61 + 4 * j + 15 * t * t;
              oval(u, v, 2, 1, '#9b5724');
              rect(u - 1, v - 1, 2, 2, '#ffdf74');
            }
          } else {
            const cy = 54 + Math.round(reach * 15);
            for (const [u, c] of [
              [-5, '#77ab37'],
              [4, '#d7422a'],
            ] as const) {
              oval(x + u, cy, 6, 5, ink);
              oval(x + u, cy, 5, 4, c);
              rect(x + u - 3, cy - 3, 3, 2, '#ffdf98');
              stroke(x + u, cy - 4, x + u - 3, cy - 7, 2, '#39652b');
              stroke(x + u, cy - 4, x + u + 3, cy - 7, 2, '#78ac37');
            }
            oval(x, cy + 6, 11, 6, ink);
            oval(x, cy + 6, 10, 5, '#a55127');
            for (let j = 0; j < 3; j++)
              for (let k = 0; k < 4; k++)
                rect(
                  x - 8 + k * 4 + (j % 2),
                  cy + 4 + j * 2,
                  3,
                  1,
                  j === 2 ? '#c77c3c' : '#ffc464',
                );
            rect(x - 11, cy, 23, 4, ink);
            rect(x - 10, cy + 1, 21, 2, '#ffc467');
            for (let j = 0; j < 10; j++) {
              const u = x + Math.cos((j * Math.PI) / 9) * 9,
                v = cy - Math.sin((j * Math.PI) / 9) * 10;
              rect(u - 2, v - 1, 4, 4, ink);
              rect(u - 1, v, 3, 2, '#ffc452');
            }
          }
        } else if (row === 4) {
          // The spout and stream turn about the same grip point.
          const tilt = reach * 0.54;
          ctx.save();
          ctx.translate(41, 59);
          ctx.rotate(tilt);
          oval(-7, 5, 6, 6, ink);
          oval(-7, 5, 4, 4, '#ebb254');
          oval(-7, 5, 3, 3, '#296254');
          stroke(6, 5, 17, -4, 5, ink);
          stroke(7, 6, 18, -3, 3, '#399898');
          stroke(8, 6, 18, -3, 1, '#95e8d2');
          oval(18, -3, 3, 4, ink);
          oval(18, -3, 2, 3, '#ffc457');
          rect(-9, -2, 19, 16, ink);
          rect(-8, -1, 17, 13, '#21656b');
          rect(-7, 0, 12, 12, '#2c9c92');
          rect(-6, 2, 3, 8, '#80dfc9');
          oval(0, -2, 9, 3, ink);
          oval(0, -2, 8, 2, '#e6a342');
          oval(0, -3, 6, 1, '#9cf3fc');
          rect(-8, 10, 17, 2, '#e9a03e');
          rect(-7, 10, 5, 1, '#ffe99c');
          oval(-1, -6, 7, 5, ink);
          oval(-1, -6, 6, 4, '#de9843');
          oval(-1, -6, 5, 3, '#15535c');
          ctx.restore();
          arm(37, 49, 23, 60);
          if (f >= 2 && f <= 10)
            for (let j = 0; j < 5; j++) {
              const t = ((f + 2 * j) % 10) / 10;
              const u =
                41 +
                18 * Math.cos(tilt) +
                3 * Math.sin(tilt) +
                Math.sin(t * Math.PI) * 1.5 -
                (j % 3);
              const v = 58 + 18 * Math.sin(tilt) + 22 * t * t;
              rect(u, v, 2, 3, '#307dae');
              rect(u, v, 1, 2, '#cdfbff');
              if (t > 0.7) rect(u - 3, 85, 3, 1, '#95e5ff');
            }
        } else if (row === 2) {
          const swing = reach * reach;
          const headX = 56 - Math.round(reach * 3),
            headY = 38 + Math.round(36 * swing);
          const hx = 35 + reach * 3,
            hy = 58 + reach * 7;
          const shaft = (width: number, color: string, offset: number) =>
            stroke(
              hx - 9 + offset,
              hy + (hy - headY) * 0.55 + offset,
              headX + offset,
              headY + offset,
              width,
              color,
            );
          shaft(5, ink, -2);
          shaft(3, '#b8642e', -1);
          shaft(1, '#ffce73', -1);
          oval(headX, headY, 4, 4, ink);
          oval(headX, headY, 3, 3, '#778394');
          rect(headX - 1, headY - 1, 2, 2, '#ffe084');
          for (let j = 0; j < 9; j++) {
            const x = headX - 3 - Math.floor((j * j) / 10),
              y = headY + 2 + j;
            rect(x, y, 8 + j, 2, ink);
            rect(
              x + 1,
              y,
              6 + j,
              1,
              j === 8 ? '#eaffff' : j > 4 ? '#97bad3' : '#526480',
            );
            rect(x + 2, y, 2, 1, '#c1ddee');
          }
          const gripX = hx + (headX - hx) * 0.55,
            gripY = hy + (headY - hy) * 0.55;
          oval(gripX, gripY, 4, 4, ink);
          oval(gripX, gripY, 3, 3, a.accessory === 4 ? boots[2] : skin[2]);
          arm(hx, hy, 23, 57 + reach * 6);
          if (f >= 6 && f <= 9)
            for (let j = 0; j < 3; j++) {
              const t = f - 6;
              rect(
                50 + j * 3 + (j - 1) * t,
                82 - t * (5 - j) + t * t,
                3,
                2,
                '#8a4728',
              );
            }
        } else if (row === 6 || row === 7) {
          const y = 61 + Math.round(reach * 6);
          oval(44, y - 3, 9, 8, ink);
          oval(44, y - 3, 8, 7, '#c0d4ca');
          oval(44, y - 3, 7, 6, '#70462f');
          rect(33, y, 22, 14, ink);
          rect(34, y, 20, 13, '#8a432a');
          for (let j = 0; j < 4; j++)
            rect(35 + j * 5, y, 4, 12, j === 1 ? '#e6a24e' : '#c07433');
          rect(34, y + 9, 20, 3, '#415165');
          rect(35, y + 9, 18, 1, '#ccdedb');
          oval(44, y, 11, 4, ink);
          oval(44, y, 10, 3, '#a9bdc0');
          oval(44, y, 9, 2, row === 6 ? '#f3a637' : '#fff5d4');
          if (row === 6)
            for (let j = 0; j < 5; j++)
              rect(37 + j * 3, y - (j % 2), 2, 1, '#fff399');
          arm(41, y - 10, 23, y - 2);
        }
        ctx.restore();
      }
  return canvas;
}
