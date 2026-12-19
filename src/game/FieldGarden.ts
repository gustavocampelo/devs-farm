import { lakeView } from './LakeView';
import type Phaser from 'phaser';
import { trees } from '../content/catalog';
import { growth } from '../domain/engine';
import type { State } from '../domain/state';
import { cropPicture, orchardStage, scenery } from './garden';
import { gridToWorld as iso } from './rendering/isometric';

// Coordinates on 216 px tiles, from the upper left corner.
const lights: Record<string, Array<[number, number]>> = {
  'winter-pine': [
    [105, 26],
    [120, 87],
    [76, 114],
    [140, 142],
    [92, 165],
    [164, 165],
  ],
  'winter-lamp': [[107, 72]],
  'winter-deer': [[48, 68]],
  'winter-ginger': [
    [57, 147],
    [149, 143],
    [75, 85],
  ],
  'winter-gifts': [
    [115, 39],
    [62, 109],
  ],
  'winter-globe': [
    [77, 57],
    [136, 72],
    [117, 121],
  ],
  'winter-arch': [
    [112, 64],
    [48, 130],
    [181, 124],
  ],
};
type Point = { x: number; y: number };
type Item = State['objects'][number];
type Tick = (ms: number, now: number) => void;

// Instances live exactly as long as the plots container's current children.
// Only visible plants update, using the farm clock even when the tab resumes.
export class FieldGarden {
  private motions: { point: Point; tick: Tick }[] = [];
  private reduced = window.matchMedia('(prefers-reduced-motion: reduce)')
    .matches;
  private last = -Infinity;
  private canopies: Phaser.GameObjects.Image[] = [];
  private shade: Phaser.GameObjects.Graphics;
  canopyAt(point: Point) {
    let top: Phaser.GameObjects.Image | undefined;
    for (const img of this.canopies) {
      if (top && img.depth <= top.depth) continue;
      const u =
        ((point.x - img.x) * (img.flipX ? -1 : 1)) / img.displayWidth + 0.5;
      const v = (point.y - img.y) / img.displayHeight + img.originY;
      if (u < 0 || u >= 1 || v < 0 || v >= 1) continue;
      if (
        (this.scene.textures.getPixelAlpha(
          Math.floor(u * img.frame.width),
          Math.floor(v * img.frame.height),
          img.texture.key,
          img.frame.name,
        ) ?? 0) > 100
      )
        top = img;
    }
    return top?.name;
  }
  private shadow(p: Point, w: number) {
    this.shade
      .fillStyle(0x354519, 0.21)
      .fillEllipse(p.x + 2, p.y + 1, w, w * 0.32)
      .fillStyle(0x352a19, 0.19)
      .fillEllipse(p.x, p.y + 2, w * 0.64, w * 0.2);
  }
  constructor(
    private scene: Phaser.Scene,
    private plots: Phaser.GameObjects.Container,
  ) {
    this.shade = scene.add.graphics().setDepth(-1.5);
    plots.add(this.shade);
  }
  update(ms: number, now: number) {
    if (ms - this.last < (this.reduced ? 200 : 32)) return;
    this.last = ms;
    const view = this.scene.cameras.main.worldView;
    for (const { point: p, tick } of this.motions)
      if (
        p.x > view.left - 180 &&
        p.x < view.right + 180 &&
        p.y > view.top - 120 &&
        p.y < view.bottom + 200
      )
        tick(this.reduced ? 0 : ms, now);
  }
  private image(p: Point, key: string, frame: number, size: number) {
    const img = this.scene.add
      .image(p.x, p.y, key, frame)
      .setOrigin(0.5, 1)
      .setDisplaySize(size, size)
      .setDepth(p.y);
    this.plots.add(img);
    return img;
  }
  private flecks(p: Point) {
    const dust = this.scene.add
      .graphics()
      .setPosition(p.x, p.y)
      .setDepth(p.y + 0.04);
    this.plots.add(dust);
    return dust;
  }
  private sparkle(
    g: Phaser.GameObjects.Graphics,
    x: number,
    y: number,
    t: number,
    color: number,
  ) {
    const k = Math.pow(Math.max(0, Math.sin(t)), 5);
    if (k < 0.04) return;
    g.fillStyle(color, k)
      .fillRect(x - 3 * k, y, 6 * k, 1)
      .fillRect(x, y - 4 * k, 1, 8 * k)
      .fillRect(x - 1, y - 1, 3, 3);
  }
  private petals(
    g: Phaser.GameObjects.Graphics,
    t: number,
    size: number,
    color: number,
  ) {
    for (let i = 0; i < 3; i++) {
      const f = (t * 0.16 + i / 3) % 1;
      const x = size * (0.28 * Math.sin(i * 4 + f * 3) + f * 0.16),
        y = size * (f * 0.65 - 0.71);
      g.fillStyle(color, Math.sin(f * Math.PI)).fillEllipse(
        x,
        y,
        2 + Math.abs(Math.cos(f * 10)) * 1.8,
        2,
      );
    }
  }
  plant(tile: State['tiles'][number], order: number, now: number) {
    const p = iso(tile.x, tile.y);
    this.image(
      p,
      'land',
      tile.watered ? 14 : tile.state === 'virgin' ? 12 : 13,
      66,
    )
      .setDisplaySize(66, 54)
      .setOrigin(0.5, 0.69)
      .setDepth(-5)
      .setFlipX(!!tile.rotation);
    if (!tile.cropId && order < 0) return;
    const crop = tile.cropId;
    const label = this.scene.add
      .text(p.x, p.y - (crop ? 42 : 17), String(order + 1), {
        font: 'bold 10px monospace',
        resolution: 2,
        color: '#fff9ce',
        backgroundColor: '#315446',
        padding: { x: 3, y: 1 },
      })
      .setOrigin(0.5)
      .setDepth(99999);
    this.plots.add(label);
    if (!crop) return;
    const plant = this.image(p, 'sprouts', 0, 18)
      .setY(p.y + 6)
      .setFlipX(!!tile.rotation);
    const dust = this.flecks(p);
    let stage = -1,
      lastSecond = -1,
      bloom = -Infinity;
    const tick: Tick = (ms, clock) => {
      const state = growth(tile, clock);
      const sec = state.rotten ? -1 : Math.ceil(state.remaining / 1000);
      if (stage !== state.stage) {
        const pic = cropPicture(crop, state.stage);
        plant.setTexture(pic.sheet, pic.slot);
        if (stage >= 0 && ms) bloom = ms;
        stage = state.stage;
      }
      if (state.rotten) {
        label
          .setVisible(true)
          .setText('! Apodreceu')
          .setBackgroundColor('#703421');
        plant.setTint(0x976648).setDisplaySize(39, 19).setAngle(12);
        dust
          .clear()
          .lineStyle(2, 0x69472a)
          .lineBetween(-9, -12, 0, -17)
          .lineBetween(0, -17, 5, -12);
        for (let j = 0; j < 3; j++)
          dust
            .fillStyle(0x44252b)
            .fillRect(
              11 * Math.sin(ms * 0.003 + j * 2),
              -20 + 3 * Math.cos(ms * 0.005 + j),
              2,
              2,
            );
        return;
      }
      if (lastSecond !== sec) {
        if (state.ready) label.setVisible(false);
        else
          label.setText(
            Math.floor(sec / 60) + ':' + String(sec % 60).padStart(2, '0'),
          );
        lastSecond = sec;
      }
      const t = ms * 0.001 + p.x * 0.027 + p.y * 0.05 + 100;
      const f = Math.max(
        0,
        1 - state.remaining / Math.max(1, tile.readyAt! - tile.plantedAt!),
      );
      const lift = Math.max(0, 1 - (ms - bloom) / 750);
      const size =
        (stage === 4 ? 42 : 16 + 22 * f) *
        (1 + 0.15 * Math.sin(lift * Math.PI));
      plant
        .setDisplaySize(size, size)
        .setAngle(ms ? 2.3 * Math.sin(t * 2) + 0.7 * Math.sin(t * 5) : 0);
      dust.clear();
      if (stage === 3 && ms) this.petals(dust, t, size, 0xffe7af);
      if (state.ready) {
        const py = -23 + Math.sin(t * 2);
        dust
          .fillStyle(0x61351c)
          .fillCircle(15, py, 5.2)
          .fillStyle(0xffd15d)
          .fillCircle(15, py, 4.3);
        dust
          .lineStyle(1.5, 0x5b3c20)
          .lineBetween(12.6, py, 14.5, py + 2)
          .lineBetween(14.5, py + 2, 17.3, py - 2);
        this.sparkle(dust, 12, py - 4, t * 2.4, 0xfff3a5);
      }
      if (lift > 0)
        for (let i = 0; i < 6; i++)
          dust
            .fillStyle(0xfff8bf, lift)
            .fillRect(
              Math.cos(i) * 22 * (1 - lift),
              -16 + Math.sin(i) * 21 * (1 - lift),
              2,
              2,
            );
    };
    tick(0, now);
    this.motions.push({ point: p, tick });
  }
  private orchard(o: Item, p: Point, tree: number, now: number) {
    const size = 98 + 24 * (o.tier ?? 0);
    this.shadow(p, size * 0.55);
    const img = this.image(p, 'grove', tree, size)
      .setOrigin(0.5, 0.91)
      .setName(o.id)
      .setFlipX(!!o.rotation);
    this.canopies.push(img);
    const dust = this.flecks(p);
    let stage = -1,
      start = -Infinity;
    const tick: Tick = (ms, clock) => {
      const next = orchardStage(o.due, clock);
      if (next !== stage) {
        if (stage >= 0 && ms) start = ms;
        stage = next;
        img.setFrame(tree + 6 * stage);
      }
      const t = ms * 0.001 + p.x * 0.023 + p.y * 0.033 + 100;
      const gust = ms
        ? Math.sin(t * 1.6) * (0.8 + 0.6 * Math.sin(t * 0.41))
        : 0;
      const w =
        size *
        (1 +
          0.004 * gust +
          0.04 * Math.sin(Math.PI * Math.min(1, (ms - start) / 970)));
      img.setDisplaySize(w, w * (1 - 0.003 * gust));
      if (!this.scene.tweens.isTweening(img)) img.setAngle(gust);
      dust.clear();
      if (stage === 1 && ms)
        this.petals(
          dust,
          t,
          size,
          [0xfff5d5, 0xffb3b6, 0xffe9cc, 0xff94bd, 0xffe845, 0xaadeff][tree]!,
        );
      if (stage === 2) {
        this.sparkle(dust, -size * 0.22, -size * 0.59, t * 1.7, 0xfff9cc);
        this.sparkle(
          dust,
          size * 0.24,
          -size * 0.42,
          t * 1.7 + 2,
          tree === 5 ? 0xaafaff : 0xffec92,
        );
      }
    };
    tick(0, now);
    this.motions.push({ point: p, tick });
  }
  object(o: Item, p: Point, now: number) {
    if (o.itemId === 'lake') {
      this.motions.push({
        point: p,
        tick: lakeView(this.scene, this.plots, o, p),
      });
      return;
    }
    const tree = trees.indexOf(o.itemId);
    if (tree >= 0) return this.orchard(o, p, tree, now);
    const art = scenery(o.itemId);
    if (!art) return;
    const { kind, rare, origin, width, height, path, water, light, sway } = art;
    const festive = art.sheet === 'christmas';
    const rotor = kind === 20;
    const img = this.image(
      p,
      rotor ? 'land' : art.sheet,
      rotor ? 9 : art.slot,
      width,
    )
      .setOrigin(0.5, origin)
      .setDisplaySize(width, height)
      .setDepth(
        path || kind === 21
          ? -4
          : o.itemId === 'lake'
            ? -3
            : kind === 13
              ? 90000 + p.y
              : p.y,
      )
      .setName(o.id)
      .setFlipX(!!o.rotation);
    if (!path && kind !== 21 && o.itemId !== 'lake')
      this.shadow(p, width * 0.66);
    if (
      festive ||
      sway ||
      rare >= 0 ||
      kind === 8 ||
      kind === 20 ||
      kind === 24
    )
      this.canopies.push(img);
    const sign = o.rotation ? -1 : 1;
    if (rotor) {
      const tint = [0xffffff, 0xafdfff, 0xffda92, 0xafffc8, 0xffb4f4][
        Number(o.itemId.split('-')[2])
      ]!;
      const blade = this.image(p, 'land', 10, width * 0.89)
        .setOrigin(0.5)
        .setPosition(p.x + sign * width * 0.026, p.y - height * (origin - 0.46))
        .setDepth(p.y + 0.01)
        .setTint(tint);
      img.setTint(tint);
      this.motions.push({
        point: p,
        tick: (ms) => blade.setAngle(sign * (ms * 0.025 + p.y)),
      });
      return;
    }
    if (festive) {
      const bulbs = lights[o.itemId];
      if (!bulbs) return;
      const glow = this.flecks(p);
      const tick: Tick = (ms) => {
        glow.clear();
        const t = ms * 0.0026 + p.x * 0.1;
        bulbs.forEach(([u, v], i) => {
          const x = sign * width * (u / 216 - 0.5),
            y = height * (v / 216 - origin),
            phase = t + i * 2;
          const color =
            o.itemId === 'winter-deer'
              ? 0xff5135
              : o.itemId === 'winter-globe'
                ? 0xedffff
                : 0xffdc68;
          const intensity = 0.68 + 0.3 * Math.sin(phase);
          for (const r of o.itemId === 'winter-deer' ? [5, 3] : [10, 6, 3])
            glow.fillStyle(color, (intensity / r) * 1.55).fillCircle(x, y, r);
          this.sparkle(glow, x, y, phase, 0xfffce2);
        });
        if (o.itemId === 'winter-globe')
          for (let i = 0; i < 13; i++) {
            const f = (ms * 0.0004 + i * 0.453) % 1;
            glow
              .fillStyle(0xffffff, 0.9 * Math.sin(Math.PI * f))
              .fillRect(
                Math.sin(i * 3.7 + f * 2) * width * 0.23,
                height * (0.16 + 0.46 * f - origin),
                1.4,
                1.4,
              );
          }
      };
      tick(0, now);
      this.motions.push({ point: p, tick });
      return;
    }
    if (!water && !light && !sway && rare < 0) return;
    const dust = this.flecks(p);
    const tick: Tick = (ms) => {
      const t = ms * 0.001 + p.x * 0.021 + p.y * 0.03 + 100;
      dust.clear();
      if (sway && ms)
        img.setAngle(
          (kind === 7 ? 2 : 1.1) *
            Math.sin(t * 1.4) *
            (0.7 + 0.4 * Math.cos(t * 0.86)),
        );
      if (water) {
        for (let i = 0; i < 12; i++) {
          const f = (t * 1.2 + i * 0.37) % 1;
          const x = (i % 2 ? 1 : -1) * width * (0.09 + 0.21 * f),
            y = height * (-0.56 + 0.31 * f * f);
          dust
            .fillStyle(0xdbffff, 0.8 * Math.sin(Math.PI * f))
            .fillRect(x, y, 1.4, 3);
        }
      }
      if (light) {
        const x = rare === 4 ? 0 : -0.073 * sign * width,
          y = -height * 0.58;
        for (const r of [5, 10, 16])
          dust
            .fillStyle(0xffce60, (1.4 + 0.36 * Math.sin(t * 4)) / r)
            .fillCircle(x, y, r);
      }
      if (rare >= 0 || kind === 25) {
        for (let i = 0; i < 3; i++)
          this.sparkle(
            dust,
            Math.cos(i * 2.6) * width * 0.36,
            -height * (0.18 + i * 0.29),
            t * 2 + i * 2,
            0xfff3ac,
          );
      }
    };
    tick(0, now);
    this.motions.push({ point: p, tick });
  }
}
