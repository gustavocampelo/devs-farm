import { drawAnimal, gestures, cycle } from './companion';
import { drawHorse, horseRows } from './horse';
import { defaultTack } from '../domain/haven';
const companions = [
  'dog',
  'cat',
  'chick',
  'frog',
  'rabbit',
  'pig',
  'pen',
  'duck',
  'goat',
  'cattle',
];
export const species = (id: string) =>
  id.startsWith('pet-')
    ? (companions[Number(id.slice(4))] ?? 'dog')
    : id === 'barn-production'
      ? 'cattle'
      : id;
export const frameSize = 144;
export function animalSheet(
  id: string,
  tack = defaultTack,
  preview = false,
  withRest = false,
) {
  const kind = species(id),
    horse = kind === 'horse';

  const sheet = document.createElement('canvas');
  const rows = withRest ? 8 : horse ? horseRows : gestures;
  sheet.width = frameSize * (preview ? 1 : cycle);
  sheet.height = frameSize * (preview ? 1 : rows);
  const c = sheet.getContext('2d')!;
  for (let i = 0; i < (preview ? 1 : rows * cycle); i++) {
    c.save();
    const x = (i % cycle) * frameSize,
      y = Math.floor(i / cycle) * frameSize;
    c.beginPath();
    c.rect(x, y, frameSize, frameSize);
    c.clip();
    if (preview && !horse) {
      const tall = ['donkey', 'rabbit', 'goat', 'ox'].includes(kind);
      c.translate(72, tall ? 126 : 119);
      const scale = tall ? 1.25 : 1.45;
      c.scale(scale, scale);
    } else
      c.translate(
        x + (preview ? 64 : 72),
        y + (preview ? 117 : Math.round(frameSize * 0.92)),
      );
    if (horse) drawHorse(c, i, tack);
    else drawAnimal(c, kind, i);
    c.restore();
  }
  return sheet;
}
