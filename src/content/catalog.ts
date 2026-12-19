import { christmas } from './christmas.ts';
import { furnishings } from './furnishings.ts';
import { cultures } from './cultures.ts';
import { clothing } from '../data/cosmetics.ts';
import { coinItems, premiumItems } from '../data/items.ts';
export type Product = {
  id: string;
  name: string;
  category: string;
  currency: 'coins' | 'crystals';
  price: number;
  level: number;
  sprite: string;
  width: number;
  height: number;
  solid: boolean;
  unique: boolean;
  duration?: number;
  output?: string;
};
const prices: Record<string, number> = {
  'pet-0': 35,
  'pet-1': 30,
  'pet-2': 20,
  'pet-3': 25,
  'pet-4': 40,
  'pet-5': 45,
  'pet-7': 35,
  'pet-8': 50,
};
export const trees = ['apple', 'peach', 'pear', 'cherry', 'star', 'moon'];
export const rarities = [
  'Normal',
  'Rara',
  'Ultrarrara',
  'Épica',
  'Lendária',
  'Mítica',
];
export const fish = [
  'Lambari',
  'Tilápia',
  'Tucunaré',
  'Pintado',
  'Dourado',
  'Pirarucu',
];
export const fishValues = [5, 14, 35, 80, 225, 750];
export const fruitValues = [2, 5, 10, 20, 45, 100];
export const pastures = [
  {
    id: 'donkey',
    name: 'Piquete de burrinhos',
    level: 1,
    price: 120,
    duration: 2400000,
    output: 'manure',
  },
  {
    id: 'aviary',
    name: 'Viveiro de pássaros',
    level: 1,
    price: 80,
    duration: 1200000,
    output: 'plume',
  },
  {
    id: 'cattle',
    name: 'Pasto de vacas e bois',
    level: 1,
    price: 150,
    duration: 7200000,
    output: 'milk',
  },
  {
    id: 'duck',
    name: 'Viveiro de patos',
    level: 1,
    price: 110,
    duration: 1800000,
    output: 'duckEgg',
  },
  {
    id: 'goat',
    name: 'Cabritil',
    level: 3,
    price: 280,
    duration: 3600000,
    output: 'goatMilk',
  },
  {
    id: 'rabbit',
    name: 'Coelheira',
    level: 2,
    price: 165,
    duration: 2700000,
    output: 'fiber',
  },
];
export const pens = [
  'pen',
  'coop',
  'barn-production',
  ...pastures.map((i) => i.id),
];
export const catalog: Product[] = [
  ...furnishings,
  ...christmas.map(({ id, name, price, width, height }) => ({
    id,
    name,
    price,
    width,
    height,
    category: 'decor',
    level: 1,
    currency: 'coins' as const,
    sprite: id,
    solid: true,
    unique: false,
  })),
  ...[
    { id: 'plot', name: 'Canteiro', price: 2 },
    { id: 'medicine', name: 'Remédio para plantas', price: 5 },
  ].map((p) => ({
    ...p,
    category: 'garden',
    currency: 'coins' as const,
    level: 1,
    sprite: p.id,
    width: 1,
    height: 1,
    solid: false,
    unique: false,
  })),
  ...[...trees, 'lake', 'trail', 'pen'].map((id, i) => ({
    id,
    name: [
      'Macieira',
      'Pessegueiro',
      'Pereira',
      'Cerejeira',
      'Caramboleira',
      'Árvore lunar',
      'Lago',
      'Caminho',
      'Cerca de ovelhas',
    ][i]!,
    category: 'decor',
    currency: 'coins' as const,
    price: [40, 150, 400, 900, 2500, 7000, 250, 2, 95][i]!,
    level: 1,
    sprite: 'fence',
    width: [2, 2, 2, 2, 2, 2, 4, 1, 3][i]!,
    height: [2, 2, 2, 2, 2, 2, 4, 1, 3][i]!,
    solid: id !== 'trail',
    unique: false,
  })),
  ...cultures.map((c) => ({
    id: `seed:${c.id}`,
    name: `Semente de ${c.name}`,
    category: 'seed',
    currency: 'coins' as const,
    price: c.seedCost,
    level: c.level,
    sprite: `crop-${cultures.indexOf(c)}`,
    width: 1,
    height: 1,
    solid: false,
    unique: false,
  })),
  ...[...coinItems, ...premiumItems]
    .filter((i) => i.category !== 'pet' || prices[i.id] !== undefined)
    .map((i) => ({
      id: i.id,
      name: i.id === 'special-bed' ? 'Jardim das Estrelas' : i.name,
      category: i.category,
      currency: i.currency,
      price: prices[i.id] ?? i.price,
      level: i.category === 'pet' ? 1 : i.minLevel,
      sprite: i.sprite,
      width: i.name.startsWith('Árvore') ? 2 : i.size[0],
      height: i.name.startsWith('Árvore') ? 2 : i.size[1],
      solid: !i.name.startsWith('Caminho'),
      unique: i.category === 'pet',
    })),
  ...Object.entries(clothing)
    .filter(([layer]) => layer !== 'body')
    .flatMap(([layer, options]) =>
      options.map((name, index) => ({
        id: `cosmetic:${layer}-${index}`,
        name,
        category: 'cosmetic',
        currency: 'coins' as const,
        price: index < 2 ? 0 : 40 + index * 25,
        level: 1,
        sprite: `${layer}-${index}`,
        width: 1,
        height: 1,
        solid: false,
        unique: true,
      })),
    ),
  ...[
    {
      id: 'coop',
      name: 'Galinheiro',
      level: 10,
      price: 500,
      duration: 3600000,
      output: 'egg',
    },
    {
      id: 'barn-production',
      name: 'Curral',
      level: 25,
      price: 1800,
      duration: 7200000,
      output: 'milk',
    },
    {
      id: 'apiary',
      name: 'Apiário',
      level: 40,
      price: 3500,
      duration: 14400000,
      output: 'honey',
    },
    ...pastures,
  ].map((p) => ({
    ...p,
    category: 'production',
    currency: 'coins' as const,
    sprite: p.id,
    width: pastures.some((i) => i.id === p.id) ? 3 : 2,
    height: pastures.some((i) => i.id === p.id) ? 3 : 2,
    solid: true,
    unique: false,
  })),
  {
    id: 'horse',
    name: 'Cavalo da Serra',
    category: 'pet',
    currency: 'coins',
    price: 100,
    level: 1,
    sprite: 'horse',
    width: 1,
    height: 1,
    solid: false,
    unique: true,
  },
  {
    id: 'feed',
    name: 'Ração de campo',
    category: 'supply',
    currency: 'coins',
    price: 10,
    level: 1,
    sprite: 'feed',
    width: 1,
    height: 1,
    solid: false,
    unique: false,
  },
];
export const productions: Record<
  string,
  { name: string; price: number; xp: number }
> = {
  plume: { name: 'Penas coloridas', price: 19, xp: 8 },
  manure: { name: 'Adubo orgânico', price: 32, xp: 12 },
  duckEgg: { name: 'Ovos de pato', price: 28, xp: 12 },
  goatMilk: { name: 'Leite de cabra', price: 65, xp: 28 },
  fiber: { name: 'Fibra de angorá', price: 42, xp: 18 },
  egg: { name: 'Ovos do campo', price: 40, xp: 20 },
  milk: { name: 'Leite fresco', price: 100, xp: 50 },
  honey: { name: 'Mel dourado', price: 240, xp: 100 },
};
export const expansions = [30, 60, 90].map((level, i) => ({
  level,
  price: 0,
  size: [50, 80, 120][i]!,
}));
export const quests = Array.from({ length: 20 }, (_, i) => ({
  id: `quest-${i}`,
  name: `${['Raízes do começo', 'Sementes de amanhã', 'Água que acolhe', 'Cesto do campo', 'Frutos da dedicação'][i % 5]} ${Math.floor(i / 5) + 1}`,
  counter: ['plow', 'plant', 'water', 'harvest', 'sell'][i % 5]!,
  target: (Math.floor(i / 5) + 1) * [5, 8, 10, 12, 15][i % 5]!,
  coins: 30 + i * 15,
  xp: 10 + i * 5,
}));
