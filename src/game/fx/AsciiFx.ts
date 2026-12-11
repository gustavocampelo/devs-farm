import Phaser from 'phaser';

type Particle = {
  text: Phaser.GameObjects.BitmapText;
  vx: number;
  vy: number;
  life: number;
  duration: number;
};
export class AsciiFx {
  private pool: Particle[] = [];
  private scene: Phaser.Scene;
  reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  constructor(scene: Phaser.Scene) {
    this.scene = scene;
  }
  burst(x: number, y: number, symbols: string, tint = 0xf3dda0, amount = 14) {
    if (this.reduced) amount = Math.min(3, amount);
    for (let n = 0; n < amount; n++) {
      let p = this.pool.find((p) => p.life <= 0);
      if (!p) {
        if (this.pool.length >= 400) return;
        p = {
          text: this.scene.add.bitmapText(0, 0, 'font', '', 12).setDepth(2000),
          vx: 0,
          vy: 0,
          life: 0,
          duration: 0,
        };
        this.pool.push(p);
      }
      p.text
        .setPosition(x, y)
        .setText(symbols[n % symbols.length]!)
        .setTint(tint)
        .setAlpha(1)
        .setVisible(true);
      p.vx = Math.cos(n * 2.4) * (12 + (n % 5) * 4);
      p.vy = -25 - (n % 4) * 8;
      p.life = p.duration = 700 + (n % 5) * 100;
    }
  }
  update(dt: number) {
    for (const p of this.pool) {
      if (p.life <= 0) continue;
      p.life -= dt;
      p.text.x += (p.vx * dt) / 1000;
      p.text.y += (p.vy * dt) / 1000;
      p.vy += dt * 0.025;
      p.text.setAlpha(Math.max(0, p.life / p.duration));
      if (p.life <= 0) p.text.setVisible(false);
    }
  }
}
