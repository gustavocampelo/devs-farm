import { test, expect } from 'vitest';
import { apply, fresh, blocked } from '../../src/domain/engine';
import { fishTier, hour, footprint } from '../../src/domain/landscape';
import { findPath } from '../../src/core/pathfinding';
import type { Payload } from '../../src/domain/state';
const start = () => fresh('vale', hour);
const place = (itemId: string, x: number, y: number): Payload => ({
  type: 'place',
  itemId,
  x,
  y,
  id: itemId,
  rotation: 0,
});
const act = (
  id: string,
  action: Extract<Payload, { type: 'manage' }>['action'],
): Payload => ({ type: 'manage', id, action });
test('casa ocupa 64 posições e não há canteiros iniciais', () => {
  const s = start();
  expect(blocked(s).size).toBe(64);
  expect(s.tiles).toHaveLength(0);
  expect(() => apply(s, place('lake', 7, 7), hour)).toThrow();
  const grown = apply(
    { ...s, coins: 900, level: 5 },
    act('home', 'house'),
    hour,
  );
  expect(blocked(grown).size).toBe(81);
});
test('trajeto ortogonal respeita 2 × 2, permite terra e caminho', () => {
  let s = apply(start(), place('apple', 11, 10), hour);
  s = apply(s, place('trail', 9, 10), hour);
  s = apply(s, { ...act('p', 'dig'), x: 10, y: 10 } as Payload, hour);
  const walls = blocked(s);
  expect(walls.size).toBe(68);
  const path = findPath(s.position, { x: 15, y: 10 }, 20, 20, walls);
  expect(path.length).toBeGreaterThan(9);
  for (const [i, p] of path.entries()) {
    expect(walls.has(p.x + ',' + p.y)).toBe(false);
    if (i)
      expect(
        Math.abs(p.x - path[i - 1]!.x) + Math.abs(p.y - path[i - 1]!.y),
      ).toBe(1);
  }
  expect(() => apply(s, place('pen', 12, 11), hour)).toThrow();
});
test('limites das seis raridades e cultivo com chuva', () => {
  expect([6999, 7000, 9000, 9650, 9900, 9990].map(fishTier)).toEqual([
    0, 1, 2, 3, 4, 5,
  ]);
  let s = apply(start(), place('lake', 10, 10), hour);
  s = apply(s, act('lake', 'breed'), hour);
  s = apply(s, act('sky', 'rain'), hour);
  expect(s.objects[0]?.due).toBe(hour + 480000);
  expect(() => apply(s, act('sky', 'rain'), hour + 1)).toThrow();
  s = apply(s, act('lake', 'fish'), hour + 480000);
  expect(s.objects[0]?.stock).toBe(14);
});
test('casal gera filhote, viveiro limita lotação, upgrades persistem, inanição permite reposição', () => {
  let s = apply({ ...start(), coins: 10000 }, place('pen', 10, 10), hour);
  s = apply(s, act('pen', 'male'), hour);
  s = apply(s, act('pen', 'female'), hour);
  s = apply(s, act('pen', 'care'), 7 * hour);
  expect(s.objects[0]?.female).toBe(2);
  for (let i = 0; i < 2; i++) s = apply(s, act('pen', 'female'), 7 * hour);
  expect(() => apply(s, act('pen', 'male'), 7 * hour)).toThrow();
  for (let i = 0; i < 3; i++) s = apply(s, act('pen', 'upgrade'), 7 * hour);
  expect(footprint('pen', s.objects[0]?.tier)).toEqual([6, 6]);
  expect(() => apply(s, act('pen', 'upgrade'), 7 * hour)).toThrow();
  s = apply(s, act('pen', 'care'), 73 * hour);
  expect(s.objects[0]?.male).toBe(0);
  s = apply(s, { type: 'store', id: 'pen' }, 73 * hour);
  s = apply(s, place('pen', 10, 10), 73 * hour);
  expect(s.objects[0]?.tier).toBe(3);
  s = apply(s, act('pen', 'male'), 73 * hour);
  expect(s.objects[0]?.male).toBe(1);
});
test('expansões não criam milhões de células em memória', () => {
  let s = start();
  for (const level of [30, 60, 90]) {
    expect(() =>
      apply({ ...s, level: level - 1 }, { type: 'expand' }, hour),
    ).toThrow();
    s = apply({ ...s, level }, { type: 'expand' }, hour);
    expect(s.size).toBe([50, 80, 120][level / 30 - 1]);
  }
  expect(s.tiles.length).toBe(0);
  expect(() => apply(s, { type: 'expand' }, hour)).toThrow();
});
