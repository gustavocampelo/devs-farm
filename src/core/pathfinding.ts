import type { Position } from './types';

/** A* Manhattan; simplifica segmentos retos sem atravessar cantos bloqueados. */
export function findPath(
  start: Position,
  end: Position,
  width: number,
  height: number,
  blocked: ReadonlySet<string>,
  trails: ReadonlySet<string> = new Set(),
): Position[] {
  const key = (p: Position) => `${p.x},${p.y}`;
  const valid = (p: Position) =>
    Number.isInteger(p.x) &&
    Number.isInteger(p.y) &&
    p.x >= 0 &&
    p.y >= 0 &&
    p.x < width &&
    p.y < height &&
    !blocked.has(key(p));
  if (!valid(start) || !valid(end)) return [];
  const h = (p: Position) => Math.abs(p.x - end.x) + Math.abs(p.y - end.y);
  const open: Position[] = [start];
  const costs = new Map([[key(start), 0]]);
  const parents = new Map<string, Position>();
  const closed = new Set<string>();
  while (open.length) {
    open.sort(
      (a, b) =>
        costs.get(key(a))! + h(a) - costs.get(key(b))! - h(b) || h(a) - h(b),
    );
    const current = open.shift()!;
    const id = key(current);
    if (closed.has(id)) continue;
    if (id === key(end)) {
      const path = [end];
      let at = current;
      while (parents.has(key(at))) {
        at = parents.get(key(at))!;
        path.unshift(at);
      }
      return path;
    }
    closed.add(id);
    for (const [dx, dy] of [
      [1, 0],
      [0, 1],
      [-1, 0],
      [0, -1],
    ]) {
      const next = { x: current.x + dx!, y: current.y + dy! };
      if (!valid(next) || closed.has(key(next))) continue;
      const cost =
        costs.get(id)! + (trails.size && !trails.has(key(next)) ? 1.35 : 1);
      if (cost >= (costs.get(key(next)) ?? Infinity)) continue;
      costs.set(key(next), cost);
      parents.set(key(next), current);
      open.push(next);
    }
  }
  return [];
}

export function smoothPath(path: Position[]): Position[] {
  return path.filter(
    (p, i) =>
      i === 0 ||
      i === path.length - 1 ||
      (p.x - path[i - 1]!.x) * (path[i + 1]!.y - p.y) !==
        (p.y - path[i - 1]!.y) * (path[i + 1]!.x - p.x),
  );
}

export function serpentine<T extends Position>(positions: T[]): T[] {
  const rows = [...new Set(positions.map((p) => p.y))].sort((a, b) => a - b);
  return rows.flatMap((row, i) =>
    positions
      .filter((p) => p.y === row)
      .sort((a, b) => (i % 2 ? b.x - a.x : a.x - b.x)),
  );
}
