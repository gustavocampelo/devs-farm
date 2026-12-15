import { PNG } from 'pngjs';
import { writeFileSync, mkdirSync } from 'node:fs';
const dir = 'public/valley/';
mkdirSync(dir, { recursive: true });
const inventory: object[] = [];
let seed = 373;
const rand = (n: number) =>
  Math.floor(
    ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296) * n,
  );
const pick = (a: number[]) => a[rand(a.length)]!;
let img = new PNG({ width: 1, height: 1 }),
  wrap = false;
function start(width: number, height: number) {
  img = new PNG({ width, height });
}
function save(
  id: string,
  pivotY: number,
  category = 'landscape',
  frames = 1,
  directions = 1,
  rows = 1,
) {
  writeFileSync(dir + id + '.png', PNG.sync.write(img));
  inventory.push({
    id,
    category,
    width: img.width,
    height: img.height,
    frames,
    directions,
    rows,
    pivot: [0.5, pivotY / img.height],
    origin: 'original',
    license: 'Direitos reservados',
    source: 'scripts/assets/valley.ts',
    file: 'valley/' + id + '.png',
    status: 'in-game',
  });
}
function box(x: number, y: number, w: number, h: number, c: number) {
  for (let yy = Math.round(y); yy < Math.round(y + h); yy++)
    for (let xx = Math.round(x); xx < Math.round(x + w); xx++) {
      const u = wrap ? (xx + img.width) % img.width : xx,
        v = wrap ? (yy + img.height) % img.height : yy;
      if (u < 0 || v < 0 || u >= img.width || v >= img.height) continue;
      const i = (v * img.width + u) * 4;
      img.data[i] = c >> 16;
      img.data[i + 1] = c >> 8;
      img.data[i + 2] = c;
      img.data[i + 3] = 255;
    }
}
function oval(x: number, y: number, w: number, h: number, c: number) {
  for (let j = -h; j <= h; j++) {
    const d = Math.round(w * Math.sqrt(1 - (j / (h + 0.25)) ** 2));
    box(x - d, y + j, d * 2 + 1, 1, c);
  }
}
function line(x: number, y: number, u: number, v: number, c: number, w = 1) {
  const n = Math.max(Math.abs(u - x), Math.abs(v - y), 1);
  for (let i = 0; i <= n; i++)
    box(x + ((u - x) * i) / n, y + ((v - y) * i) / n, w, w, c);
}
const pine = 0x26534a,
  bark = 0x643d38,
  wood = 0xab603b,
  gold = 0xf5bb62,
  cream = 0xffedba;
function bloom(x: number, y: number, c: number) {
  line(x, y + 6, x - 1, y, 0x528443, 2);
  line(x, y + 6, x + 4, y + 3, 0x77a537, 2);
  oval(x, y + 1, 3, 2, 0xbf8247);
  box(x - 1, y - 3, 3, 7, c);
  box(x - 3, y - 1, 7, 3, c);
  box(x, y, 2, 2, 0xffad2e);
}
start(768, 768);
wrap = true;
box(0, 0, 768, 768, 0xa8cf60);
for (let k = 0; k < 520; k++) {
  const x = rand(768),
    y = rand(768),
    c = pick([0x9fc957, 0xafd45e, 0xb4d763, 0x96c553]);
  for (let n = 0; n < 16; n++)
    oval(x + rand(76) - 38, y + rand(36) - 18, 4 + rand(23), 2 + rand(7), c);
}
for (let k = 0; k < 9500; k++) {
  const x = rand(768),
    y = rand(768),
    c = pick([0x91bd50, 0xc2dc67, 0x88b94b, 0xb9d862]);
  box(x, y, 2 + rand(6), 1 + rand(2), c);
  if (k % 5 === 0) {
    line(x, y, x - 2, y - 3, 0x82b146);
    line(x + 1, y, x + 3, y - 4, 0x87b647);
    box(x, y - 3, 1, 3, 0xd7e673);
  }
  if (k % 99 === 0)
    for (let l = 0; l < 4; l++)
      bloom(x + rand(29), y + rand(18), pick([0xfffae0, 0xffda42, 0xffefa9]));
}
wrap = false;
save('meadow', 384);
function bush(x: number, y: number, r: number, light: number) {
  const ramp = [
    pine,
    0x246149,
    0x307747,
    0x459141,
    0x68aa37,
    0x8dc332,
    0xb2d839,
    0xd8e85c,
  ];
  oval(x, y, r, Math.round(r * 0.76), ramp[light]!);
  for (let i = 0; i < 85; i++) {
    const a = rand(628) / 100,
      d = Math.sqrt(rand(100) / 100),
      u = x + d * r * Math.cos(a),
      v = y + 0.72 * d * r * Math.sin(a),
      s = 2 + rand(6);
    const j =
      light + Math.round(1.5 - ((v - y) / r) * 1.8 - ((u - x) / r) * 0.7);
    oval(u, v, s, Math.ceil(s * 0.7), ramp[Math.max(0, j)]!);
    if (i % 2 === 0) {
      line(u - 2, v - 2, u + 1, v - 4, ramp[j + 1]!, 2);
      box(u - 4, v - 2, 2, 1, ramp[j + 1]!);
    }
  }
}
start(200, 232);
oval(105, 202, 80, 23, 0x80ad43);
oval(101, 202, 50, 15, 0x60923e);
for (const [x, y] of [
  [55, 127],
  [140, 114],
  [98, 85],
  [117, 203],
  [78, 209],
] as const) {
  line(94, 166, x, y, bark, 13);
  line(96, 166, x + 2, y, wood, 7);
}
for (let i = 0; i < 26; i++)
  line(
    88 + i,
    209 - Math.abs(13 - i) / 2,
    86 + i,
    118,
    i < 3 || i >= 22 ? bark : i < 9 ? 0xd48140 : i < 15 ? wood : 0x814338,
  );
for (const [x, y, r, l] of [
  [71, 132, 45, 0],
  [135, 120, 46, 0],
  [101, 100, 56, 1],
  [45, 106, 34, 1],
  [152, 92, 33, 1],
  [121, 68, 45, 2],
  [79, 53, 45, 2],
  [58, 81, 39, 2],
  [91, 110, 36, 1],
  [116, 41, 31, 2],
  [77, 40, 29, 2],
] as const)
  bush(x, y, r, l);
for (const [x, y] of [
  [40, 125],
  [57, 80],
  [103, 137],
  [147, 104],
  [99, 75],
  [127, 49],
  [71, 113],
  [164, 83],
  [79, 46],
  [130, 125],
] as const) {
  oval(x, y + 3, 8, 8, pine);
  oval(x, y, 7, 8, 0xac3442);
  oval(x - 1, y - 2, 6, 5, 0xf6532e);
  oval(x - 3, y - 4, 2, 2, 0xffb547);
  line(x, y - 6, x + 2, y - 11, bark, 2);
  line(x, y - 8, x - 6, y - 11, 0xd0dd45, 3);
}
for (let i = 0; i < 19; i++)
  bloom(45 + rand(112), 199 + rand(21), pick([cream, 0xff9753]));
save('orchard', 202);
start(80, 80);
for (const i of [0, 16]) {
  line(5, 10 + i, 76, 46 + i, bark, 8);
  line(5, 10 + i, 76, 46 + i, 0xd58548, 5);
  line(5, 10 + i, 76, 46 + i, 0xffd888, 2);
}
box(0, 3, 14, 46, bark);
box(2, 4, 8, 42, 0xe9a15c);
box(3, 4, 2, 40, 0xffcf78);
box(1, 1, 12, 6, cream);
box(5, 15, 3, 3, bark);
box(5, 31, 3, 3, bark);
save('rail', 44);
for (let k = 0; k < 3; k++) {
  start(128, 80);
  const colors = [
    [0x995236, 0xbc7045, 0xd68c51, 0xeda65f, 0xffc877],
    [0x773f31, 0x95492f, 0xb96236, 0xd57c42, 0xf49f55],
    [0x53323a, 0x6d3a34, 0x824333, 0xa1573a, 0xbc724a],
  ][k]!;
  for (let y = -29; y <= 29; y++) {
    const w = 60 - 2 * Math.abs(y);
    box(64 - w, 34 + y, w * 2, 9, colors[0]!);
    box(64 - w, 34 + y, w * 2, 5, colors[1]!);
    for (let x = -w; x < w; x++) {
      const ridge = (x + 2 * y + 128) % 22;
      const shade = k === 0 ? 2 : ridge < 4 ? 1 : ridge < 9 ? 3 : 2;
      box(
        64 + x,
        34 + y,
        1,
        1,
        colors[Math.abs(x) + Math.abs(y * 2) > 56 ? (y > 0 ? 1 : 4) : shade]!,
      );
    }
  }
  for (let i = 0; i < 140; i++) {
    const a = rand(51) - 25,
      b = rand(51) - 25,
      x = 64 + a - b,
      y = 34 + (a + b) / 2;
    box(x, y, rand(4) + 1, 2, colors[1 + rand(3)]!);
    if (i % 8 === 0) {
      oval(x, y, 3, 2, colors[1]!);
      box(x - 1, y - 2, 3, 2, colors[4]!);
    }
  }
  save('soil' + k, 34, 'field');
}

start(416, 352);
oval(210, 278, 193, 53, 0x80a346);
oval(217, 280, 171, 41, 0x66883e);
const dark = 0x57323a;
// Two walls with timbers, stucco and stone footing
for (let i = 0; i <= 160; i++)
  for (const sign of [-1, 1]) {
    const x = 208 + i * sign,
      y = 310 - i / 2;
    box(x, y - 123, 1, 126, dark);
    box(x, y - 111, 1, 92, sign < 0 ? 0xffdf9b : 0xe7a66a);
    box(x, y - 108, 1, 14, sign < 0 ? 0xefb674 : 0xce8358);
    for (let j = 0; j < 2; j++)
      box(
        x,
        y - 17 + j * 9,
        1,
        7,
        (i + j * 11) % 23 < 2 ? dark : sign < 0 ? 0xb48a72 : 0x855c53,
      );
    if (i % 80 < 6 || i % 80 > 75) {
      box(x, y - 116, 1, 103, bark);
      if (i % 80 < 4) box(x, y - 114, 1, 98, wood);
    }
    if (sign < 0) {
      const h = 74 - Math.abs(i - 80) * 0.925;
      box(x, y - 117 - h, 1, h + 4, cream);
    }
  }
function pane(x: number, y: number, d: number, door = false) {
  for (let i = -24; i <= 24; i++) {
    const a = x + i,
      b = y + i * d * 0.5,
      h = door ? 83 : 50;
    box(a, b - h, 1, h + 4, dark);
    if (Math.abs(i) < 21) box(a, b - h + 3, 1, h - 4, gold);
    if (Math.abs(i) < 17)
      box(
        a,
        b - h + 8,
        1,
        h - 12,
        door ? (i % 7 === 0 ? pine : 0x338783) : 0x305366,
      );
    if (!door && Math.abs(i) < 14) {
      box(a, b - 35, 1, 26, 0x5299a0);
      box(a, b - 18, 1, 8, 0x98d3c7);
      box(a, b - 25, 1, 3, cream);
      if (Math.abs(i) < 2) box(a, b - 41, 1, 36, cream);
    }
    if (door && Math.abs(i) < 12) {
      box(a, b - 68, 1, 22, pine);
      box(a, b - 65, 1, 15, 0xffce66);
    }
    if (door) box(a, b, 1, 9, 0x957363);
    else {
      box(a, b, 1, 12, bark);
      box(a, b, 1, 5, wood);
    }
  }
  if (door) oval(x + 10, y - 28, 3, 4, gold);
  else
    for (let i = -24; i < 24; i += 3)
      bloom(
        x + i,
        y + d * i * 0.5 - rand(10),
        pick([0xff6649, cream, 0xff9a49]),
      );
}
pane(88, 218, 1);
pane(168, 272, 1, true);
pane(248, 258, -1);
pane(328, 218, -1);
// Gable trim and circular attic window
line(39, 103, 212, 190, dark, 9);
line(43, 104, 210, 188, wood, 4);
oval(126, 112, 21, 24, bark);
oval(126, 112, 17, 20, gold);
oval(126, 112, 14, 17, 0x366276);
line(125, 96, 125, 126, cream, 3);
line(114, 107, 137, 118, cream, 3);
// Terracotta shingles
for (let j = 184; j >= 0; j--) {
  for (let i = 0; i <= 96; i++) {
    const x = 120 + j + i,
      y = 82 - j * 0.36 + i * 1.05;
    const a = (j + Math.floor(i / 12) * 10) % 20,
      b = i % 12;
    box(x, y - 2, 1, 15, dark);
    box(
      x,
      y - 3,
      1,
      6,
      b === 11
        ? 0x99333b
        : a < 2
          ? 0xb84039
          : a < 6
            ? 0xff9956
            : b < 2
              ? 0xff8445
              : (Math.floor((j + Math.floor(i / 12) * 10) / 20) +
                    Math.floor(i / 12)) %
                    4 ===
                  0
                ? 0xdb4934
                : 0xeb6037,
    );
  }
}
// lift roof into position relative to eaves

line(31, 115, 120, 78, dark, 12);
line(120, 78, 216, 181, dark, 12);
line(31, 111, 120, 74, gold, 7);
line(120, 74, 216, 177, gold, 7);
line(119, 75, 303, 9, dark, 9);
line(119, 73, 303, 7, 0xffab58, 6);
line(216, 184, 399, 118, wood, 6);
box(275, 21, 34, 54, dark);
box(278, 24, 27, 47, 0xc96943);
for (let i = 0; i < 5; i++) box(278, 25 + i * 9, 27, 2, 0xf09e62);
box(270, 15, 44, 13, bark);
box(271, 16, 41, 6, cream);
for (const x of [36, 345, 377]) {
  bush(x, 245, 24, 1);
  for (let i = 0; i < 12; i++)
    bloom(x + rand(34) - 17, 237 + rand(30), 0xff9153);
}
save('cottage', 250);
start(344, 208);
for (let k = 0; k < 6; k++) {
  for (const [x, y, w, h] of [
    [125, 87, 109, 65],
    [218, 115, 113, 77],
    [237, 65, 64, 48],
  ] as const)
    oval(
      x,
      y + k,
      w - k * 4,
      h - k * 4,
      [0x85b44e, 0xe1b964, 0x936440, 0x397c77, 0x57c6c5, 0x3aabb9][k]!,
    );
}
for (let i = 0; i < 85; i++)
  box(
    62 + rand(210),
    65 + rand(63),
    4 + rand(17),
    1 + rand(2),
    pick([0x65d5cf, 0x309bb4, 0x92eee0]),
  );
for (const [x, y] of [
  [102, 64],
  [81, 89],
  [208, 145],
  [231, 136],
  [268, 90],
] as const) {
  oval(x, y + 3, 12, 6, pine);
  oval(x, y, 12, 6, 0x83bf49);
  box(x, y, 11, 2, 0x439a70);
  bloom(x, y - 6, 0xffafb2);
}
for (const x of [44, 54, 72, 286, 303, 318]) {
  const y = x > 100 ? 155 : 128;
  for (let i = 0; i < 7; i++) {
    const d = rand(22) - 11;
    line(x, y, x + d, y - 14 - rand(13), pick([pine, 0x669338, 0x91bb31]), 3);
  }
  line(x, y, x - 2, y - 36, pine, 2);
  box(x - 4, y - 38, 5, 14, wood);
}
save('pool', 104);

for (let k = 0; k < 2; k++) {
  start(200, 232);
  oval(103, 201, 75, 21, 0x80ad43);
  oval(103, 200, 47, 13, 0x60923e);
  for (const d of [-1, 1]) {
    line(94, 148, 94 + d * 22, 198, bark, 12);
    line(97, 146, 97 + d * 22, 198, wood, 6);
    line(94, 158, 94 + d * 42, 97, bark, 11);
  }
  box(89, 112, 20, 93, bark);
  box(92, 120, 7, 81, wood);
  if (k === 0) {
    for (let j = 0; j < 7; j++) {
      const r = 60 - j * 7,
        y = 148 - j * 21;
      for (let i = -2; i <= 2; i++)
        bush(
          100 + i * r * 0.45,
          y - Math.abs(i) * -6,
          Math.ceil(r * 0.45),
          i < 0 ? 1 : 0,
        );
    }
  } else {
    for (let j = 0; j < 20; j++)
      bush(42 + rand(111), 70 + rand(70), 30 + rand(9), rand(2));
    bush(98, 62, 48, 2);
    bush(53, 86, 32, 2);
    const rose = [
      0x854459, 0xac5668, 0xc86072, 0xeb7782, 0xf58f8a, 0xffb397, 0xffd5ad,
      0xffefd3,
    ];
    for (let y = 0; y < 179; y++)
      for (let x = 0; x < 200; x++) {
        const n = (y * 200 + x) * 4;
        const j = [
          pine,
          0x246149,
          0x307747,
          0x459141,
          0x68aa37,
          0x8dc332,
          0xb2d839,
          0xd8e85c,
        ].indexOf(img.data.readUIntBE(n, 3));
        if (j >= 0) box(x, y, 1, 1, rose[j]!);
      }
    for (let i = 0; i < 45; i++)
      box(30 + rand(134), 175 + rand(40), 3, 2, 0xffb397);
  }
  save(k ? 'blossom' : 'cedar', 202);
}

const fruits = [
  0xf74554, 0x85c32d, 0xf87819, 0xffcd52, 0xf43b24, 0xffc12b, 0xf53c50,
  0xbe854d, 0xeab983, 0xff8728, 0xffbc21, 0x74ac3a, 0x8e52c8, 0xf33712,
  0x8837ac, 0xfff7ea, 0xc42331, 0xad562b, 0xffac0b, 0xff9d71, 0x8655cc,
  0xb1edff, 0x28dbce, 0xfab4e1,
];
start(384, 64 * 24);
for (const [kind, color] of fruits.entries())
  for (let stage = 0; stage < 6; stage++) {
    const x = 32 + 64 * stage,
      y = kind * 64 + 55;
    oval(x, y, 10 + stage * 2, 3 + Math.floor(stage / 2), 0x733e32);
    if (stage === 0) {
      for (const i of [-1, 1]) {
        oval(x + 5 * i, y - 1, 3, 2, 0xf5c07e);
        box(x + 5 * i - 1, y - 2, 3, 1, cream);
      }
      continue;
    }
    const h = stage * 6;
    line(x, y, x, y - h, pine, 3);
    const leaf = (u: number, v: number, d: number, size: number) => {
      for (let i = 0; i < size; i++) {
        const w = 1 + Math.round(Math.sin((i / size) * Math.PI) * size * 0.28);
        box(u + i * d, v - i - w, 1, w * 2 + 2, pine);
        if (i > 0)
          box(
            u + i * d,
            v - i - w,
            1,
            w * 2,
            i < size / 2 ? 0x368744 : 0x70b731,
          );
        box(u + i * d, v - i - 1, 1, 1, 0xb9d939);
      }
    };
    for (let n = 0; n <= stage; n++)
      for (const d of [-1, 1]) leaf(x, y - 4 * n, d, 4 + stage * 3 - n);
    if (stage < 3) continue;
    const r = stage * 3 - 6;
    const fruit = (u: number, v: number, w: number, t: number) => {
      oval(u, v, w + 1, t + 1, 0x523242);
      oval(u, v, w, t, color);
      oval(u - 1, v - 2, w - 1, t - 2, color);
      line(u - w / 2, v - t / 2, u - 1, v - t + 2, cream, 2);
      box(u - 1, v - t - 2, 3, 4, pine);
    };
    if ([3, 20].includes(kind)) {
      for (let i = -2; i <= 2; i++) {
        const u = x + 9 * i,
          v = y - h + Math.abs(i) * 4;
        line(x, y, u, v, 0x897128, 2);
        for (let j = 0; j <= stage; j++) {
          oval(u + (j % 2) * 4 - 2, v - 3 * j, 3, 3, 0x654142);
          oval(u + (j % 2) * 4 - 2, v - 3 * j - 1, 2, 2, color);
        }
      }
    } else if ([10, 21, 23].includes(kind)) {
      for (let i = 0; i < 14; i++)
        oval(
          x + Math.sin(i * 0.449) * r,
          y - h + Math.cos(i * 0.449) * r,
          Math.ceil(r * 0.6),
          Math.ceil(r * 0.6),
          color,
        );
      oval(x, y - h, r - 1, r - 1, 0x7f4032);
      oval(x - 1, y - h - 2, r - 3, r - 3, 0xb06530);
    } else if ([9, 11, 1].includes(kind)) {
      for (const i of [-1, 1, 0]) {
        fruit(x + i * r, y - r, r, r + 2);
        line(
          x + i * r - 2,
          y - r * 2,
          x + i * r - 2,
          y - 3,
          kind === 9 ? 0xd45421 : 0x398041,
          2,
        );
      }
    } else if ([0, 2, 7, 8, 18].includes(kind)) {
      fruit(x, y - r, r + 2, r + 1);
      if (kind === 0) oval(x, y - 3, r - 2, 3, cream);
      if (kind === 2)
        for (let j = 0; j < r; j++) box(x - j, y - j, 2 * j + 1, 1, color);
      for (const d of [-1, 1]) leaf(x, y - r * 2, d, r + 4);
    } else {
      for (let i = 0; i < (kind === 12 ? 7 : 3); i++)
        fruit(
          x + Math.round(Math.sin(i * 2) * r * 1.4),
          y - h + i * (kind === 12 ? 4 : 7),
          Math.ceil(r * 0.72),
          [5, 13, 14, 17].includes(kind) ? r + 3 : Math.ceil(r * 0.8),
        );
    }
  }
save('harvest', 55 * 24, 'crops', 6, 1, 24);
inventory.push({
  id: 'farmer',
  category: 'character',
  width: 1536,
  height: 768,
  frames: 6,
  directions: 4,
  rows: 8,
  pivot: [0.5, 0.9375],
  origin: 'original',
  license: 'Direitos reservados',
  source: 'src/game/farmer.ts',
  file: 'canvas:farmer',
  status: 'in-game',
});
writeFileSync(dir + 'manifest.json', JSON.stringify(inventory, null, 2) + '\n');
