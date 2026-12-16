import { coat } from '../domain/haven';

// Each row is one complete motion. Every idle gesture starts and ends
// in the same stance, so a rider can stop and start at any time.
export const horseRows = 5;
export const horseScale = 0.88;
export const horseCycle = 12;
export function restingHorse(time: number, mounted: boolean) {
  const phase = Math.floor(time / 128) % 96;
  const row = Math.floor(phase / horseCycle);
  const gesture = [0, 4, 0, 3, 0, mounted ? 4 : 2, 0, 0][row]!;
  return gesture * horseCycle + (phase % horseCycle);
}
export function seatLift(frame: number) {
  const t = ((frame % horseCycle) * Math.PI) / 6;
  return frame >= 12 && frame < 24
    ? Math.round(1.6 * Math.cos(2 * t))
    : Math.round(1.15 * Math.sin(t));
}

const ink = '#301a16',
  ivory = '#fff2dc',
  sock = '#e6cbbb',
  gold = '#ffcf55';
function blend(base: string, towards: string, k: number) {
  const a = parseInt(base.slice(1), 16),
    b = parseInt(towards.slice(1), 16);
  const channel = (n: number) =>
    Math.round(((a >> n) & 255) * (1 - k) + ((b >> n) & 255) * k);
  return 'rgb(' + channel(16) + ',' + channel(8) + ',' + channel(0) + ')';
}
function tones(index: number) {
  const base = coat[index] ?? coat[0]!;
  return {
    base,
    deep: blend(base, '#2d1011', 0.57),
    shade: blend(base, '#4a1610', 0.34),
    shine: blend(base, '#ffce83', 0.36),
    glint: blend(base, '#ffe4ac', 0.62),
  };
}

type Point = [number, number];
type Transform = (x: number, y: number) => Point;
const identity: Transform = (x, y) => [x, y];
function hinge(
  cx: number,
  cy: number,
  angle: number,
  dx = 0,
  dy = 0,
): Transform {
  const co = Math.cos(angle),
    si = Math.sin(angle);
  return (x, y) => [
    cx + dx + (x - cx) * co - (y - cy) * si,
    cy + dy + (x - cx) * si + (y - cy) * co,
  ];
}

// Snap the articulated vertices before filling spans. This keeps the edge
// of the sprite a single opaque pixel even on rotated limbs.
function painter(c: CanvasRenderingContext2D, transform: Transform = identity) {
  function vertex(x: number, y: number): Point {
    const [u, v] = transform(x, y);
    return [Math.round(u), Math.round(v)];
  }
  function edge(a: Point, b: Point) {
    const steps = Math.max(1, Math.abs(b[0] - a[0]), Math.abs(b[1] - a[1]));
    for (let j = 0; j <= steps; j++)
      c.fillRect(
        Math.round(a[0] + ((b[0] - a[0]) * j) / steps),
        Math.round(a[1] + ((b[1] - a[1]) * j) / steps),
        1,
        1,
      );
  }
  function line(color: string, ...xy: number[]) {
    c.fillStyle = color;
    for (let i = 2; i < xy.length; i += 2)
      edge(vertex(xy[i - 2]!, xy[i - 1]!), vertex(xy[i]!, xy[i + 1]!));
  }
  function shape(color: string, border: string, ...xy: number[]) {
    const pts: Point[] = [];
    for (let i = 0; i < xy.length; i += 2) pts.push(vertex(xy[i]!, xy[i + 1]!));
    const ys = pts.map((p) => p[1]);
    const bottom = Math.max(...ys);
    c.fillStyle = color;
    for (let y = Math.min(...ys); y < bottom; y++) {
      const spans: number[] = [];
      let a = pts.at(-1)!;
      for (const b of pts) {
        if (a[1] <= y !== b[1] <= y)
          spans.push(a[0] + ((y + 0.5 - a[1]) * (b[0] - a[0])) / (b[1] - a[1]));
        a = b;
      }
      spans.sort((a, b) => a - b);
      for (let j = 0; j < spans.length; j += 2) {
        const left = Math.round(spans[j]!);
        c.fillRect(left, y, Math.round(spans[j + 1]!) - left, 1);
      }
    }
    if (border) {
      c.fillStyle = border;
      for (let j = 0; j < pts.length; j++)
        edge(pts[j]!, pts[(j + 1) % pts.length]!);
    }
  }
  return {
    line,
    fill: (color: string, ...coords: number[]) => shape(color, '', ...coords),
    outline: (color: string, ...coords: number[]) =>
      shape(color, ink, ...coords),
  };
}

export function drawHorse(
  c: CanvasRenderingContext2D,
  frame: number,
  colors: number[],
) {
  const fur = tones(colors[0]!),
    leather = tones(colors[1]!),
    mane = tones(colors[2]!),
    tail = tones(colors[3]!);
  const phase = frame % 12,
    t = (phase * Math.PI) / 6,
    beat = Math.sin(t);
  const row = Math.floor(frame / 12),
    walking = row === 1;
  const gesture = Math.sin((phase * Math.PI) / 11) ** 2;
  const graze = row === 2 ? gesture : 0,
    paw = row === 3 ? gesture : 0,
    nod = row === 4 ? gesture : 0;
  const lift = seatLift(frame);
  c.save();
  c.translate(-55, -101);
  const ground = painter(c);
  ground.fill(
    '#27332a52',
    28,
    87,
    42,
    79,
    61,
    82,
    86,
    94,
    87,
    100,
    73,
    106,
    59,
    105,
    39,
    96,
  );
  // Back legs and front legs have separate hock and knee angles.
  function leg(front: boolean, far: boolean) {
    const a = t + (front ? 0 : Math.PI) + (far ? Math.PI : 0);
    const stride = walking ? Math.sin(a) : 0;
    const swing = walking ? Math.max(0, Math.cos(a)) : 0;
    const scrape = front && !far ? paw : 0;
    const rootX = front ? (far ? 81 : 69) : far ? 48 : 39;
    const rootY = (front ? 68 : 62) - lift;
    const endY =
      (front ? (far ? 97 : 104) : far ? 86 : 92) - swing * 9 - scrape * 11;
    const endX =
      rootX +
      (front ? -1 : far ? 1 : -3) +
      stride * 10 +
      scrape * (8 + 10 * Math.sin(t));
    const kneeX =
      rootX +
      (front ? -1 : -5) +
      stride * 5 +
      (front ? 1 : -1) * swing * 5 +
      scrape * 10;
    const kneeY = (endY + rootY) / 2 - 1 - swing * 3 - scrape * 3;
    const tone = far ? fur.shade : fur.base;
    const { outline, fill, line } = ground;
    outline(
      tone,
      rootX - 6,
      rootY,
      rootX + 6,
      rootY - 2,
      kneeX + 3,
      kneeY + 1,
      endX + 2,
      endY - 7,
      endX + 3,
      endY - 4,
      endX - 3,
      endY - 4,
      kneeX - 3,
      kneeY + 2,
      kneeX - 4,
      kneeY - 2,
    );
    fill(
      far ? fur.deep : fur.shade,
      rootX - 6,
      rootY,
      rootX + 5,
      rootY - 1,
      kneeX - 1,
      kneeY - 3,
      kneeX - 3,
      kneeY,
      kneeX - 3,
      kneeY - 2,
    );
    line(fur.deep, kneeX - 3, kneeY + 1, endX - 2, endY - 7);
    line(
      far ? fur.base : fur.shine,
      kneeX + 1,
      kneeY - 2,
      kneeX + 1,
      kneeY + 1,
    );
    const foot = painter(
      c,
      hinge(0, 0, swing * 0.26 + scrape * 0.44, endX, endY),
    );
    foot.outline(
      far ? '#c6a48c' : ivory,
      -3,
      -9,
      1,
      -8,
      2,
      -9,
      4,
      -6,
      4,
      -4,
      5,
      -2,
      4,
      0,
      -1,
      0,
      -3,
      -2,
      -4,
      -6,
    );
    foot.fill(
      far ? '#8d6956' : sock,
      -3,
      -8,
      -2,
      -7,
      0,
      -6,
      -1,
      -3,
      -2,
      -3,
      -3,
      -5,
    );
    foot.fill(far ? '#a78b75' : '#e3cabe', -2, -4, 3, -4, 4, -1, 0, 0, -2, -1);
    foot.line('#876451', -2, -4, 1, -3, 4, -4);
    foot.line(far ? '#ded0b9' : '#fff9ec', 2, -3, 3, -1);
  }
  leg(false, true);
  leg(true, true);

  const tuft = painter(c, (x, y) => {
    const f = Math.max(0, (y - 40) / 32);
    return [
      x -
        3 * f +
        f * f * (beat * 4 - (walking ? 6 : 0)) +
        f * Math.sin(t + 1) * 2,
      y - lift + f * (walking ? 0 : 4),
    ];
  });
  tuft.outline(
    tail.base,
    39,
    41,
    34,
    39,
    29,
    40,
    26,
    43,
    24,
    49,
    24,
    57,
    26,
    62,
    25,
    67,
    23,
    69,
    21,
    69,
    24,
    71,
    28,
    71,
    32,
    68,
    33,
    64,
    31,
    58,
    30,
    50,
    34,
    45,
  );
  tuft.fill(
    tail.shade,
    35,
    41,
    29,
    45,
    27,
    51,
    28,
    61,
    26,
    67,
    22,
    69,
    28,
    70,
    32,
    66,
    30,
    56,
    30,
    50,
  );
  tuft.line(tail.shine, 33, 40, 29, 41, 26, 45, 25, 50, 25, 56, 26, 59);
  tuft.line(tail.glint, 30, 41, 28, 42);
  tuft.line(tail.deep, 30, 48, 29, 55, 31, 63, 29, 68, 26, 70);
  tuft.line(tail.shine, 27, 62, 26, 67, 24, 68);

  const trunk = painter(c, (x, y) => [
    x,
    y - lift + Math.max(0, y - 54) * beat * 0.041,
  ]);
  trunk.outline(
    fur.base,
    31,
    48,
    35,
    43,
    42,
    39,
    50,
    38,
    60,
    41,
    67,
    41,
    74,
    39,
    83,
    46,
    87,
    56,
    87,
    67,
    85,
    71,
    80,
    76,
    65,
    76,
    58,
    74,
    48,
    72,
    44,
    69,
    40,
    71,
    34,
    70,
    31,
    64,
    30,
    55,
  );
  trunk.fill(
    fur.shade,
    31,
    57,
    35,
    63,
    43,
    65,
    48,
    69,
    56,
    71,
    72,
    69,
    81,
    63,
    86,
    54,
    86,
    67,
    82,
    73,
    77,
    76,
    63,
    75,
    51,
    72,
    43,
    68,
    38,
    70,
    33,
    68,
  );
  trunk.fill(fur.deep, 44, 64, 49, 69, 62, 74, 70, 75, 57, 74, 46, 70);
  trunk.fill(fur.shine, 32, 51, 35, 45, 44, 40, 47, 40, 41, 45, 36, 48);
  trunk.line(fur.glint, 35, 47, 38, 44, 42, 42);
  leg(false, false);
  leg(true, false);
  // Thigh and shoulder muscles overlap the upper leg seams.
  trunk.fill(fur.base, 32, 57, 40, 54, 44, 58, 44, 68, 40, 72, 35, 74, 33, 68);
  trunk.fill(fur.shade, 33, 64, 36, 69, 37, 72, 34, 73);
  trunk.line(fur.deep, 44, 64, 44, 70);
  const shoulder = painter(c, (x, y) => {
    const flex = Math.max(0, y - 69) / 12;
    return [
      x + flex * (paw * 8 + (walking ? beat * 3 : 0)),
      y -
        lift -
        flex * (paw * 5 + (walking ? Math.max(0, Math.cos(t)) * 3 : 0)),
    ];
  });
  shoulder.fill(
    fur.base,
    60,
    65,
    69,
    58,
    79,
    63,
    77,
    71,
    72,
    76,
    66,
    80,
    63,
    74,
  );
  shoulder.fill(fur.shine, 67, 74, 71, 72, 70, 78, 68, 81);
  shoulder.line(fur.shade, 74, 71, 72, 75, 71, 77);
  trunk.line(fur.deep, 63, 76, 61, 72);

  // The neck pivots at the shoulder, then the poll bends independently.
  const bend =
    graze * 1.13 + nod * 0.19 + paw * 0.08 + beat * (walking ? 0.055 : 0.018);
  const neckAt = hinge(76, 57, bend, graze * 5, graze * 12 - lift);
  const neck = painter(c, neckAt);
  neck.outline(
    fur.base,
    64,
    49,
    72,
    38,
    81,
    30,
    89,
    30,
    92,
    41,
    88,
    52,
    86,
    61,
    84,
    66,
    77,
    70,
    66,
    64,
  );
  neck.fill(fur.shade, 82, 43, 89, 39, 89, 47, 86, 56, 85, 62, 80, 67, 82, 58);
  neck.fill(fur.deep, 82, 46, 88, 48, 88, 54, 84, 52);
  neck.line(fur.shine, 77, 49, 79, 45, 79, 42);
  trunk.fill(fur.base, 62, 52, 75, 48, 80, 54, 80, 65, 76, 71, 69, 75, 63, 70);
  trunk.fill(fur.shine, 68, 58, 70, 59, 74, 65, 73, 68, 70, 64);
  trunk.line(fur.shade, 76, 63, 77, 64);
  trunk.line(fur.shade, 72, 56, 73, 57);

  const locks = painter(c, (x, y) =>
    neckAt(x + Math.max(0, y - 34) * 0.09 * beat, y),
  );
  locks.outline(
    mane.base,
    66,
    44,
    70,
    40,
    75,
    33,
    80,
    29,
    86,
    27,
    87,
    33,
    82,
    33,
    81,
    39,
    79,
    37,
    78,
    42,
    77,
    40,
    75,
    48,
    73,
    46,
    72,
    51,
    70,
    49,
    69,
    53,
    67,
    50,
    65,
    51,
  );
  locks.fill(
    mane.shade,
    68,
    48,
    72,
    41,
    76,
    37,
    83,
    30,
    79,
    38,
    77,
    38,
    75,
    46,
    73,
    44,
    72,
    49,
    70,
    48,
    69,
    51,
  );
  locks.line(mane.shine, 71, 39, 76, 33, 81, 30, 84, 29);
  locks.line(mane.glint, 76, 34, 78, 32);
  locks.line(mane.deep, 72, 49, 73, 42, 76, 38);
  locks.line(mane.deep, 79, 38, 80, 33);
  locks.line(mane.shine, 69, 44, 69, 47);
  const poll = hinge(
    88,
    34,
    nod * 0.24 + paw * 0.055 + graze * 0.03 + beat * (walking ? 0.055 : 0.024),
  );
  const headAt: Transform = (x, y) => neckAt(...poll(x, y));
  const head = painter(c, headAt);
  const ear = (x: number, angle: number) => {
    const rot = hinge(x, 31, angle);
    const e = painter(c, (a, b) => headAt(...rot(a, b)));
    e.outline(
      fur.base,
      x - 3,
      31,
      x - 3,
      27,
      x,
      23,
      x + 1,
      21,
      x + 2,
      23,
      x + 2,
      31,
    );
    e.fill(fur.deep, x - 2, 28, x + 1, 23, x + 1, 30, x, 31);
    e.line(fur.shine, x - 2, 27, x, 24);
  };
  ear(97, 0.16 + beat * 0.09 - nod * 0.23);
  head.outline(
    fur.base,
    82,
    35,
    85,
    29,
    91,
    26,
    97,
    29,
    101,
    36,
    102,
    42,
    107,
    49,
    107,
    54,
    104,
    57,
    99,
    58,
    94,
    54,
    91,
    51,
    86,
    51,
    83,
    49,
    82,
    44,
  );
  head.fill(
    fur.shade,
    83,
    43,
    86,
    48,
    91,
    49,
    95,
    51,
    99,
    56,
    97,
    56,
    91,
    50,
    86,
    50,
    83,
    48,
  );
  head.fill(fur.shade, 95, 42, 98, 43, 102, 49, 100, 50);
  head.line(fur.deep, 82, 43, 83, 47, 86, 50, 91, 51);
  head.line(fur.shine, 89, 37, 94, 37);
  head.line(fur.shine, 89, 43, 91, 45, 93, 45);
  head.fill(
    ivory,
    94,
    34,
    98,
    34,
    100,
    39,
    101,
    43,
    106,
    49,
    106,
    53,
    102,
    54,
    100,
    49,
    98,
    45,
    94,
    39,
  );
  head.fill('#f6d1b1', 94, 35, 97, 41, 100, 44, 102, 48, 100, 47, 94, 40);
  head.fill(sock, 96, 53, 101, 49, 106, 49, 107, 53, 104, 57, 99, 58);
  head.fill(ivory, 99, 51, 103, 48, 106, 50, 106, 52, 102, 52);
  head.line('#99664f', 97, 54, 99, 56, 103, 56);
  head.line(ink, 97, 55, 99, 57, 104, 57);
  head.line('#673623', 101, 51, 102, 53, 102, 54);
  head.line(ink, 102, 51, 102, 52);
  head.line('#bc8568', 106, 52, 106, 53);
  const blink = frame === 9 || frame === 53 || frame === 29;
  if (!blink) {
    head.outline('#48231a', 89, 40, 91, 39, 93, 40, 93, 42, 90, 42);
    head.line(ink, 90, 41, 92, 42);
    head.line('#fff9e7', 91, 40, 91, 40);
  } else head.line(ink, 89, 41, 91, 42, 93, 41);
  head.line(fur.deep, 88, 40, 89, 39, 92, 38);
  head.outline(
    mane.base,
    86,
    26,
    93,
    25,
    98,
    27,
    101,
    32,
    99,
    32,
    100,
    34,
    97,
    33,
    96,
    36,
    93,
    33,
    91,
    35,
    89,
    31,
    86,
    30,
  );
  head.fill(mane.shade, 88, 27, 95, 28, 99, 32, 96, 31, 96, 34, 93, 31, 91, 33);
  head.line(mane.shine, 89, 27, 93, 27, 97, 29);
  head.line(mane.shine, 92, 29, 95, 32);
  head.line(mane.deep, 95, 30, 99, 32);
  ear(86, -0.12 + beat * 0.08 + (frame === 7 || frame === 8 ? -0.42 : 0));
  head.fill(fur.base, 83, 33, 84, 30, 88, 31, 90, 35, 85, 39, 81, 41);
  head.line(fur.deep, 85, 29, 86, 32);

  // Quilted blanket, cantle, skirt, cinch and a free-swinging stirrup.
  const saddle = painter(c, (_, y) => [_, y - lift]);
  saddle.outline(
    '#4d8347',
    39,
    57,
    41,
    48,
    45,
    43,
    66,
    44,
    65,
    53,
    62,
    65,
    54,
    64,
    45,
    60,
  );
  saddle.fill(
    '#316034',
    39,
    56,
    45,
    58,
    57,
    62,
    62,
    62,
    65,
    47,
    62,
    64,
    54,
    63,
    43,
    59,
  );
  saddle.line('#99bd65', 41, 56, 43, 48, 45, 45);
  saddle.line('#85ae57', 41, 57, 49, 60, 60, 63, 62, 56);
  saddle.outline(
    leather.shade,
    43,
    46,
    46,
    42,
    62,
    43,
    66,
    45,
    63,
    51,
    61,
    53,
    59,
    61,
    53,
    68,
    48,
    62,
    49,
    52,
    45,
    51,
  );
  saddle.fill(leather.base, 49, 51, 61, 52, 58, 59, 53, 66, 49, 62);
  saddle.outline(
    leather.base,
    46,
    38,
    49,
    35,
    54,
    35,
    58,
    39,
    61,
    42,
    64,
    41,
    64,
    38,
    68,
    37,
    68,
    39,
    66,
    39,
    66,
    42,
    69,
    42,
    65,
    44,
    61,
    49,
    52,
    49,
    48,
    46,
    46,
    42,
  );
  saddle.fill(
    leather.shade,
    46,
    39,
    50,
    36,
    54,
    36,
    50,
    39,
    49,
    44,
    52,
    48,
    49,
    46,
  );
  saddle.fill(leather.shine, 50, 37, 54, 36, 57, 39, 54, 38);
  saddle.line(leather.glint, 47, 39, 49, 36, 53, 36);
  saddle.line(leather.shine, 60, 46, 63, 43, 64, 43);
  saddle.line(leather.glint, 65, 38, 67, 38);
  saddle.outline(leather.base, 49, 48, 60, 48, 62, 51, 59, 55, 51, 55, 49, 53);
  saddle.line(leather.glint, 50, 53, 52, 54, 58, 54, 60, 52);
  saddle.line(gold, 46, 47, 47, 48, 48, 48);
  saddle.line(gold, 59, 52, 61, 51);
  saddle.line('#fff5b0', 47, 48, 47, 48);
  const iron = painter(
    c,
    hinge(54, 55, walking ? beat * 0.14 : beat * 0.018, 0, -lift),
  );
  iron.outline(leather.shade, 53, 55, 57, 55, 54, 71, 51, 70);
  iron.line(leather.shine, 54, 56, 52, 68);
  iron.outline(
    '#75513a',
    51,
    69,
    54,
    69,
    56,
    72,
    56,
    76,
    50,
    76,
    49,
    74,
    49,
    71,
  );
  iron.fill(ink, 51, 71, 54, 71, 55, 74, 51, 74);
  iron.line(ivory, 50, 71, 50, 74);
  iron.line('#ffd594', 52, 76, 55, 76, 55, 72);
  iron.line(gold, 52, 70, 53, 70);
  if (row === 3 && phase >= 8 && phase <= 10) {
    const dust = phase - 8;
    ground.line(
      '#e1bd80',
      70 - dust * 3,
      104 - dust,
      72 - dust * 3,
      104 - dust,
    );
    ground.line(
      '#c49761',
      68 - dust * 4,
      103 - dust * 2,
      69 - dust * 4,
      103 - dust * 2,
    );
  }
  c.restore();
}
