import { expect, test } from 'vitest';
import {
  apply,
  available,
  fresh,
  interactionPath,
  reserved,
} from '../../src/domain/engine';
import { stateSchema } from '../../src/domain/state';
const start = () =>
  apply(
    fresh('local', 0),
    { type: 'manage', action: 'dig', id: 'tile-0', x: 8, y: 8 },
    0,
  );
test('reserva sem gastar, executa na ordem e vende somente após a colheita', () => {
  let s = start(),
    now = 0;
  for (const action of ['plow', 'plant', 'water'] as const)
    s = apply(
      s,
      {
        type: 'enqueue',
        target: 'tile-0',
        id: action,
        action,
        cropId: 'radish',
      },
      now,
    );
  expect([
    s.energy,
    reserved(s),
    available(s, now),
    s.inventory['seed:radish'],
  ]).toEqual([100, 3, 97, 12]);
  function run() {
    const task = s.tasks[0]!;
    s = apply(
      s,
      {
        type: 'begin',
        id: task.id,
        position: interactionPath(s, task).at(-1)!,
      },
      now,
    );
    expect(() =>
      apply(s, { type: 'complete', id: task.id }, now + 2999),
    ).toThrow();
    now += 3000;
    s = apply(s, { type: 'complete', id: task.id }, now);
  }
  run();
  run();
  run();
  expect(s.tiles[0]).toMatchObject({ plantedAt: 6000, watered: true });
  const harvest = {
    type: 'enqueue',
    id: 'h',
    action: 'harvest',
    target: 'tile-0',
  } as const;
  expect(() => apply(s, harvest, now)).toThrow();
  now = s.tiles[0]!.readyAt!;
  s = apply(s, harvest, now);
  run();
  expect(s.inventory['product:radish:watered']).toBe(1);
  s = apply(
    s,
    { type: 'sell', id: 'product:radish:watered', quantity: 1 },
    now,
  );
  expect(s.coins).toBe(259);
  expect(stateSchema.parse(s).xp).toBe(8);
});
test('saldo e estoque ficam intactos ao cancelar', () => {
  const s = apply(
    start(),
    { type: 'enqueue', id: 'p', action: 'plow', target: 'tile-0' },
    0,
  );
  expect(available(apply(s, { type: 'cancel', id: 'p' }, 1), 1)).toBe(100);
  expect(() =>
    apply(s, { type: 'buy', id: 'pet-0', quantity: 1 }, 2),
  ).toThrow();
});
