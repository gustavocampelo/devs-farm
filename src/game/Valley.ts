import { trees, pond } from '../domain/landscape';
import { AsciiFx } from './fx/AsciiFx';
import Phaser from 'phaser';
import {
  gridToWorld as iso,
  worldToGrid,
  paintSegment,
} from './rendering/isometric';
import {
  available,
  blocked,
  growth,
  interactionPath,
  targetPoint,
} from '../domain/engine';
import { findPath } from '../core/pathfinding';
import { catalog } from '../content/catalog';
import { cultures } from '../content/cultures';
import type { Runtime } from '../sync/runtime';
import type { Task, State } from '../domain/state';
import { farmer } from './farmer';
type Point = { x: number; y: number };
export type Controls = {
  tool: Task['action'] | 'walk' | 'pan';
  seed: string;
  place?: { itemId: string; id: string; rotation: number };
  placed: () => void;
};
export class Valley extends Phaser.Scene {
  r: Runtime;
  controls: Controls;
  actor!: Phaser.GameObjects.Container;
  pet!: Phaser.GameObjects.Sprite;

  plots!: Phaser.GameObjects.Container;
  route: Point[] = [];
  active = '';
  elapsed = 0;
  busy = false;
  dirty = '';
  look = '';
  fx!: AsciiFx;
  facing = 2;
  last?: Point;
  seen = new Set<string>();
  moving = false;
  trail: Point[] = [];
  constructor(r: Runtime, c: Controls) {
    super('Valley');
    this.r = r;
    this.controls = c;
  }
  preload() {
    const base = import.meta.env.BASE_URL + 'assets/';
    for (const id of [
      'meadow',
      'cedar',
      'blossom',
      'orchard',
      'pool',
      'rail',
      'cottage',
      'soil0',
      'soil1',
      'soil2',
    ])
      this.load.image(id, import.meta.env.BASE_URL + 'valley/' + id + '.png');
    this.load.spritesheet(
      'harvest',
      import.meta.env.BASE_URL + 'valley/harvest.png',
      { frameWidth: 64, frameHeight: 64 },
    );
    this.load.bitmapFont('font', base + 'font.png', base + 'font.xml');
    for (const id of new Set([
      ...catalog
        .filter((i) => !['cosmetic', 'seed'].includes(i.category))
        .map((i) => i.sprite),
      'body-0',
      'body-1',
      'tools-equipped',
      'barn',
      'well',
      'windmill',
      'fence',
    ])) {
      if (['coop', 'barn-production', 'apiary', 'feed'].includes(id)) continue;
      if (id.startsWith('pet-'))
        this.load.spritesheet(id, base + id + '.png', {
          frameWidth: 32,
          frameHeight: 32,
        });
      else this.load.image(id, base + id + '.png');
    }
  }
  create() {
    this.fx = new AsciiFx(this);

    this.plots = this.add.container();
    this.actor = this.add.container();
    this.pet = this.add
      .sprite(0, 0, 'pet-0')
      .setOrigin(0.5, 1)
      .setVisible(false);
    const p = this.r.state.position;
    this.actor.setPosition(iso(p.x, p.y).x, iso(p.x, p.y).y);
    const cam = this.cameras.main;
    cam.setZoom(
      this.scale.width >= 700 && this.scale.height >= 590
        ? 2
        : this.scale.width >= 490
          ? 1.5
          : 1.25,
    );
    cam.centerOn(10, 255);
    this.input.addPointer(1);
    this.input.on(
      'wheel',
      (_: unknown, __: unknown, _dx: number, dy: number) => {
        cam.setZoom(Phaser.Math.Clamp(cam.zoom - Math.sign(dy), 1, 4));
      },
    );
    const act = (pointer: Phaser.Input.Pointer, first: boolean) => {
      const pos = cam.getWorldPoint(pointer.x, pointer.y),
        g = worldToGrid(pos.x, pos.y),
        to = { x: g.x + 0.5, y: g.y + 0.5 },
        s = this.r.state;
      for (const cell of paintSegment(this.last ?? to, to)) {
        const { x, y } = cell,
          key = x + ',' + y;
        if (this.seen.has(key) || x < 0 || y < 0 || x >= s.size || y >= s.size)
          continue;
        this.seen.add(key);
        const tile = s.tiles.find((t) => t.x === x && t.y === y),
          c = this.controls;
        if (c.place && first) {
          void this.r
            .dispatch({ type: 'place', ...c.place, x, y })
            .then(c.placed)
            .catch(() => {});
          break;
        }
        if (c.tool === 'walk' && first && !s.tasks.length) {
          this.route = findPath(
            s.position,
            cell,
            s.size,
            s.size,
            blocked(s),
          ).slice(1);
          this.moving = !!this.route.length;
          break;
        }
        if (tile && c.tool !== 'walk' && c.tool !== 'pan')
          void this.r
            .dispatch({
              type: 'enqueue',
              target: tile.id,
              id: crypto.randomUUID(),
              action: c.tool,
              cropId: c.tool === 'plant' ? c.seed : undefined,
            })
            .catch(() => {});
      }
      this.last = to;
    };
    this.input.on('pointerdown', (p: Phaser.Input.Pointer) => {
      this.seen.clear();
      this.last = undefined;
      if (!p.middleButtonDown()) act(p, true);
    });
    this.input.on('pointermove', (p: Phaser.Input.Pointer) => {
      if (!p.isDown) return;
      if (this.controls.tool === 'pan' || p.middleButtonDown()) {
        cam.scrollX -= (p.x - p.prevPosition.x) / cam.zoom;
        cam.scrollY -= (p.y - p.prevPosition.y) / cam.zoom;
      } else act(p, false);
    });
    this.input.keyboard?.on('keydown-HOME', () => cam.centerOn(10, 255));
    this.draw(this.r.state);
  }

  draw(s: State) {
    this.add
      .tileSprite(0, 620, 8000, 5600, 'meadow')
      .setScale(0.5)
      .setDepth(-10);
    const prop = (x: number, y: number, id: string, base: number) =>
      this.add
        .image(x, y, id)
        .setScale(0.5)
        .setOrigin(0.5, base)
        .setDepth(-2 + y / 3000);
    const road = this.add.graphics().setDepth(-9);
    for (let i = 0; i < 2; i++) {
      for (let n = 0; n < 512; n++) {
        const x = n - 256,
          y = 192 + (i ? -x : x) / 2;
        const edge = Math.round(11 + Math.sin(n / 17) * 1.5);
        road.fillStyle(0xc9aa56).fillRect(x, y - edge - 1, 1, edge * 2 + 3);
        road.fillStyle(0xefd288).fillRect(x, y - edge, 1, edge * 2);
        if (n % 3 === 0)
          road
            .fillStyle(n % 2 ? 0xdab06c : 0xffe8a5)
            .fillRect(x, y + Math.round(Math.sin(n * 17) * 10), 2, 1);
      }
    }
    for (let i = 0; i < s.size; i++) {
      for (const sign of [-1, 1]) {
        const p = iso(i, 0);
        prop(sign * (p.x + 16), p.y, 'rail', 0.55).setFlipX(sign < 0);
      }
    }
    const lake = iso(pond.x, pond.y);
    prop(lake.x, lake.y, 'pool', 0.5);
    for (const [i, j] of trees) {
      const p = iso(i, j);
      prop(
        p.x,
        p.y,
        (i + j) % 5 === 0
          ? 'blossom'
          : (i + 2 * j) % 3 === 0
            ? 'cedar'
            : 'orchard',
        202 / 232,
      )
        .setFlipX(i % 2 === 0)
        .setScale(0.44 + ((i * j) % 4) * 0.025);
    }
    const h = iso(4, 6);
    prop(h.x, h.y, 'cottage', 250 / 352);
  }
  refresh(s: State) {
    this.plots.removeAll(true);
    for (const tile of s.tiles) {
      const { x, y } = iso(tile.x, tile.y),
        stage = growth(tile, this.r.now());
      this.plots.add(
        this.add
          .image(
            x,
            y,
            tile.watered
              ? 'soil2'
              : tile.state === 'virgin'
                ? 'soil0'
                : 'soil1',
          )
          .setOrigin(0.5, 34 / 80)
          .setScale(0.5),
      );
      if (tile.cropId) {
        const id = cultures.findIndex((c) => c.id === tile.cropId);
        this.plots.add(
          this.add
            .sprite(
              x,
              y + 5,
              'harvest',
              id * 6 + (stage.ready ? 5 : stage.stage),
            )
            .setScale(0.5)
            .setOrigin(0.5, 1),
        );
      }
      const order = s.tasks.findIndex((q) => q.target === tile.id);
      if (order >= 0 || stage.ready)
        this.plots.add(
          this.add
            .text(x, y - 15, order >= 0 ? String(order + 1) : '!', {
              font: 'bold 11px monospace',
              color: '#fff9ce',
              backgroundColor: '#315446',
              padding: { x: 3, y: 1 },
            })
            .setOrigin(0.5),
        );
    }
    for (const o of s.objects) {
      const p = iso(o.x, o.y),
        item = catalog.find((i) => i.id === o.itemId)!;
      this.plots.add(
        this.add
          .image(
            p.x,
            p.y + 8,
            item.category === 'production' ? 'barn' : item.sprite,
          )
          .setOrigin(0.5, 1)
          .setFlipX(!!o.rotation),
      );
    }
  }
  update(time: number, delta: number) {
    if (!this.actor || document.hidden) return;
    this.fx.update(delta);
    const s = this.r.state,
      t = s.tasks[0],
      key = s.revision + ':' + Math.floor(this.r.now() / 1000);
    if (this.dirty !== key) {
      this.refresh(s);
      this.dirty = key;
    }
    const look = JSON.stringify(s.appearance);
    if (look !== this.look) {
      this.actor.removeAll(true);

      if (this.textures.exists('farmer')) this.textures.remove('farmer');
      this.look = look;
      const tex = this.textures.addCanvas('farmer', farmer(s.appearance));
      if (tex)
        this.textures.addSpriteSheet('farmer', tex, {
          frameWidth: 64,
          frameHeight: 96,
        });
      this.actor.add(
        this.add.sprite(0, 3, 'farmer').setScale(0.5).setOrigin(0.5, 1),
      );
    }
    if (t?.status === 'executing') {
      const target = targetPoint(s, t);
      if (target) {
        const p = iso(target.x, target.y);
        this.facing = p.x < this.actor.x ? 3 : 1;
      }
    }
    const row = this.route.length
      ? 1
      : t?.status === 'executing'
        ? 2 +
          ['plow', 'plant', 'water', 'harvest', 'produce', 'collect'].indexOf(
            t.action,
          )
        : 0;
    for (const layer of this.actor.list as Phaser.GameObjects.Sprite[])
      layer.setFrame(
        row * 24 + this.facing * 6 + (Math.floor(time / (row ? 115 : 240)) % 6),
      );
    this.pet.setVisible(!!s.pet);
    if (s.pet) {
      const p = this.trail[0] ?? { x: this.actor.x - 20, y: this.actor.y + 8 };
      this.pet
        .setTexture(s.pet, Math.floor(time / 140) % 6)
        .setPosition(p.x, p.y);
    }
    if (this.busy || s.paused || !this.r.writer) return;
    if ((t?.id ?? '') !== this.active) {
      this.active = t?.id ?? '';
      this.elapsed = 0;
      this.route = t ? interactionPath(s, t).slice(1) : [];
      this.moving = false;
    }
    const goal = this.route[0];
    if (goal) {
      const p = iso(goal.x, goal.y),
        dx = p.x - this.actor.x,
        dy = p.y - this.actor.y,
        d = Math.hypot(dx, dy),
        step = Math.min(50, delta) * 0.12;
      this.facing = dx < 0 ? 3 : 1;
      this.trail.push({ x: this.actor.x, y: this.actor.y });
      if (this.trail.length > 16) this.trail.shift();
      if (d <= step) {
        this.actor.setPosition(p.x, p.y);
        this.route.shift();
        if (!this.route.length && this.moving) {
          this.moving = false;
          void this.r
            .dispatch({ type: 'position', position: goal })
            .catch(() => {});
        }
      } else
        this.actor.setPosition(
          this.actor.x + (dx / d) * step,
          this.actor.y + (dy / d) * step,
        );
      return;
    }
    if (!t || (!t.reserved && available(s, this.r.now()) < t.cost)) return;
    if (t.status === 'executing') {
      this.elapsed += Math.min(delta, 60);
      if (this.elapsed < 3000) return;
    }
    const pos = interactionPath(s, t).at(-1);
    if (!pos) {
      void this.r.dispatch({ type: 'cancel', id: t.id }).catch(() => {});
      return;
    }

    this.busy = true;
    const done = t.status === 'executing';
    void this.r
      .dispatch(
        done
          ? { type: 'complete', id: t.id }
          : { type: 'begin', id: t.id, position: pos },
      )
      .then(() => {
        if (done) {
          const p = targetPoint(s, t)!;
          const a = iso(p.x, p.y);
          this.fx.burst(
            a.x,
            a.y - 10,
            t.action === 'water' ? '~.:*' : '*+. ',
            t.action === 'water' ? 0x9cefff : 0xffeda4,
          );
          const fx = this.add.text(
            a.x,
            a.y - 24,
            t.action === 'harvest' ? '+1  *' : '* + *',
            {
              font: 'bold 12px monospace',
              color: '#fff8bb',
              stroke: '#554527',
              strokeThickness: 3,
            },
          );
          this.tweens.add({
            targets: fx,
            y: a.y - 52,
            alpha: 0,
            duration: 850,
            onComplete: () => fx.destroy(),
          });
        }
      })
      .catch(() => {
        if (!done && !this.r.state.paused)
          void this.r.dispatch({ type: 'cancel', id: t.id }).catch(() => {});
      })
      .finally(() => {
        this.busy = false;
      });
  }
}
