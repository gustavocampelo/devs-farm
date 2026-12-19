import { ornaments } from '../content/christmas';
import { trees } from '../content/catalog';
import { cultures } from '../content/cultures';
import { hour } from '../domain/landscape';

// Columns, rows and square cell size, shared by Phaser, the shop and the atlas.
export const sheets = {
  christmas: [4, 3, 216],
  grounds: [8, 7, 216],
  finishes: [10, 10, 144],
  land: [4, 4, 256],
  grove: [6, 4, 224],
  produce: [6, 4, 160],
  sprouts: [6, 4, 128],
} as const;
export type Picture = { sheet: keyof typeof sheets; slot: number };
const family = [
  0, 0, 1, 2, 3, 2, 4, 3, 2, 4, 3, 4, 4, 3, 3, 5, 5, 5, 2, 5, 3, 0, 5, 0,
];
const indexByCrop = new Map(cultures.map((c, i) => [c.id, i]));
export function cropPicture(crop: string, stage = 4): Picture {
  const id = indexByCrop.get(crop) ?? 0;
  return stage >= 4
    ? { sheet: 'produce', slot: id }
    : { sheet: 'sprouts', slot: stage * 6 + family[id]! };
}
export function orchardStage(due: number | undefined, now: number) {
  const remaining = (due ?? 0) - now;
  return remaining <= 0 ? 2 : remaining <= hour * 0.48 ? 1 : 0;
}
export function gardenIcon(id: string): Picture | undefined {
  const ornament = ornaments.get(id);
  if (ornament) return { sheet: 'christmas', slot: ornament.slot };
  const key = id.split(':')[1] ?? id;
  if (indexByCrop.has(key)) return cropPicture(key);
  const tree = trees.indexOf(id);
  if (tree >= 0) return { sheet: 'grove', slot: 12 + tree };
  if (id === 'plot') return { sheet: 'land', slot: 13 };
  if (id === 'lake') return { sheet: 'land', slot: 8 };
  if (id === 'trail') return { sheet: 'land', slot: 0 };
  if (id === 'apiary') return { sheet: 'land', slot: 15 };
  if (id === 'special-bed') return { sheet: 'grounds', slot: 25 };
  const [group, num, variant] = id.split('-'),
    type = Number(num);
  if (group === 'premium') return { sheet: 'grounds', slot: 32 + type };
  if (group !== 'decor' || type === 9) return;
  const slot = type < 9 ? type : type - 1;
  return Number(variant)
    ? { sheet: 'finishes', slot: 25 * (Number(variant) - 1) + slot }
    : { sheet: 'grounds', slot };
}

const sizes = [
  72, 66, 62, 53, 101, 51, 65, 69, 93, 64, 68, 50, 74, 76, 78, 45, 47, 48, 46,
  60, 98, 63, 75, 73, 107,
];
export function scenery(id: string) {
  const icon = gardenIcon(id);
  if (!icon) return;
  const kind =
    icon.sheet === 'finishes'
      ? icon.slot % 25
      : icon.sheet === 'grounds'
        ? icon.slot
        : -1;
  const rare = kind >= 32 ? (kind - 32) % 6 : -1;
  const path = id === 'trail' || kind === 1;
  const width =
    ornaments.get(id)?.size ??
    (path
      ? 66
      : id === 'lake'
        ? 235
        : id === 'apiary'
          ? 83
          : (sizes[kind] ?? (rare === 4 ? 83 : 103)));
  const height = path ? 51 : id === 'lake' ? 175 : kind === 21 ? 50 : width;
  return {
    ...icon,
    width,
    height,
    path,
    kind,
    rare,
    origin:
      path || kind === 21
        ? 0.686
        : id === 'lake'
          ? 0.62
          : kind === 23
            ? 0.74
            : 0.88,
    light: kind === 9 || rare === 4,
    water: kind === 14 || rare === 1,
    sway: [3, 4, 5, 7, 15, 19, 25].includes(kind) || rare === 2,
  };
}
