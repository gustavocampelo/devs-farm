import type Phaser from 'phaser';
export function barnArt(variant: number) {
  const sheet = document.createElement('canvas');
  sheet.width = 160;
  sheet.height = 168;
  const c = sheet.getContext('2d')!,
    ink = '#492835',
    trim = '#ffe2a1',
    red = ['#bf4530', '#8f6348', '#498783', '#495780', '#984764', '#b16d32'][
      variant % 6
    ]!;
  const rect = (x: number, y: number, w: number, h: number, color: string) => {
    c.fillStyle = color;
    c.fillRect(x, y, w, h);
  };
  const shape = (d: string, f: string, stroke = ink, w = 3) => {
    const p = new Path2D(d);
    if (f) {
      c.fillStyle = f;
      c.fill(p);
    }
    c.strokeStyle = stroke;
    c.lineWidth = w;
    c.lineJoin = 'round';
    c.stroke(p);
  };
  shape('M7 139L70 108L155 135L93 167Z', '#25342455', '#25342444');
  shape('M13 117L76 86V110L13 143Z', '#60343a');
  shape('M12 73L25 46L55 36L83 61L97 99V164L12 139Z', red);
  shape('M97 99L148 73V136L97 164Z', '#883739');
  for (let i = 0; i < 10; i++)
    shape(
      'M' + (16 + 8 * i) + ' ' + (77 + i * 2.35) + 'v60',
      '',
      '#54253680',
      2,
    );
  for (let i = 0; i < 6; i++)
    shape('M' + (101 + 8 * i) + ' ' + (101 - i * 4) + 'v56', '', '#492535', 2);
  shape('M9 73L23 40L54 28L86 58L101 102L91 99L78 64L53 40L30 48L17 76Z', trim);
  shape('M54 28L105 4L137 33L86 58Z', '#749196');
  shape('M86 58L137 33L155 76L101 102Z', '#425468');
  for (let n = 1; n <= 6; n++)
    shape(
      'M' + (55 + n * 7) + ' ' + (29 - n * 3.4) + 'l30 28l15 40',
      '',
      '#b3d1c780',
      2,
    );
  shape('M86 58L137 33M102 100L153 75', '', '#aabab0', 3);
  shape('M15 76L92 99V161L15 138Z M96 100L148 76V135L96 163Z', '', trim, 5);
  shape(
    'M20 85L38 90V139L20 134Z M71 100L88 105V155L71 150Z M106 102L140 85V133L106 150Z',
    '',
    '#f4c680',
    3,
  );
  shape(
    'M20 85L38 139M38 90L20 134M71 100L88 155M88 105L71 150M106 102L140 133M140 85L106 150',
    '',
    '#f4c680',
    3,
  );
  shape('M40 54L66 62V84L40 76Z', '#352d43', trim, 4);
  for (let i = 0; i < 12; i++)
    rect(
      42 + i * 2,
      66 + Math.floor(i * 0.6 + Math.sin(i) * 2),
      2,
      9,
      i % 2 ? '#db8441' : '#ffe17a',
    );
  shape('M39 88L69 97V155L39 146Z', '#693032', ink, 4);
  shape('M40 89L68 97V154L40 146Z M40 89L68 154M68 97L40 146', '', trim, 3);
  rect(74, 104, 8, 13, ink);
  rect(75, 106, 6, 8, '#ffbc48');
  rect(76, 106, 3, 7, '#fff398');
  return sheet;
}
export type Passage = {
  room: 'Quarto' | 'Celeiro';
  x: number;
  y: number;
  width: number;
  height: number;
  slope: number;
  front: { x: number; y: number };
  barn: boolean;
};
export function hinge(g: Phaser.GameObjects.Graphics, d: Passage, f: number) {
  const { x, y, width: w, height: h, slope: m } = d;
  const panel = (
    u: number,
    v: number,
    a: number,
    b: number,
    color: number,
    alpha = 1,
  ) => {
    const local = (t: number, r: number) => ({
      x: x - w / 2 + t * a,
      y: y - (w * m) / 2 + t * b - r * h,
    });
    g.fillStyle(color, alpha).fillPoints(
      [local(u, 0), local(v, 0), local(v, 1), local(u, 1)],
      true,
    );
  };
  g.clear();
  panel(0, 1, w, w * m, 0x351f30);
  for (let i = 0; i < 8; i++) {
    const u = i / 8;
    g.fillStyle(0xffab45, (i + 1) * 0.072 * f).fillPoints(
      [0, 1, 1, 0].map((v, j) => ({
        x: x + (v - 0.5) * w * 0.92,
        y: y + (v - 0.5) * w * m - h * (1 - u - (j > 1 ? 0.125 : 0)),
      })),
      true,
    );
  }
  for (let i = 1; i <= 3; i++)
    g.fillStyle(0xffdf8d, 0.6 * f).fillCircle(
      x + w * (i / 6 - 0.22),
      y - h * (0.2 + i * 0.1 + f * 0.13),
      0.85,
    );
  g.fillStyle(0xffcb5e, 0.24 * f).fillTriangle(
    x - w / 2,
    y - (w * m) / 2,
    x + w / 2,
    y + (w * m) / 2,
    x - 10,
    y + 21,
  );
  const a = w * Math.cos(1.42 * f),
    b = w * m * (1 - f) - w * 0.36 * f;
  panel(0, 1, a, b, d.barn ? 0x692636 : 0x164952);
  for (let i = 0; i < 4; i++)
    panel(i * 0.24 + 0.02, i * 0.24 + 0.23, a, b, d.barn ? 0xab4433 : 0x297d75);
  g.fillStyle(0xffda79).fillCircle(
    x - w / 2 + 0.8 * a,
    y - (w * m) / 2 + 0.8 * b - h * 0.46,
    1.7,
  );
}
