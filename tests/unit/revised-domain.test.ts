import { describe, it, expect } from 'vitest';
import { energyAt, reserveEnergy, settleEnergy } from '../../src/domain/energy';
import { adminLevel, naturalProgress } from '../../src/domain/progression';
import { cultures } from '../../src/content/cultures';
import { levels } from '../../src/content/levels';
import {
  gridToWorld,
  worldToGrid,
  paintSegment,
} from '../../src/game/rendering/isometric';
describe('Especificação vigente', () => {
  it('regenera cem pontos em trinta minutos sem duplicar frações', () => {
    const base = { value: 0, maximum: 100, reserved: 0, updatedAt: 0 };
    const partial = energyAt(base, 19_000);
    expect(partial.value).toBe(1);
    expect(partial.updatedAt).toBe(18_000);
    expect(energyAt(partial, 20_000).value).toBe(1);
    expect(energyAt(base, 1_800_000).value).toBe(100);
  });
  it('reserva sem consumir, cancela sem criar energia e consome uma vez', () => {
    const base = { value: 100, maximum: 100, reserved: 0, updatedAt: 0 };
    const reserved = reserveEnergy(base, 1, 100);
    expect(reserved.value).toBe(100);
    expect(reserved.reserved).toBe(1);
    expect(settleEnergy(reserved, 1, 100, true).value).toBe(100);
    const done = settleEnergy(reserved, 1, 100);
    expect(done.value).toBe(99);
    expect(() => settleEnergy(done, 1, 100)).toThrow();
  });
  it('não reserva recursos inexistentes', () => {
    expect(() =>
      reserveEnergy(
        { value: 1, maximum: 100, reserved: 1, updatedAt: 0 },
        1,
        0,
      ),
    ).toThrow('Aguardando');
  });
  it('materializa 100 níveis monotônicos e credita 495 cristais', () => {
    expect(levels).toHaveLength(100);
    expect(levels.every((l, i) => i === 0 || l.xp > levels[i - 1]!.xp)).toBe(
      true,
    );
    const max = naturalProgress(
      { level: 1, xp: 0, crystals: 0, rewarded: [] },
      10_000_000,
    );
    expect(max.level).toBe(100);
    expect(max.crystals).toBe(495);
    expect(naturalProgress(max, 100).crystals).toBe(495);
  });
  it('edições administrativas não concedem prêmios retroativos', () => {
    const raised = adminLevel(
      { level: 1, xp: 0, crystals: 0, rewarded: [] },
      30,
    );
    expect(raised.crystals).toBe(0);
    const lowered = adminLevel(raised, 1);
    expect(naturalProgress(lowered, levels[29]!.xp).crystals).toBe(0);
  });
  it('usa as 24 culturas e valores explícitos', () => {
    expect(cultures).toHaveLength(24);
    expect(cultures[0]).toMatchObject({
      name: 'Rabanete',
      seedCost: 5,
      salePrice: 9,
      durationMs: 300_000,
    });
    expect(cultures[23]).toMatchObject({
      level: 100,
      xp: 0,
      durationMs: 86_400_000,
    });
  });
  it('converte a projeção 2:1 e cobre arraste rápido', () => {
    for (let x = 0; x < 40; x++)
      for (let y = 0; y < 40; y++) {
        const w = gridToWorld(x, y);
        expect(worldToGrid(w.x, w.y)).toEqual({ x, y });
      }
    expect(paintSegment({ x: 0, y: 0 }, { x: 12, y: 0 })).toHaveLength(13);
  });
});
