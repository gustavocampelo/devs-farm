import { test, expect } from 'vitest';
import { FieldPet } from '../../src/domain/fieldPet';
import { fresh, blocked } from '../../src/domain/engine';
import { catalog } from '../../src/content/catalog';
import { species } from '../../src/game/animals';
import { fieldFrame } from '../../src/game/petFieldArt';

const player = { x: 12, y: 11 };
test('todos os acompanhantes exploram, brincam e dormem sem modificar a fazenda', () => {
  for (const item of catalog.filter((x) => x.category === 'pet')) {
    const world = fresh('test', 0);
    world.objects.push({
      id: 'pond',
      x: 13,
      y: 12,
      itemId: 'lake',
      rotation: 0,
    });
    const walls = blocked(world);
    const before = JSON.stringify(world);
    const p = new FieldPet(() => 0.32);
    p.updateMap(world);
    const actions = new Set();
    const kind = species(item.id);
    for (let i = 0; i < 1250; i++) {
      p.tick(kind, player, 80, false);
      actions.add(p.activity);
      if (p.next) {
        const a = p.cell!,
          b = p.next;
        if (
          Math.abs(a.x - b.x) + Math.abs(a.y - b.y) !== 1 ||
          walls.has(b.x + ',' + b.y) ||
          b.x < 0 ||
          b.y < 0 ||
          b.x >= world.size ||
          b.y >= world.size
        )
          throw Error(kind + ' fora da trilha');
      }
      const f = fieldFrame(p, i * 80);
      if (f < 0 || f >= 96) throw Error('quadro inválido');
    }
    for (const name of ['walk', 'pond', 'butterfly', 'sleep', 'awake', 'greet'])
      expect(actions.has(name), kind + ' ' + name).toBe(true);
    p.request('ball');
    for (let i = 0; i < 75 && p.activity !== 'ball'; i++)
      p.tick(kind, player, 80, false);
    expect(p.activity).toBe('ball');
    p.tick(kind, { x: 11, y: 11 }, 80, true);
    expect(p.activity).not.toBe('ball');
    expect(JSON.stringify(world)).toBe(before);
  }
});
test('o pet abandona o trajeto bloqueado e não passeia com movimento reduzido', () => {
  const world = fresh('test', 0);
  const pet = new FieldPet(() => 0.5);
  pet.updateMap(world);
  for (let i = 0; i < 20; i++) pet.tick('dog', player, 80, false);
  const tile = pet.next!;
  expect(tile).toBeDefined();
  world.objects.push({ ...tile, id: 'tree', itemId: 'apple', rotation: 0 });
  pet.updateMap(world);
  for (let j = 0; j < 70; j++) pet.tick('dog', player, 80, false, true);
  expect(pet.activity).toBe('idle');
  expect(blocked(world).has(pet.cell!.x + ',' + pet.cell!.y)).toBe(false);
});
