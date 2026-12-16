const ink = '#3d2834';
export function rabbit(c: CanvasRenderingContext2D, i: number) {
  const t = (i * Math.PI) / 6,
    wave = Math.sin(t),
    moving = i >= 12 && i < 24,
    eat = i >= 24;
  c.lineJoin = 'round';
  c.lineCap = 'round';
  function path(d: string, fill: string, width = 1.8, edge = ink) {
    const p = new Path2D(d);
    if (fill) {
      c.fillStyle = fill;
      c.fill(p);
    }
    if (width) {
      c.strokeStyle = edge;
      c.lineWidth = width;
      c.stroke(p);
    }
  }
  function dot(
    x: number,
    y: number,
    w: number,
    h: number,
    color: string,
    angle = 0,
    edge = 0,
  ) {
    c.beginPath();
    c.ellipse(x, y, w, h, angle, 0, Math.PI * 2);
    c.fillStyle = color;
    c.fill();
    if (edge) {
      c.lineWidth = edge;
      c.strokeStyle = ink;
      c.stroke();
    }
  }
  const eye = (x: number, y: number) => {
    dot(x, y, 3, i === 9 ? 0.55 : 3.6, ink);
    if (i !== 9) dot(x + 1, y - 1, 1.2, 1.2, 'white');
  };
  const hop = moving ? Math.max(0, Math.sin(t)) * 15 : 0;
  c.translate(0, -hop);
  dot(-26, -22, 9, 9, '#fffaf2', 0, 2);
  dot(-8, -22, 22, 20, '#e8cbbb', 0.28, 2);
  dot(-5, -24, 19, 16, '#fff4df');
  dot(-13, -18, 14, 15, '#f8e3cf', 0, 1.5);
  dot(-15, -22, 9, 8, '#fff4e5');
  const reach = moving ? wave * 6.6 : 0;
  const arm = 'M6 -22 Q7 -10 ' + (12 + reach) + ' -5';
  path(arm, '', 10, ink);
  path(arm, '', 7, '#fff4df');
  dot(5, -21, 6, 8, '#fff4df');
  for (const x of [-10, 12])
    dot(
      x + (x > 0 ? reach : -reach * 0.76),
      -4,
      x < 0 ? 13 : 7,
      4,
      '#fffafa',
      -0.12,
      2,
    );
  c.translate(15, eat ? -20 + wave * 2 : -33 + wave * 1.4);
  c.rotate(eat ? 0.52 : moving ? -0.14 * wave : 0);
  for (const k of [-1, 1]) {
    const a = k * 0.27 - 0.35 + wave * 0.09 - (moving ? 0.38 : 0);
    c.save();
    c.translate(k * 5, -8);
    c.rotate(a);
    dot(0, -15, 6, 19, '#fff5e3', 0, 2);
    dot(0, -16, 3, 14, '#ee9999');
    dot(-1, -18, 1, 10, '#ffd2bf');
    c.restore();
  }
  dot(0, 0, 17, 15, '#fff4df', 0, 2);
  dot(7, 6, 10, 7, '#fffcf2');
  eye(6, -2);
  dot(-2, 4, 4, 2, '#f6b29d');
  dot(16, 4, 2.5, 2, '#cd7874');
  path('M13 7L16 7L15 11L13 11Z', 'white', 1);
  for (const n of [-1, 1]) path('M4 6l-16 ' + n * 4, '', 0.9, '#956258');
}
