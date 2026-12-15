import { PNG } from 'pngjs';
import { readFileSync, writeFileSync } from 'node:fs';
import { items } from '../../src/data/items.ts';
const decorations = items.filter((i) => i.category === 'decor');
const atlas = new PNG({ width: 16 * 64, height: 10 * 64 });
if (decorations.length > 160) throw Error('Amplie o atlas de decoração');
for (const [frame, item] of decorations.entries()) {
  const png = PNG.sync.read(
    readFileSync('public/assets/' + item.sprite + '.png'),
  );
  if (png.width !== 64 || png.height !== 64)
    throw Error('Dimensões inválidas em ' + item.id);
  PNG.bitblt(
    png,
    atlas,
    0,
    0,
    64,
    64,
    64 * (frame % 16),
    64 * Math.floor(frame / 16),
  );
}
writeFileSync('public/valley/decor.png', PNG.sync.write(atlas));
