import type Phaser from 'phaser';

export function barnFilter(variant: number) {
  return (
    [
      'none',
      'hue-rotate(195deg)',
      'sepia(.5) saturate(.8)',
      'hue-rotate(100deg)',
      'hue-rotate(290deg)',
    ][variant] ?? 'none'
  );
}
export function barnArt(image: HTMLImageElement, variant: number) {
  const sheet = document.createElement('canvas');
  sheet.width = sheet.height = 384;
  const c = sheet.getContext('2d')!;
  c.filter = barnFilter(variant);
  c.drawImage(image, 0, 0, 384, 384);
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

  if (d.barn) {
    const angle = 1.51 * f;
    for (const side of [-1, 1]) {
      const dx = (side * w) / 2,
        width = dx * Math.cos(angle);
      const point = (u: number, v: number) => ({
        x: x + dx - u * width,
        y: y + dx * m - u * width * m + u * 6 * Math.sin(angle) - v * h,
      });
      const corners = [point(0, 0), point(0, 1), point(1, 1), point(1, 0)];
      g.fillStyle(0x9a2418).fillPoints(corners, true);
      for (const u of [0.25, 0.5, 0.75])
        g.lineStyle(1, 0x561b17).strokePoints([point(u, 0), point(u, 1)]);
      g.lineStyle(1.3, 0xffe1ad).strokePoints(corners, true);
      for (const v of [0, 1]) g.strokePoints([point(0, v), point(1, 1 - v)]);
      const handle = point(0.89, 0.49);
      g.fillStyle(0x402c28).fillCircle(handle.x, handle.y, 1.15);
    }
    return;
  }
  const a = w * Math.cos(1.42 * f),
    b = w * m * (1 - f) - w * 0.36 * f;
  panel(0, 1, a, b, 0x164952);
  for (let i = 0; i < 4; i++)
    panel(i * 0.24 + 0.02, i * 0.24 + 0.23, a, b, 0x297d75);
  g.fillStyle(0xffda79).fillCircle(
    x - w / 2 + 0.8 * a,
    y - (w * m) / 2 + 0.8 * b - h * 0.46,
    1.7,
  );
}
