import { coat } from '../domain/haven';
const ink = '#3d2834',
  cream = '#fff0cd',
  gold = '#ffc766';
export function rise(frame: number) {
  const wave = Math.sin((frame * Math.PI) / 6);
  return frame >= 12 && frame < 24 ? Math.abs(wave) * 3 : wave * 1.1;
}
export function companion(
  c: CanvasRenderingContext2D,
  i: number,
  tack: number[],
  rabbit: boolean,
) {
  const t = (i * Math.PI) / 6,
    wave = Math.sin(t),
    moving = i >= 12 && i < 24,
    eat = i >= 24;
  const [hide, saddle, mane, tail] = tack.map((n) => coat[n]!) as [
    string,
    string,
    string,
    string,
  ];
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
  if (rabbit) {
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
    return;
  }
  const lift = rise(i);
  function leg(front: boolean, far: boolean) {
    const phase = t + (front ? Math.PI : 0) + (far ? Math.PI : 0),
      s = moving ? Math.sin(phase) : 0,
      l = moving ? Math.max(0, Math.cos(phase)) : 0;
    c.save();
    c.translate((front ? 15 : -20) + (far ? 4 : 0), -36 - lift);
    const knee = (front ? 2 : -5) + s * 6,
      foot = 12 * s,
      ground = 33 + lift - l * 10;
    const limb =
      'M0 0 L' + knee + ' ' + (18 - l * 4) + ' L' + foot + ' ' + ground;
    path(limb, '', 8, ink);
    path(limb, '', 5, far ? '#67434a' : hide);
    dot(knee, 18 - l * 4, 3.8, 4, far ? '#67434a' : hide);
    dot(foot, ground - 4, 3, 4, far ? '#bc9280' : cream);
    dot(foot + 1, ground, 5, 3, ink, 0.1);
    c.restore();
  }
  leg(false, true);
  leg(true, true);
  c.save();
  c.translate(-23, -43 - lift);
  c.rotate(0.13 * wave + (moving ? 0.26 : 0));
  path(
    'M3 2 Q-10 -9 -16 9 C-20 19 -18 29 -30 31 Q-23 32 -18 29 L-23 35 Q-7 32 -7 18 Q-7 9 3 8Z',
    tail,
  );
  path('M-3 2 Q-12 2 -13 15 T-21 29 M-6 8 Q-9 14 -10 22', '', 2, '#fff1cd66');
  c.restore();
  c.save();
  c.translate(0, -lift);
  path(
    'M-31 -32 C-34 -45 -24 -52 -12 -48 Q1 -44 13 -49 Q31 -46 23 -31 C18 -21 -2 -21 -14 -25 Q-28 -19 -31 -32Z',
    hide,
    2.4,
  );
  path('M-29 -37 Q-24 -48 -13 -43 Q-26 -40 -25 -29Z', '#fff2c750', 0);
  path('M-18 -26Q4 -29 21 -36Q15 -20 -18 -26', '#54253659', 0);
  c.restore();
  leg(false, false);
  leg(true, false);
  c.translate(0, -lift);
  dot(-19, -33, 9, 9, hide);
  dot(15, -35, 8, 10, hide);
  c.save();
  c.translate(13, -39);
  c.rotate(eat ? 1.1 + wave * 0.12 : wave * (moving ? 0.09 : 0.028));
  path('M-6 -4 Q0 -35 16 -34 L20 -22 Q10 -16 11 1 Q7 13 -3 11', hide);
  path('M-4 3 Q-1 -17 9 -23 L4 -4Z', '#fff2c34f', 0);
  path(
    'M15 -30 Q3 -41 -5 -20 L-12 -14 L-6 -14 L-12 -7 Q0 -6 4 -18 L6 -14 Q7 -25 15 -30',
    mane,
  );
  path('M-7 -13Q1 -17 4 -28', '', 2, '#fff7d54d');
  path(
    'M12 -30L8 -42Q16 -40 17 -32L23 -40L23 -28Q30 -25 36 -13Q39 -3 28 -3L16 -14C4 -14 4 -29 12 -30Z',
    hide,
    2,
  );
  path('M23 -28L27 -24L33 -11L29 -10Z', cream, 0);
  dot(30, -9, 8, 6, '#eda982', 0.43);
  dot(34, -10, 1.8, 1.4, ink);
  path('M10 -31Q14 -38 28 -31L21 -30L23 -26L12 -27Z', mane);
  eye(20, -22);
  path('M14 -29L18 -14L28 -9L33 -15 M18 -14L9 -20', '', 2.4, '#643632');
  dot(18, -14, 2.5, 2.5, gold, 0, 1);
  c.restore();
  path('M-16 -47Q-3 -44 11 -49L10 -30Q-4 -26 -16 -31Z', saddle);
  path('M-14 -43L-14 -33Q-3 -29 8 -32L9 -47', '', 1.6, gold);
  path('M-15 -53Q-4 -46 9 -53L11 -46Q-5 -39 -15 -46Z', '#703d31');
  path('M-2 -43L-2 -28', '', 3, ink);
  dot(-2, -27, 4, 3, gold, 0, 1);
  if (!eat) path('M31 -53 Q20 -43 12 -57 L6 -50', '', 1.8, '#472635');
}
