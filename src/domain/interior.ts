import { findPath } from '../core/pathfinding';
import type { Position } from '../core/types';
import type { Layout } from './haven';

export const directions: Record<string, [number, number]> = {
  ArrowUp: [0, -1],
  ArrowRight: [1, 0],
  ArrowDown: [0, 1],
  ArrowLeft: [-1, 0],
};
export const roomCells = Array.from({ length: 30 }, (_, i) => ({
  x: i % 6,
  y: Math.floor(i / 6),
}));
export const occupiedBy = (items: Layout, { x, y }: Position) =>
  Object.keys(items).find((k) => items[k]![0] === x && items[k]![1] === y) ??
  '';

export function approach(items: Layout, from: Position, to: Position) {
  const occupied = new Set(Object.values(items).map(([x, y]) => x + ',' + y));
  const targets = occupiedBy(items, to)
    ? Object.values(directions).map(([dx, dy]) => ({
        x: to.x + dx,
        y: to.y + dy,
      }))
    : [to];
  return (
    targets
      .map((target) => findPath(from, target, 6, 5, occupied))
      .filter((path) => path.length)
      .sort((a, b) => a.length - b.length)[0] ?? []
  );
}
// Older saves may have furniture on the threshold or an enclosed floor tile.
export function entry(items: Layout) {
  const free = roomCells.filter((cell) => !occupiedBy(items, cell)).reverse();
  const preferred = free[0]!;
  if (walkable(items, preferred)) return preferred;
  const reach = (cell: Position) =>
    free.filter((p) => approach(items, cell, p).length > 0).length;
  return free.sort((a, b) => reach(b) - reach(a))[0]!;
}
export function walkable(items: Layout, from: Position) {
  return (
    !occupiedBy(items, from) &&
    Object.values(items).every(
      ([x, y]) => approach(items, from, { x, y }).length > 0,
    )
  );
}
