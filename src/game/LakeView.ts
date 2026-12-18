import type Phaser from 'phaser';
import type { State } from '../domain/state';
import { paintPond, line, stock } from './pond';
import { gridToWorld } from './rendering/isometric';

type Pond = State['objects'][number];
type Point = { x: number; y: number };
const source = (scene: Phaser.Scene, name: string) =>
  scene.textures.get(name).getSourceImage() as HTMLImageElement;
export function lakeView(
  scene: Phaser.Scene,
  plots: Phaser.GameObjects.Container,
  o: Pond,
  p: Point,
) {
  const base = source(scene, 'lagoon'),
    fish = source(scene, 'shoal');
  const img = scene.add
    .image(p.x, p.y, 'lagoon')
    .setName(o.id)
    .setFlipX(!!o.rotation)
    .setDepth(-3)
    .setDisplaySize(264, 176);
  plots.add(img);
  const key = 'water:' + o.id;
  let last = -Infinity,
    tex: Phaser.Textures.CanvasTexture | null = null,
    qty = -1;
  img.once('destroy', () => {
    if (tex) scene.textures.remove(key);
  });
  return (ms: number, now: number) => {
    const n = stock(o, now);
    if (ms - last < 65 && n === qty) return;
    if (!tex) {
      tex = scene.textures.createCanvas(key, 384, 256);
      if (!tex) return;
      tex.context.scale(0.5, 0.5);
      img.setTexture(key).setDisplaySize(264, 176);
    }
    last = ms;
    qty = n;
    const ctx = tex.context;
    ctx.clearRect(0, 0, 768, 512);
    paintPond(ctx, base, fish, ms / 1000 + Math.abs(p.x * 0.03), n);
    tex.refresh();
  };
}
export class Tackle {
  private tex: Phaser.Textures.CanvasTexture;
  private image: Phaser.GameObjects.Image;
  private fish: HTMLImageElement;
  constructor(scene: Phaser.Scene) {
    this.tex = scene.textures.createCanvas('tackle', 512, 448)!;
    this.image = scene.add
      .image(0, 0, 'tackle')
      .setDepth(1.5)
      .setVisible(false)
      .setScale(0.5);
    this.fish = source(scene, 'shoal');
  }
  hide() {
    this.image.setVisible(false);
  }
  draw(actor: Point, o: Pond, ms: number, species?: number) {
    const p = gridToWorld(o.x + 1.5, o.y + 1.5);
    const dx = p.x - actor.x,
      dy = p.y - actor.y;
    this.image
      .setPosition(actor.x, actor.y)
      .setVisible(true)
      .setFlipX(dx < 0);
    const c = this.tex.context;
    c.clearRect(0, 0, 512, 448);
    c.save();
    c.translate(256, 224);
    c.scale(2, 2);
    line(c, this.fish, ms, species, Math.abs(dx) * 0.86, dy * 0.86);
    c.restore();
    this.tex.refresh();
  }
}
