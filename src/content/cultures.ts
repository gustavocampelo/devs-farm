import { z } from 'zod';
export const cultureSchema = z.object({
  id: z.string(),
  name: z.string(),
  level: z.number().int().min(1).max(100),
  durationMs: z.number().int().positive(),
  seedCost: z.number().int().positive(),
  salePrice: z.number().int().positive(),
  xp: z.number().int().nonnegative(),
});
const rows: [string, string, number, number, number, number, number][] = [
  ['radish', 'Rabanete', 1, 5, 5, 9, 8],
  ['lettuce', 'Alface', 2, 10, 8, 14, 12],
  ['carrot', 'Cenoura', 3, 15, 12, 21, 18],
  ['wheat', 'Trigo', 5, 30, 18, 33, 28],
  ['tomato', 'Tomate', 8, 45, 25, 47, 40],
  ['corn', 'Milho', 10, 60, 32, 62, 54],
  ['strawberry', 'Morango', 14, 90, 45, 90, 76],
  ['potato', 'Batata', 18, 120, 60, 122, 100],
  ['onion', 'Cebola', 22, 180, 80, 168, 130],
  ['pumpkin', 'Abóbora', 26, 240, 105, 230, 165],
  ['sunflower', 'Girassol', 30, 300, 130, 295, 205],
  ['watermelon', 'Melancia', 34, 360, 165, 385, 250],
  ['grape', 'Uva', 38, 420, 200, 480, 300],
  ['pepper', 'Pimentão', 42, 480, 240, 590, 355],
  ['eggplant', 'Berinjela', 46, 540, 285, 715, 415],
  ['cotton', 'Algodão', 50, 600, 335, 860, 480],
  ['coffee', 'Café', 55, 660, 390, 1020, 550],
  ['cocoa', 'Cacau', 60, 720, 450, 1200, 625],
  ['pineapple', 'Abacaxi', 65, 840, 520, 1420, 710],
  ['dwarf-peach', 'Pêssego anão', 70, 960, 600, 1680, 805],
  ['lavender', 'Lavanda', 76, 1080, 690, 1980, 910],
  ['moon-flower', 'Flor-lua', 82, 1200, 790, 2310, 1025],
  ['aurora-fruit', 'Fruta aurora', 90, 1320, 900, 2680, 1150],
  ['centenary-flower', 'Flor do centenário', 100, 1440, 1020, 3100, 0],
];
export const cultures = rows.map(
  ([id, name, level, minutes, seedCost, salePrice, xp]) =>
    cultureSchema.parse({
      id,
      name,
      level,
      durationMs: minutes * 60_000,
      seedCost,
      salePrice,
      xp,
    }),
);
