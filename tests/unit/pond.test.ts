import { expect, test } from 'vitest';
import { fresh, apply, blocked } from '../../src/domain/engine';
import { stock, bankPath, castFrame, swimming } from '../../src/game/pond';
import { furnishings } from '../../src/content/furnishings';
import { rooms } from '../../src/domain/haven';
import { interactionFor, posesInside } from '../../src/game/gestures';
import { fish, fishValues } from '../../src/content/catalog';
const lake = { itemId: 'lake', x: 8, y: 8, id: 'water', rotation: 0 };
test('a margem acompanha o píer, contorna barreiras e respeita o limite do lote', () => {
  const s = fresh('test', 0);
  s.objects = [lake];
  expect(bankPath(s, lake).at(-1)).toEqual({ x: 12, y: 10 });
  expect(bankPath(s, { ...lake, rotation: 1 }).at(-1)).toEqual({
    x: 10,
    y: 12,
  });
  s.objects.push({ ...lake, itemId: 'apple', x: 12, y: 10, id: 'tree' });
  const p = bankPath(s, lake);
  expect(p.length).toBeGreaterThan(0);
  expect(p.every((q) => !blocked(s).has(q.x + ',' + q.y))).toBe(true);
  const edge = { ...lake, x: 16, y: 16 };
  s.objects = [edge];
  expect(bankPath(s, edge).at(-1)).toEqual({ x: 15, y: 18 });
});
test('o lago esgotado só recebe novos peixes após o tempo de cultivo', () => {
  const s = fresh('test', 0);
  s.objects = [{ ...lake, stock: 0 }];
  const next = apply(s, { type: 'manage', action: 'breed', id: lake.id }, 0);
  const at = next.objects[0]!.due!;
  expect(stock(next.objects[0]!, at - 1)).toBe(0);
  expect(stock(next.objects[0]!, at)).toBe(10);
  const command = { type: 'manage', action: 'fish', id: lake.id } as const;
  expect(() => apply(next, command, at - 1)).toThrow();
  const result = apply(next, command, at);
  expect(stock(result.objects[0]!, at)).toBe(9);
  expect(Object.values(result.fish)).toEqual([1]);
  const i = fish.findIndex((_, index) => result.fish[index]);
  expect(result.coins - next.coins).toBe(fishValues[i]);
});
test('as seis espécies ficam na água e o arremesso percorre doze quadros', () => {
  const frames = new Set();
  for (let f = 0; f <= 360; f++) {
    frames.add(castFrame(f / 360));
    fish.forEach((_, i) => {
      const { x, y, size } = swimming(i, f / 3);
      expect(Math.abs(x - 384) + size / 2 + 2 * Math.abs(y - 256)).toBeLessThan(
        310,
      );
    });
  }
  expect(frames.size).toBe(12);
});
test('cada móvel fixo ou comprado tem ação dentro dos ambientes', () => {
  for (const id of [
    ...rooms.house,
    ...rooms.barn,
    ...furnishings.map((item) => item.id + ':2'),
  ]) {
    const action = interactionFor(id)!;
    expect(action.label).toBeTruthy();
    expect(posesInside[action.pose]).toBeGreaterThan(1);
  }
  expect(interactionFor('furn-03:1')!.pose).toBe('sit');
  expect(interactionFor('bed')!.pose).toBe('sleep');
});
