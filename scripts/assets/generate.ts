import { mkdirSync, writeFileSync } from 'node:fs';
import { PNG } from 'pngjs';
import { palette } from '../../src/data/palette.ts';
import { crops } from '../../src/data/crops.ts';
import { items } from '../../src/data/items.ts';
import { pets } from '../../src/data/pets.ts';
import { clothing } from '../../src/data/cosmetics.ts';
import { glyphs } from './glyphs.ts';

const output = 'public/assets';
mkdirSync(output, { recursive: true });
type Entry = {
  id: string;
  path: string;
  width: number;
  height: number;
  origin: 'generated';
  frameWidth?: number;
  frameHeight?: number;
};
const manifest: Entry[] = [];
const colors = palette.map((hex, index) =>
  index === 0
    ? [0, 0, 0, 0]
    : [
        ...[1, 3, 5].map((offset) =>
          parseInt(hex.slice(offset, offset + 2), 16),
        ),
        255,
      ],
);

class Art {
  png: PNG;
  width: number;
  height: number;
  constructor(width: number, height: number) {
    this.width = width;
    this.height = height;
    this.png = new PNG({ width, height });
  }
  rect(x: number, y: number, w: number, h: number, color: number) {
    for (
      let py = Math.max(0, Math.floor(y));
      py < Math.min(this.height, y + h);
      py++
    )
      for (
        let px = Math.max(0, Math.floor(x));
        px < Math.min(this.width, x + w);
        px++
      ) {
        const offset = (py * this.width + px) * 4;
        const rgba = colors[color]!;
        for (let channel = 0; channel < 4; channel++)
          this.png.data[offset + channel] = rgba[channel]!;
      }
  }
  ellipse(x: number, y: number, w: number, h: number, color: number) {
    for (let py = 0; py < h; py++)
      for (let px = 0; px < w; px++)
        if (((px - w / 2) / (w / 2)) ** 2 + ((py - h / 2) / (h / 2)) ** 2 <= 1)
          this.rect(x + px, y + py, 1, 1, color);
  }
  save(id: string, frameWidth?: number, frameHeight?: number) {
    const path = `${id}.png`;
    writeFileSync(`${output}/${path}`, PNG.sync.write(this.png));
    manifest.push({
      id,
      path: `assets/${path}`,
      width: this.width,
      height: this.height,
      origin: 'generated',
      ...(frameWidth ? { frameWidth, frameHeight } : {}),
    });
  }
}

const actions = [
  'idle',
  'walk',
  'plow',
  'plant',
  'water',
  'weed',
  'spray',
  'harvest',
  'feed',
  'celebrate',
  'sleep',
];
export const animationMap = Object.fromEntries(
  actions.flatMap((action, row) =>
    Array.from({ length: 4 }, (_, direction) => [
      `${action}-${direction}`,
      {
        start: row * 24 + direction * 6,
        end: row * 24 + direction * 6 + 5,
        duration: action === 'walk' ? 650 : 3000,
      },
    ]),
  ),
);

function layerArt(layer: string, variant: number) {
  const a = new Art(32 * 24, 48 * actions.length);
  actions.forEach((action, row) => {
    for (let direction = 0; direction < 4; direction++)
      for (let frame = 0; frame < 6; frame++) {
        const ox = (direction * 6 + frame) * 32;
        const oy = row * 48;
        const bob = action === 'walk' ? frame % 2 : frame === 2 ? -1 : 0;
        const y = oy + bob;
        const side = direction === 1 || direction === 3;
        const facing = direction === 3 ? -1 : 1;
        const r = (x: number, yy: number, w: number, h: number, c: number) =>
          a.rect(ox + (facing === -1 ? 32 - x - w : x), y + yy, w, h, c);
        if (layer === 'body') {
          r(10, 9, side ? 11 : 13, 13, 49);
          r(11, 10, side ? 9 : 11, 10, 51);
          r(13, 10, 7, 3, 52);
          r(13, 21, 7, 5, 50);
          r(9 - variant, 25, 15 + variant * 2, 12, 50);
          r(6 - variant, 26 + (frame % 2), 4, 11, 51);
          r(23 + variant, 26 - (frame % 2), 4, 11, 51);
          if (direction !== 0) {
            r(side ? 18 : 13, 16, 1, 2, 1);
            if (!side) r(20, 16, 1, 2, 1);
          }
        }
        if (layer === 'hair' && variant !== 7) {
          r(9, 8, 15, 5, 9);
          r(10, 8, 13, 3, 11);
          r(9, 12, 3, 7 + (variant % 5), 10);
          if (direction === 0 || variant % 3 === 1)
            r(20, 11, 4, 11 + (variant % 6), 10);
          if (variant === 4 || variant === 8) r(13, 4, 7, 5, 11);
          if (variant === 5 || variant === 6)
            for (let q = 0; q < 5; q++)
              r(7 + q * 3, 7 + (q % 2), 4, 6, 10 + (q % 2));
        }
        if (layer === 'bottom') {
          r(10, 34, 14, 7, 33);
          r(11, 34, 12, 6, 35);
          if (variant === 2 || variant === 3) {
            r(8, 37, 18, variant === 3 ? 7 : 4, 35);
            r(9, 40, 16, 2, 36);
          } else {
            r(11, 40, 5, 4 + (frame % 2), 34);
            r(19, 40, 5, 5 - (frame % 2), 34);
          }
        }
        if (layer === 'top') {
          r(8, 24, 18, 12, 17);
          r(9, 25, 16, 9, 19);
          r(7, 25, 3, variant > 5 ? 9 : 5, 18);
          r(24, 25, 3, variant > 5 ? 9 : 5, 18);
          r(13, 24, 8, 2, 20);
          if (variant % 2)
            for (let stripe = 0; stripe < 3; stripe++)
              r(10, 27 + stripe * 3, 14, 1, 22);
          if (variant === 2)
            for (let stripe = 0; stripe < 3; stripe++)
              r(11 + stripe * 4, 26, 1, 9, 22);
        }
        if (layer === 'dress' && variant > 0) {
          r(10, 24, 14, 11, 25);
          r(11, 25, 12, 10, 27);
          for (let k = 0; k < 4; k++)
            r(10 - k, 34 + k * 2, 14 + k * 2, 2, 26 + (k % 2));
          r(10, 32, 14, 2, 23);
        }
        if (layer === 'shoes') {
          r(10, 43 + (frame % 2), 6, 3, 9);
          r(18, 44 - (frame % 2), 7, 3, 9);
          r(11, 42 + (frame % 2), 4, 2 + (variant % 3), 11);
          r(19, 43 - (frame % 2), 4, 2, 11);
        }
        if (layer === 'hat' && variant > 0) {
          r(6, 10, 22, 3, 22);
          r(11, 4, 12, 7, 23);
          r(12, 4, 10, 2, 24);
          r(11, 8, 12, 2, 10 + (variant % 4));
        }
        if (layer === 'accessory') {
          if (variant === 1 && direction !== 0) {
            r(11, 15, 6, 4, 33);
            r(19, 15, 6, 4, 33);
            r(17, 16, 2, 1, 33);
          }
          if (variant === 2) {
            r(12, 23, 9, 3, 27);
            r(19, 26, 3, 7, 26);
          }
          if (variant === 3 && direction === 0) {
            r(11, 25, 12, 13, 10);
            r(12, 26, 10, 10, 12);
          }
          if (variant === 4) {
            r(6, 32, 4, 5, 22);
            r(23, 32, 4, 5, 22);
          }
          if (variant === 5) {
            r(12, 27, 10, 12, 46);
            r(13, 28, 8, 10, 48);
          }
        }
        if (layer === 'tool' && row >= 2 && row <= 8) {
          const impact = frame === 2 || frame === 3;
          r(24, impact ? 31 : 22, 2, 14, 10);
          r(21, impact ? 42 : 21, 9, 3, row === 4 ? 19 : 35);
          if (row === 4) {
            r(23, 28, 7, 7, 18);
            for (let drop = 0; drop < frame; drop++)
              r(29, 35 + drop * 2, 1, 1, 20);
          }
        }
      }
  });
  return a;
}

for (const [layer, options] of Object.entries(clothing))
  options.forEach((_, i) => layerArt(layer, i).save(`${layer}-${i}`, 32, 48));
layerArt('tool', 0).save('tools-equipped', 32, 48);

for (const crop of crops) {
  const a = new Art(32 * 8, 32);
  for (let stage = 0; stage < 6; stage++) {
    const ox = stage * 32;
    const h = 4 + Math.min(stage, 4) * 4;
    a.ellipse(ox + 6, 25, 21, 5, 2);
    a.rect(ox + 15, 27 - h, 2, h, 2);
    for (let leaf = 0; leaf <= Math.min(stage, 3); leaf++) {
      a.ellipse(ox + 7 + (leaf % 2) * 9, 22 - leaf * 4, 9, 5, 3 + (leaf % 2));
    }
    if (stage >= 2) {
      const color = [
        23, 14, 43, 27, 43, 7, 11, 23, 23, 31, 23, 12, 14, 7, 30, 47, 7, 3, 27,
        31, 14, 10, 48, 4,
      ][Number(crop.id.split('-')[1])]!;
      const form = Number(crop.id.split('-')[1]) % 4;
      if (form === 0) a.ellipse(ox + 11, 9, 11, 15, color);
      else if (form === 1)
        for (let n = 0; n < 3; n++)
          a.ellipse(ox + 7 + n * 6, 12 + (n % 2) * 7, 8, 8, color);
      else if (form === 2) {
        a.rect(ox + 12, 17, 9, 8, color);
        a.rect(ox + 14, 25, 5, 3, color - 1);
      } else a.ellipse(ox + 8, 12, 17, 13, color);
      a.rect(ox + 13, 12, 2, 3, Math.min(color + 1, 96));
    }
    if (stage === 5) {
      a.rect(ox + 26, 3, 1, 5, 24);
      a.rect(ox + 24, 5, 5, 1, 24);
    }
  }
  a.rect(199, 8, 18, 20, 46);
  a.rect(200, 10, 16, 16, 48);
  a.rect(205, 16, 5, 7, 3);
  a.ellipse(232, 12, 16, 15, 23);
  a.rect(239, 9, 2, 5, 3);
  a.save(crop.id, 32, 32);
  for (const size of [16, 32]) {
    const icon = new Art(size, size);
    icon.ellipse(size / 4, size / 3, size / 2, size / 2, 23);
    icon.rect(size / 2, size / 4, 2, size / 3, 3);
    icon.save(`${crop.id}-product-${size}`);
  }
}

for (const pet of pets) {
  const species = Number(pet.id.split('-')[1]);
  const a = new Art(32 * 24, 32 * 8);
  for (let state = 0; state < 8; state++)
    for (let direction = 0; direction < 4; direction++)
      for (let frame = 0; frame < 6; frame++) {
        const x = (direction * 6 + frame) * 32;
        const y = state * 32 - (state === 6 ? (frame % 3) * 2 : frame % 2);
        const material = [44, 8, 20, 0, 44, 24, 44, 20, 8, 44][species]!;
        a.ellipse(x + 5, y + 24, 23, 5, 2);
        a.ellipse(
          x + 6,
          y + (state === 4 ? 20 : 14),
          21,
          state === 4 ? 7 : 12,
          material + 2,
        );
        a.ellipse(x + 7, y + 14, 17, 9, material + 3);
        a.rect(x + 9, y + 25, 4, 3, material + 1);
        a.rect(x + 21, y + 25, 4, 3, material + 1);
        if (state !== 4) {
          a.ellipse(x + 14, y + 8, 14, 13, material + 3);
          const earHeight = species === 4 ? 11 : species === 1 ? 6 : 4;
          a.rect(x + 15, y + 9 - earHeight, 4, earHeight, material + 2);
          a.rect(x + 24, y + 9 - earHeight, 4, earHeight, material + 2);
          if (direction !== 0) {
            a.rect(x + 18, y + 13, 2, 2, 1);
            a.rect(x + 25, y + 13, 2, 2, 1);
            a.rect(
              x + 22,
              y + 17,
              3,
              2,
              species === 2 || species === 7 ? 43 : 10,
            );
          }
          if (species === 9) {
            a.rect(x + 9, y + 15, 5, 5, 9);
            a.rect(x + 20, y + 8, 5, 4, 9);
          }
          if (species === 6)
            for (let wool = 0; wool < 4; wool++)
              a.ellipse(x + 5 + wool * 4, y + 12, 8, 8, 48);
          if (species === 3) {
            a.ellipse(x + 14, y + 5, 6, 7, 4);
            a.ellipse(x + 24, y + 5, 6, 7, 4);
          }
        }
      }
  a.save(pet.id, 32, 32);
}

function decor(id: string, index: number, premium = false) {
  const a = new Art(64, 64);
  const shape = index % 26;
  const tone = premium ? 29 : 9;
  a.ellipse(5, 51, 54, 9, 2);
  if (shape === 0 || shape === 14) {
    for (let x = 8; x < 60; x += 12) {
      a.rect(x, 20, 5, 34, tone + 1);
      a.rect(x, 20, 3, 33, tone + 3);
    }
    a.rect(7, 30, 50, 5, tone + 2);
    a.rect(7, 43, 50, 4, tone + 2);
  } else if ([4, 5, 18].includes(shape)) {
    a.rect(29, 27, 8, 27, 10);
    a.ellipse(8, 7, 47, 37, shape === 18 ? 35 : 3);
    a.ellipse(14, 7, 35, 25, shape === 18 ? 36 : 4);
  } else if ([6, 8, 9, 21, 25].includes(shape)) {
    a.rect(13, 24, 38, 30, 46);
    a.rect(15, 26, 32, 25, 48);
    for (let r = 0; r < 9; r++)
      a.rect(7 + r * 3, 24 - r * 2, 50 - r * 6, 3, premium ? 30 : 14);
    a.rect(25, 36, 14, 18, 10);
    a.rect(17, 31, 7, 8, 19);
    a.rect(40, 31, 7, 8, 19);
    if (shape === 21) {
      a.rect(29, 7, 4, 35, 24);
      a.rect(14, 21, 34, 4, 24);
    }
  } else if (shape === 1 || shape === 22 || shape === 24) {
    for (let y = 28; y < 55; y += 8)
      for (let x = 7; x < 55; x += 12) {
        a.rect(x, y, 10, 7, 46);
        a.rect(x + 1, y, 9, 2, 48);
      }
  } else if (shape === 3 || shape === 16) {
    a.rect(19, 31, 27, 22, 14);
    a.rect(17, 29, 31, 5, 16);
    for (let f = 0; f < 5; f++) {
      a.rect(23 + f * 4, 15 + (f % 2) * 3, 2, 15, 3);
      a.ellipse(19 + f * 4, 12 + (f % 2) * 3, 9, 8, 27 + (index % 4));
    }
  } else {
    a.rect(12, 32, 40, 11, tone + 1);
    a.rect(13, 29, 38, 9, tone + 3);
    a.rect(15, 43, 5, 11, tone + 1);
    a.rect(44, 43, 5, 11, tone + 1);
    a.rect(14, 20, 36, 8, tone + 2);
    a.rect(14, 19, 36, 2, tone + 3);
  }
  if (id === 'special-bed') {
    a.rect(11, 27, 42, 24, 31);
    a.rect(13, 29, 14, 18, 48);
    a.rect(28, 29, 23, 18, 30);
  }
  if (premium) {
    a.rect(53, 7, 1, 7, 24);
    a.rect(50, 10, 7, 1, 24);
  }
  a.save(id);
}
items
  .filter((item) => item.category !== 'pet')
  .forEach((item, i) =>
    decor(item.id, Math.floor(i / 5), item.currency === 'crystals'),
  );
[
  'house-0',
  'house-1',
  'house-2',
  'barn',
  'silo',
  'well',
  'fence',
  'gate',
  'scarecrow',
  'windmill',
].forEach((id, i) => decor(id, [9, 9, 25, 9, 8, 6, 0, 14, 7, 21][i]!));
for (let n = 0; n < 5; n++)
  layerArt('body', n % 2).save(`neighbor-${n}`, 32, 48);

for (const [i, id] of [
  'grass-0',
  'grass-1',
  'grass-2',
  'soil',
  'soil-fertile',
  'soil-golden',
  'plowed',
  'wet',
  'path',
  'water',
  'border',
  'transition',
].entries()) {
  const a = new Art(id === 'water' ? 128 : 32, 32);
  for (let frame = 0; frame < (id === 'water' ? 4 : 1); frame++) {
    const tone = i < 3 ? 7 : i === 9 ? 18 : i === 5 ? 22 : 10;
    a.rect(frame * 32, 0, 32, 32, tone);
    for (let p = 0; p < 80; p++)
      a.rect(
        frame * 32 + ((p * 13 + i + frame) % 32),
        (p * 7 + Math.floor(p / 4)) % 32,
        i === 9 ? 3 : 1,
        1,
        tone + (p % 2),
      );
    if (i === 6 || i === 7)
      for (let row = 0; row < 5; row++)
        a.rect(frame * 32 + 3, 4 + row * 5, 26, 2, i === 7 ? 9 : 11);
  }
  a.save(id, 32, 32);
}

const ui = [
  'panel',
  'button',
  'button-hover',
  'button-pressed',
  'button-disabled',
  'tab-bar',
  'sidebar',
  'coin',
  'crystal',
  'energy',
  'xp',
  'level',
  'shop',
  'backpack',
  'quests',
  'settings',
  'neighbors',
  'map',
  'wardrobe',
  'pet',
  'queue',
  'badge',
  'modal',
  'toast',
  'cursor',
  'destination',
  'task-marker',
  'plow',
  'seed',
  'watering',
  'sickle',
  'spray',
  'basket',
  'drought',
  'weeds',
  'pests',
  'cloud',
  'firefly',
  'butterfly',
  'sparkle',
];
ui.forEach((id, i) => {
  const a = new Art(32 * 4, 32);
  for (let f = 0; f < 4; f++) {
    const x = f * 32;
    if (i < 7 || ['modal', 'toast'].includes(id)) {
      a.rect(x, 0, 32, 32, 9);
      a.rect(x + 2, 2, 28, 28, 46);
      a.rect(x + 4, 4, 24, 24, 48);
    } else if (id === 'coin' || id === 'energy') {
      a.ellipse(x + 6, 6, 20 - (f % 2) * 4, 20, 22);
      a.ellipse(x + 8, 8, 15 - (f % 2) * 4, 15, 24);
    } else if (id === 'crystal') {
      for (let r = 0; r < 10; r++) a.rect(x + 15 - r, 5 + r, r * 2 + 1, 2, 31);
      for (let r = 0; r < 10; r++) a.rect(x + 6 + r, 15 + r, 20 - r * 2, 1, 30);
    } else {
      a.rect(x + 7, 8 + (f % 2), 18, 17, 2 + (i % 11) * 4);
      a.rect(x + 10, 10 + (f % 2), 12, 11, 4 + (i % 11) * 4);
      a.rect(x + 14, 5, 4, 7, 11);
    }
  }
  a.save(`ui-${id}`, 32, 32);
});

for (const size of [48, 72, 96, 144, 180, 192, 512]) {
  const a = new Art(size, size);
  a.rect(0, 0, size, size, 2);
  const scale = Math.floor(size / 32);
  const offset = Math.floor((size - 32 * scale) / 2);
  const r = (x: number, y: number, w: number, h: number, c: number) =>
    a.rect(offset + x * scale, offset + y * scale, w * scale, h * scale, c);
  r(6, 17, 11, 10, 19);
  r(7, 8, 9, 10, 51);
  r(4, 7, 15, 3, 23);
  r(8, 3, 8, 4, 24);
  r(9, 12, 1, 2, 1);
  r(14, 12, 1, 2, 1);
  r(20, 21, 9, 7, 47);
  r(22, 17, 7, 7, 48);
  r(21, 14, 3, 5, 46);
  r(27, 14, 3, 5, 46);
  r(24, 20, 1, 1, 1);
  r(28, 20, 1, 1, 1);
  a.save(`icon-${size}`);
  if (size === 192 || size === 512) a.save(`icon-maskable-${size}`);
}

const font = new Art(128, 128);
const characters = [
  ...Object.keys(glyphs),
  ...'abcdefghijklmnopqrstuvwxyz',
  ...'áàâãéêíóôõúüçÁÀÂÃÉÊÍÓÔÕÚÜÇ',
];
const chars = characters.map((character, index) => {
  const x = (index % 16) * 8;
  const y = Math.floor(index / 16) * 16;
  const base = character.normalize('NFD')[0]!.toUpperCase();
  const pixels = glyphs[character] ?? glyphs[base] ?? glyphs['?']!;
  pixels.forEach((row, yy) =>
    [...row].forEach((pixel, xx) => {
      if (pixel === '1') font.rect(x + xx, y + yy + 3, 1, 1, 48);
    }),
  );
  if (character.normalize('NFD').length > 1) {
    font.rect(x + 2, y, 2, 1, 48);
    font.rect(x + 1, y + 1, 1, 1, 48);
  }
  return `<char id="${character.codePointAt(0)}" x="${x}" y="${y}" width="8" height="12" xoffset="0" yoffset="0" xadvance="6" page="0" chnl="15"/>`;
});
font.save('font');
writeFileSync(
  `${output}/font.xml`,
  `<font><info face="Devs Farm" size="12"/><common lineHeight="12" base="10" scaleW="128" scaleH="128" pages="1"/><pages><page id="0" file="font.png"/></pages><chars count="${chars.length}">${chars.join('')}</chars></font>`,
);

writeFileSync(
  `${output}/animations.json`,
  JSON.stringify(animationMap, null, 2),
);
writeFileSync(
  `${output}/assets-manifest.json`,
  JSON.stringify(manifest, null, 2),
);
console.log(`${manifest.length} assets gerados com paleta compartilhada.`);
