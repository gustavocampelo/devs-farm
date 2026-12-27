import { inside, recipes } from './haven';
import { barnFront, manage, footprint, occupied, starter } from './landscape';
import { cultures } from '../content/cultures';
import { catalog, expansions, productions, quests } from '../content/catalog';
import { levels } from '../content/levels';
import { defaultAppearance } from '../core/game';
import { findPath } from '../core/pathfinding';
import {
  payloadSchema,
  type Payload,
  type State,
  type Task,
  type Tile,
} from './state';

const must = (valid: unknown, message: string) => {
  if (!valid) throw new Error(message);
};
export function fresh(userId: string, now: number): State {
  return {
    version: 2,
    contentVersion: 2,
    userId,
    name: 'Cultivador',
    farmName: 'Meu cantinho',
    appearance: { ...defaultAppearance },
    level: 1,
    xp: 0,
    coins: 250,
    crystals: 0,
    rewarded: [],
    energy: 100,
    energyMax: 100,
    energyUpdatedAt: now,
    lastClock: now,
    tasks: [],
    inventory: { 'seed:radish': 12, ...starter },
    tiles: [],
    house: 0,
    rain: 0,
    weather: 0,
    fish: {},
    luck: 17,
    position: { x: 7, y: 10 },
    pet: '',
    petName: '',
    objects: [],
    stored: [],
    claimed: [],
    counters: {},
    daily: {},
    expansion: 0,
    size: 20,
    paused: false,
    tutorial: 0,
    revision: 0,
    adminRevision: 0,
    deviceEpoch: 0,
    sequence: 0,
  };
}
export function energy(s: State, now: number) {
  const t = Math.max(s.energyUpdatedAt, now);
  if (s.energy >= s.energyMax) return { value: s.energyMax, updatedAt: t };
  const n = Math.floor((t - s.energyUpdatedAt) / 18000);
  const value = Math.min(s.energyMax, s.energy + n);
  return {
    value,
    updatedAt: value === s.energyMax ? t : s.energyUpdatedAt + n * 18000,
  };
}
export const reserved = (s: State) =>
  s.tasks.reduce((n, t) => n + (t.reserved ? t.cost : 0), 0);
export const available = (s: State, now: number) =>
  Math.max(0, energy(s, now).value - reserved(s));
export const rotWindow = 96 * 3600000;
export function growth(tile: Tile, now: number) {
  const rotten =
    tile.state === 'planted' &&
    tile.tended === undefined &&
    now > (tile.readyAt ?? Infinity) + rotWindow + (tile.delay ?? 0);
  return {
    rotten,
    ready:
      !rotten && tile.state === 'planted' && now >= (tile.readyAt ?? Infinity),
    remaining: Math.max(0, (tile.readyAt ?? now) - now),
    stage:
      tile.state !== 'planted'
        ? 0
        : Math.min(
            4,
            Math.floor(
              (Math.max(0, now - tile.plantedAt!) /
                Math.max(1, tile.readyAt! - tile.plantedAt!)) *
                4,
            ),
          ),
  };
}
export function trails(s: State) {
  return new Set(
    s.objects
      .filter((o) => !catalog.find((i) => i.id === o.itemId)?.solid)
      .map((o) => o.x + ',' + o.y),
  );
}
export function blocked(s: State) {
  return occupied(s, true);
}
export function targetPoint(s: State, t: Task) {
  return (
    s.tiles.find((p) => p.id === t.target) ??
    s.objects.find((p) => p.id === t.target)
  );
}
export function interactionPath(s: State, t: Task, position = s.position) {
  const p = targetPoint(s, t);
  if (!p) return [];
  const obstacles = blocked(s);
  return (
    [
      [p.x - 1, p.y],
      [p.x, p.y + 1],
      [p.x + 1, p.y],
      [p.x, p.y - 1],
    ]
      .map(([x, y]) =>
        findPath(
          position,
          { x: x!, y: y! },
          s.size,
          s.size,
          obstacles,
          trails(s),
        ),
      )
      .filter((p) => p.length)
      .sort((a, b) => a.length - b.length)[0] ?? []
  );
}
export function orphanWater(s: State, task: Task, now: number) {
  return (
    task.action === 'water' &&
    (!s.tiles.some((t) => t.id === task.target && t.state === 'planted') ||
      (task.status === 'executing' &&
        (task.startedAt === undefined || task.startedAt > now + 5000)))
  );
}
function project(s: State, id: string, now: number) {
  const original = s.tiles.find((t) => t.id === id);
  if (!original) return undefined;
  const p = { ...original };
  for (const t of s.tasks.filter((t) => t.target === id)) {
    if (t.action === 'plow') p.state = 'plowed';
    if (t.action === 'plant') {
      p.state = 'planted';
      p.cropId = t.cropId;
      p.plantedAt = now;
      p.readyAt =
        now + (cultures.find((c) => c.id === t.cropId)?.durationMs ?? 0);
      p.watered = false;
    }
    if (t.action === 'water') p.watered = true;
    if (t.action === 'harvest') {
      p.state = 'virgin';
      p.cropId = undefined;
    }
  }
  return p;
}
function valid(s: State, task: Task, now: number, projected = false) {
  const p = projected
    ? project(s, task.target, now)
    : s.tiles.find((t) => t.id === task.target);
  if (task.action === 'produce' || task.action === 'collect') {
    const o = s.objects.find((o) => o.id === task.target),
      item = catalog.find((i) => i.id === o?.itemId);
    if (projected)
      must(
        !s.tasks.some((q) => q.target === task.target),
        'Já existe uma tarefa para esta construção.',
      );
    must(o && item?.category === 'production', 'Produção não encontrada.');
    if (task.action === 'produce') {
      if (o!.itemId === 'cattle')
        must(o!.female, 'Adicione uma vaca para produzir leite.');
      if (o!.itemId !== 'apiary')
        must(
          (o!.male || o!.female) && now < (o!.fed ?? 0) + 259200000,
          'Adicione animais vivos ao viveiro.',
        );
      must(!o!.readyAt, 'Produção já iniciada.');
      must(
        (s.inventory.feed ?? 0) >
          s.tasks.filter(
            (t) => t.id !== task.id && t.action === 'produce' && t.reserved,
          ).length,
        'Compre ração.',
      );
    } else
      must(o!.readyAt && now >= o!.readyAt, 'Produção ainda não está pronta.');
    return;
  }
  must(p, 'Canteiro não encontrado.');
  if (task.action === 'plow')
    must(p!.state === 'virgin', 'Terra já preparada.');
  if (task.action === 'plant') {
    const c = cultures.find((c) => c.id === task.cropId);
    must(p!.state === 'plowed', 'Are antes de plantar.');
    must(c && c.level <= s.level, 'Cultura ainda não desbloqueada.');
    must(
      (s.inventory[`seed:${task.cropId}`] ?? 0) >
        s.tasks.filter(
          (t) =>
            t.id !== task.id &&
            t.action === 'plant' &&
            t.cropId === task.cropId &&
            t.reserved,
        ).length,
      'Sementes insuficientes.',
    );
  }
  if (task.action === 'water')
    must(
      p!.state === 'planted' && !p!.watered && !growth(p!, now).rotten,
      'Esse canteiro não precisa de água.',
    );
  if (task.action === 'harvest')
    must(
      growth(p!, now).ready,
      growth(p!, now).rotten
        ? 'Planta apodrecida. Use um remédio.'
        : 'Ainda não está pronta. Aguarde o crescimento.',
    );
}
function add(s: State, id: string, q: number) {
  s.inventory[id] = (s.inventory[id] ?? 0) + q;
  must(s.inventory[id]! >= 0, 'Estoque insuficiente.');
}
function xp(s: State, amount: number) {
  if (s.level === 100) return;
  s.xp = Math.min(levels[99]!.xp, s.xp + amount);
  const level = levels.findLast((l) => l.xp <= s.xp)!.level;
  for (let l = s.level + 1; l <= level; l++)
    if (!s.rewarded.includes(l)) {
      s.crystals += 5;
      s.rewarded.push(l);
    }
  s.level = level;
}
function count(s: State, key: string, now: number, n = 1) {
  s.counters[key] = (s.counters[key] ?? 0) + n;
  const k = `${Math.floor(now / 86400000)}:${key}`;
  s.daily[k] = (s.daily[k] ?? 0) + n;
}
export const taskCost = (action: Task['action']) =>
  ['produce', 'collect'].includes(action) ? 2 : 1;
export function apply(previous: State, input: Payload, now: number): State {
  const p = payloadSchema.parse(input),
    s = structuredClone(previous);
  must(
    Number.isSafeInteger(now) && now >= s.lastClock,
    'Referência de tempo inválida.',
  );
  if (p.type === 'staff') throw Error('A equipe requer acesso ao servidor.');
  const en = energy(s, now);
  s.energy = en.value;
  s.energyUpdatedAt = en.updatedAt;
  s.lastClock = now;
  if (p.type === 'unstick') {
    // Local preview. Connected players use the server-confirmed command.
    const z = 8 + s.house,
      walls = blocked(s);
    const free = (x: number, y: number) =>
      x >= 0 && y >= 0 && x < s.size && y < s.size && !walls.has(x + ',' + y);
    let best = Infinity;
    for (let y = s.size - 1; y >= 0; y--)
      for (let x = 0; x < s.size; x++) {
        const distance = Math.abs(x - z + 1) + Math.abs(y - z);
        if (
          distance < best &&
          free(x, y) &&
          (free(x - 1, y) || free(x + 1, y) || free(x, y - 1) || free(x, y + 1))
        ) {
          s.position = { x, y };
          best = distance;
        }
      }
    must(Number.isFinite(best), 'Não há espaço livre para reaparecer.');
    s.tasks = [];
    s.paused = false;
    for (const worker of Object.values(s.crew ?? {})) {
      delete worker.point;
      worker.status = worker.active ? 'Passeando' : 'De folga';
    }
    s.ownRespawn = s.respawnRevision = s.revision + 1;
    s.shared = (s.shared ?? 0) + 1;
  }
  if (p.type === 'heal') {
    const t = s.tiles.find((t) => t.id === p.id);
    if (!t || !growth(t, now).rotten || p.readyAt !== t.readyAt)
      throw Error('O canteiro mudou ou já está saudável.');
    add(s, 'medicine', -1);
    t.readyAt = now;
    delete t.delay;
    if (s.crew?.grow?.active && t.accessible) t.tended = now;
  }
  if (p.type === 'eat') {
    const meal = recipes.find((x) => x.crop === p.id);
    if (!meal || s.energy >= s.energyMax)
      throw Error('Consuma quando precisar de energia.');
    add(s, 'meal:' + p.id, -1);
    s.energy = Math.min(s.energyMax, s.energy + meal.energy);
  }
  const current = s.tasks[0];
  if (
    (p.type === 'begin' || p.type === 'complete' || p.type === 'cancel') &&
    current?.id === p.id &&
    (orphanWater(s, current, now) ||
      (p.type !== 'cancel' &&
        ['harvest', 'water'].includes(current.action) &&
        s.tiles.some(
          (t) =>
            t.id === current.target &&
            (growth(t, now).rotten ||
              (current.action === 'water' && t.watered)),
        )))
  ) {
    s.tasks = s.tasks.filter(
      (t) => t.id !== p.id && !t.dependencies.includes(p.id),
    );
    s.sequence++;
    s.revision++;
    return s;
  }
  if (p.type === 'enqueue') {
    must(s.tasks.length < 2000, 'Limite técnico de 2000 tarefas atingido.');
    must(!s.tasks.some((t) => t.id === p.id), 'Tarefa já agendada.');
    const t: Task = {
      id: p.id,
      sequence: s.sequence + 1,
      action: p.action,
      target: p.target,
      cropId: p.cropId,
      cost: taskCost(p.action),
      status: 'pending',
      reserved: false,
      dependencies: s.tasks
        .filter((t) => t.target === p.target)
        .map((t) => t.id),
      queuedAt: now,
    };
    valid(s, t, now, true);
    must(interactionPath(s, t).length, 'Não há caminho até o alvo.');
    t.reserved = available(s, now) >= t.cost;
    t.status = t.reserved ? 'pending' : 'waiting';
    s.tasks.push(t);
  }
  if (p.type === 'cancel') {
    const t = s.tasks.find((t) => t.id === p.id);
    must(t && t.status !== 'executing', 'A tarefa atual termina normalmente.');
    s.tasks = s.tasks.filter(
      (t) => t.id !== p.id && !t.dependencies.includes(p.id),
    );
  }
  if (p.type === 'pause') s.paused = p.paused;
  if (p.type === 'begin') {
    const t = s.tasks[0];
    must(
      t && t.id === p.id && !s.paused,
      'Fila pausada ou tarefa fora de ordem.',
    );
    valid(s, t!, now);
    if (!t!.reserved) {
      must(available(s, now) >= t!.cost, 'Aguardando energia.');
      t!.reserved = true;
    }
    const target = targetPoint(s, t!);
    must(
      target &&
        Math.abs(target.x - p.position.x) +
          Math.abs(target.y - p.position.y) ===
          1 &&
        !blocked(s).has(`${p.position.x},${p.position.y}`),
      'Posição de interação inválida.',
    );
    t!.startedAt = now;
    t!.status = 'executing';
    s.position = p.position;
  }
  if (p.type === 'complete') {
    const t = s.tasks[0];
    must(
      t &&
        t.id === p.id &&
        t.status === 'executing' &&
        now - (t.startedAt ?? now) >= 3000,
      'A ação precisa terminar antes de receber o resultado.',
    );
    valid(s, t!, now);
    must(s.energy >= t!.cost, 'Energia insuficiente após reconciliação.');
    s.energy -= t!.cost;
    const tile = s.tiles.find((tile) => tile.id === t!.target);
    if (t!.action === 'plow') tile!.state = 'plowed';
    if (t!.action === 'plant') {
      const crop = cultures.find((c) => c.id === t!.cropId)!;
      add(s, `seed:${crop.id}`, -1);
      Object.assign(tile!, {
        state: 'planted',
        cropId: crop.id,
        plantedAt: now,
        readyAt: now + crop.durationMs,
        watered: false,
      });
    }
    if (t!.action === 'water') tile!.watered = true;
    if (t!.action === 'harvest') {
      const crop = cultures.find((c) => c.id === tile!.cropId)!;
      add(s, `product:${crop.id}${tile!.watered ? ':watered' : ''}`, 1);
      xp(s, crop.xp);
      Object.assign(tile!, { state: 'virgin', watered: false });
      delete tile!.cropId;
      delete tile!.plantedAt;
      delete tile!.readyAt;
      delete tile!.delay;
      delete tile!.tended;
    }
    if (['produce', 'collect'].includes(t!.action)) {
      const o = s.objects.find((o) => o.id === t!.target)!,
        item = catalog.find((i) => i.id === o.itemId)!;
      if (t!.action === 'produce') {
        add(s, 'feed', -1);
        o.readyAt = now + item.duration!;
      } else {
        add(s, `product:${item.output}`, 1);
        xp(s, productions[item.output!]!.xp);
        delete o.readyAt;
      }
    }
    count(s, t!.action, now);
    s.tasks.shift();
  }
  if (p.type === 'buy') {
    const item = catalog.find((i) => i.id === p.id);
    must(item && item.level <= s.level, 'Item não disponível neste nível.');
    must(
      !item!.unique || ((s.inventory[p.id] ?? 0) === 0 && p.quantity === 1),
      'Você já possui esse item.',
    );
    must(s[item!.currency] >= item!.price * p.quantity, 'Saldo insuficiente.');
    s[item!.currency] -= item!.price * p.quantity;
    add(s, p.id, p.quantity);
  }
  if (p.type === 'sell') {
    must(p.id.startsWith('product:'), 'Somente produtos podem ser vendidos.');
    const [, id, quality] = p.id.split(':');
    const c = cultures.find((c) => c.id === id);
    const value = c
      ? Math.floor(c.salePrice * (quality === 'watered' ? 1.1 : 1))
      : productions[id!]?.price;
    must(value, 'Produto desconhecido.');
    add(s, p.id, -p.quantity);
    s.coins += value! * p.quantity;
    count(s, 'sell', now, p.quantity);
  }
  if (p.type === 'avatar') {
    for (const [layer, index] of Object.entries(p.appearance))
      if (
        [
          'hair',
          'top',
          'bottom',
          'dress',
          'shoes',
          'hat',
          'accessory',
        ].includes(layer) &&
        index >= 2
      )
        must(
          (s.inventory[`cosmetic:${layer}-${index}`] ?? 0) > 0,
          'Compre a peça antes de equipar.',
        );
    s.appearance = p.appearance;
    s.name = p.name;
    s.farmName = p.farmName;
  }
  if (p.type === 'pet') {
    must(
      p.id === '' ||
        (catalog.some((i) => i.id === p.id && i.category === 'pet') &&
          (s.inventory[p.id] ?? 0) > 0),
      'Pet não adquirido.',
    );
    s.riding = false;
    s.pet = p.id;
    s.petName = p.name;
  }
  if (
    p.type === 'furnish' ||
    p.type === 'ride' ||
    p.type === 'cook' ||
    p.type === 'rest'
  )
    inside(s, p, now);
  if (p.type === 'manage') manage(s, p, now);
  if (p.type === 'place') {
    const item = catalog.find((i) => i.id === p.itemId);
    must(
      item && ['decor', 'production'].includes(item.category),
      'Objeto inválido.',
    );
    must(!s.tiles.some((t) => t.id === p.id), 'Identificador ocupado.');
    const old = s.objects.find((o) => o.id === p.id);
    must(!old || old.itemId === p.itemId, 'Objeto não corresponde.');
    must(!old?.readyAt, 'Aguarde e colete a produção antes de mover.');
    s.objects = s.objects.filter((o) => o.id !== p.id);
    const saved = old ?? s.stored.find((o) => o.itemId === p.itemId);
    if (saved && !old) s.stored.splice(s.stored.indexOf(saved), 1);
    const [w, h] = footprint(p.itemId, saved?.tier, p.rotation);
    must(p.x + w <= s.size && p.y + h <= s.size, 'Objeto fora da fazenda.');
    const busy = occupied(s, false);
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++)
        must(
          !busy.has(`${p.x + x},${p.y + y}`) &&
            !s.tiles.some((t) => t.x === p.x + x && t.y === p.y + y) &&
            !(s.position.x === p.x + x && s.position.y === p.y + y),
          'Espaço ocupado.',
        );
    s.objects.push({
      ...saved,
      id: p.id,
      itemId: p.itemId,
      x: p.x,
      y: p.y,
      rotation: p.rotation,
    });
    must(
      findPath(s.position, { x: 7, y: 8 + s.house }, s.size, s.size, blocked(s))
        .length,
      'Não bloqueie a saída da casa.',
    );
    if (p.itemId.startsWith('decor-9-')) {
      const walls = blocked(s);
      must(
        barnFront(p).some(
          (front) => findPath(s.position, front, s.size, s.size, walls).length,
        ),
        'Deixe uma passagem livre na frente do celeiro.',
      );
    }
    if (!old) add(s, p.itemId, -1);
  }
  if (p.type === 'store') {
    const o = s.objects.find((o) => o.id === p.id);
    must(
      o && !o.readyAt && !o.male && !o.female,
      'Colete a produção antes de guardar.',
    );
    s.objects = s.objects.filter((o) => o.id !== p.id);
    s.stored.push(o!);
    add(s, o!.itemId, 1);
  }
  if (p.type === 'expand') {
    const e = expansions[s.expansion];
    must(
      e && s.level >= e.level && s.coins >= e.price,
      'Expansão ainda indisponível.',
    );
    s.coins -= e!.price;
    s.expansion++;
    s.size = e!.size;
  }
  if (p.type === 'claim') {
    must(!s.claimed.includes(p.id), 'Recompensa já recebida.');
    const q = quests.find((q) => q.id === p.id);
    if (q) {
      must(
        (s.counters[q.counter] ?? 0) >= q.target,
        'Objetivo ainda não alcançado.',
      );
      s.coins += q.coins;
      xp(s, q.xp);
    } else {
      const day = Math.floor(now / 86400000),
        key = p.id.split(':')[2];
      must(
        p.id === `daily:${day}:${key}` &&
          ['plant', 'water', 'harvest'].includes(key ?? ''),
        'Missão inválida.',
      );
      must(
        (s.daily[`${day}:${key}`] ?? 0) >= 5,
        'Objetivo diário ainda não alcançado.',
      );
      s.coins += 25;
      xp(s, 10);
    }
    s.claimed.push(p.id);
  }
  if (p.type === 'position') {
    must(
      findPath(s.position, p.position, s.size, s.size, blocked(s)).length,
      'Destino inválido.',
    );
    s.position = p.position;
    count(s, 'walk', now);
  }
  if (p.type === 'tutorial') s.tutorial = Math.max(s.tutorial, p.step);
  s.sequence++;
  s.revision++;
  return s;
}

export function seedChoice(s: State, selected: string) {
  const reserved = new Map<string, number>();
  for (const task of s.tasks)
    if (task.action === 'plant' && task.cropId)
      reserved.set(task.cropId, (reserved.get(task.cropId) ?? 0) + 1);
  const count = (id: string) =>
    (s.inventory['seed:' + id] ?? 0) - (reserved.get(id) ?? 0);
  const start = Math.max(
    0,
    cultures.findIndex((c) => c.id === selected),
  );
  for (let i = 0; i < cultures.length; i++) {
    const c = cultures[(start + i) % cultures.length]!;
    if (c.level <= s.level && count(c.id) > 0)
      return { ...c, count: count(c.id) };
  }
  return undefined;
}
