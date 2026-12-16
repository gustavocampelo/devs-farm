import { it, expect } from 'vitest';
import { apply, fresh, seedChoice } from '../../src/domain/engine';
import { cultures } from '../../src/content/cultures';
import { layout, recipes } from '../../src/domain/haven';
it('troca por todas as culturas, desconta a fila e não seleciona sementes bloqueadas', () => {
  const s = fresh('test', 0);
  s.inventory = {};
  s.level = 100;
  for (const c of cultures) s.inventory['seed:' + c.id] = 1;
  for (const c of cultures) {
    expect(seedChoice(s, 'radish')?.id).toBe(c.id);
    s.tasks.push({
      id: c.id,
      action: 'plant',
      sequence: 1,
      cropId: c.id,
      target: c.id,
      status: 'waiting',
      cost: 1,
      reserved: false,
      queuedAt: 0,
      dependencies: [],
    });
  }
  expect(seedChoice(s, 'radish')).toBeUndefined();
  s.tasks = [];
  s.level = 1;
  s.inventory['seed:radish'] = 0;
  expect(seedChoice(s, 'carrot')).toBeUndefined();
});
it('recupera energia e adianta a espera sem mudar o relógio da conta', () => {
  const s = fresh('test', 1);
  s.energy = 10;
  s.tiles.push({
    id: 'a',
    state: 'planted',
    x: 8,
    y: 8,
    readyAt: 1200000,
    watered: false,
  });
  const n = apply(s, { type: 'rest' }, 2);
  expect(n.energy).toBe(100);
  expect(n.tiles[0]!.readyAt).toBe(300000);
  expect(n.lastClock).toBe(2);
  expect(() => apply(n, { type: 'rest' }, 3)).toThrow();
});
it('consome apenas um ingrediente, respeita o limite de energia e exige fogão', () => {
  for (const dish of recipes) {
    const s = fresh('test', 1);
    s.energy = 75;
    const key = 'product:' + dish.crop;
    s.inventory[key] = 1;
    s.inventory[key + ':watered'] = 1;
    const n = apply(s, { type: 'cook', crop: dish.crop }, 2);
    expect(n.energy).toBe(Math.min(100, 75 + dish.energy));
    expect(n.inventory[key]).toBe(0);
    expect(n.inventory[key + ':watered']).toBe(1);
    s.rooms = { house: {} };
    expect(() => apply(s, { type: 'cook', crop: dish.crop }, 2)).toThrow();
  }
});
it('separa cômodos e recusa sobreposições e montaria sem compra', () => {
  const s = fresh('test', 0);
  const n = apply(
    s,
    { type: 'furnish', room: 'barn', layout: { hay: [2, 3, 2] } },
    2,
  );
  expect(layout(n, 'house').bed).toBeDefined();
  expect(layout(n, 'barn').hay).toEqual([2, 3, 2]);
  expect(() =>
    apply(
      n,
      {
        type: 'furnish',
        room: 'house',
        layout: { chair: [1, 2, 3], table: [1, 2, 0] },
      },
      3,
    ),
  ).toThrow();
  expect(() =>
    apply(n, { type: 'ride', colors: [1, 2, 3, 4], mounted: true }, 3),
  ).toThrow();
});

it('só permite decorar com peças adquiridas, inclusive com várias do mesmo modelo', () => {
  const s = fresh('local', 0);
  const pair: {
    type: 'furnish';
    room: 'house';
    layout: ReturnType<typeof layout>;
  } = {
    type: 'furnish',
    room: 'house',
    layout: { 'furn-00:0': [1, 1, 1], 'furn-00:1': [1, 2, 2] },
  };
  const payload = pair;
  expect(() => apply(s, payload, 1)).toThrow();
  const bought = apply(s, { type: 'buy', id: 'furn-00', quantity: 2 }, 2);
  const placed = apply(bought, payload, 3);
  expect(placed.inventory['furn-00']).toBe(0);
  expect(() => apply(placed, { ...payload, room: 'barn' }, 4)).toThrow();
  const saved = apply(placed, { ...payload, layout: {} }, 5);
  expect(saved.inventory['furn-00']).toBe(2);
  expect(() =>
    apply(saved, { ...payload, layout: { 'furn-66:0': [1, 2, 0] } }, 6),
  ).toThrow();
});
