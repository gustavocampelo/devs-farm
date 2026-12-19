import Phaser from 'phaser';
import type { State } from '../../domain/state';
import { chime } from '../barnSounds';

// Separate glyphs follow a curling streamline. Wing poses have a short
// downstroke and a longer glide, staggered across the flock.
const wings = [
  '\\       /\n \\__v__/',
  '  __ __  \n /  v  \\ ',
  '___   ___\n   \\v/   ',
  '__     __\n  \\_v_/  ',
  '   _v_   \n  /   \\  ',
  '  __v__  \n /     \\ ',
  '___   ___\n   \\v/   ',
  '__     __\n  \\_v_/  ',
];
export class Seasons {
  flock: Phaser.GameObjects.Text[] = [];
  breeze: Phaser.GameObjects.Text[] = [];
  smoke: Phaser.GameObjects.Text[] = [];
  private quiet = window.matchMedia('(prefers-reduced-motion: reduce)');
  snow(g: Phaser.GameObjects.Graphics, time: number, heavy: boolean) {
    if (this.quiet.matches) return;
    const cam = this.scene.cameras.main;
    const w = cam.width + 20,
      h = cam.height + 20,
      z = cam.zoom;
    const count = Math.min(320, Math.ceil((w * h) / (heavy ? 3900 : 6900)));
    const wind = 24 * Math.sin(time * 0.00053) + time * 0.009;
    for (let i = 0; i < count; i++) {
      const layer = i % 4;
      const speed =
        (heavy ? 1.25 : 1) * (0.022 + layer * 0.013 + (i % 13) * 0.0009);
      const u =
        (i * 493.18 +
          wind * (0.6 + layer * 0.2) +
          12 * Math.sin(i + time * 0.0011) +
          w) %
        w;
      const v = (i * 213.73 + speed * time) % h;
      const x = cam.midPoint.x + Math.round(u - w / 2) / z,
        y = cam.midPoint.y + Math.round(v - h / 2) / z;
      const r = (2 + layer * 0.9) / z;
      const a = 0.52 + layer * 0.11 + 0.13 * Math.sin(i + time * 0.003);
      g.fillStyle(0x649ac7, a * 0.62).fillRect(
        x - 1 / z,
        y + 1 / z,
        r + 2 / z,
        r + 1 / z,
      );
      if (i % 11 === 3)
        g.fillRect(x - r * 0.65, y + r * 0.4, r * 2.3, r * 0.65).fillRect(
          x + r * 0.2,
          y - r * 0.35,
          r * 0.66,
          r * 2.2,
        );
      g.fillStyle(0xffffff, a).fillRect(x, y, r, r);
      if (i % 11 === 3)
        g.fillRect(x - r * 0.6, y + r * 0.27, r * 2.2, r * 0.5).fillRect(
          x + r * 0.27,
          y - r * 0.6,
          r * 0.5,
          r * 2.2,
        );
    }
  }
  start = 1800;
  level = 0;
  constructor(private scene: Phaser.Scene) {
    const glyph = (text: string, color: string, size: number) =>
      scene.add
        .text(0, 0, text, {
          font: 'bold ' + size + 'px monospace',
          color,
          align: 'center',
          padding: { x: 1, y: 2 },
        })
        .setOrigin(0.5)
        .setDepth(7)
        .setVisible(false);
    for (let j = 0; j < 3; j++)
      this.flock.push(
        glyph('', '#302736', 14)
          .setStroke('#302736', 1.35)
          .setLineSpacing(-6)
          .setShadow(1, 1, '#fff4bc', 0),
      );
    for (let j = 0; j < 36; j++)
      this.breeze.push(
        glyph(j % 12 === 0 ? '»' : j % 3 === 0 ? '·' : '–', '#fffce1', 14),
      );
    for (let j = 0; j < 8; j++)
      this.smoke.push(
        glyph(['~', 'o', '(', ')'][j % 4]!, '#fffbea', 15).setShadow(
          1,
          1,
          '#a5837880',
          1,
        ),
      );
  }
  render(s: State, t: number, x: number, y: number) {
    const cam = this.scene.cameras.main,
      z = cam.zoom,
      w = cam.width / z,
      h = cam.height / z,
      left = cam.midPoint.x - w / 2,
      top = cam.midPoint.y - h / 2;
    if (this.level && s.level > this.level) {
      chime('up');
      const label = this.scene.add
        .text(x, y - 58, '★ Nível ' + s.level + ' ★', {
          font: 'bold 15px sans-serif',
          color: '#ffeb86',
          stroke: '#633923',
          strokeThickness: 4,
        })
        .setDepth(10)
        .setOrigin(0.5);
      this.scene.tweens.add({
        targets: label,
        y: y - 100,
        duration: 2100,
        alpha: 0,
        ease: 'Quad.easeIn',
        onComplete: () => label.destroy(),
      });
      for (let i = 0; i < 14; i++) {
        const angle = (i * Math.PI) / 7;
        const star = this.scene.add
          .text(x, y - 26, i % 2 ? '✦' : '+', {
            font: 'bold 13px monospace',
            color: i % 2 ? '#fff491' : '#ffffff',
          })
          .setDepth(9);
        this.scene.tweens.add({
          targets: star,
          x: x + Math.cos(angle) * 49,
          y: y - 45 + Math.sin(angle) * 40,
          alpha: 0,
          duration: 800 + i * 28,
          ease: 'Quad.easeOut',
          onComplete: () => star.destroy(),
        });
      }
    }
    this.level = s.level;
    this.flock.forEach((bird, i) => {
      const u = (((t + 2800) % 32500) - i * 810) / 12600;
      bird.setVisible(u >= 0 && u < 1);
      if (!bird.visible) return;
      const cycle = (t + i * 123) % 2300;
      const pose = cycle < 1440 ? Math.floor(cycle / 120) % 8 : 2;
      bird
        .setText(wings[pose]!)
        .setScale((i ? 0.58 : 0.72) / Math.sqrt(z))
        .setPosition(
          left - 45 + (w + 90) * u,
          top +
            h * (0.21 + 0.07 * Math.sin(u * 5)) +
            (i === 1 ? 19 : i === 2 ? -21 : 0) +
            3 * Math.cos((t + i * 123) / 160),
        )
        .setAngle(-8 + 9 * Math.sin(u * 7));
    });
    if (t > this.start + 6000) this.start = t + 8000 + Math.random() * 17000;
    for (let i = 0; i < this.breeze.length; i++) {
      const g = this.breeze[i]!,
        lane = Math.floor(i / 12),
        tail = i % 12,
        u = (t - this.start - tail * 44 - lane * 250) / 4650;
      g.setVisible(u > 0 && u < 1);
      if (!g.visible) continue;
      const a = 2 * Math.PI * Phaser.Math.Clamp((u - 0.42) * 6, 0, 1),
        r = lane === 1 ? 0 : 20;
      const bx = (w + 80) * u + Math.sin(a) * r,
        by = Math.sin(10 * u + lane * 0.65) * 11 + r * (1 - Math.cos(a));
      g.setPosition(left - 40 + bx, top + h * 0.48 + lane * 15 + by)
        .setRotation(
          Math.atan2(
            110 * Math.cos(10 * u + lane * 0.65) + r * 38 * Math.sin(a),
            w + 80 + (a > 0 && a < Math.PI * 2 ? r * 38 * Math.cos(a) : 0),
          ),
        )
        .setScale(0.96)
        .setAlpha((1 - tail / 13) * Math.min(1, u * 9, (1 - u) * 8) * 0.93);
    }
    const n = 8 + s.house,
      scale = n * 0.04;
    this.smoke.forEach((g, i) => {
      const u = (t / 4300 + i / 8) % 1;
      g.setVisible(true)
        .setPosition(
          201 * scale +
            u * (25 + 10 * Math.sin(t / 1300)) +
            Math.sin(10 * u + t / 800) * 5,
          16 * (n - 1) + 30 - 566 * scale - u * 82,
        )
        .setScale(0.48 + u * 0.95)
        .setAlpha((1 - u) * 0.85)
        .setRotation(u * 2);
    });
  }
}
