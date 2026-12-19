import type Phaser from 'phaser';
import type { FieldPet } from '../domain/fieldPet';
import { animalFrame } from './companion';
import { restingHorse } from './horse';
import { gridToWorld } from './rendering/isometric';

export function fieldFrame(p: FieldPet, time: number) {
  const kind = p.kind,
    horse = kind === 'horse';
  const phase = Math.floor(p.age / 108) % 12;
  if (p.next) return 12 + Math.min(11, Math.floor(p.progress * 12));
  switch (p.activity) {
    case 'sleep':
      return p.age < 960
        ? 72 + Math.floor(p.age / 80)
        : 60 + (Math.floor((p.age - 960) / 235) % 12);
    case 'awake':
      return 84 + Math.min(11, Math.floor(p.age / 100));
    case 'ball':
      return (horse ? 36 : 48) + Math.floor((p.age % 900) / 75);
    case 'pond':
      return (kind === 'frog' || kind === 'duck' ? 48 : 24) + phase;
    case 'tree':
      return (kind === 'cat' || kind === 'dog' ? 48 : 24) + phase;
    case 'crop':
      return (kind === 'rabbit' || kind === 'goat' ? 36 : 24) + phase;
    case 'butterfly':
      return (horse ? 36 : 48) + phase;
    case 'greet':
    case 'pen':
      return (horse ? 48 : 36) + phase;
    default:
      return horse ? restingHorse(time, false) : animalFrame(kind, time, false);
  }
}

// Painted in world space, with separate contact points on the ground.
export function fieldEffects(
  g: Phaser.GameObjects.Graphics,
  p: FieldPet,
  actor: { x: number; y: number },
  x: number,
  y: number,
  reduced = false,
) {
  g.clear();
  const u = reduced ? 0 : p.age / 1000,
    wave = Math.sin(u * 5),
    sign = p.left ? -1 : 1;
  const pixel = (a: number, b: number, w: number, h: number, c: number) =>
    g.fillStyle(c, 1).fillRect(Math.round(a), Math.round(b), w, h);
  const heart = (a: number, b: number) => {
    const rows = [
      '0110110',
      '1221221',
      '1322221',
      '0122210',
      '0012100',
      '0001000',
    ];
    rows.forEach((row, j) =>
      [...row].forEach((k, i) => {
        if (k !== '0')
          pixel(
            a + i - 3,
            b + j,
            1,
            1,
            k === '1' ? 0x822d38 : k === '2' ? 0xff5559 : 0xffe1bd,
          );
      }),
    );
  };
  const head =
    p.kind === 'horse'
      ? 48
      : p.kind === 'goat' || p.kind === 'rabbit'
        ? 40
        : 32;
  if (p.activity === 'sleep') {
    for (let i = 0; i < 2; i++) {
      const a = x + sign * 9 + i * 6,
        b = y - head - 5 - i * 7 + wave;
      for (const [dy, c] of [
        [1, 0x583743],
        [0, 0xfff6cc],
      ] as const) {
        pixel(a, b + dy, 5, 1, c);
        pixel(a, b + dy + 4, 5, 1, c);
        for (let j = 1; j <= 3; j++) pixel(a + 4 - j, b + dy + j, 1, 1, c);
      }
    }
  } else if (p.activity === 'greet' || p.activity === 'pen') {
    heart(x, y - head - 4 - ((u * 9) % 14));
  } else if (p.activity === 'ball') {
    const f = reduced ? 0.5 : Math.abs(1 - 2 * ((p.age % 900) / 900));
    const a = x + (actor.x - x) * (0.17 + 0.59 * f),
      b = y + (actor.y - y) * (0.17 + 0.59 * f);
    g.fillStyle(0x523623, 0.35).fillEllipse(a, b, 7, 3);
    const z = b - 6 - 19 * f - 68 * f * (1 - f);
    pixel(a - 4, z - 3, 9, 7, 0x6c2f21);
    pixel(a - 3, z - 4, 7, 9, 0x6c2f21);
    pixel(a - 3, z - 2, 7, 5, 0xf66738);
    pixel(a - 2, z - 3, 5, 7, 0xf66738);
    pixel(a - 3, z - 1 + Math.round(2 * wave), 7, 2, 0xffdb6d);
    pixel(a - 1, z - 3, 2, 1, 0xffffff);
  } else if (p.target) {
    const q = gridToWorld(p.target.x, p.target.y);
    const a = x + (q.x - x) * 0.47,
      b = y + (q.y - y) * 0.47;
    if (p.activity === 'pond') {
      for (let i = 0; i < 2; i++) {
        const phase = (u + i * 0.5) % 1;
        g.lineStyle(1, 0xd8ffff, 1 - phase).strokeEllipse(
          a,
          b,
          5 + 22 * phase,
          2 + 11 * phase,
        );
        pixel(
          a + sign * (2 + i * 4),
          b - 3 - 25 * phase * (1 - phase),
          2,
          2,
          0xcdffff,
        );
      }
    } else if (p.activity === 'tree') {
      for (let i = 0; i < 3; i++) {
        const f = (u * 0.6 + i / 3) % 1;
        const l = a + Math.sin(f * 9 + i) * 5,
          v = b - 36 * (1 - f);
        pixel(l - 1, v - 1, 5, 3, 0x49732f);
        pixel(l, v - 2, 3, 3, 0xb6d952);
        pixel(l + 1, v - 1, 1, 1, 0xffef91);
      }
    } else {
      const l = a + Math.sin(u * 4) * 9,
        v = b - 24 + wave * 6,
        flap = 1 + Math.round(1 + Math.sin(24 * u));
      for (const side of [-1, 1]) {
        const ax = side < 0 ? l - flap - 1 : l + 1;
        pixel(ax, v - 3, flap + 1, 4, 0x6c3238);
        pixel(ax, v - 2, flap, 3, p.activity === 'crop' ? 0xffac3b : 0x79d6ff);
        pixel(ax, v + 1, flap, 2, p.activity === 'crop' ? 0xffda59 : 0x5086db);
      }
      pixel(l, v - 2, 1, 5, 0x4b2630);
    }
  }
}
