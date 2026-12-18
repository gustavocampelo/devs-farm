import { available, energy, taskCost, growth } from './engine';
import type { State, Task } from './state';
import type { Progress } from './background';

export const work = [
  'plow',
  'plant',
  'water',
  'harvest',
  'produce',
  'collect',
] as const satisfies readonly Task['action'][];
export const dayMs = 86400000;
export function dailyQuests(now: number) {
  const day = Math.floor(now / dayMs);
  return ['plant', 'water', 'harvest'].map((key, i) => ({
    id: 'daily:' + day + ':' + key,
    name: ['Primeiros brotos', 'Gota a gota', 'Cesta cheia'][i]!,
    counter: day + ':' + key,
    target: 5,
    coins: 25,
    xp: 10,
  }));
}
export function departure(s: State, at: number, progress?: Progress) {
  return {
    at,
    progress,
    sequence: s.sequence,
    epoch: s.deviceEpoch,
    admin: s.adminRevision,
    energy: energy(s, at).value,
    xp: s.xp,
    level: s.level,
    crystals: s.crystals,
    labor: s.labor,
    counts: work.map((key) => s.counters[key] ?? 0),
  };
}
export type Departure = ReturnType<typeof departure>;
export function report(before: Departure, s: State, until: number) {
  const labor = Object.entries(s.labor ?? {})
    .map(([key, n]) => ({ key, n: n - (before.labor?.[key] ?? 0) }))
    .filter((x) => x.n > 0);
  const actions = work
    .map((key, i) => ({
      key,
      count: Math.max(0, (s.counters[key] ?? 0) - before.counts[i]!),
    }))
    .filter((a) => a.count > 0);
  const done = actions.reduce((n, a) => n + a.count, 0);
  const ready = ({ readyAt }: { readyAt?: number }) =>
    readyAt !== undefined && readyAt > before.at && readyAt <= until;
  const rotten = s.tiles.filter((t) => growth(t, until).rotten).length,
    crops = s.tiles.filter((t) => ready(t) && growth(t, until).ready).length,
    goods = s.objects.filter(ready).length;
  const duration = Math.max(0, until - before.at);
  const first = s.tasks[0];
  const waiting = first && !first.reserved && available(s, until) < first.cost;
  const current = energy(s, until).value;
  if (
    !labor.length &&
    !done &&
    !crops &&
    !goods &&
    duration < 60000 &&
    (!first || duration < 3000)
  )
    return;
  return {
    duration,
    labor,
    actions,
    done,
    spent: actions.reduce((n, a) => n + a.count * taskCost(a.key), 0),
    crops,
    rotten,
    goods,
    current,
    max: s.energyMax,
    previous: before.energy,
    xp: s.xp - before.xp,
    levels: s.level - before.level,
    crystals: s.crystals - before.crystals,
    pending: s.tasks.length,
    paused: s.paused,
    waiting,
  };
}
export type Report = NonNullable<ReturnType<typeof report>>;
