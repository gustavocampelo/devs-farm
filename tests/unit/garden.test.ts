import { expect, test } from 'vitest';
import { catalog, trees, pens } from '../../src/content/catalog';
import { cultures } from '../../src/content/cultures';
import {
  cropPicture,
  gardenIcon,
  orchardStage,
  sheets,
  type Picture,
} from '../../src/game/garden';
import {
  footprint,
  occupied,
  hour,
  barnFront,
} from '../../src/domain/landscape';
import { fresh, apply, growth } from '../../src/domain/engine';

function valid({ sheet, slot }: Picture) {
  const [cols, rows] = sheets[sheet];
  expect(slot).toBeGreaterThanOrEqual(0);
  expect(slot).toBeLessThan(cols * rows);
}
test('cada peça de terreno tem quadro, abrigo ou fachada próprios', () => {
  const ids = catalog.filter((c) => c.category === 'decor');
  const seen = new Set<string>();
  for (const { id } of ids) {
    if (id.startsWith('decor-9-') || pens.includes(id)) continue;
    const pic = gardenIcon(id)!;
    valid(pic);
    expect(seen.has(JSON.stringify(pic))).toBe(false);
    seen.add(JSON.stringify(pic));
  }
  expect(ids.length).toBe(164);
});
test('as culturas percorrem quatro estágios até a colheita e mantêm a arte na mochila', () => {
  for (const [i, c] of cultures.entries()) {
    for (let stage = 0; stage <= 4; stage++) {
      const tile = {
        id: '1',
        cropId: c.id,
        x: 8,
        y: 10,
        state: 'planted' as const,
        plantedAt: 0,
        readyAt: c.durationMs,
        watered: false,
      };
      const current = growth(tile, (stage * c.durationMs) / 4);
      expect(current.stage).toBe(stage);
      const pic = cropPicture(c.id, current.stage);
      valid(pic);
      if (current.ready) {
        expect(pic).toEqual({ sheet: 'produce', slot: i });
        expect(gardenIcon('product:' + c.id + ':watered')).toEqual(pic);
        expect(gardenIcon('seed:' + c.id)).toEqual(pic);
      } else expect(pic.sheet).toBe('sprouts');
    }
  }
});
test('as seis frutas reaparecem depois da florada no tempo da fazenda', () => {
  for (const [i, id] of trees.entries()) {
    const state = fresh('test', 0);
    state.objects = [{ id: 'tree', itemId: id, x: 9, y: 9, rotation: 0 }];
    const next = apply(
      state,
      { type: 'manage', id: 'tree', action: 'shake' },
      1,
    );
    const due = next.objects[0]!.due;
    expect(orchardStage(undefined, 1)).toBe(2);
    expect(orchardStage(due, 1)).toBe(0);
    expect(orchardStage(due, hour * 0.75)).toBe(1);
    expect(orchardStage(due, hour + 1)).toBe(2);
    expect(gardenIcon(id)).toEqual({ sheet: 'grove', slot: i + 12 });
  }
});
test('as cinco fachadas ocupam 64 espaços e a porta acompanha o giro', () => {
  for (let i = 0; i < 5; i++) {
    const itemId = 'decor-9-' + i;
    const state = fresh('test', 0);
    state.inventory[itemId] = 1;
    for (const rotation of [0, 1]) {
      const command = {
        type: 'place' as const,
        id: 'stable',
        itemId,
        x: 9,
        y: 8,
        rotation,
      };
      expect(footprint(itemId, 0, rotation)).toEqual([8, 8]);
      const next = apply(state, command, 1);
      const busy = occupied(next, true);
      expect(busy.size).toBe(128);
      expect(busy.has('16,15')).toBe(true);
      expect(barnFront(command)[0]).toEqual(
        rotation ? { x: 17, y: 13 } : { x: 14, y: 16 },
      );
      expect(() => apply(state, { ...command, x: 12, y: 12 }, 1)).toThrow(
        /passagem/,
      );
      expect(() =>
        apply(
          next,
          { ...command, itemId: 'apple', id: 'tree', x: 16, y: 15 },
          2,
        ),
      ).toThrow(/ocupado/);
    }
  }
});
