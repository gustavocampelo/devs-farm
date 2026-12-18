import type { State } from '../domain/state';
import { blocked, trails } from '../domain/engine';
import { findPath } from '../core/pathfinding';

type Pond = State['objects'][number];
type Brush = CanvasRenderingContext2D;
export const waterUrl = import.meta.env.BASE_URL + 'valley/lagoon.webp';
export const fishUrl = import.meta.env.BASE_URL + 'valley/shoal.webp';
export const stock = (o: Pond, now: number) =>
  (o.stock ?? 5) + (o.due && o.due <= now ? 10 : 0);
export const castMs = 2450;
export type Trip = { id: string; start?: number; species?: number };
export function bankPath(s: State, o: Pond) {
  const walls = blocked(s),
    roads = trails(s);
  const cells = [2, 1, 3, 0].flatMap((i) =>
    [
      [4, i],
      [i, 4],
      [-1, i],
      [i, -1],
    ].map(([x, y]) => ({
      x: o.x + (o.rotation ? y! : x!),
      y: o.y + (o.rotation ? x! : y!),
    })),
  );
  // Prefer the pier, then a free shoreline, including lakes at the farm edge.
  for (const end of cells) {
    const path = findPath(s.position, end, s.size, s.size, walls, roads);
    if (path.length) return path;
  }
  return [];
}
export function drawFish(
  c: Brush,
  sheet: CanvasImageSource,
  i: number,
  x: number,
  y: number,
  size: number,
  t: number,
  dir = 1,
) {
  c.save();
  c.translate(x, y);
  c.scale((dir * size) / 256, size / 256);
  const sx = (i % 3) * 256,
    sy = Math.floor(i / 3) * 192;
  // The tail beats around the caudal peduncle, while the head stays stable.
  const beat = Math.sin(t * (6 + i * 0.37) + i);
  c.drawImage(sheet, sx + 60, sy, 196, 192, -68, -96, 196, 192);
  c.translate(-66, 0);
  c.rotate(0.19 * beat);
  c.scale(0.86 + 0.14 * Math.cos(t * 8), 1);
  c.drawImage(sheet, sx, sy, 64, 192, -62, -96, 64, 192);
  c.restore();
}
function ring(c: Brush, x: number, y: number, f: number, r: number) {
  c.strokeStyle = 'rgba(200,255,254,' + (1 - f) * 0.84 + ')';
  c.lineWidth = 2;
  c.beginPath();
  c.ellipse(x, y, 2 + r * f, 1 + r * f * 0.36, 0, 0, Math.PI * 2);
  c.stroke();
}
export function swimming(i: number, t: number) {
  const phase = t * (0.42 + i * 0.027) + i * 2.4;
  const turn = Math.cos(phase);
  return {
    x: 376 + Math.sin(phase) * (156 - i * 13),
    y: 243 + Math.cos(phase * 1.03) * (32 + i * 5) + Math.sin(phase * 3) * 6,
    direction: (turn < 0 ? -1 : 1) * Math.min(1, 0.14 + Math.abs(turn) * 4),
    size: 63 + i * 5 + Math.sin(phase) * 6,
  };
}
// All water coordinates use the 768 × 512 artboard, also used for the close-up.
export function paintPond(
  c: Brush,
  pond: CanvasImageSource,
  sheet: CanvasImageSource,
  t: number,
  n: number,
) {
  c.drawImage(pond, 0, 0, 768, 512);
  c.save();
  for (let i = 0; i < Math.min(n, 6); i++) {
    const { x, y, size, direction } = swimming(i, t);
    c.fillStyle = '#07485b6b';
    c.beginPath();
    c.ellipse(
      x + 3,
      y + 10,
      size * 0.43 * Math.abs(direction),
      size * 0.11,
      0,
      0,
      Math.PI * 2,
    );
    c.fill();
    c.globalAlpha = 0.67 + 0.13 * Math.cos(t * 2 + i);
    drawFish(c, sheet, i, x, y, size, t, direction);
    c.globalAlpha = 1;
    const f = (t * 0.48 + i * 0.72) % 1;
    if (f < 0.68) ring(c, x + size * 0.42 * direction, y - 26 * f, f / 0.68, 4);
  }
  for (let i = 0; i < 42; i++) {
    const a = i * 2.4,
      d = Math.sqrt(i / 42),
      u = (t * 0.32 + i * 0.195) % 1;
    const x = 368 + 221 * d * Math.cos(a) + u * 14,
      y = 246 + 94 * d * Math.sin(a) + Math.sin(u * 6.28) * 2;
    c.fillStyle = 'rgba(167,251,247,' + 0.42 * Math.sin(u * Math.PI) + ')';
    c.fillRect(x, y, 8 + (i % 5) * 3, 2);
    if (i % 6 === 0) {
      c.fillRect(x + 5, y - 4, 2, 10);
      c.fillRect(x - 4, y + 5, 8, 2);
    }
  }
  for (let i = 0; i < 16; i++) {
    const f = (t * 1.7 + i * 0.31) % 1;
    c.fillStyle = i % 2 ? '#ddffffbc' : '#7be4ffa8';
    c.fillRect(196 + (i % 7) * 3 + f * 26, 128 + f * 51, 2, 5);
    c.fillRect(
      219 + Math.cos(i * 12) * f * 39,
      181 - 13 * Math.sin(Math.PI * f) + (i % 5),
      3,
      3,
    );
  }
  for (let i = 0; i < 3; i++) ring(c, 221, 183, (t * 0.66 + i / 3) % 1, 51);
  c.restore();
}
const clamp = (x: number) => Math.max(0, Math.min(1, x));
export function castFrame(f: number) {
  return Math.min(11, Math.floor(f * 12));
}
// Tip, float and catch share the same flight so they cannot drift apart.
export function line(
  c: Brush,
  fish: CanvasImageSource,
  ms: number,
  species: number | undefined,
  dx: number,
  dy: number,
) {
  const u = clamp(ms / castMs),
    throwing = clamp(u / 0.26),
    pull = clamp((u - 0.63) / 0.31);
  const arc = Math.sin(Math.PI * throwing),
    jerk = Math.sin(Math.PI * pull);
  const tx = 20 + 29 * throwing - 26 * pull,
    ty = -84 + 33 * throwing - 34 * pull;
  const splash = clamp((u - 0.26) * 5);
  const fx = tx + (dx - tx) * throwing * (1 - pull) + 11 * pull;
  const fy =
    ty +
    (dy - ty) * throwing * (1 - pull) +
    29 * pull -
    arc * 30 -
    jerk * 42 +
    Math.sin(ms * 0.019) * 1.3;
  const rod = () => {
    c.beginPath();
    c.moveTo(8, -18);
    c.quadraticCurveTo(21, -48 - jerk * 14, tx, ty);
    c.stroke();
  };
  c.save();
  c.lineCap = 'round';
  c.strokeStyle = '#362433';
  c.lineWidth = 3.1;
  rod();
  c.strokeStyle = '#ffc56c';
  c.lineWidth = 1.3;
  rod();
  c.strokeStyle = '#fff6c4';
  c.lineWidth = 0.85;
  c.beginPath();
  c.moveTo(tx, ty);
  c.quadraticCurveTo((tx + fx) / 2, ty + 7 + arc * 10, fx, fy);
  c.stroke();
  if (splash > 0 && splash < 1) ring(c, dx, dy, splash, 12);
  if (throwing === 1 && pull === 0) ring(c, dx, dy, (ms % 620) / 620, 7);
  if (pull > 0 && pull < 1) {
    ring(c, dx, dy, pull, 17);
    for (let i = -3; i <= 3; i++) {
      c.fillStyle = '#cdffff';
      c.fillRect(dx + 8 * i * pull, dy - jerk * (11 + (i % 3) * 3), 1.5, 2);
    }
  }
  c.fillStyle = '#fff6d9';
  c.fillRect(fx - 2, fy - 4, 4, 6);
  c.fillStyle = '#d74223';
  c.fillRect(fx - 2, fy - 4, 4, 3);
  if (pull > 0 && species !== undefined) {
    c.translate(fx, fy + 10);
    c.rotate(-1.23 + 0.32 * Math.sin(ms * 0.025));
    drawFish(c, fish, species, 0, 0, 24 + species * 2, ms * 0.003);
  }
  c.restore();
}
