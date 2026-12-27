import { expect, test } from 'vitest';
import { fresh, apply, growth, rotWindow } from '../../src/domain/engine';
import { giovanni, neighbor, residents } from '../../src/game/Visitors';
import { stateSchema } from '../../src/domain/state';

test('um canteiro comprado não some em tentativa inválida nem se duplica ao mover', () => {
  const s = fresh('d', 0);
  s.inventory.plot = 0;
  const bag = apply(s, { type: 'buy', id: 'plot', quantity: 1 }, 1);
  expect(bag.coins).toBe(248);
  const dig = { type: 'manage', action: 'dig', id: 'a', x: 9, y: 9 } as const;
  for (const x of [20, -1])
    expect(() => apply(bag, { ...dig, x }, 2)).toThrow();
  expect(() => apply(bag, { ...dig, x: 2, y: 2 }, 2)).toThrow();
  expect(bag.inventory.plot).toBe(1);
  const placed = apply(bag, dig, 2);
  expect(placed.inventory.plot).toBe(0);
  expect(() => apply(placed, { ...dig, id: 'b', x: 10 }, 3)).toThrow();
  expect(
    apply(placed, { ...dig, action: 'movePlot', x: 8 }, 4).inventory.plot,
  ).toBe(0);
  expect(apply(placed, { ...dig, action: 'remove' }, 5).inventory.plot).toBe(1);
});
test('96 horas completas, proteção e recuperação com relógio reiniciado', () => {
  const s = apply(
    fresh('d', 0),
    { type: 'buy', id: 'medicine', quantity: 2 },
    1,
  );
  expect(s.coins).toBe(240);
  const plant = {
    state: 'planted' as const,
    id: 'a',
    cropId: 'radish',
    watered: false,
    plantedAt: 11,
    readyAt: 300011,
    x: 8,
    y: 8,
  };
  s.tiles.push(plant);
  const end = plant.readyAt + rotWindow;
  const dose = { type: 'heal', id: 'a', readyAt: plant.readyAt } as const;
  expect(growth(plant, end).ready).toBe(true);
  expect(() => apply(s, dose, end)).toThrow();
  expect(growth(plant, end + 1).rotten).toBe(true);
  expect(growth({ ...plant, tended: 25 }, end * 5).rotten).toBe(false);
  expect(growth({ ...plant, delay: 50 }, end + 50).rotten).toBe(false);
  expect(() =>
    apply(
      s,
      { type: 'enqueue', id: 'h', target: 'a', action: 'harvest' },
      end + 1,
    ),
  ).toThrow();
  const cured = apply(s, dose, end + 1);
  expect(cured.inventory.medicine).toBe(1);
  expect(() => apply(cured, dose, end + 2)).toThrow();
  expect(growth(cured.tiles[0]!, end + rotWindow + 1).ready).toBe(true);
  expect(growth(cured.tiles[0]!, end + rotWindow + 2).rotten).toBe(true);
  expect(stateSchema.parse(cured)).toEqual(cured);
});
test('visitas mantêm o visual e desaparecem ao vencer o prazo', () => {
  expect(residents({ '14': { until: 300 } }, undefined, 299)[0]?.name).toBe(
    neighbor(14).name,
  );
  expect(residents({ '14': { until: 300 } }, undefined, 300)).toEqual([
    giovanni,
  ]);
});
