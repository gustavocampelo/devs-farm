import { expect, it } from 'vitest';
import { advanceQueue } from '../../src/domain/background';
import { apply, fresh } from '../../src/domain/engine';
function field() {
  let s = fresh('a', 0);
  s.position = { x: 7, y: 8 };
  s.tiles.push({ x: 8, y: 8, id: 'plot', state: 'virgin', watered: false });
  for (const action of ['plow', 'plant', 'water'] as const)
    s = apply(
      s,
      {
        type: 'enqueue',
        id: action,
        action,
        target: 'plot',
        cropId: action === 'plant' ? 'radish' : undefined,
      },
      0,
    );
  return s;
}
it('reproduz a fila no tempo devido sem repetir comandos após a volta', () => {
  const s = field();
  const { state, commands } = advanceQueue(s, 0, 180000);
  expect(commands.map((c) => c.at)).toEqual([0, 3000, 3000, 6000, 6000, 9000]);
  expect(state.tiles[0]).toMatchObject({ watered: true, plantedAt: 6000 });
  expect(state.inventory['seed:radish']).toBe(11);
  expect(state.energy).toBe(97);
  expect(advanceQueue(state, 9000, 180001).commands).toHaveLength(0);
  expect(commands.reduce((prev, c) => apply(prev, c.payload, c.at), s)).toEqual(
    state,
  );
});
it('preserva a pausa, o percurso e o tempo já trabalhado', () => {
  const s = field();
  s.paused = true;
  expect(advanceQueue(s, 0, 90000).commands).toHaveLength(0);
  s.paused = false;
  s.position.y = 10;
  expect(advanceQueue(s, 0, 250).commands).toHaveLength(0);
  const a = advanceQueue(s, 1000, 1500, { id: 'plow', remaining: 160 });
  expect(a.commands[0]?.at).toBe(1160);
  const b = advanceQueue(a.state, 3000, 4160, { id: 'plow', remaining: 1160 });
  expect(b.commands[0]?.at).toBe(4160);
  expect(b.state.tasks[0]?.action).toBe('plant');
});
it('espera a energia necessária antes de começar', () => {
  const s = field();
  s.energy = 0;
  for (const task of s.tasks) {
    task.reserved = false;
    task.status = 'waiting';
  }
  expect(advanceQueue(s, 0, 17999).commands).toHaveLength(0);
  expect(advanceQueue(s, 0, 21000).commands.map((c) => c.at)).toEqual([
    18000, 21000,
  ]);
});
