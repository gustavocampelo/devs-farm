import { palette } from '../data/palette';
import type { Appearance } from '../core/types';

const rgb = (index: number) => {
  const hex = palette[index]!;
  return [
    parseInt(hex.slice(1, 3), 16),
    parseInt(hex.slice(3, 5), 16),
    parseInt(hex.slice(5, 7), 16),
  ];
};
export function recolor(
  source: CanvasImageSource,
  width: number,
  height: number,
  layer: string,
  appearance: Appearance,
): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(source, 0, 0);
  const pixels = ctx.getImageData(0, 0, width, height);
  const channels: [number, number][] =
    layer === 'body'
      ? [[49, 49 + appearance.skin * 4]]
      : layer === 'hair'
        ? [[9, 1 + appearance.hairColor * 4]]
        : layer === 'top'
          ? [
              [17, 1 + appearance.primary * 4],
              [21, 1 + appearance.secondary * 4],
            ]
          : layer === 'bottom'
            ? [[33, 1 + appearance.primary * 4]]
            : layer === 'dress'
              ? [
                  [25, 1 + appearance.primary * 4],
                  [21, 1 + appearance.secondary * 4],
                ]
              : layer === 'shoes'
                ? [[9, 1 + appearance.secondary * 4]]
                : [];
  const mapping = new Map<string, number[]>();
  for (const [from, to] of channels)
    for (let shade = 0; shade < 4; shade++)
      mapping.set(rgb(from + shade).join(','), rgb(to + shade));
  for (let p = 0; p < pixels.data.length; p += 4) {
    if (!pixels.data[p + 3]) continue;
    const target = mapping.get(
      `${pixels.data[p]},${pixels.data[p + 1]},${pixels.data[p + 2]}`,
    );
    if (target) for (let c = 0; c < 3; c++) pixels.data[p + c] = target[c]!;
  }
  ctx.putImageData(pixels, 0, 0);
  return canvas;
}
