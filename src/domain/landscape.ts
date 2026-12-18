import {
  catalog,
  trees,
  pens,
  fruitValues,
  fishValues,
} from '../content/catalog';
import type { State, Payload } from './state';
export const starter = {
  plot: 3,
  apple: 2,
  peach: 1,
  lake: 1,
  trail: 10,
  pen: 1,
  feed: 5,
};
export const hour = 3600000;
export function footprint(
  id: string,
  tier = 0,
  rotation = 0,
): [number, number] {
  const i = catalog.find((i) => i.id === id)!;
  return rotation
    ? [i.height + tier, i.width + tier]
    : [i.width + tier, i.height + tier];
}
export function barnFront(
  barn: Pick<State['objects'][number], 'x' | 'y' | 'rotation'>,
) {
  return [5, 4, 6, 3, 7, 2, 1, 0].map((i) =>
    barn.rotation
      ? { x: barn.x + 8, y: barn.y + i }
      : { x: barn.x + i, y: barn.y + 8 },
  );
}
export function occupied(s: State, walking = false) {
  const set = new Set<string>();
  const cover = (a: number, b: number, w: number, h: number) => {
    for (let x = a; x < a + w; x++)
      for (let y = b; y < b + h; y++) set.add(x + ',' + y);
  };
  cover(0, 0, 8 + s.house, 8 + s.house);
  if (!walking) for (const t of s.tiles) set.add(t.x + ',' + t.y);
  for (const o of s.objects) {
    if (walking && !catalog.find((i) => i.id === o.itemId)?.solid) continue;
    cover(o.x, o.y, ...footprint(o.itemId, o.tier, o.rotation));
  }
  return set;
}
export const fishTier = (roll: number) =>
  [7000, 9000, 9650, 9900, 9990, 10000].findIndex((n) => roll < n);
export const cost = (tier: number) => 500 * (tier + 1) ** 2;
export function manage(
  s: State,
  p: Extract<Payload, { type: 'manage' }>,
  now: number,
) {
  const { action: a, id } = p;
  function check(ok: unknown, text = 'Ação indisponível.'): asserts ok {
    if (!ok) throw Error(text);
  }
  const pay = (n: number) => {
    check(s.coins >= n, 'Moedas insuficientes.');
    s.coins -= n;
  };
  const clear = (x: number, y: number, w: number, except?: string) => {
    const taken = occupied({
      ...s,
      house: except === 'home' ? -8 : s.house,
      objects: s.objects.filter((o) => o.id !== except),
    });
    check(
      x >= 0 && y >= 0 && x + w <= s.size && y + w <= s.size,
      'Fora da fazenda.',
    );
    for (let i = x; i < x + w; i++)
      for (let j = y; j < y + w; j++)
        check(
          !taken.has(i + ',' + j) &&
            !(s.position.x === i && s.position.y === j),
          'Libere os espaços primeiro.',
        );
  };
  if (a === 'dig') {
    check(
      p.x !== undefined &&
        p.y !== undefined &&
        !s.objects.some((o) => o.id === id) &&
        !s.tiles.some((t) => t.id === id) &&
        s.tiles.length < 2000,
    );
    clear(p.x, p.y, 1);
    check(
      (s.inventory.plot ?? 0) > 0,
      'Compre um canteiro na Loja por 2 moedas.',
    );
    s.inventory.plot!--;
    s.tiles.push({ id, x: p.x, y: p.y, state: 'virgin', watered: false });
    return;
  }
  if (a === 'movePlot' || a === 'turnPlot') {
    const t = s.tiles.find((t) => t.id === id);
    check(
      t && !s.tasks.some((q) => q.target === id),
      'Termine a fila antes de alterar o canteiro.',
    );
    if (a === 'turnPlot') t.rotation = 1 - (t.rotation ?? 0);
    else {
      check(p.x !== undefined && p.y !== undefined);
      if (t.x !== p.x || t.y !== p.y) {
        clear(p.x, p.y, 1);
        t.x = p.x;
        t.y = p.y;
      }
    }
    return;
  }
  if (a === 'remove') {
    check(
      s.tiles.some((t) => t.id === id && t.state !== 'planted') &&
        !s.tasks.some((t) => t.target === id),
      'Colha e termine a fila antes.',
    );
    s.inventory.plot = (s.inventory.plot ?? 0) + 1;
    s.tiles = s.tiles.filter((t) => t.id !== id);
    return;
  }
  if (a === 'house') {
    check(s.house < 3 && s.level >= 5 + s.house * 10, 'Nível insuficiente.');
    clear(0, 0, 9 + s.house, 'home');
    pay(cost(s.house));
    s.house++;
    return;
  }
  if (a === 'rain') {
    check(now - s.weather >= hour / 2);
    s.weather = now;
    s.rain = now + 120000;
    const boost = (v: number) =>
      v > now ? now + Math.floor((v - now) * 0.8) : v;
    for (const t of s.tiles) if (t.readyAt) t.readyAt = boost(t.readyAt);
    for (const o of s.objects) {
      if (o.due) o.due = boost(o.due);
      if (o.birth) o.birth = boost(o.birth);
      if (o.readyAt) o.readyAt = boost(o.readyAt);
    }
    return;
  }
  const o = s.objects.find((o) => o.id === id);
  check(o, 'Selecione o item no mapa.');
  const tier = o.tier ?? 0,
    tree = trees.indexOf(o.itemId),
    pen = pens.includes(o.itemId);
  if (a === 'upgrade' || a === 'premium') {
    check((pen || tree >= 0) && tier < 3);
    clear(o.x, o.y, footprint(o.itemId, tier + 1)[0], id);
    if (a === 'premium') {
      check(s.crystals >= 5, 'Cristais insuficientes.');
      s.crystals -= 5;
    } else pay(cost(tier));
    o.tier = tier + 1;
    return;
  }
  if (a === 'shake') {
    check(tree >= 0 && now >= (o.due ?? 0), 'Espere a próxima florada.');
    s.coins += fruitValues[tree]! * (3 + tier);
    o.due = now + hour;
    return;
  }
  if (a === 'breed' || a === 'fish') {
    check(o.itemId === 'lake');
    if (o.due && now >= o.due) {
      o.stock = (o.stock ?? 5) + 10;
      o.due = 0;
    }
    if (a === 'breed') {
      check(!o.due);
      pay(25);
      o.due = now + hour / 6;
      return;
    }
    check((o.stock ?? 5) > 0, 'Cultive mais peixes.');
    o.stock = (o.stock ?? 5) - 1;
    s.luck = (s.luck * 48271) % 2147483647;
    const f = fishTier(s.luck % 10000);
    s.coins += fishValues[f]!;
    s.fish[f] = (s.fish[f] ?? 0) + 1;
    return;
  }
  check(pen);
  const limit = 5 + 5 * tier;
  if (o.fed && now >= o.fed + 72 * hour) {
    o.male = 0;
    o.female = 0;
    o.birth = 0;
    o.fed = 0;
  }
  if (o.birth && o.birth <= now) {
    if ((o.male ?? 0) + (o.female ?? 0) < limit) o.female = (o.female ?? 0) + 1;
    o.birth = 0;
  }
  if (a === 'male' || a === 'female') {
    check((o.male ?? 0) + (o.female ?? 0) < limit, 'Viveiro lotado.');
    pay(40);
    o[a] = (o[a] ?? 0) + 1;
    o.fed ||= now;
  } else if (a === 'feed') {
    check(
      (s.inventory.feed ?? 0) > 0 && (o.male || o.female),
      'Compre ração e adicione animais.',
    );
    s.inventory.feed!--;
    o.fed = now;
  }
  if (o.male && o.female && !o.birth && o.male + o.female < limit)
    o.birth = now + 6 * hour;
}
