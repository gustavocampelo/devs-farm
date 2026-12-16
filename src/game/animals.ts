import { coat, defaultTack } from '../domain/haven';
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
  id.startsWith('pet-') ? (companions[Number(id.slice(4))] ?? 'dog') : id;
export const frameSize = 96;
export function animalSheet(id: string, tack = defaultTack, preview = false) {
  const kind = species(id),
    horse = kind === 'horse',
    long = horse || kind === 'donkey',
    ox = kind === 'ox',
    cow = ox || kind === 'cattle' || kind === 'barn-production',
    bird = ['duck', 'chick', 'coop', 'aviary'].includes(kind);
  const palette: Record<string, string> = {
    dog: '#cd803d',
    cat: '#eea24e',
    rabbit: '#fff0da',
    frog: '#7eb959',
    pig: '#f29992',
    goat: '#d59b65',
    duck: '#ffe4a2',
    chick: '#ffcc48',
    aviary: '#54b6bb',
    coop: '#fff1ce',
    donkey: '#9b9188',
    ox: '#9b5339',
  };
  const [hide, saddle, mane, tail] = tack.map((n) => coat[n]!) as [
    string,
    string,
    string,
    string,
  ];
  const fur = horse ? hide : (palette[kind] ?? '#fff1d4'),
    ink = '#412a32',
    cream = '#fff1cf',
    dark = '#56404a';
  const sheet = document.createElement('canvas');
  sheet.width = 96 * (preview ? 1 : 12);
  sheet.height = preview ? 96 : 288;
  const c = sheet.getContext('2d')!;
  function oval(
    x: number,
    y: number,
    w: number,
    h: number,
    color: string,
    outline = 0,
    angle = 0,
  ) {
    c.beginPath();
    c.ellipse(x, y, w, h, angle, 0, Math.PI * 2);
    c.fillStyle = color;
    c.fill();
    if (outline) {
      c.strokeStyle = ink;
      c.lineWidth = outline;
      c.stroke();
    }
  }
  function line(points: number[], color: string, width: number) {
    c.beginPath();
    c.moveTo(points[0]!, points[1]!);
    for (let i = 2; i < points.length; i += 2)
      c.lineTo(points[i]!, points[i + 1]!);
    c.strokeStyle = color;
    c.lineWidth = width;
    c.lineCap = 'round';
    c.lineJoin = 'round';
    c.stroke();
  }
  for (let i = 0; i < (preview ? 1 : 36); i++) {
    const t = ((i % 12) * Math.PI) / 6,
      walk = i >= 12 && i < 24,
      eat = i >= 24,
      beat = Math.sin(t),
      hop = walk ? Math.abs(beat) * (kind === 'rabbit' ? 9 : 3) : 0;
    c.save();
    c.translate((i % 12) * 96 + 46, Math.floor(i / 12) * 96 + 88);
    oval(0, 0, 31, 6, '#263b304d');
    c.translate(0, -hop);
    const y = (long ? -37 : bird ? -24 : -28) + (walk ? 0 : beat);
    for (let j = 0; j < (bird ? 2 : 4); j++) {
      const x = bird ? (j ? 6 : -5) : (j % 2 ? 13 : -15) + (j < 2 ? 4 : -3),
        step = walk ? Math.sin(t + (j === 0 || j === 3 ? 0 : Math.PI)) : 0;
      const foot = x + step * (long ? 10 : 6),
        z = -3 - Math.max(0, step) * 6;
      line([x, y, x + step * 5, y / 2, foot, z], ink, bird ? 6 : 10);
      line(
        [x, y, x + step * 5, y / 2, foot, z],
        bird ? '#e69737' : j < 2 ? '#846154' : fur,
        bird ? 3 : 6,
      );
      oval(foot + 1, z, 5, 2.8, bird ? '#eb8a30' : ink);
    }
    if (long || cow) {
      const tip = -36 + beat * 5;
      line(
        [-18, y - 6, -27, y - 6, tip, y + 16, tip - 2, y + 21],
        ink,
        long ? 12 : 4,
      );
      if (long) {
        line(
          [-18, y - 6, -27, y - 6, tip, y + 16, tip - 2, y + 21],
          horse ? tail : dark,
          9,
        );
        line([-26, y - 7, tip - 3, y + 14], '#fff4cc73', 2);
      } else oval(tip, y + 19, 4, 7, dark);
    } else if (kind === 'dog' || kind === 'cat') {
      line(
        [-17, y, -31, y - 5, -36, y - 16 + beat * 5, -32, y - 21 + beat * 5],
        ink,
        11,
      );
      line(
        [-17, y, -31, y - 5, -36, y - 16 + beat * 5, -32, y - 21 + beat * 5],
        fur,
        7,
      );
    } else if (kind !== 'frog') oval(-23, y - 4, 8, 7, cream, 2);
    oval(-3, y, long ? 25 : 22, long ? 16 : 18, fur, 2.5);
    oval(-4, y + 9, 17, 6, '#753b362c');
    oval(-11, y - 10, 10, 4, '#fff5d956');
    if (cow) {
      oval(-14, y - 3, 9, 11, dark);
      oval(6, y + 6, 6, 8, dark);
      if (!ox) oval(-9, y + 16, 7, 4, '#ffb29d');
    }
    if (kind === 'pen')
      for (let n = 0; n < 7; n++)
        oval(-4 + 17 * Math.cos(n), y + 12 * Math.sin(n), 10, 10, cream);
    if (bird) {
      c.save();
      c.translate(-7, y);
      c.rotate(walk || kind === 'aviary' ? beat * 0.65 : 0);
      oval(-3, 1, 15, 9, kind === 'aviary' ? '#33789a' : '#e9a447', 2);
      line([-14, -1, -6, 1, 0, 0], cream, 2);
      c.restore();
    }
    if (horse) {
      c.fillStyle = saddle;
      c.fillRect(-14, y - 15, 24, 21);
      line([-14, y - 14, -14, y + 5, 10, y + 5, 10, y - 14], '#ffda81', 2);
      line([-14, y - 16, -7, y - 13, 6, y - 13, 10, y - 17], ink, 7);
      line([-2, y - 12, -2, y + 9], '#754332', 3);
      oval(-2, y + 8, 4, 4, '#e5a73f', 2);
    }
    c.save();
    c.translate(12, y - 4);
    c.rotate(eat ? 0.84 + beat * 0.12 : walk ? beat * 0.07 : 0);
    if (long) {
      line([0, 3, 9, -21], ink, 23);
      line([0, 3, 9, -21], fur, 19);
      for (let n = 0; n < 6; n++)
        oval(
          3 - n * 1.8,
          -24 + n * 4,
          5,
          8,
          horse ? mane : dark,
          0,
          0.5 + beat * 0.1,
        );
    }
    c.translate(long ? 11 : 7, long ? -22 : -7);
    if (!bird && kind !== 'frog') {
      for (const side of [-1, 1]) {
        const ear =
          kind === 'rabbit' || kind === 'donkey' ? 13 : kind === 'dog' ? 10 : 7;
        const drop = kind === 'dog' || kind === 'goat';
        oval(
          side * 9,
          drop ? 0 : -10,
          5,
          ear,
          drop ? dark : fur,
          2,
          side * 0.45 + beat * 0.06,
        );
        if (!drop)
          oval(side * 9, -11, 2, ear * 0.64, '#da8d7e', 0, side * 0.45);
      }
      if (cow || kind === 'goat')
        for (const side of [-1, 1])
          line(
            [
              side * 6,
              -8,
              side * 14,
              -13,
              side * (ox ? 18 : 13),
              ox ? -21 : -16,
            ],
            '#f1d399',
            ox ? 5 : 3,
          );
    }
    oval(
      0,
      0,
      long ? 12 : 16,
      14,
      kind === 'pen' ? dark : kind === 'duck' ? '#377262' : fur,
      2.5,
    );
    if (long) {
      oval(7, 7, 10, 9, fur);
      oval(10, 11, 10, 7, '#efc19e', 2);
      oval(15, 10, 2, 2, ink);
      oval(-5, -11, 10, 5, horse ? mane : dark, 0, -0.5);
      if (horse) {
        line([5, 6, 14, 3], saddle, 3);
        oval(5, 6, 2, 2, '#ffda68');
      }
    } else if (bird) {
      oval(13, 5, 8, 4, '#fa9335', 1.6);
      if (kind === 'coop')
        for (let n = -1; n <= 1; n++) oval(n * 5, -14, 4, 5, '#e14832');
    } else {
      oval(6, 7, 10, 6, cow || kind === 'pig' ? '#ef9e8a' : cream);
      if (cow || kind === 'pig') {
        oval(4, 7, 1.6, 2, ink);
        oval(11, 7, 1.6, 2, ink);
      } else oval(8, 5, 3, 2, ink);
    }
    for (const x of long || bird ? [3] : [-2, 11]) {
      const blink = i === 9;
      oval(x, -2, 2.6, blink ? 0.7 : 3.8, ink);
      if (!blink) oval(x + 0.8, -3, 1, 1, 'white');
    }
    oval(-6, 3, 3, 1.5, '#e576685e');
    if (kind === 'cat')
      for (let n = -1; n < 2; n++) line([-5, 6 + n, -19, 6 + n * 4], ink, 1);
    c.restore();
    c.restore();
  }
  return sheet;
}
