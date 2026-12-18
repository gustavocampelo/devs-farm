import { baseId, design, furnishings } from '../content/furnishings';
import type { State, Payload } from './state';
export const rooms = {
  house: [
    'bed',
    'stove',
    'table',
    'chair',
    'plant',
    'lamp',
    'chest',
    'books',
    'stool',
  ],
  barn: [
    'hay',
    'saddle',
    'chest',
    'stool',
    'barrel',
    'lamp',
    'plant',
    'table',
    'chair',
  ],
};
export const furniture: Record<string, string> = {
  bed: 'Cama',
  stove: 'Fogão',
  table: 'Mesa',
  chair: 'Cadeira',
  plant: 'Samambaia',
  lamp: 'Luminária',
  chest: 'Baú',
  books: 'Estante',
  stool: 'Banco',
  hay: 'Feno',
  saddle: 'Cavalete',
  barrel: 'Barril',
};
export type Room = keyof typeof rooms;
export type Layout = Record<string, [number, number, number]>;
export function layout(s: State, room: Room): Layout {
  return (
    s.rooms?.[room] ??
    (room === 'house'
      ? ({
          bed: [0, 0, 0],
          stove: [4, 0, 0],
          chair: [0, 1, 0],
          lamp: [0, 2, 0],
          plant: [0, 3, 0],
          table: [2, 2, 0],
          books: [0, 4, 0],
          stool: [5, 2, 0],
        } as Layout)
      : Object.fromEntries(
          rooms[room]
            .slice(0, 6)
            .map((id, i) => [
              id,
              [[0, 4, 2, 2, 5, 0][i]!, [0, 0, 2, 3, 1, 3][i]!, 0],
            ]),
        ))
  );
}

export function furnitureName(k: string) {
  return furnishings[design(k)]?.name ?? furniture[k];
}
export function remaining(s: State, room: Room, items: Layout, strict = true) {
  const counts = { ...s.inventory };
  for (const [plan, n] of [
    [layout(s, room), 1],
    [items, -1],
  ] as const)
    for (const key of Object.keys(plan)) {
      if (design(key) < 0) continue;
      const id = baseId(key);
      counts[id] = (counts[id] ?? 0) + n;
      if (strict && counts[id]! < 0)
        throw Error('Peça indisponível na mochila.');
    }
  return counts;
}
export function palette(s: State, room: Room, items: Layout) {
  const stock = remaining(s, room, items, false);
  const extra = furnishings
    .filter((f) => (stock[f.id] ?? 0) > 0)
    .map(({ id }) => {
      let i = 0;
      while (items[id + ':' + i]) i++;
      return id + ':' + i;
    });
  return [
    ...extra,
    ...rooms[room],
    ...Object.keys(items).filter((k) => design(k) >= 0),
  ];
}
export const recipes = [
  { name: 'Rabanete assado', crop: 'radish', energy: 12 },
  { name: 'Salada fresca', crop: 'lettuce', energy: 18 },
  { name: 'Sopa de cenoura', crop: 'carrot', energy: 25 },
  { name: 'Pão caseiro', crop: 'wheat', energy: 35 },
  { name: 'Omelete', crop: 'egg', energy: 40 },
  { name: 'Creme de leite', crop: 'milk', energy: 60 },
];
export const coat = [
  '#be6b33',
  '#fae9c7',
  '#533124',
  '#94502c',
  '#e3ac53',
  '#d77484',
  '#367d83',
  '#7667af',
  '#c24333',
  '#344855',
];
export const defaultTack = [0, 3, 2, 2];
export function inside(
  s: State,
  p: Extract<Payload, { type: 'furnish' | 'rest' | 'cook' | 'ride' }>,
  now: number,
) {
  if (p.type === 'furnish') {
    const locations = new Set<string>();
    for (const [id, [x, y]] of Object.entries(p.layout)) {
      if (
        (!rooms[p.room].includes(id) &&
          !(design(id) >= 0 && /^furn-[0-9]{2}:([0-9]|[12][0-9])$/.test(id))) ||
        locations.has(x + ',' + y)
      )
        throw Error('Cada móvel precisa de um espaço livre.');
      locations.add(x + ',' + y);
    }
    if (locations.size >= 30)
      throw Error('Reserve um quadrado livre para o fazendeiro.');
    s.inventory = remaining(s, p.room, p.layout);
    s.rooms = { ...s.rooms, [p.room]: p.layout };
    return;
  }
  if (p.type === 'ride') {
    if (!s.inventory.horse) throw Error('Adquira o cavalo primeiro.');
    s.pet = 'horse';
    s.riding = p.mounted;
    s.tack = p.colors;
    return;
  }
  if (p.type === 'rest') {
    if (!layout(s, 'house').bed || now < (s.restUntil ?? 0) || s.tasks.length)
      throw Error('Coloque a cama e termine a fila antes de dormir.');
    s.restUntil =
      now +
      1800000 -
      ((s.crew?.keep?.house ?? 0) > now ? 300000 : 0) -
      ((s.crew?.keep?.barn ?? 0) > now ? 300000 : 0);
    s.energy = s.energyMax;
    s.energyUpdatedAt = now;
    for (const o of [...s.tiles, ...s.objects])
      if (o.readyAt && o.readyAt > now)
        o.readyAt = Math.max(now, o.readyAt - 900000);
    return;
  }
  const dish = recipes.find((d) => d.crop === p.crop);
  if (!dish || !layout(s, 'house').stove || s.energy >= s.energyMax)
    throw Error('Use o fogão quando precisar de energia.');
  const id = 'product:' + p.crop,
    key = s.inventory[id] ? id : id + ':watered';
  if (!s.inventory[key]) throw Error('Falta um ingrediente.');
  s.inventory[key]!--;
  s.energy = Math.min(s.energyMax, s.energy + dish.energy);
  s.counters.cook = (s.counters.cook ?? 0) + 1;
}
