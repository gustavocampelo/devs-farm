import { expect, test } from 'vitest';
import { BarnLife } from '../../src/domain/barnLife';
import { layout } from '../../src/domain/haven';
import { fresh } from '../../src/domain/engine';
import { entry, occupiedBy } from '../../src/domain/interior';
import { barnPets } from '../../src/domain/barnPets';
import { catalog } from '../../src/content/catalog';
import { species } from '../../src/game/animals';

const furniture = layout(fresh('solo', 0), 'barn');
const here = entry(furniture);
const all = barnPets({
  inventory: Object.fromEntries(catalog.map((item) => [item.id, 1])),
}).map(({ id }) => ({ id, kind: species(id) }));
function testRoom(count = 9) {
  let seed = 2307;
  return new BarnLife(
    furniture,
    here,
    all.slice(0, count),
    () => (seed = (seed * 16807) % 2147483647) / 2147483647,
  );
}
test('cada pet passeia, dorme e acorda sem cruzar móveis nem os passos dos outros', () => {
  const room = testRoom();
  expect(room.pets).toHaveLength(9);
  const observed = new Set<string>();
  for (let now = 0; now < 125000; now += 80) {
    if (!room.tick(now, here, '', 'pet-0', false)) continue;
    const reserved = new Set<number>();
    for (const p of room.pets) {
      observed.add(p.id + p.mood);
      for (const point of [p.spot, p.from]) {
        if (!point) continue;
        const n = point.x + point.y * 6;
        if (
          point.x < 0 ||
          point.x >= 6 ||
          point.y < 0 ||
          point.y >= 5 ||
          reserved.has(n) ||
          occupiedBy(furniture, point)
        )
          throw Error('Choque em ' + n + ' aos ' + now);
        reserved.add(n);
      }
      if (p.from)
        expect(
          Math.abs(p.spot.x - p.from.x) + Math.abs(p.spot.y - p.from.y),
        ).toBe(1);
      if (p.partner) {
        const mate = room.pets.find((q) => q.id === p.partner)!;
        expect(mate.partner).toBe(p.id);
        expect(mate.leader).not.toBe(p.leader);
        expect(
          Math.abs(p.spot.x - mate.spot.x) + Math.abs(p.spot.y - mate.spot.y),
        ).toBe(1);
      }
    }
  }
  for (const a of all)
    for (const mood of ['walk', 'sleep', 'awake'])
      expect(observed.has(a.id + mood), a.kind + ' ' + mood).toBe(true);
  expect([...observed].some((m) => m.endsWith('greet'))).toBe(true);
  expect([...observed].some((m) => m.endsWith('play'))).toBe(true);
});
test('uma dupla brinca, aceita o chamado do fazendeiro e libera o parceiro', () => {
  const room = testRoom(2);
  let now = 0;
  for (; now < 90000 && !room.pets[0]!.partner; now += 80)
    room.tick(now, here, '', '', false);
  const p = room.pets[0]!;
  expect(p.partner).toBe(room.pets[1]!.id);
  const start = p.spot;
  for (let i = 0; i < 300; i++) room.tick(now + 80 * i, here, p.id, '', false);
  expect(p.spot).toEqual(start);
  expect(p.mood).toBe('idle');
  expect(room.pets.every((p) => !p.partner)).toBe(true);
});
test('o pet dormindo desperta ao ser selecionado e não cria uma segunda instância', () => {
  const room = testRoom(1);
  const p = room.pets[0]!;
  room.tick(40000, here, '', '', false);
  expect(p.mood).toBe('sleep');
  room.tick(40200, here, p.id, '', false);
  expect(p.mood).toBe('idle');
  expect(room.pets).toEqual([p]);
});
