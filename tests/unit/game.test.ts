import { describe, expect, it } from 'vitest';
import {
  buy,
  cancelTasks,
  createSave,
  enqueue,
  finishTask,
  gainXp,
  growth,
  impact,
  regenerate,
} from '../../src/core/game';
import { findPath, serpentine, smoothPath } from '../../src/core/pathfinding';
import { coinItems, premiumItems } from '../../src/data/items';

describe('Energia', () => {
  it('preserva resto e enche em trinta minutos', () => {
    const s = createSave('a', 0);
    s.energy = 0;
    regenerate(s, 95_000);
    expect(s.energy).toBe(1);
    expect(s.energyUpdatedAt).toBe(90_000);
    regenerate(s, 1_800_000);
    expect(s.energy).toBe(20);
  });
  it('não retrocede relógio nem destrói bônus', () => {
    const s = createSave('a', 100_000);
    s.energy = 25;
    regenerate(s, 0);
    expect(s.energy).toBe(25);
    expect(s.energyUpdatedAt).toBe(100_000);
  });
});
describe('Fila persistente', () => {
  it('projeta arar, plantar e regar; reserva energia e sementes', () => {
    const s = createSave('a', 0);
    expect(enqueue(s, 'plot-0', 'plow', 0)).toBeUndefined();
    expect(enqueue(s, 'plot-0', 'plant', 0, 'crop-0')).toBeUndefined();
    expect(enqueue(s, 'plot-0', 'water', 0)).toBeUndefined();
    expect(s.energy).toBe(17);
    expect(s.inventory['seed:crop-0']).toBe(11);
    expect(s.tasks.map((t) => t.action)).toEqual(['plow', 'plant', 'water']);
    expect(enqueue(s, 'plot-0', 'harvest', 0)).toContain('Ainda não');
  });
  it('cancela pendentes e preserva a tarefa atual', () => {
    const s = createSave('a', 0);
    enqueue(s, 'plot-0', 'plow', 0);
    enqueue(s, 'plot-0', 'plant', 0, 'crop-0');
    s.tasks[0]!.started = true;
    cancelTasks(s);
    expect(s.tasks).toHaveLength(1);
    expect(s.energy).toBe(19);
    expect(s.inventory['seed:crop-0']).toBe(12);
  });
  it('revalida dependência cancelada e devolve reserva', () => {
    const s = createSave('a', 0);
    enqueue(s, 'plot-0', 'plow', 0);
    enqueue(s, 'plot-0', 'plant', 0, 'crop-0');
    cancelTasks(s, s.tasks[0]!.id);
    expect(impact(s, 0).success).toBe(false);
    expect(s.energy).toBe(20);
    expect(s.inventory['seed:crop-0']).toBe(12);
  });
  it('retoma sem cobrar novamente e aplica impacto só uma vez', () => {
    const s = createSave('a', 0);
    enqueue(s, 'plot-0', 'plow', 0);
    const restored = JSON.parse(JSON.stringify(s)) as typeof s;
    impact(restored, 1500);
    const xp = restored.xp;
    impact(restored, 2000);
    expect(restored.xp).toBe(xp);
    expect(restored.energy).toBe(19);
    finishTask(restored);
    expect(restored.tasks).toHaveLength(0);
  });
  it('só enfileira energia disponível', () => {
    const s = createSave('a', 0);
    s.energy = 1;
    enqueue(s, 'plot-0', 'plow', 0);
    expect(enqueue(s, 'plot-1', 'plow', 0)).toContain('Sem energia');
    expect(s.tasks).toHaveLength(1);
  });
  it('colhe apenas depois do tempo real', () => {
    const s = createSave('a', 0);
    const p = s.plots[0]!;
    p.state = 'planted';
    p.cropId = 'crop-0';
    p.plantedAt = 0;
    expect(growth(p, 299_999).ready).toBe(false);
    expect(enqueue(s, p.id, 'harvest', 299_999)).toContain('Ainda não');
    expect(enqueue(s, p.id, 'harvest', 300_000)).toBeUndefined();
    expect(impact(s, 303_000).success).toBe(true);
    expect(s.inventory['product:crop-0']).toBeGreaterThan(0);
  });
});
describe('Progressão e economia', () => {
  it('concede exatamente 495 cristais até o nível 100', () => {
    const s = createSave('a', 0);
    expect(gainXp(s, 1e9)).toBe(99);
    expect(s.level).toBe(100);
    expect(s.crystals).toBe(495);
    gainXp(s, 1e9);
    expect(s.crystals).toBe(495);
  });
  it('respeita ambos os tetos e não premia alterações administrativas', () => {
    const s = createSave('a', 0);
    s.level = 50;
    s.levelCap = 60;
    s.maxLevel = 55;
    gainXp(s, 1e9);
    expect(s.level).toBe(55);
    expect(s.crystals).toBe(25);
    s.maxLevel = 40;
    gainXp(s, 1e9);
    expect(s.level).toBe(40);
    expect(s.crystals).toBe(25);
  });
  it('catálogo respeita escassez premium e preço da cama', () => {
    expect(coinItems.length).toBeGreaterThanOrEqual(130);
    expect(premiumItems.length).toBeLessThanOrEqual(40);
    expect(premiumItems.length / coinItems.length).toBeLessThanOrEqual(0.35);
    const s = createSave('a', 0);
    s.coins = 9999;
    s.crystals = 30;
    expect(buy(s, 'special-bed', 'coins')).toContain('Moeda incorreta');
    expect(buy(s, 'special-bed', 'crystals')).toBeUndefined();
    expect(s.crystals).toBe(0);
  });
});
describe('Movimento', () => {
  it('desvia obstáculos e rejeita destino inacessível', () => {
    const path = findPath(
      { x: 0, y: 0 },
      { x: 2, y: 0 },
      3,
      3,
      new Set(['1,0']),
    );
    expect(path).toHaveLength(5);
    expect(path).not.toContainEqual({ x: 1, y: 0 });
    expect(
      findPath({ x: 0, y: 0 }, { x: 2, y: 0 }, 3, 3, new Set(['1,0', '0,1'])),
    ).toEqual([]);
    expect(
      smoothPath([
        { x: 0, y: 0 },
        { x: 1, y: 0 },
        { x: 2, y: 0 },
      ]),
    ).toHaveLength(2);
  });
  it('ordena seleções por linhas alternadas', () => {
    expect(
      serpentine([
        { x: 0, y: 1 },
        { x: 1, y: 0 },
        { x: 1, y: 1 },
        { x: 0, y: 0 },
      ]),
    ).toEqual([
      { x: 0, y: 0 },
      { x: 1, y: 0 },
      { x: 1, y: 1 },
      { x: 0, y: 1 },
    ]);
  });
});
