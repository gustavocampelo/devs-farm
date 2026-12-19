import { hinge, painter } from './pixel';
type Brush = ReturnType<typeof painter>;
const ink = '#321f29',
  white = '#fffaf0',
  milk = '#ffedcb',
  rose = '#f38a81',
  dark = '#54404b',
  gold = '#ffbf39',
  cream = '#ffdfa4';
type Colors = [string, string, string];
const wool: Colors = ['#be9681', '#ffe6c6', '#fff8e5'],
  black: Colors = ['#322635', '#514052', '#826575'],
  pink: Colors = ['#bb5657', '#f89089', '#ffc1a9'],
  yellow: Colors = ['#db7934', '#ffc342', '#ffec83'],
  snow: Colors = ['#bc9996', '#fce6d9', '#fffaf5'];
const coats: Record<string, Colors> = {
  dog: ['#9b4727', '#d98130', '#ffbc53'],
  cat: ['#b14e25', '#ed8936', '#ffd175'],
  pig: pink,
  goat: ['#985331', '#ce8751', '#f8bb73'],
  cattle: snow,
  ox: ['#703029', '#a94f2b', '#e88847'],
  pen: wool,
  rabbit: snow,
  donkey: ['#68525b', '#998685', '#cfb8a4'],
  frog: ['#398051', '#78be43', '#ceeb66'],
  duck: wool,
  coop: snow,
  rooster: ['#883122', '#d76624', '#ffbb46'],
  chick: yellow,
  aviary: ['#255785', '#288fb2', '#65dacc'],
};
function oval(
  p: Brush,
  color: string,
  x: number,
  y: number,
  w: number,
  h: number,
  edge = false,
) {
  const a = w * 0.7,
    b = h * 0.72;
  (edge ? p.outline : p.fill)(
    color,
    x - w,
    y - h * 0.32,
    x - a,
    y - b,
    x - w * 0.32,
    y - h,
    x + w * 0.32,
    y - h,
    x + a,
    y - b,
    x + w,
    y - h * 0.3,
    x + w,
    y + h * 0.32,
    x + a,
    y + b,
    x + w * 0.28,
    y + h,
    x - w * 0.3,
    y + h,
    x - a,
    y + b,
    x - w,
    y + h * 0.3,
  );
}
function form(p: Brush, t: Colors, x: number, y: number, w: number, h: number) {
  oval(p, t[0], x, y, w, h, true);
  oval(p, t[1], x, y - h * 0.16, w - 1, h * 0.81);
  p.fill(
    t[2],
    x - w * 0.86,
    y - h * 0.32,
    x - w * 0.61,
    y - h * 0.68,
    x - w * 0.26,
    y - h + 1,
    x + w * 0.28,
    y - h + 1,
    x + w * 0.57,
    y - h * 0.69,
    x - w * 0.1,
    y - h * 0.63,
    x - w * 0.48,
    y - h * 0.42,
    x - w * 0.8,
    y,
  );
}
function eye(p: Brush, x: number, y: number, blink: boolean, r = 3) {
  if (blink) {
    p.line(ink, x - r, y, x - 1, y + 1, x + r, y);
    p.line(ink, x - r, y - 1, x + r, y - 1);
    return;
  }
  oval(p, ink, x, y, r, r + 1);
  p.line('#955648', x, y + r, x + r - 1, y + r - 1);
  oval(p, white, x - 1, y - 2, 1, 1);
}
function bell(p: Brush, x: number, y: number, color: string) {
  p.outline(
    color,
    x - 11,
    y - 6,
    x + 9,
    y - 3,
    x + 8,
    y + 2,
    x - 5,
    y + 1,
    x - 11,
    y - 2,
  );
  form(p, yellow, x + 3, y + 3, 4, 4);
  p.line(ink, x + 1, y + 5, x + 5, y + 5, x + 3, y + 5, x + 3, y + 7);
}
export const cycle = 12;
export const gestures = 5;
const pace: Record<string, number> = {
  ox: 102,
  cattle: 95,
  donkey: 86,
  pen: 78,
  goat: 69,
  duck: 64,
  aviary: 48,
  chick: 47,
  dog: 57,
  cat: 67,
  rabbit: 53,
  frog: 67,
  pig: 64,
  coop: 60,
};
export function animalFrame(
  kind: string,
  time: number,
  moving: boolean,
  eating = false,
) {
  const ms = pace[kind] ?? 74;
  if (eating) return 24 + (Math.floor(time / (ms + 20)) % cycle);
  if (moving) return cycle + (Math.floor(time / ms) % cycle);
  const phase = Math.floor(time / (ms + 56));
  return (
    [0, 3, 0, 4, 0, 0][Math.floor(phase / cycle) % 6]! * cycle + (phase % cycle)
  );
}
function motion(index: number) {
  const row = Math.floor(index / cycle),
    phase = index % cycle,
    t = (phase * Math.PI) / 6,
    wave = Math.sin(t),
    step = Math.cos(t);
  // Indoor-only poses, generated on demand without expanding the outdoor atlas.
  const rest =
    row === 5
      ? 1
      : row === 6
        ? (1 - Math.cos((phase * Math.PI) / 11)) / 2
        : row === 7
          ? (1 + Math.cos((phase * Math.PI) / 11)) / 2
          : 0;
  const walk = row === 1,
    gesture = Math.sin((phase * Math.PI) / 11) ** 2;
  return {
    walk,
    wave,
    step,
    t,
    rest,
    blink: rest > 0.53 || index === 9 || index === 44 || index === 53,
    tilt: row === 3 ? gesture : row === 7 ? gesture * 0.6 : 0,
    play: row === 4 ? gesture : 0,
    bite: row === 2 ? (1 - step) / 2 : 0,
    lift: walk ? Math.abs(wave) * 3 : wave * 1.35,
  };
}
type Motion = ReturnType<typeof motion>;
type Context = CanvasRenderingContext2D;

export function drawAnimal(c: Context, k: string, index: number) {
  const m = motion(index),
    fur = coats[k] ?? wool;
  const ground = painter(c);
  if (k === 'bee') return bee(c, m);
  const small = ['frog', 'chick', 'aviary', 'rabbit'].includes(k);
  oval(ground, '#29351955', 0, -2, small ? 24 : 32, small ? 6 : 8);
  if (k === 'frog') return frog(c, fur, m);
  if (['duck', 'chick', 'coop', 'rooster', 'aviary'].includes(k))
    return bird(c, k, fur, m);
  const cow = k === 'cattle',
    ox = k === 'ox',
    bovine = cow || ox,
    bunny = k === 'rabbit',
    lamb = k === 'pen',
    donkey = k === 'donkey',
    goat = k === 'goat',
    pig = k === 'pig',
    dog = k === 'dog',
    cat = k === 'cat';
  const hoof = bovine || goat || donkey || pig || lamb;
  const { walk, wave, step, t, tilt, play, blink } = m;
  const bite = m.bite || (cow || lamb || donkey ? play : cat ? play * 0.65 : 0);
  const reach = bunny ? (walk ? Math.max(0, wave) * 14 : play * 7) : 0;
  const lift = m.lift + reach + (lamb || goat ? play * 5 : 0);
  const height = bovine ? 34 : donkey || goat ? 33 : pig ? 20 : bunny ? 19 : 25;
  const width = bovine ? 30 : bunny ? 20 : donkey ? 28 : 24;
  const deep = bovine || lamb ? 18 : cat || goat ? 12 : 15;
  const y = -height - lift + (height - deep) * m.rest;
  const back = -width + 2;
  const body = painter(c, hinge(0, 0, 0, 0, y));
  function leg(front: boolean, far: boolean) {
    const sign = (front ? -1 : 1) * (far ? -1 : 1);
    const swing = walk ? (bunny ? (front ? -1 : 1) : sign) : 0;
    const x = (front ? width - 13 : back + 5) + (far ? 7 : 0);
    const paw = front && !far ? (dog || cat || goat || ox ? play : 0) : 0;
    const toe =
      x +
      (front ? 9 : 6) * m.rest +
      wave * swing * 8 +
      paw * (ox ? 8 + wave * 9 : 10);
    const heel =
      (far ? -6 : 0) - reach - Math.max(0, step * swing) * 6 - paw * 11;
    const knee =
      x -
      (front ? 3 : 8) * m.rest +
      wave * swing * 4 +
      (front ? 2 : -4) +
      paw * 6;
    const middle = (y + heel) / 2 + 3;
    const w = bovine || bunny ? 5 : 4;
    const tone = far ? fur[0] : fur[1];
    ground.outline(
      tone,
      x - w - 1,
      y,
      x + w + 1,
      y,
      knee + w,
      middle,
      toe + w - 1,
      heel - 3,
      toe - w + 1,
      heel - 2,
      knee - w,
      middle,
    );
    ground.line(
      far ? ink : fur[0],
      x - w,
      y + 1,
      knee - w + 1,
      middle,
      toe - w + 2,
      heel - 4,
    );
    if (!far) ground.line(fur[2], knee + 1, middle, knee + 2, middle + 3);
    if (hoof) {
      ground.fill(
        far ? fur[0] : lamb ? dark : milk,
        toe - w + 2,
        heel - 8,
        toe + w - 2,
        heel - 9,
        toe + w - 1,
        heel - 4,
        toe - w + 2,
        heel - 3,
      );
      ground.outline(
        dark,
        toe - w + 1,
        heel - 5,
        toe + w - 1,
        heel - 5,
        toe + w + 1,
        heel - 1,
        toe + w,
        heel,
        toe - w,
        heel,
      );
      ground.line('#aa8270', toe + 1, heel - 4, toe + w - 1, heel - 3);
    } else {
      oval(
        ground,
        far ? '#c59478' : white,
        toe + 2,
        heel - 3,
        bunny && !front ? 10 : 5,
        4,
        true,
      );
      ground.line('#ce9383', toe + 4, heel - 2, toe + 4, heel);
    }
  }
  leg(false, true);
  leg(true, true);
  const tail = painter(
    c,
    hinge(
      back,
      -6,
      -(cat ? 1.48 : dog ? 1.14 : 0) * m.rest +
        (1 - m.rest) *
          ((cat ? -0.03 : dog ? 0.22 : 0.12) * wave +
            (dog ? 0.45 * Math.sin(t * 2) : 0) +
            play * 0.22),
      0,
      y,
    ),
  );
  if (cat) {
    tail.outline(
      fur[1],
      back + 1,
      -2,
      back - 10,
      -3,
      back - 16,
      -10,
      back - 18,
      -28,
      back - 15,
      -37,
      back - 8,
      -39,
      back - 3,
      -36,
      back - 3,
      -31,
      back - 8,
      -29,
      back - 10,
      -25,
      back - 8,
      -13,
      back + 2,
      -8,
    );
    tail.fill(
      cream,
      back - 16,
      -30,
      back - 14,
      -36,
      back - 8,
      -38,
      back - 4,
      -35,
      back - 4,
      -32,
      back - 9,
      -30,
      back - 12,
      -27,
    );
    for (const h of [-23, -17])
      tail.fill(
        fur[0],
        back - 17,
        h,
        back - 10,
        h - 1,
        back - 10,
        h + 2,
        back - 16,
        h + 3,
      );
  } else if (dog) {
    tail.outline(
      fur[1],
      back + 2,
      1,
      back - 9,
      -3,
      back - 16,
      -10,
      back - 18,
      -23,
      back - 15,
      -30,
      back - 10,
      -32,
      back - 6,
      -29,
      back - 7,
      -20,
      back - 5,
      -14,
      back + 4,
      -10,
    );
    tail.fill(
      milk,
      back - 17,
      -22,
      back - 14,
      -29,
      back - 10,
      -31,
      back - 7,
      -28,
      back - 8,
      -20,
      back - 12,
      -23,
      back - 14,
      -20,
    );
    tail.line(
      fur[0],
      back - 15,
      -13,
      back - 8,
      -16,
      back - 7,
      -14,
      back - 14,
      -11,
    );
    tail.line(fur[2], back - 14, -9, back - 8, -5, back - 3, -4);
  } else if (bovine || donkey) {
    tail.outline(
      fur[0],
      back + 2,
      -11,
      back - 5,
      -7,
      back - 8,
      11,
      back - 11,
      14,
      back - 7,
      17,
      back - 4,
      13,
      back - 2,
      -3,
      back + 5,
      -6,
    );
    tail.outline(
      dark,
      back - 7,
      11,
      back - 3,
      14,
      back - 4,
      21,
      back - 9,
      25,
      back - 15,
      24,
      back - 10,
      19,
    );
    tail.line('#a47964', back - 7, 14, back - 8, 20, back - 11, 23);
  } else if (pig) {
    for (const [dx, dy] of [
      [0, 0],
      [0, 1],
      [1, 1],
    ] as const)
      tail.line(
        dx ? rose : ink,
        back,
        -4 + dy,
        back - 8,
        -5 + dy,
        back - 11,
        -12 + dy,
        back - 7,
        -14 + dy,
        back - 6,
        -10 + dy,
        back - 10,
        -8 + dy,
        back - 16,
        -12 + dy,
      );
  } else if (goat)
    tail.outline(
      milk,
      back,
      -1,
      back - 8,
      -11,
      back - 7,
      -18,
      back,
      -14,
      back + 4,
      -7,
    );
  else form(tail, snow, back - 4, -5, 8, 8);
  if (cow) form(body, pink, -12, 15, 10, 6);
  if (lamb) {
    for (let j = 0; j < 13; j++) {
      const a = (j * 2 * Math.PI) / 13;
      form(body, wool, -4 + Math.cos(a) * 19, Math.sin(a) * 13, 9, 8);
    }
    oval(body, wool[1], -4, 0, 23, 16);
    for (const x of [-19, -9, 1, 11])
      body.line(white, x, -4, x + 2, -7, x + 6, -7, x + 7, -6);
  } else {
    form(body, fur, -5, 0, width, deep);
    oval(
      body,
      cat || dog || goat || donkey ? milk : fur[2],
      -2,
      deep * 0.56,
      width * 0.63,
      deep * 0.25,
    );
    if (cow || goat || dog) {
      body.fill(
        cow ? dark : goat ? milk : fur[0],
        back - 5,
        -5,
        back,
        -12,
        back + 10,
        -deep + 1,
        back + 16,
        -deep + 2,
        back + 13,
        -7,
        back + 16,
        0,
        back + 10,
        6,
        back + 4,
        4,
        back + 3,
        -2,
      );
      if (cow) {
        oval(body, dark, 4, -7, 8, 8);
        oval(body, ink, 8, -4, 4, 4);
        oval(body, dark, -8, 4, 3, 3);
      }
    }
    if (cat)
      for (const x of [-19, -12, -5])
        body.fill(fur[0], x, -10, x + 4, -10, x + 2, -1, x, -4);
    if (pig)
      for (const x of [-18, -11, -6])
        oval(body, fur[0], x, -5 + (x % 3) * 2, 2, 2);
  }
  leg(false, false);
  leg(true, false);
  if (!lamb) {
    oval(body, fur[1], back + 5, 4, bunny ? 11 : 8, deep * 0.68);
    body.line(fur[2], back - 1, 1, back + 1, -3, back + 5, -5);
    oval(body, fur[1], width - 13, 4, 7, deep * 0.63);
  } else for (const x of [-17, 8]) form(body, wool, x, 11, 9, 7);
  if (donkey) {
    const crest = 23 * bite;
    body.outline(
      dark,
      6,
      -10,
      8,
      -25 + crest * 0.6,
      12,
      -24 + crest * 0.6,
      14,
      -31 + crest,
      23,
      -34 + crest,
      21,
      -8,
    );
  }
  const dip =
    bite * (height - (donkey ? 2 : bovine ? 7 : goat ? 10 : pig ? 12 : 6)) +
    (pig ? play * 6 : 0);
  const neckX = width - 10;
  const headX = neckX + 6 + bite * 6 - (cat ? 12 : 4) * m.rest;
  const headY =
    y -
    (donkey ? 19 : bovine || goat ? 12 : pig ? 6 : 11) +
    dip +
    m.rest * (pig ? 4 : 8);
  const neck = painter(c, hinge(neckX, y, 0));
  neck.outline(
    fur[1],
    neckX - 10,
    y - 7,
    headX - 8,
    headY - 6,
    headX + 6,
    headY,
    neckX + 4,
    y + 10,
    neckX - 5,
    y + 11,
  );
  oval(body, fur[1], neckX - 4, 0, 9, 11);
  if (cow || goat || cat || dog)
    bell(body, neckX - 4, 6, dog ? '#27888c' : '#c13636');
  const face = painter(
    c,
    hinge(
      0,
      0,
      0.32 * bite - 0.24 * tilt + wave * 0.036 + (pig ? play * 0.24 : 0),
      headX,
      headY - tilt * 3,
    ),
  );
  const flick = tilt * 6 + wave * 2 + (donkey ? play * 6 : 0);
  if (ox && play > 0.4) {
    ground.line('#d99d5e', 19 + wave * 9, -2, 23 + wave * 9, -3);
    ground.line('#f3d78b', 15 + wave * 9, -4, 17 + wave * 9, -5);
  }
  if (ox || goat || cow)
    for (const side of [-1, 1]) {
      const horn = painter(c, (x, z) =>
        hinge(
          0,
          0,
          0.32 * bite - 0.24 * tilt + wave * 0.036,
          headX,
          headY - tilt * 3,
        )(side * x, z),
      );
      if (goat)
        horn.outline(
          '#b69267',
          3,
          -11,
          4,
          -21,
          10,
          -28,
          15,
          -29,
          11,
          -23,
          10,
          -13,
        );
      else if (ox)
        horn.outline(milk, 9, -13, 19, -15, 25, -23, 26, -16, 22, -9, 13, -6);
      else horn.outline(cream, 7, -11, 12, -18, 13, -16, 12, -8);
    }
  if (bunny || donkey) {
    for (const side of [-1, 1]) {
      const tip =
        side * (12 + 16 * m.rest + (side < 0 ? flick + play * 14 : 0));
      const top =
        -(bunny ? 42 : 36) +
        m.rest * 18 +
        (side < 0 ? tilt * 6 + play * 12 : 0);
      const x = side * 7;
      face.outline(
        fur[1],
        x - 5,
        -9,
        tip - 6,
        top + 9,
        tip - 4,
        top + 2,
        tip + 1,
        top,
        tip + 5,
        top + 4,
        tip + 6,
        top + 13,
        x + 4,
        -7,
      );
      face.fill(
        rose,
        x - 2,
        -11,
        tip - 3,
        top + 10,
        tip,
        top + 5,
        tip + 3,
        top + 11,
        x + 2,
        -13,
      );
      face.line(fur[2], tip - 4, top + 8, tip - 2, top + 3, tip + 1, top + 2);
    }
  } else if (cat || pig) {
    for (const side of [-1, 1]) {
      const x = side * 12;
      face.outline(
        fur[1],
        x - 6,
        -6,
        x - 6,
        -15,
        x + side * 3,
        -23 + side * wave,
        x + 6,
        -13,
        x + 6,
        -5,
      );
      face.fill(pig ? fur[0] : rose, x - 4, -10, x + side * 3, -19, x + 4, -9);
    }
  } else if (!dog) {
    for (const s of [-1, 1]) {
      const tip = s * (lamb ? 24 : 22);
      face.outline(
        lamb ? dark : fur[1],
        s * 8,
        -8,
        tip,
        -11 + s * wave,
        tip - 2 * s,
        -3 + tilt * 3,
        s * 14,
        1,
        s * 9,
        -2,
      );
      face.line(rose, s * 12, -5, tip - s * 4, -7 + wave * s);
    }
  }
  if (goat) face.outline(milk, 5, 8, 15, 9, 12, 22, 8, 19, 5, 21);
  const skin = lamb ? black : fur;
  form(face, skin, 0, 0, cat || dog || bunny ? 18 : 15, 15);
  if (dog) {
    face.outline('#8e4224', 8, -13, 14, -16, 20, -12, 20, 1, 15, 3, 12, -7);
    face.outline(
      '#924724',
      -5,
      -13,
      -14,
      -15,
      -21,
      -9,
      -23,
      5 - flick,
      -18,
      10 - flick,
      -12,
      9 - flick,
      -8,
      0,
    );
    face.fill(
      '#c4662d',
      -9,
      -12,
      -15,
      -12,
      -20,
      -6,
      -21,
      2 - flick,
      -17,
      5 - flick,
      -14,
      0,
    );
    face.line('#e88b43', -18, -7, -14, -10, -11, -10);
  }
  if (cat) {
    for (const x of [-5, 0, 5])
      face.fill(fur[0], x, -13, x + 4, -13, x + 2, -6);
    for (const d of [-1, 1])
      for (const n of [-1, 1])
        face.line(dark, d * 11, 6 + n, d * 22, 6 + n * 4);
  }
  if (cow) oval(face, dark, -6, -4, 7, 9);
  if (cow || lamb || donkey || ox) {
    face.line('#ebac75', -9, -5, -6, -7, -4, -7);
    face.line('#ebac75', 8, -6, 11, -5);
  }
  if (bovine || dog || donkey || goat)
    face.fill(milk, 0, -13, 5, -13, 4, -8, 8, 4, 0, 7, 2, -4);
  if (lamb || ox || donkey || goat) {
    const tuft = lamb ? wool : donkey ? black : fur;
    for (const x of [-9, -2, 5])
      form(face, tuft, x, -13 + (x === -2 ? -2 : 0), 6, 5);
  }
  if (lamb || bunny || pig || cat)
    oval(face, lamb ? '#bd7165' : rose, -10, 5, 3, 2);
  eye(face, -5, 0, blink || (play > 0.8 && cat));
  eye(face, 10, 0, blink || (play > 0.8 && cat), 2.5);
  if (bovine || pig || donkey) {
    const snout = pig ? 9 : 11;
    form(face, donkey ? wool : pink, 6, 10 + wave * bite, snout, pig ? 6 : 7);
    for (const x of [2, 11]) oval(face, '#813d3c', x, 10 + wave * bite, 1.5, 2);
    face.line('#783632', 4, 15, 8, 15, 11, 14);
  } else {
    oval(face, lamb ? '#bfa393' : white, 4, 8, 9, 5);
    if (dog && (walk || tilt > 0.1 || play > 0.2)) {
      form(face, pink, 6, 13 + wave, 3, 4);
      face.line('#a73041', 6, 11, 6, 14 + wave);
    }
    face.fill(bunny || cat ? '#c25259' : ink, 1, 5, 8, 5, 7, 7, 5, 9, 3, 8);
    face.line(ink, 1, 10, 3, 11, 5, 9, 7, 11, 10, 10);
    if (bunny) face.line(white, 5, 11, 5, 14);
  }
}
function frog(c: Context, fur: Colors, m: Motion) {
  const { wave, step, walk, play, blink, tilt, bite } = m;
  const hop = walk ? Math.max(0, wave) * 22 : play * 12;
  const p = painter(c, hinge(0, 0, 0, 0, -16 + 3 * m.rest - hop - m.lift));
  const floor = 16 + m.lift + hop * 0.24;
  form(p, fur, -6, -1, 19, 14);
  for (const s of [-1, 1]) {
    const x = s * 16;
    form(p, fur, x - 3, 5, 10, 8);
    p.outline(
      fur[1],
      x - 7,
      3,
      x + 1,
      1,
      x + 5,
      floor - 3,
      x + 10,
      floor - 1,
      x + 8,
      floor + 1,
      x - 4,
      floor,
    );
    p.line(fur[2], x + 2, floor - 3, x + 5, floor - 1);
  }
  form(p, [cream, milk, white], 4, 4, 13 + tilt * 3, 9 + tilt * 4);
  const h = painter(
    c,
    hinge(0, 0, step * 0.05 - tilt * 0.15, 4, -29 + 7 * m.rest - hop - m.lift),
  );
  form(h, fur, 0, 0, 22, 12);
  for (const x of [-11, 11]) {
    form(h, fur, x, -9, 9, 10);
    oval(h, cream, x + 1, -9, 7, 8);
    eye(h, x + 2, -9, blink, 5);
    oval(h, rose, x * 1.36, 3, 3, 2);
  }
  h.line(ink, -10, 4, -6, 6, 9, 6, 14, 3);
  if (bite > 0.1 || tilt > 0.1) {
    const strike = bite || tilt;
    h.line('#d23e64', 6, 6, 6 + 26 * strike, 6 + 18 * strike);
    oval(h, rose, 6 + 26 * strike, 6 + 18 * strike, 3, 2);
  }
  for (const x of [-9, 8]) {
    p.outline(fur[1], x, 7, x + 4, 7, x + 7, floor, x - 2, floor);
    for (const n of [0, 4, 8]) oval(p, fur[2], x + n - 2, floor, 2, 2, true);
  }
}
function bird(c: Context, k: string, fur: Colors, m: Motion) {
  const { walk, wave, step, t, blink, play, tilt } = m;
  const rooster = k === 'rooster',
    hen = k === 'coop' || rooster,
    blue = k === 'aviary',
    duck = k === 'duck',
    chick = k === 'chick';
  const bite = m.bite || (hen || chick ? tilt * 0.8 : 0);
  const y =
    -(hen ? 26 : duck ? 23 : 19) +
    m.rest * (duck ? 10 : 7) -
    m.lift -
    (chick ? play * 7 : 0);
  const body = painter(c, hinge(0, 0, 0, -3, y));
  for (const side of [-1, 1]) {
    const x = side * 7;
    const dx = x + (walk ? side * wave * 7 : 0);
    const floor =
      blue && walk
        ? -9
        : (side > 0 ? -4 : 0) - (walk ? Math.max(0, side * step) * 7 : 0);
    const p = painter(c);
    p.outline(
      gold,
      x - 2,
      y + 6,
      x + 2,
      y + 6,
      dx + 2,
      floor - 4,
      dx + 8,
      floor - 2,
      dx + 7,
      floor,
      dx - 3,
      floor,
      dx - 1,
      floor - 4,
    );
    p.line('#b85124', dx + 2, floor - 2, dx + 4, floor);
  }
  if (hen || blue) {
    for (let i = 0; i < 3; i++) {
      const x = -32 - i * 3,
        z = blue
          ? wave * 3 + 8 - i * 4
          : (rooster ? -38 : -19) + i * 8 + wave * 2;
      body.outline(
        blue ? fur[i]! : i === 0 ? '#174850' : '#296f72',
        -10,
        4,
        x,
        z,
        x - 2,
        z - 5,
        x + 3,
        z - 8,
        -8,
        -9,
      );
      body.line(blue ? '#88e4eb' : '#64b49c', x + 1, z - 5, -20, -5);
    }
  } else body.outline(fur[1], -10, 8, -27, -6, -28, -13, -17, -8, -10, -9);
  form(body, fur, 0, 0, chick ? 17 : 22, 15);
  oval(body, blue ? '#ffb640' : milk, 7, 5, 13, 8);
  const flap =
    blue && walk ? wave * 1.1 : play * Math.sin(t * 2) * 1.2 + wave * 0.12;
  const wing = painter(c, hinge(0, 0, flap, -3, y));
  const plumage = rooster
    ? ['#223347', '#156057', '#48b39c']
    : blue
      ? ['#203970', '#3178b5', '#75d5d5']
      : duck
        ? ['#663d32', '#aa6135', '#eba963']
        : fur;
  wing.outline(
    plumage[0]!,
    -22,
    -4,
    -10,
    -10,
    -3,
    -9,
    2,
    -5,
    3,
    2,
    0,
    7,
    -8,
    9,
    -16,
    7,
    -13,
    5,
    -21,
    4,
    -17,
    1,
    -25,
    0,
  );
  wing.fill(
    plumage[1]!,
    -21,
    -4,
    -9,
    -9,
    -3,
    -8,
    2,
    -3,
    0,
    4,
    -7,
    6,
    -15,
    4,
    -10,
    1,
    -18,
    1,
    -12,
    -2,
  );
  wing.line(plumage[2]!, -15, -5, -8, -7, -4, -6);
  wing.line(plumage[2]!, -10, 0, -7, 1, -4, 0);
  const neck = duck ? (['#14534b', '#21866a', '#62c987'] as Colors) : fur;
  const x = (chick ? 8 : 16) + bite * 10 - m.rest * (duck ? 18 : 7);
  const z =
    y -
    (duck ? 20 : hen ? 18 : 12) +
    bite * (-y - (duck ? 2 : hen ? 1 : 5)) -
    tilt * 4 +
    m.rest * (duck ? 10 : 6);
  body.outline(
    neck[1],
    6,
    -9,
    x - 6,
    z - y - 2,
    x + 8,
    z - y,
    x + 5,
    z - y + 6,
    19,
    4,
    11,
    5,
  );
  if (duck) body.line(white, 8, -5, 14, -2, 21, -3);
  const head = painter(
    c,
    hinge(0, 0, bite * 0.65 - tilt * 0.32 + wave * 0.05, x, z),
  );
  if (hen) {
    for (const i of [-1, 0, 1])
      form(
        head,
        rooster ? ['#9c1517', '#e83e21', '#ff7647'] : pink,
        i * 5,
        -14 + Math.abs(i) * 3,
        4,
        rooster ? 10 : 6,
      );
    form(head, pink, 6, 10, 4, 6);
  } else if (chick)
    head.outline(gold, -6, -10, -11, -19, -3, -15, 0, -20, 3, -11);
  form(head, neck, 0, 0, chick ? 16 : 14, 14);
  if (blue) oval(head, white, 0, 5, 9, 6);
  if (!duck) oval(head, hen ? '#df6954' : '#ff9865', -5, 5, 4, 3);
  eye(head, 3, -2, blink, 3.5);
  const length = duck ? 29 : blue ? 23 : 20;
  head.outline(
    '#e57a21',
    9,
    1,
    15,
    1,
    length,
    5,
    length - 3,
    8 + tilt * 2,
    12,
    9,
    8,
    6,
  );
  head.fill(gold, 10, 2, 15, 2, length - 1, 5, 10, 5);
  head.line('#893e26', 11, 6, length - 2, 6);
  if (duck) head.line(ink, 14, 3, 16, 3);
}

function bee(c: Context, m: Motion) {
  const p = painter(c, hinge(0, 0, 0.1 * m.wave, 0, -21 - m.lift));
  const wing = painter(c, hinge(0, 0, m.wave * 0.72, -2, -29 - m.lift));
  p.outline(ink, -18, -4, -28, 0, -16, 4);
  form(p, yellow, -3, 0, 19, 13);
  for (const x of [-16, -6]) p.fill(dark, x, -8, x + 6, -11, x + 5, 10, x, 9);
  form(p, black, 12, -3, 11, 11);
  p.line(ink, 12, -12, 12, -19, 16, -22);
  oval(p, white, 16, -5, 2, 3);
  oval(wing, '#9ddbe8', -11, -9, 12, 8, true);
  oval(wing, '#eaffff', -10, -9, 9, 6);
  oval(wing, '#caf2f8', -3, -13, 7, 12, true);
  wing.line(white, -7, -14, -5, -20, -2, -22);
}
