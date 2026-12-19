import { catalog } from '../content/catalog';
import type { Position } from '../core/types';
import type { Layout } from './haven';
import { directions, occupiedBy } from './interior';
import type { State } from './state';

// Ownership never changes when a companion starts or stops following.
export const barnPets = (s: Pick<State, 'inventory'>) =>
  catalog.filter(
    (item) => item.category === 'pet' && (s.inventory[item.id] ?? 0) > 0,
  );

// Spread out the animals on the reachable floor. Pets are scenery while editing
// and never take furniture slots or change the player's pathfinding grid.
const favoriteSpots = [
  [3, 3],
  [4, 2],
  [1, 1],
  [1, 4],
  [2, 0],
  [4, 4],
  [2, 4],
  [3, 1],
  [0, 2],
] as const;
export function petSpots(
  items: Layout,
  from: Position,
  count: number,
): Position[] {
  if (!count) return [];
  const open = [from],
    seen = new Set([from.x + ',' + from.y]);
  for (const p of open) {
    for (const [dx, dy] of Object.values(directions)) {
      const x = p.x + dx,
        y = p.y + dy,
        key = x + ',' + y;
      if (
        x < 0 ||
        x >= 6 ||
        y < 0 ||
        y >= 5 ||
        seen.has(key) ||
        occupiedBy(items, { x, y })
      )
        continue;
      seen.add(key);
      open.push({ x, y });
    }
  }
  const free = open.slice(1);
  const result: Position[] = [];
  for (const [x, y] of favoriteSpots) {
    if (result.length === count || !free.length) break;
    const score = (p: Position) =>
      Math.abs(p.x - x) +
      Math.abs(p.y - y) +
      (result.some((q) => Math.abs(p.x - q.x) + Math.abs(p.y - q.y) === 1)
        ? 0.75
        : 0);
    free.sort((a, b) => score(a) - score(b));
    result.push(free.shift()!);
  }
  return result;
}
