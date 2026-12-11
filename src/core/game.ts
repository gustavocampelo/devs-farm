import { crops } from '../data/crops';
import { items } from '../data/items';
import {
  ENERGY_INTERVAL_MS,
  ENERGY_MAX,
  LEVEL_REWARD,
  MAX_LEVEL,
  QUEUE_LIMIT,
} from '../data/balance';
import type { Action, Plot, Save, Task } from './types';

export const defaultAppearance = {
  body: 0,
  skin: 0,
  hair: 0,
  hairColor: 2,
  top: 0,
  bottom: 0,
  dress: 0,
  shoes: 0,
  hat: 1,
  accessory: 0,
  primary: 4,
  secondary: 5,
};
export function createSave(userId: string, now: number): Save {
  return {
    version: 1,
    userId,
    name: 'Cultivador',
    farmName: 'Meu cantinho',
    appearance: { ...defaultAppearance },
    level: 1,
    levelCap: MAX_LEVEL,
    maxLevel: MAX_LEVEL,
    xp: 0,
    coins: 150,
    crystals: 0,
    energy: ENERGY_MAX,
    energyMax: ENERGY_MAX,
    energyUpdatedAt: now,
    plots: Array.from({ length: 6 }, (_, i) => ({
      id: `plot-${i}`,
      x: 12 + (i % 3) * 2,
      y: 10 + Math.floor(i / 3) * 2,
      quality: 'common',
      state: 'virgin',
      seed: i * 173 + 29,
      cared: [],
      updatedAt: now,
    })),
    tasks: [],
    nextTask: 1,
    inventory: { 'seed:crop-0': 12 },
    position: { x: 10, y: 12 },
    petFedUntil: 0,
    tutorialDone: false,
    updatedAt: now,
    lastClock: now,
    placed: [],
    claimed: [],
    counters: {},
  };
}
export function clock(save: Save, time: number) {
  const now = Math.max(time, save.lastClock);
  save.lastClock = now;
  return now;
}
export function regenerate(save: Save, now: number) {
  now = clock(save, now);
  if (save.energy >= save.energyMax) {
    save.energyUpdatedAt = now;
    return;
  }
  const ticks = Math.floor(
    Math.max(0, now - save.energyUpdatedAt) / ENERGY_INTERVAL_MS,
  );
  save.energy = Math.min(save.energyMax, save.energy + ticks);
  save.energyUpdatedAt =
    save.energy >= save.energyMax
      ? now
      : save.energyUpdatedAt + ticks * ENERGY_INTERVAL_MS;
}
export function energyWait(save: Save, now: number) {
  return save.energy >= save.energyMax
    ? 0
    : Math.max(0, ENERGY_INTERVAL_MS - Math.max(0, now - save.energyUpdatedAt));
}
export function xpRequired(level: number) {
  return Math.floor(30 + 12 * level + 3 * level * level);
}
export function gainXp(save: Save, amount: number): number {
  const cap = Math.max(1, Math.min(save.levelCap, save.maxLevel));
  save.level = Math.min(cap, Math.max(1, save.level));
  if (save.level === cap) return 0;
  save.xp += Math.max(0, amount);
  let levels = 0;
  while (save.level < cap && save.xp >= xpRequired(save.level)) {
    save.xp -= xpRequired(save.level);
    save.level++;
    levels++;
  }
  if (save.level === cap) save.xp = 0;
  save.crystals += levels * LEVEL_REWARD;
  return levels;
}
export function random(seed: number) {
  let x = seed | 0;
  x ^= x << 13;
  x ^= x >>> 17;
  x ^= x << 5;
  return (x >>> 0) / 4294967296;
}
export function growth(plot: Plot, now: number) {
  const crop = crops.find((crop) => crop.id === plot.cropId);
  if (!crop || plot.plantedAt === undefined)
    return { ready: false, stage: 0, remaining: 0, progress: 0 };
  const duration =
    crop.stages.reduce((a, b) => a + b, 0) *
    (plot.quality === 'golden' ? 0.9 : 1);
  const elapsed = Math.max(0, now - plot.plantedAt);
  let stage = 0;
  let threshold = 0;
  for (const part of crop.stages) {
    threshold += part * (plot.quality === 'golden' ? 0.9 : 1);
    if (elapsed >= threshold) stage++;
  }
  return {
    ready: elapsed >= duration,
    stage,
    remaining: Math.max(0, duration - elapsed),
    progress: Math.min(1, elapsed / duration),
  };
}
export function careEvents(plot: Plot, now: number) {
  if (plot.state !== 'planted') return [];
  const progress = growth(plot, now).progress;
  return ['water', 'weed', 'spray'].filter(
    (kind, i) =>
      progress >= 0.2 + i * 0.2 &&
      random(plot.seed + i * 7919) < 0.8 &&
      !plot.cared.includes(kind),
  );
}
function validate(
  plot: Plot,
  action: Action,
  now: number,
  cropId?: string,
): string | undefined {
  if (action === 'plow')
    return plot.state === 'virgin'
      ? undefined
      : 'Essa terra já está preparada.';
  if (action === 'plant')
    return plot.state !== 'plowed'
      ? 'Are a terra antes de plantar.'
      : !crops.some((crop) => crop.id === cropId)
        ? 'Selecione uma semente.'
        : undefined;
  if (plot.state !== 'planted') return 'Não há planta neste lote.';
  if (action === 'harvest')
    return growth(plot, now).ready
      ? undefined
      : `Ainda não está pronta. Faltam ${Math.ceil(growth(plot, now).remaining / 60_000)} min.`;
  if (plot.cared.includes(action)) return 'Esse cuidado já foi realizado.';
}
function project(plot: Plot, task: Task, now: number) {
  if (task.action === 'plow') plot.state = 'plowed';
  if (task.action === 'plant') {
    plot.state = 'planted';
    plot.cropId = task.cropId;
    plot.plantedAt = now;
    plot.cared = [];
  }
  if (task.action === 'harvest') {
    plot.state = 'virgin';
    delete plot.cropId;
    delete plot.plantedAt;
    plot.cared = [];
  }
  if (['water', 'weed', 'spray'].includes(task.action))
    plot.cared.push(task.action);
  plot.updatedAt = now;
}
export function projectedPlot(
  save: Save,
  plotId: string,
  now: number,
): Plot | undefined {
  const original = save.plots.find((plot) => plot.id === plotId);
  if (!original) return undefined;
  const plot = structuredClone(original);
  for (const task of save.tasks.filter(
    (task) => task.plotId === plotId && !task.impacted,
  ))
    project(plot, task, now);
  return plot;
}
export function enqueue(
  save: Save,
  plotId: string,
  action: Action,
  now: number,
  cropId?: string,
): string | undefined {
  regenerate(save, now);
  now = save.lastClock;
  if (save.tasks.length >= QUEUE_LIMIT) return 'A fila está cheia.';
  const plot = projectedPlot(save, plotId, now);
  if (!plot) return 'Lote não encontrado.';
  const reason = validate(plot, action, now, cropId);
  if (reason) return reason;
  if (action === 'plant') {
    const crop = crops.find((crop) => crop.id === cropId)!;
    if (crop.minLevel > save.level)
      return `Disponível no nível ${crop.minLevel}.`;
    if ((save.inventory[`seed:${cropId}`] ?? 0) < 1)
      return 'Você precisa dessa semente.';
  }
  const reserved =
    action === 'harvest' && save.pet && save.petFedUntil > now ? 0 : 1;
  if (save.energy < reserved) return 'Sem energia. Aguarde a regeneração.';
  save.energy -= reserved;
  if (action === 'plant') save.inventory[`seed:${cropId}`]!--;
  save.tasks.push({
    id: save.nextTask++,
    plotId,
    action,
    cropId,
    reserved,
    started: false,
    impacted: false,
  });
  save.updatedAt = now;
}
function refund(save: Save, task: Task) {
  save.energy += task.reserved;
  if (task.action === 'plant')
    save.inventory[`seed:${task.cropId}`] =
      (save.inventory[`seed:${task.cropId}`] ?? 0) + 1;
}
export function cancelTasks(save: Save, id?: number) {
  save.tasks = save.tasks.filter((task) => {
    if (task.started || (id !== undefined && task.id !== id)) return true;
    refund(save, task);
    return false;
  });
}
export function impact(
  save: Save,
  now: number,
): { message: string; success: boolean; levels: number } {
  now = clock(save, now);
  const task = save.tasks[0];
  if (!task || task.impacted) return { message: '', success: false, levels: 0 };
  const plot = save.plots.find((plot) => plot.id === task.plotId);
  const error = plot
    ? validate(plot, task.action, now, task.cropId)
    : 'Lote não encontrado.';
  if (error || !plot) {
    refund(save, task);
    save.tasks.shift();
    return { message: error!, success: false, levels: 0 };
  }
  let xp = task.action === 'plow' ? 2 : 3;
  let message = '+3 XP';
  if (task.action === 'harvest') {
    const crop = crops.find((crop) => crop.id === plot.cropId)!;
    const bonus =
      plot.quality === 'golden' ? 0.2 : plot.quality === 'fertile' ? 0.1 : 0;
    const rare = random(plot.seed + 49157) < 0.03;
    const count = Math.max(
      1,
      Math.round(
        crop.yield *
          (1 + bonus - careEvents(plot, now).length * 0.1) *
          (rare ? 2 : 1),
      ),
    );
    save.inventory[`product:${crop.id}`] =
      (save.inventory[`product:${crop.id}`] ?? 0) + count;
    xp = crop.xp;
    message = `${rare ? 'Colheita rara! ' : ''}+${count} ${crop.name} · +${xp} XP`;
  }
  if (task.action === 'plant')
    plot.seed = (plot.seed * 1664525 + 1013904223) | 0;
  project(plot, task, now);
  task.impacted = true;
  save.counters[task.action] = (save.counters[task.action] ?? 0) + 1;
  const levels = gainXp(save, xp);
  save.updatedAt = now;
  return { message, success: true, levels };
}
export function finishTask(save: Save) {
  if (save.tasks[0]?.impacted) save.tasks.shift();
}
export function buy(
  save: Save,
  id: string,
  currency: 'coins' | 'crystals',
  quantity = 1,
): string | undefined {
  if (!Number.isSafeInteger(quantity) || quantity < 1 || quantity > 999)
    return 'Quantidade inválida.';
  const crop = id.startsWith('seed:')
    ? crops.find((crop) => `seed:${crop.id}` === id)
    : undefined;
  const item = items.find((item) => item.id === id);
  if (!crop && !item) return 'Item não encontrado.';
  const expected = crop ? 'coins' : item!.currency;
  if (currency !== expected) return 'Moeda incorreta para este item.';
  if ((crop?.minLevel ?? item!.minLevel) > save.level)
    return 'Seu nível ainda não desbloqueou este item.';
  const total = (crop?.seedCost ?? item!.price) * quantity;
  if (save[currency] < total) return 'Saldo insuficiente.';
  save[currency] -= total;
  save.inventory[id] = (save.inventory[id] ?? 0) + quantity;
}
export function dailyPrice(cropId: string, now: number) {
  const crop = crops.find((crop) => crop.id === cropId);
  return crop
    ? Math.max(
        1,
        Math.round(
          crop.sellPrice *
            (0.9 +
              random(
                Math.floor(now / 86400000) + Number(cropId.split('-')[1]) * 107,
              ) *
                0.2),
        ),
      )
    : 0;
}
export function sell(
  save: Save,
  cropId: string,
  quantity: number,
  now: number,
): number {
  const key = `product:${cropId}`;
  if (
    !Number.isSafeInteger(quantity) ||
    quantity < 1 ||
    quantity > (save.inventory[key] ?? 0)
  )
    return 0;
  const total = dailyPrice(cropId, now) * quantity;
  if (!total) return 0;
  save.inventory[key]! -= quantity;
  save.coins += total;
  save.counters.sold = (save.counters.sold ?? 0) + quantity;
  return total;
}
