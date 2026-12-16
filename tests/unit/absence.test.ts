import { expect, it } from 'vitest';
import { apply, fresh } from '../../src/domain/engine';
import { advanceQueue } from '../../src/domain/background';
import {
  departure,
  report,
  dailyQuests,
  dayMs,
} from '../../src/domain/absence';
it('atribui as ações ao dia de conclusão e renova os objetivos com resgate único', () => {
  const start = dayMs - 3500;
  let s = fresh('test', start);
  s.position = { x: 7, y: 8 };
  s.tiles.push({ id: 'a', x: 8, y: 8, watered: false, state: 'virgin' });
  s.daily['1:plant'] = 4;
  for (const action of ['plow', 'plant'] as const)
    s = apply(
      s,
      { type: 'enqueue', id: action, action, target: 'a', cropId: 'radish' },
      start,
    );
  const end = dayMs + 5000;
  const { state } = advanceQueue(s, start, end);
  expect(state.daily['0:plow']).toBe(1);
  expect(state.daily['1:plant']).toBe(5);
  const id = dailyQuests(end)[0]!.id;
  const paid = apply(state, { type: 'claim', id }, end);
  expect(paid.coins).toBe(state.coins + 25);
  expect(paid.xp).toBe(state.xp + 10);
  expect(() => apply(paid, { type: 'claim', id }, end)).toThrow();
  expect(dailyQuests(dayMs * 2)[0]!.id).not.toBe(id);
  expect(() => apply(state, { type: 'claim', id }, dayMs * 2)).toThrow();
});
it('mantém a fila sem energia, desconta a reposição e registra a colheita', () => {
  let s = fresh('test', 0);
  s.energy = 0;
  s.position = { x: 7, y: 8 };
  s.tiles.push({
    id: 'a',
    x: 8,
    y: 8,
    watered: true,
    state: 'planted',
    cropId: 'radish',
    readyAt: 0,
    plantedAt: 0,
  });
  s = apply(s, { type: 'enqueue', id: 'h', action: 'harvest', target: 'a' }, 0);
  const left = departure(s, 0);
  expect(report(left, advanceQueue(s, 0, 17000).state, 17000)).toMatchObject({
    done: 0,
    waiting: true,
  });
  const { state } = advanceQueue(s, 0, 22000);
  expect(report(left, state, 22000)).toMatchObject({
    done: 1,
    current: 0,
    pending: 0,
    actions: [{ key: 'harvest', count: 1 }],
  });
  expect(state.inventory['product:radish:watered']).toBe(1);
  expect(advanceQueue(state, state.lastClock, 88000).commands).toHaveLength(0);
  s.paused = true;
  expect(report(left, advanceQueue(s, 0, 80000).state, 80000)).toMatchObject({
    done: 0,
    paused: true,
    pending: 1,
  });
});
