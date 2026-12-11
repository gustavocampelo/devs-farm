export const TILE_WIDTH = 64;
export const TILE_HEIGHT = 32;
export function gridToWorld(x: number, y: number) {
  return { x: ((x - y) * TILE_WIDTH) / 2, y: ((x + y) * TILE_HEIGHT) / 2 };
}
export function worldToGrid(x: number, y: number) {
  return {
    x: x / TILE_WIDTH + y / TILE_HEIGHT,
    y: y / TILE_HEIGHT - x / TILE_WIDTH,
  };
}
/** Células cruzadas pelo gesto, incluindo movimentos que pulam múltiplos tiles. */
export function paintSegment(
  from: { x: number; y: number },
  to: { x: number; y: number },
) {
  const count = Math.ceil(
    Math.max(Math.abs(to.x - from.x), Math.abs(to.y - from.y)) * 2,
  );
  const cells = new Map<string, { x: number; y: number }>();
  for (let i = 0; i <= count; i++) {
    const t = count ? i / count : 0;
    const p = {
      x: Math.floor(from.x + (to.x - from.x) * t),
      y: Math.floor(from.y + (to.y - from.y) * t),
    };
    cells.set(`${p.x},${p.y}`, p);
  }
  return [...cells.values()];
}
