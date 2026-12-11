import Phaser from 'phaser';
import { Store } from '../core/store';
import { enqueue, finishTask, growth, impact, regenerate } from '../core/game';
import { findPath, serpentine } from '../core/pathfinding';
import type { Action, Position } from '../core/types';
import { clothing } from '../data/cosmetics';
import { crops } from '../data/crops';
import { pets } from '../data/pets';
import { TASK_DURATION_MS, WALK_SPEED } from '../data/balance';
import { AsciiFx } from './fx/AsciiFx';
import { recolor } from './appearance';

const TILE = 32;
export class FarmScene extends Phaser.Scene {
  store: Store;
  tool: Action | 'move' = 'move';
  seed = 'crop-0';
  notify: (message: string) => void;
  farmer!: Phaser.GameObjects.Container;
  pet!: Phaser.GameObjects.Sprite;
  fx!: AsciiFx;
  private layers: Phaser.GameObjects.Sprite[] = [];
  private plots = new Map<string, Phaser.GameObjects.Sprite>();
  private markers = new Map<number, Phaser.GameObjects.BitmapText>();
  private path: Position[] = [];
  private blocked = new Set<string>();
  private trail: Position[] = [];
  private selection = new Set<string>();
  private highlighted!: Phaser.GameObjects.Graphics;
  private direction = 2;
  private activeId = 0;
  private actionElapsed = 0;
  private clockElapsed = 0;
  private lastStep = 0;
  private appearanceKey = '';
  private pointerStart?: Position;
  private unsubscribe?: () => void;
  constructor(store: Store, notify: (message: string) => void) {
    super('farm');
    this.store = store;
    this.notify = notify;
  }
  preload() {
    const root = `${import.meta.env.BASE_URL}assets/`;
    for (const id of [
      'grass-0',
      'grass-1',
      'grass-2',
      'soil',
      'plowed',
      'wet',
      'path',
      'water',
    ])
      this.load.spritesheet(id, `${root}${id}.png`, {
        frameWidth: 32,
        frameHeight: 32,
      });
    for (const id of ['house-0', 'barn', 'well', 'fence', 'windmill'])
      this.load.image(id, `${root}${id}.png`);
    for (const crop of crops)
      this.load.spritesheet(crop.id, `${root}${crop.id}.png`, {
        frameWidth: 32,
        frameHeight: 32,
      });
    for (const pet of pets)
      this.load.spritesheet(pet.id, `${root}${pet.id}.png`, {
        frameWidth: 32,
        frameHeight: 32,
      });
    for (const [layer, options] of Object.entries(clothing))
      options.forEach((_, i) =>
        this.load.spritesheet(`${layer}-${i}`, `${root}${layer}-${i}.png`, {
          frameWidth: 32,
          frameHeight: 48,
        }),
      );
    this.load.spritesheet('tools-equipped', `${root}tools-equipped.png`, {
      frameWidth: 32,
      frameHeight: 48,
    });
    this.load.bitmapFont('font', `${root}font.png`, `${root}font.xml`);
  }
  create() {
    for (let y = 0; y < 24; y++)
      for (let x = 0; x < 32; x++)
        this.add
          .image(
            x * TILE,
            y * TILE,
            y === 16 || x === 10 ? 'path' : `grass-${(x * 7 + y * 13) % 3}`,
          )
          .setOrigin(0);
    for (const [x, y, id] of [
      [5, 6, 'house-0'],
      [23, 6, 'barn'],
      [22, 13, 'well'],
      [5, 17, 'windmill'],
    ] as const) {
      this.add
        .image(x * TILE, y * TILE, id)
        .setOrigin(0, 1)
        .setDepth(y * TILE);
      for (let dy = -2; dy < 0; dy++)
        for (let dx = 0; dx < 2; dx++) this.blocked.add(`${x + dx},${y + dy}`);
    }
    for (let i = 0; i < 18; i++)
      this.add
        .image((4 + i) * TILE, 4 * TILE, 'fence')
        .setScale(0.5)
        .setDepth(4 * TILE);
    this.highlighted = this.add.graphics().setDepth(1500);
    this.farmer = this.add.container(
      this.store.save.position.x * TILE + 16,
      this.store.save.position.y * TILE + 16,
    );
    this.refreshAppearance();
    this.pet = this.add
      .sprite(this.farmer.x - 40, this.farmer.y, 'pet-0')
      .setOrigin(0.5, 0.85)
      .setVisible(false);
    this.fx = new AsciiFx(this);
    this.cameras.main
      .setBounds(0, 0, 1024, 768)
      .setZoom(this.scale.width < 600 ? 2 : 3)
      .startFollow(this.farmer, true, 0.06, 0.06);
    this.cameras.main.setRoundPixels(true);
    this.input.mouse?.disableContextMenu();
    this.input.on('pointerdown', (pointer: Phaser.Input.Pointer) => {
      if (pointer.rightButtonDown()) {
        this.tool = 'move';
        return;
      }
      this.pointerStart = { x: pointer.worldX, y: pointer.worldY };
      this.selection.clear();
      this.select(pointer);
    });
    this.input.on('pointermove', (pointer: Phaser.Input.Pointer) => {
      if (pointer.isDown && this.pointerStart && this.tool !== 'move')
        this.select(pointer);
    });
    this.input.on('pointerup', (pointer: Phaser.Input.Pointer) => {
      if (this.tool === 'move') {
        if (this.store.save.tasks.length)
          this.notify('O personagem está cuidando da fila.');
        else
          this.moveTo({
            x: Math.floor(pointer.worldX / TILE),
            y: Math.floor(pointer.worldY / TILE),
          });
      } else {
        for (const plot of serpentine(
          this.store.save.plots.filter((plot) => this.selection.has(plot.id)),
        )) {
          const error = enqueue(
            this.store.save,
            plot.id,
            this.tool,
            Date.now(),
            this.seed,
          );
          if (error) this.notify(error);
        }
        this.store.changed();
      }
      this.selection.clear();
      this.pointerStart = undefined;
      this.highlighted.clear();
    });
    this.input.on(
      'wheel',
      (_pointer: unknown, _objects: unknown, _dx: number, dy: number) =>
        this.cameras.main.setZoom(
          Phaser.Math.Clamp(this.cameras.main.zoom + (dy > 0 ? -1 : 1), 1, 4),
        ),
    );
    this.unsubscribe = this.store.subscribe(() => {
      this.refreshAppearance();
      this.refreshPlots();
    });
    this.events.once('shutdown', () => this.unsubscribe?.());
    this.refreshPlots();
  }
  refreshAppearance() {
    const appearance = this.store.save.appearance;
    const key = JSON.stringify(appearance);
    if (key === this.appearanceKey) return;
    this.appearanceKey = key;
    this.layers.forEach((layer) => layer.destroy());
    this.layers = [];
    for (const layer of [
      'body',
      'shoes',
      'bottom',
      'top',
      'dress',
      'hair',
      'hat',
      'accessory',
    ] as const) {
      const sourceKey = `${layer}-${appearance[layer]}`;
      const textureKey = `${sourceKey}:${key}`;
      if (!this.textures.exists(textureKey)) {
        const source = this.textures
          .get(sourceKey)
          .getSourceImage() as HTMLImageElement;
        const canvasTexture = this.textures.addCanvas(
          textureKey,
          recolor(source, source.width, source.height, layer, appearance),
        );
        if (canvasTexture)
          this.textures.addSpriteSheet(textureKey, canvasTexture, {
            frameWidth: 32,
            frameHeight: 48,
          });
      }
      const sprite = this.add.sprite(0, 0, textureKey).setOrigin(0.5, 0.92);
      this.farmer.add(sprite);
      this.layers.push(sprite);
    }
    const tool = this.add.sprite(0, 0, 'tools-equipped').setOrigin(0.5, 0.92);
    this.farmer.add(tool);
    this.layers.push(tool);
  }
  select(pointer: Phaser.Input.Pointer) {
    if (this.tool === 'move') return;
    for (const plot of this.store.save.plots)
      if (
        Math.abs(pointer.worldX - (plot.x * TILE + 16)) < 23 &&
        Math.abs(pointer.worldY - (plot.y * TILE + 16)) < 23
      )
        this.selection.add(plot.id);
    this.highlighted.clear().lineStyle(2, 0xf3dda0);
    for (const plot of this.store.save.plots)
      if (this.selection.has(plot.id))
        this.highlighted.strokeRect(
          plot.x * TILE - 2,
          plot.y * TILE - 2,
          36,
          36,
        );
  }
  moveTo(destination: Position) {
    const start = {
      x: Math.floor(this.farmer.x / TILE),
      y: Math.floor(this.farmer.y / TILE),
    };
    const path = findPath(start, destination, 32, 24, this.blocked);
    if (!path.length) {
      this.notify('Não há caminho até esse lugar.');
      this.fx.burst(
        destination.x * TILE,
        destination.y * TILE,
        'X',
        0xc77991,
        3,
      );
      return false;
    }
    this.path = path.map((p) => ({ x: p.x * TILE + 16, y: p.y * TILE + 16 }));
    this.fx.burst(
      destination.x * TILE + 16,
      destination.y * TILE + 16,
      '+',
      0xf3dda0,
      3,
    );
    return true;
  }
  refreshPlots() {
    if (!this.farmer) return;
    const now = Date.now();
    for (const plot of this.store.save.plots) {
      let sprite = this.plots.get(plot.id);
      if (!sprite) {
        this.add.image(plot.x * TILE + 16, plot.y * TILE + 16, 'soil');
        sprite = this.add.sprite(
          plot.x * TILE + 16,
          plot.y * TILE + 16,
          'soil',
        );
        this.plots.set(plot.id, sprite);
      }
      sprite.setTexture(
        plot.state === 'planted'
          ? plot.cropId!
          : plot.state === 'plowed'
            ? 'plowed'
            : 'soil',
        plot.state === 'planted' ? growth(plot, now).stage : 0,
      );
      sprite.setDepth(plot.y * TILE + 20);
    }
    for (const [id, marker] of this.markers)
      if (!this.store.save.tasks.some((task) => task.id === id)) {
        marker.destroy();
        this.markers.delete(id);
      }
    this.store.save.tasks.forEach((task, i) => {
      const plot = this.store.save.plots.find(
        (plot) => plot.id === task.plotId,
      );
      if (!plot) return;
      let marker = this.markers.get(task.id);
      if (!marker) {
        marker = this.add
          .bitmapText(plot.x * TILE + 5, plot.y * TILE - 10, 'font', '', 12)
          .setDepth(1600)
          .setInteractive();
        this.markers.set(task.id, marker);
      }
      marker.setText(String(i + 1));
    });
  }
  update(time: number, rawDt: number) {
    if (!this.farmer) return;
    const dt = Math.min(rawDt, 60);
    const save = this.store.save;
    this.fx.update(dt);
    this.clockElapsed += dt;
    if (this.clockElapsed > 1000) {
      regenerate(save, Date.now());
      this.refreshPlots();
      this.clockElapsed = 0;
    }
    let task = save.tasks[0];
    if (task && this.activeId !== task.id) {
      const plotId = task.plotId;
      const plot = save.plots.find((plot) => plot.id === plotId);
      this.activeId = task.id;
      this.actionElapsed = 0;
      task.started = true;
      if (plot) this.moveTo({ x: plot.x, y: plot.y + 1 });
      this.store.changed();
    }
    let walking = false;
    const target = this.path[0];
    if (target) {
      const dx = target.x - this.farmer.x;
      const dy = target.y - this.farmer.y;
      const distance = Math.hypot(dx, dy);
      const step = (WALK_SPEED * TILE * dt) / 1000;
      if (distance <= step) {
        this.farmer.setPosition(target.x, target.y);
        this.path.shift();
      } else {
        this.farmer.x += (dx / distance) * step;
        this.farmer.y += (dy / distance) * step;
        walking = true;
      }
      if (Math.abs(dx) > Math.abs(dy)) this.direction = dx > 0 ? 1 : 3;
      else if (dy) this.direction = dy > 0 ? 2 : 0;
      if (time - this.lastStep > 150) {
        this.trail.push({ x: this.farmer.x, y: this.farmer.y });
        if (this.trail.length > 30) this.trail.shift();
        this.fx.burst(this.farmer.x, this.farmer.y, '.,', 0xddcbb0, 2);
        this.lastStep = time;
      }
      save.position = {
        x: Math.floor(this.farmer.x / TILE),
        y: Math.floor(this.farmer.y / TILE),
      };
    } else if (task) {
      this.direction = 0;
      this.actionElapsed += dt;
      if (this.actionElapsed >= TASK_DURATION_MS / 2 && !task.impacted) {
        const result = impact(save, Date.now());
        this.notify(result.message);
        this.fx.burst(
          this.farmer.x,
          this.farmer.y - 20,
          task.action === 'harvest'
            ? '$*+oO'
            : task.action === 'water'
              ? '|;*'
              : '#%.:',
        );
        if (result.levels) {
          this.notify(`NÍVEL ${save.level}! +${result.levels * 5} cristais`);
          this.fx.burst(
            this.farmer.x,
            this.farmer.y - 30,
            '*+xo#@',
            0xf3dda0,
            70,
          );
        }
        this.store.changed();
        task = save.tasks[0];
      }
      if (this.actionElapsed >= TASK_DURATION_MS) {
        finishTask(save);
        this.activeId = 0;
        this.store.changed();
      }
    } else this.activeId = 0;
    const actionIndex =
      task && !walking
        ? [
            'idle',
            'walk',
            'plow',
            'plant',
            'water',
            'weed',
            'spray',
            'harvest',
          ].indexOf(task.action)
        : walking
          ? 1
          : 0;
    const frame =
      Math.max(0, actionIndex) * 24 +
      this.direction * 6 +
      (Math.floor(
        walking ? time / 110 : task ? this.actionElapsed / 500 : time / 500,
      ) %
        6);
    for (const layer of this.layers) layer.setFrame(frame);
    this.farmer.setDepth(this.farmer.y);
    this.pet.setVisible(Boolean(save.pet));
    if (save.pet) {
      if (this.pet.texture.key !== save.pet) this.pet.setTexture(save.pet);
      const follow = this.trail[Math.max(0, this.trail.length - 5)] ?? {
        x: this.farmer.x - 40,
        y: this.farmer.y,
      };
      const distance = Phaser.Math.Distance.Between(
        this.pet.x,
        this.pet.y,
        follow.x,
        follow.y,
      );
      if (distance > 300) {
        this.fx.burst(this.pet.x, this.pet.y, 'oO.');
        this.pet.setPosition(follow.x, follow.y);
      } else if (distance > 3) {
        const step = Math.min(1, dt / 150);
        this.pet.x += (follow.x - this.pet.x) * step;
        this.pet.y += (follow.y - this.pet.y) * step;
      }
      this.pet
        .setFrame(
          (walking ? 24 : 0) +
            this.direction * 6 +
            (Math.floor(time / 150) % 6),
        )
        .setDepth(this.pet.y);
    }
  }
}

export function startFarm(
  parent: string,
  store: Store,
  notify: (message: string) => void,
) {
  const scene = new FarmScene(store, notify);
  const game = new Phaser.Game({
    type: Phaser.AUTO,
    parent,
    pixelArt: true,
    roundPixels: true,
    antialias: false,
    backgroundColor: '#a6b86b',
    scale: { mode: Phaser.Scale.RESIZE, width: '100%', height: '100%' },
    scene,
    audio: { noAudio: true },
  });
  return { game, scene };
}
