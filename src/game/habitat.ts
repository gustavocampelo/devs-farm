import { TILE_HEIGHT } from './rendering/isometric';
import type { State } from '../domain/state';
import { species } from './animals';
import { animalFrame } from './companion';

export type Enclosure = State['objects'][number];
// Local coordinates are shared by the field and the detailed pen view.
export function handlerPose(
  g: Greeting,
  t: number,
  animal: { x: number; y: number },
) {
  if (!g.gate || g.call || g.failed) return;
  const age = t - g.at;
  if (age < -850 || age > 2650) return;
  const side = animal.x > 0 ? 1 : -1;
  const x = animal.x - side * 17,
    y = animal.y + 3;
  const progress = Math.min(1, (age + 850) / 850, (2650 - age) / 850);
  const returning = age > 1800,
    walking = progress < 1;
  return {
    x: g.gate.x + (x - g.gate.x) * progress,
    y: g.gate.y + (y - g.gate.y) * progress,
    walk: walking,
    flip: walking ? (returning ? g.gate.x < x : g.gate.x > x) : side < 0,
    dir: walking && (returning ? g.gate.y < y : g.gate.y > y) ? 0 : 1,
    frame: Math.floor((age + 850) / 90) % 12,
  };
}
export const habitatIds = [
  'pen',
  'coop',
  'barn-production',
  'donkey',
  'aviary',
  'cattle',
  'duck',
  'goat',
  'rabbit',
];
export const shelterUrl = import.meta.env.BASE_URL + 'valley/habitats.webp';
export const tileSize = 384;
export const count = (o: Enclosure) => (o.male ?? 0) + (o.female ?? 0);
export const residentKind = (o: Enclosure, i: number) =>
  species(o.itemId) === 'cattle' && i < (o.male ?? 0)
    ? 'ox'
    : o.itemId === 'coop' && i < (o.male ?? 0)
      ? 'rooster'
      : species(o.itemId);
export const normalized = { width: 204, height: 166, cx: 102, cy: 112 };
export type Greeting = {
  gate?: { x: number; y: number; front: boolean; span: string };
  failed?: string;
  id: string;
  index: number;
  at: number;
  call: boolean;
};
const flowers = [
  '#fff5de',
  '#ffac20',
  '#fd6e46',
  '#aa86f2',
  '#ff8d87',
  '#fff2c4',
  '#fffbb9',
  '#ff5145',
  '#cc95e9',
];
const timber = [
  '#577738',
  '#b7432d',
  '#a23529',
  '#b16a34',
  '#287f7b',
  '#46618c',
  '#388676',
  '#914126',
  '#8c5487',
];
const lamps = [
  [0.12, 0.62],
  [0.18, 0.56],
  [0.54, 0.66],
  [0.16, 0.63],
  [0.49, 0.42],
  [0.51, 0.63],
  [0.14, 0.55],
  [0.57, 0.54],
  [0.52, 0.34],
];
export function shelter(o: Enclosure) {
  const slot = habitatIds.indexOf(o.itemId);
  const tier = o.tier ?? 0;
  const size = 97 - tier * 7;
  const left = 7 - size / 2,
    top = -4 - size;
  const [u, v] = lamps[slot]!;
  return {
    slot,
    size,
    left,
    top,
    lampX: left + u! * size,
    lampY: top + v! * size,
  };
}

// Each span follows one cell edge, even on upgraded or mirrored plots.
// The forward pen omits its rear rail where a neighbour already has a gate.
export function railSpans(o: Enclosure, w: number, front: boolean) {
  const spans = [];
  for (const side of [-1, 1]) {
    for (let j = 0; j < w; j++) {
      const right = o.rotation ? side < 0 : side > 0;
      const along = front ? w - 1 - j : j;
      const outside = front ? w : -1;
      const horizontal = right === front;
      spans.push({
        side,
        j,
        neighbour:
          o.x +
          (horizontal ? outside : along) +
          ',' +
          (o.y + (horizontal ? along : outside)),
        depth: ((front ? 1 : -1) * (w - j - 0.5) * TILE_HEIGHT) / 2,
      });
    }
  }
  return spans;
}

// The outermost rear span is always a quarter tile behind the centre.
export const shelterDepth = (w: number) =>
  Math.max((-7 * w) / 3, 1 - TILE_HEIGHT / 4);

// Draw in a single isometric coordinate system for both Phaser and the close-up.
export function landscape(
  o: Enclosure,
  front: boolean,
  image: HTMLImageElement,
  layer: 'preview' | 'ground' | 'rails' | 'house' = 'preview',
) {
  const { width, height, cx, cy } = normalized;
  const canvas = document.createElement('canvas');
  canvas.width = width * 3;
  canvas.height = height * 3;
  const c = canvas.getContext('2d')!;
  c.scale(3, 3);
  c.translate(cx, cy);
  const { slot, left, top, size } = shelter(o);
  const accent = timber[slot]!,
    flower = flowers[slot]!;
  const tier = o.tier ?? 0;
  const pen = o.itemId;
  const ink = '#5a321e';
  const rect = (color: string, x: number, y: number, w: number, h: number) => {
    c.fillStyle = color;
    c.fillRect(x, y, w, h);
  };
  function oval(color: string, x: number, y: number, w: number, h: number) {
    c.fillStyle = color;
    c.beginPath();
    c.ellipse(x, y, w, h, 0, 0, Math.PI * 2);
    c.fill();
  }
  function line(
    color: string,
    w: number,
    x: number,
    y: number,
    u: number,
    v: number,
  ) {
    c.lineWidth = w;
    c.strokeStyle = color;
    c.beginPath();
    c.moveTo(x, y);
    c.lineTo(u, v);
    c.stroke();
  }
  function sprig(x: number, y: number, blossom: boolean) {
    oval('#263b1f44', x, y, 3, 1);
    line('#3a652e', 1.6, x, y, x - 2, y - 3);
    line('#58872b', 1.8, x, y, x + 2, y - 4);
    rect('#b2ce49', x + 1, y - 4, 1.5, 1.5);
    if (blossom) {
      rect('#55772a', x - 0.5, y - 6, 1, 5);
      rect(flower, x - 2, y - 6, 4, 1.9);
      rect(flower, x - 1, y - 7, 2, 4);
      rect('#feaf21', x - 0.6, y - 5.9, 1.3, 1.3);
    }
  }
  function rail(sign: number) {
    const n = 3 + tier;
    const step = 94 / n,
      base = front ? 47 : -47,
      dy = front ? -0.5 : 0.5;
    const h = front ? 9 : 15;
    for (let j = 0; j < n; j++) {
      const start = j * step,
        end = start + step,
        a = base + start * dy,
        b = base + end * dy;
      const gate = front && sign === -1 && j === 0;
      const beam = (x: number, y: number, u: number, v: number) => {
        line(ink, 3.9, sign * x, y, sign * u, v);
        line('#b66832', 2.6, sign * x, y, sign * u, v);
        line('#ffc675', 1, sign * x, y - 1, sign * u, v - 1);
      };
      if (gate) {
        const plank = step / 7;
        for (let i = 0; i < 7; i++) {
          const x = start + plank * (i + 0.5),
            y = base + dy * x;
          rect(ink, x * sign - plank / 2 - 0.2, y - 13, plank + 0.4, 13);
          rect(accent, x * sign - plank / 2 + 0.35, y - 12, plank - 0.6, 11);
        }
        beam(start, a - 2, end, b - 12);
        beam(start, a - 12, end, b - 2);
      }
      beam(start, a - h - (gate ? 4 : 0), end, b - h - (gate ? 4 : 0));
      beam(start, a - 3, end, b - 3);
    }
    for (let j = 0; j <= n; j++) {
      const x = sign * j * step,
        y = base + j * step * dy,
        post = h + 5;
      rect(ink, x - 2.4, y - post, 4.8, post + 1);
      rect('#a15a32', x - 1.7, y - post + 1, 3.3, post - 1);
      rect('#e49951', x - 1.7, y - post + 2, 1.65, post - 2);
      rect('#ffe299', x - 1.7, y - post + 0.65, 3.45, 1.65);
      rect('#512c21', x - 0.6, y - h, 1.2, 1.3);
      if (front && j > 0) {
        sprig(x + 1.5, y + 1, j % 2 === 1);
        sprig(x - 2, y, true);
      }
    }
  }
  if (!front && (layer === 'ground' || layer === 'preview')) {
    c.save();
    c.beginPath();
    c.moveTo(0, -48);
    c.lineTo(96, 0);
    c.lineTo(0, 48);
    c.lineTo(-96, 0);
    c.closePath();
    c.clip();
    const grassy = !['coop', 'barn-production', 'donkey'].includes(pen);
    rect(grassy ? '#97bb4a' : '#dba967', -96, -48, 192, 96);
    for (let i = 0; i < 460; i++) {
      const x = Math.sin(i * 15.52) * 89,
        y = Math.cos(i * 7.87) * 43;
      rect(i % 2 ? '#73462523' : '#fffcaa40', x, y, 1 + (i % 5), 0.7 + (i % 2));
      if (grassy && i % 13 === 0) sprig(x, y, false);
    }
    oval('#ca8e4d53', 5, -9, 44, 14);
    if (pen === 'duck') {
      oval('#877342', -8, 8, 48, 20);
      oval('#e1c378', -8, 7, 48, 19);
      oval('#348a90', -8, 7, 45, 18);
      oval('#65cbd0', -8, 8, 44, 16);
      for (let i = 0; i < 17; i++)
        rect(
          '#cfffff99',
          Math.sin(i * 2) * 32 - 10,
          Math.cos(i) * 10 + 7,
          3 + (i % 4),
          0.9,
        );
      for (const x of [-52, 35, 40]) {
        line('#526821', 1, x, 7, x - 1, -4);
        line('#8c4a24', 2.8, x - 1, -4, x - 1, -9);
        sprig(x, 7, false);
      }
    }
    if (pen !== 'duck')
      for (let i = 0; i < 12; i++) {
        const x = -26 + i * 1.2 + Math.sin(i * 2);
        oval('#ffda8e80', x, -10 + 3.9 * i, 4, 1.7);
      }
    c.restore();
  }
  if (layer === 'preview' || layer === 'rails') {
    rail(-1);
    rail(1);
  }
  if (!front && (layer === 'house' || layer === 'preview')) {
    for (let i = 0; i < 12; i++)
      sprig((i % 2 ? 1 : -1) * (48 + i * 3), -15 + i * 1.4, i % 3 !== 0);
    oval('#462f2032', 7, -13, size * 0.46, size * 0.108);
    c.drawImage(
      image,
      (slot % 3) * tileSize,
      Math.floor(slot / 3) * tileSize,
      tileSize,
      tileSize,
      left,
      top,
      size,
      size,
    );
    if (pen === 'aviary') {
      for (const x of [-59, 53]) {
        line(ink, 3, x, 4, x, -14);
        line('#b48245', 1.5, x, 4, x, -14);
        line(ink, 3, x - 6, -14, x + 6, -14);
        line('#ffc469', 1.3, x - 6, -15, x + 6, -15);
      }
    }
    if (pen === 'rabbit' || pen === 'goat') {
      for (let j = 0; j < 3; j++) {
        const x = 48 + j * 6,
          y = 6 - j * 2;
        oval('#5f3b24', x, y, 5, 2);
        rect('#92542c', x - 5, y - 6 - j * 2, 10, 6 + j * 2);
        oval('#f7b864', x, y - 6 - j * 2, 5, 2.4);
        oval('#c4783c', x, y - 6 - j * 2, 2.8, 1.3);
      }
    }
  }
  return canvas;
}

export function habitatPose(
  o: Enclosure,
  index: number,
  ms: number,
  now: number,
  greeting?: Greeting,
) {
  const kind = residentKind(o, index),
    n = count(o),
    big = ['ox', 'cattle', 'donkey'].includes(kind);
  const seed = index * 2.39996 + o.x * 0.31 + o.y * 1.63;
  const time = ms + Math.abs(seed) * 390;
  const bird = kind === 'aviary',
    bunny = kind === 'rabbit';
  const stepMs = bird ? 3000 : big ? 6200 : bunny ? 3100 : 4200;
  const phase = time / stepMs,
    period = Math.floor(phase),
    part = phase - period;
  const progress = Math.min(1, part / 0.64);
  const smooth = (1 - Math.cos(Math.PI * progress)) / 2;
  // Progressively shorter rows follow the narrowing front of the isometric lot.
  const widths =
    n <= 5 ? [3, 2] : n <= 10 ? [4, 4, 2] : n <= 15 ? [6, 5, 4] : [7, 6, 5, 2];
  let row = 0,
    column = index;
  while (row < widths.length - 1 && column >= widths[row]!) {
    column -= widths[row]!;
    row++;
  }
  const columns = Math.min(widths[row]!, n - index + column);
  const stride = n <= 5 ? 44 : n <= 10 ? 31 : n <= 15 ? 22 : 18.6;
  const cx = (column - (columns - 1) / 2) * stride;
  const cy =
    (n <= 3 ? 9 : n <= 5 ? 2 : n <= 10 ? -1 : -4) +
    row * (n <= 5 ? 17 : n <= 10 ? 13 : 11);
  const roam = (k: number) => Math.sin(k * 2.1 + seed * 0.8);
  const dx = roam(period + 1) - roam(period);
  const offset = roam(period) + dx * smooth;
  const x0 =
    cx +
    (n === 1 ? 43 : n === 2 ? 17 : n <= 5 ? 8 : n <= 10 ? 5 : 2.3) * offset;
  const y0 =
    cy +
    (n < 4 ? 9 : n <= 5 ? 5 : 1.9) * Math.cos((period + smooth) * 2.6 + seed);
  const elapsed = now - (o.fed ?? 0);
  const feeding = !!o.fed && elapsed >= 0 && elapsed < 7000;
  const reaction =
    greeting?.id === o.id && (greeting.call || greeting.index === index)
      ? ms - greeting.at
      : Infinity;
  const called = !!greeting?.call && reaction >= 0 && reaction < 4600;
  const pet = !greeting?.call && reaction >= 0 && reaction < 1900;
  const gather = feeding
    ? Math.min(1, elapsed / 1050, (7000 - elapsed) / 1050)
    : called
      ? Math.min(1, reaction / 1200, (4600 - reaction) / 1100)
      : 0;
  const tx = cx * (n > 5 ? 0.94 : 0.85),
    ty = n > 5 ? cy + 3 : called ? 19 + row * 9 : 9 + row * 15;
  const x = x0 * (1 - gather) + tx * gather;
  const y = Math.min(37 - Math.abs(x) * 0.5, y0 * (1 - gather) + ty * gather);
  const walking =
    (!pet && progress < 1 && gather === 0) || (gather > 0 && gather < 1);
  const lift = bird ? 23 : bunny ? 6 : kind === 'goat' ? 3 : 0;
  const jump = walking
    ? Math.abs(Math.sin(progress * Math.PI * (bunny ? 4 : 1))) *
      lift *
      (1 - gather)
    : 0;
  // On alternate flights the outer birds settle on the two wooden perches.
  const onPerch = (leg: number) =>
    bird && n <= 5 && leg % 2 === 0 && (index === 0 || index === 2);
  const perch =
    ((onPerch(period) ? 1 - smooth : 0) + (onPerch(period + 1) ? smooth : 0)) *
    (1 - gather);
  const size =
    (big ? 0.44 : bird ? 0.31 : o.itemId === 'coop' ? 0.35 : 0.39) *
    (n > 15 ? 0.39 : n > 10 ? 0.51 : n > 5 ? 0.69 : n > 3 ? 0.87 : 1) *
    (1 - (index % 3) * 0.04);
  const angle = pet ? Math.floor(reaction / 160) % 12 : 0;
  const swim = kind === 'duck' && ((x + 8) / 43) ** 2 + ((y - 8) / 15) ** 2 < 1;
  const forage =
    !walking &&
    !called &&
    !feeding &&
    period % 3 === index % 3 &&
    ['pen', 'coop', 'rooster', 'cattle', 'ox', 'goat', 'donkey'].includes(kind);
  const frame = pet
    ? 36 + angle
    : animalFrame(
        kind,
        time,
        walking && !swim,
        forage || (feeding && gather === 1),
      );
  return {
    x: x * (1 - perch) + (index === 0 ? -59 : 53) * perch,
    y: y * (1 - perch) + 4 * perch,
    jump: swim ? (-11 + Math.sin(time / 290)) * size : jump + 18 * perch,
    swim,
    frame,
    size,
    kind,
    flip: gather > 0.5 ? x > 0 : dx < 0,
    pet,
  };
}
