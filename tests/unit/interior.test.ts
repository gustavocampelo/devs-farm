import { test, expect } from 'vitest';
import {
  entry,
  approach,
  occupiedBy,
  walkable,
} from '../../src/domain/interior';
import { layout, type Layout } from '../../src/domain/haven';
import { fresh } from '../../src/domain/engine';
test('o fazendeiro chega ao lado de cada peça sem cortar cantos ou atravessar móveis', () => {
  for (const room of ['house', 'barn'] as const) {
    const items = layout(fresh('local', 0), room);
    const start = entry(items);
    expect(start).toEqual({ x: 5, y: 4 });
    expect(walkable(items, start)).toBe(true);
    for (const [x, y] of Object.values(items)) {
      const path = approach(items, start, { x, y });
      const last = path.at(-1)!;
      expect(Math.abs(last.x - x) + Math.abs(last.y - y)).toBe(1);
      path.forEach((pos, i) => {
        expect(occupiedBy(items, pos)).toBe('');
        if (i)
          expect(
            Math.abs(pos.x - path[i - 1]!.x) + Math.abs(pos.y - path[i - 1]!.y),
          ).toBe(1);
      });
    }
  }
});
test('uma porta ocupada usa um ponto livre e uma peça cercada não pode ser ativada à distância', () => {
  const items: Layout = {
    chair: [5, 4, 0],
    bed: [0, 0, 0],
    lamp: [0, 1, 0],
    plant: [1, 0, 0],
  };
  const start = entry(items);
  expect(occupiedBy(items, start)).toBe('');
  expect(walkable(items, start)).toBe(false);
  expect(approach(items, start, { x: 0, y: 0 })).toHaveLength(0);
  expect(approach(items, start, { x: -1, y: 0 })).toHaveLength(0);
});
