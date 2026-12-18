import { expect, test } from 'vitest';
import { pens } from '../../src/content/catalog';
import {
  habitatIds,
  habitatPose,
  residentKind,
  shelter,
} from '../../src/game/habitat';

const yard = {
  id: 'home',
  itemId: 'coop',
  male: 1,
  female: 2,
  rotation: 0,
  x: 2,
  y: 3,
};
test('cada recinto tem abrigo e os machos de aves e bovinos têm formas próprias', () => {
  expect(new Set(habitatIds)).toEqual(new Set(pens));
  expect(residentKind(yard, 0)).toBe('rooster');
  expect(residentKind(yard, 1)).toBe('coop');
  for (const itemId of ['barn-production', 'cattle']) {
    expect(residentKind({ ...yard, itemId }, 0)).toBe('ox');
    expect(residentKind({ ...yard, itemId }, 1)).toBe('cattle');
  }
});
test('posições de todos os habitantes ficam no cercado mesmo com lotação máxima e durante o chamado', () => {
  for (const itemId of pens) {
    for (let tier = 0; tier <= 3; tier++) {
      const n = 5 + 5 * tier,
        o = { ...yard, itemId, tier, female: n - 1 };
      expect(shelter(o).slot).toBeGreaterThanOrEqual(0);
      for (let t = 0; t <= 16000; t += 320) {
        const coords = new Set<string>();
        for (let i = 0; i < n; i++) {
          const p = habitatPose(o, i, 23000 + t, 90000, {
            id: yard.id,
            at: 26000,
            index: 0,
            call: true,
          });
          if (
            Math.abs(p.x) + 2 * Math.abs(p.y) > 94 ||
            p.frame < 0 ||
            p.frame >= 60
          )
            throw Error('Posição ou quadro inválido em ' + itemId);
          coords.add(p.x.toFixed(1) + ',' + p.y.toFixed(1));
        }
        expect(coords.size).toBe(n);
      }
    }
  }
});
test('carinho é individual e a alimentação inclui o viveiro inteiro', () => {
  const g = { id: 'home', index: 1, at: 50, call: false };
  expect(habitatPose(yard, 0, 300, 300, g).pet).toBe(false);
  expect(habitatPose(yard, 1, 300, 300, g).pet).toBe(true);
  expect(habitatPose(yard, 1, 3000, 3000, g).pet).toBe(false);
  for (let i = 0; i < 3; i++)
    expect(
      Math.floor(habitatPose({ ...yard, fed: 400 }, i, 3600, 3600).frame / 12),
    ).toBe(2);
});
