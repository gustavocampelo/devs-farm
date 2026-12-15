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
export const catalog: Product[] = [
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
      width: i.size[0],
      height: i.size[1],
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
  ].map((p) => ({
    ...p,
    category: 'production',
    currency: 'coins' as const,
    sprite: p.id,
    width: 2,
    height: 2,
    solid: true,
    unique: false,
  })),
  {
    id: 'feed',
    name: 'Ração de campo',
    category: 'supply',
    currency: 'coins',
    price: 10,
    level: 10,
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
  egg: { name: 'Ovos do campo', price: 40, xp: 20 },
  milk: { name: 'Leite fresco', price: 100, xp: 50 },
  honey: { name: 'Mel dourado', price: 240, xp: 100 },
};
export const expansions = Array.from({ length: 10 }, (_, i) => ({
  id: i + 1,
  level: Math.min(100, 5 + i * 10),
  price: 300 * (i + 1) ** 2,
  count: Math.min(160, 12 + (i + 1) * 15),
  size: Math.min(40, 20 + (i + 1) * 2),
}));
export const quests = Array.from({ length: 20 }, (_, i) => ({
  id: `quest-${i}`,
  name: `${['Raízes do começo', 'Sementes de amanhã', 'Água que acolhe', 'Cesto do campo', 'Frutos da dedicação'][i % 5]} ${Math.floor(i / 5) + 1}`,
  counter: ['plow', 'plant', 'water', 'harvest', 'sell'][i % 5]!,
  target: (Math.floor(i / 5) + 1) * [5, 8, 10, 12, 15][i % 5]!,
  coins: 30 + i * 15,
  xp: 10 + i * 5,
}));
