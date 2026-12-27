import { expect, test } from 'vitest';
import { fresh, apply, growth, rotWindow } from '../../src/domain/engine';
import {
  assignment,
  giovanni,
  neighbor,
  residents,
} from '../../src/game/Visitors';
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

test('a cultivadora encerra a rega e só volta quando houver outro turno', () => {
  const point = { x: 10, y: 12 },
    flora = { ...neighbor(27, 'grow'), position: point, shift: 400000 };
  const actor = { path: [], last: '', arrived: 1000 };
  actor.last = assignment(flora, actor, 1000).signature;
  expect(assignment(flora, actor, 3999).goal).toEqual(point);
  expect(assignment(flora, actor, 4000).goal).toBeUndefined();
  actor.last = '';
  actor.arrived = 6000;
  expect(assignment(flora, actor, 12000).goal).toBeUndefined();
  expect(assignment({ ...flora, shift: 700000 }, actor, 12000).goal).toEqual(
    point,
  );
});
test('rega órfã sai sem custo e o mesmo lote aceita novo plantio e rega', () => {
  let state = fresh('d', 0);
  state.tiles = [{ id: 'a', x: 8, y: 8, watered: false, state: 'virgin' }];
  state.tasks = [
    {
      id: 'loop',
      sequence: 1,
      action: 'water',
      status: 'executing',
      queuedAt: 0,
      startedAt: 1,
      cost: 1,
      reserved: true,
      dependencies: [],
      target: 'a',
    },
  ];
  const before = state.energy;
  state = apply(state, { type: 'cancel', id: 'loop' }, 10000);
  expect(state.tasks).toEqual([]);
  expect(state.energy).toBe(before);
  for (const [i, action] of (['plow', 'plant', 'water'] as const).entries()) {
    const at = 11000 + 4000 * i;
    state = apply(
      state,
      { type: 'enqueue', id: action, target: 'a', action, cropId: 'radish' },
      at,
    );
    state = apply(
      state,
      { type: 'begin', id: action, position: { x: 7, y: 8 } },
      at + 1,
    );
    state = apply(state, { type: 'complete', id: action }, at + 3001);
  }
  expect(state.tasks).toEqual([]);
  expect(state.tiles[0]).toMatchObject({ state: 'planted', watered: true });
});
