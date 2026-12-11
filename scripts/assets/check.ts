import { readFileSync, readdirSync } from 'node:fs';
import { PNG } from 'pngjs';
import { palette } from '../../src/data/palette.ts';
import { crops } from '../../src/data/crops.ts';
import { items } from '../../src/data/items.ts';
import { cosmetics } from '../../src/data/cosmetics.ts';

type Entry = {
  id: string;
  path: string;
  width: number;
  height: number;
  origin: string;
};
const manifest = JSON.parse(
  readFileSync('public/assets/assets-manifest.json', 'utf8'),
) as Entry[];
const allowed = new Set(
  palette.slice(1).map((hex) => hex.slice(1).toLowerCase()),
);
const ids = new Set(manifest.map((entry) => entry.id));
if (ids.size !== manifest.length) throw new Error('IDs de assets duplicados.');
for (const item of [...crops, ...items, ...cosmetics])
  if (!ids.has(item.sprite)) throw new Error(`Sprite ausente: ${item.id}`);
for (const entry of manifest) {
  if (entry.origin !== 'generated')
    throw new Error(`Origem inválida: ${entry.id}`);
  const png = PNG.sync.read(readFileSync(`public/${entry.path}`));
  if (png.width !== entry.width || png.height !== entry.height)
    throw new Error(`Dimensão divergente: ${entry.id}`);
  // A dimensão de 180px é exigida pelo ícone de instalação.
  if (entry.id !== 'icon-180' && (png.width % 8 || png.height % 8))
    throw new Error(`Dimensão inválida: ${entry.id}`);
  for (let p = 0; p < png.data.length; p += 4) {
    const alpha = png.data[p + 3];
    if (alpha === 0) continue;
    const color = png.data.subarray(p, p + 3).toString('hex');
    if (alpha !== 255 || !allowed.has(color))
      throw new Error(`Cor fora da paleta: ${entry.id}`);
  }
}
for (const file of readdirSync('public/assets').filter((name) =>
  name.endsWith('.png'),
))
  if (!manifest.some((entry) => entry.path === `assets/${file}`))
    throw new Error(`PNG não registrado: ${file}`);
console.log(
  `${manifest.length} assets validados: origem, catálogo, paleta e dimensões.`,
);
