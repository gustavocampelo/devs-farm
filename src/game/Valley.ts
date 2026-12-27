import { snowSeason } from '../content/christmas';
import { Visitors, type Walker } from './Visitors';
import {
  bankPath,
  castMs,
  castFrame,
  fishUrl,
  waterUrl,
  stock,
  type Trip,
} from './pond';
import { Tackle } from './LakeView';
import {
  count,
  handlerPose,
  habitatPose,
  railSpans,
  shelterDepth,
  landscape,
  normalized,
  residentKind,
  shelter,
  shelterUrl,
  tileSize,
  type Enclosure,
  type Greeting,
} from './habitat';
import { FieldPet } from '../domain/fieldPet';
import { fieldFrame, fieldEffects } from './petFieldArt';
import { animalCall } from './barnSounds';
import { actionMs, stepDistance, walkSpeed } from '../domain/background';
import { barnArt, hinge, type Passage } from './door';
import { restingHorse, horseScale, seatLift } from './horse';
import { animalSheet, species, frameSize } from './animals';
import { trees, pens } from '../content/catalog';
import { barnFront, footprint, occupied } from '../domain/landscape';
import { AsciiFx } from './fx/AsciiFx';
import { Seasons } from './fx/Seasons';
import { chime } from './barnSounds';
import Phaser from 'phaser';
import {
  gridToWorld as iso,
  worldToGrid,
  paintSegment,
} from './rendering/isometric';
import {
  available,
  blocked,
  interactionPath,
  orphanWater,
  targetPoint,
  trails,
} from '../domain/engine';
import { findPath } from '../core/pathfinding';
import { sheets, cropPicture } from './garden';
import { FieldGarden } from './FieldGarden';
import type { Runtime } from '../sync/runtime';
import type { Task, State } from '../domain/state';
import { farmer, poseIndex } from './farmer';
// Positions on the square barn texture, relative to the ground anchor.
const barnSize = 328,
  barnBase = 94;
type Point = { x: number; y: number };
export type Controls = {
  tool: Task['action'] | 'walk';
  seed: string;
  people?: Walker[];
  meet?: (person: Walker) => void;
  visiting?: boolean;
  loadError?: () => void;
  gesture?: { row: number; until: number };
  place?: { itemId: string; id: string; rotation: number };
  focus: (id: string, animal?: number) => void;
  open: (menu: string) => void;
  placed: () => void;
};
export class Valley extends Phaser.Scene {
  r: Runtime;
  controls: Controls;
  private visitors!: Visitors;
  actor!: Phaser.GameObjects.Container;
  pet!: Phaser.GameObjects.Sprite;

  plots!: Phaser.GameObjects.Container;
  route: Point[] = [];
  active = '';
  elapsed = 0;
  private resetAt = 0;
  private retryAfter = 0;
  busy = false;
  dirty = '';
  private garden!: FieldGarden;
  look = '';
  fx!: AsciiFx;
  private tackle!: Tackle;
  private pierOffset = 0;
  trip?: Trip & {
    x: number;
    y: number;
    rotation: number;
    catchFish?: () => void;
  };
  fish(id: string, catchFish: () => void) {
    const state = this.r.state,
      pond = state.objects.find((o) => o.id === id && o.itemId === 'lake');
    if (!pond || this.trip) return;
    const fail = (message: string) => {
      this.r.notice = message;
      this.r.emit();
    };
    if (!stock(pond, this.r.now())) return fail('Cultive mais peixes.');
    if (
      !this.r.writer ||
      state.tasks.length ||
      this.destination ||
      this.moving ||
      this.settling ||
      this.inside ||
      this.crossing
    )
      return fail('Termine a caminhada ou a fila antes de pescar.');
    const path = bankPath(state, pond);
    if (!path.length) return fail('Deixe uma passagem até a margem do lago.');
    this.trip = {
      id,
      x: pond.x,
      y: pond.y,
      rotation: pond.rotation,
      catchFish,
    };
    this.route = path.slice(1);
    this.moving = !!this.route.length;
    this.r.notice = '';
    this.r.emit();
  }
  private fishing(s: State) {
    const trip = this.trip;
    if (!trip) return;
    const o = s.objects.find(
      (o) =>
        o.id === trip.id &&
        o.itemId === 'lake' &&
        o.x === trip.x &&
        o.y === trip.y &&
        o.rotation === trip.rotation,
    );
    if (
      !o ||
      s.tasks.length ||
      !this.r.writer ||
      this.destination ||
      this.pending
    ) {
      this.stopFishing();
      return;
    }
    if (this.moving || this.settling) return;
    const now = performance.now();
    if (trip.start === undefined) {
      const p = iso(o.x + 1.5, o.y + 1.5);
      this.face(p.x - this.actor.x, p.y - this.actor.y);
      trip.start = now;
      this.cameras.main.centerOn(
        (p.x + this.actor.x) / 2,
        (p.y + this.actor.y) / 2 - 28,
      );
      this.r.emit();
    }
    const elapsed = now - trip.start;
    if (elapsed >= castMs * 0.47 && trip.catchFish) {
      const catchFish = trip.catchFish;
      trip.catchFish = undefined;
      chime('splash');
      catchFish();
    }
    if (elapsed >= castMs) {
      this.stopFishing();
      return;
    }
    // The pier ends inside the tile. Keep the authoritative position on shore.
    const pier = iso(o.x + (o.rotation ? 2 : 4), o.y + (o.rotation ? 4 : 2));
    if (this.actor.x === pier.x && this.actor.y === pier.y)
      this.pierOffset =
        -22 * Math.min(1, elapsed / 230, (castMs - elapsed) / 230);
    this.tackle.draw(
      { x: this.actor.x, y: this.actor.y + this.pierOffset },
      o,
      elapsed,
      trip.species,
    );
    return castFrame(elapsed / castMs);
  }
  private stopFishing() {
    if (!this.trip) return;
    this.pierOffset = 0;
    this.trip = undefined;
    this.tackle.hide();
    this.r.emit();
  }
  facing = 2;
  mirror = false;
  stride = 0;
  private horseRest = 0;
  hover = false;
  settling = false;
  marker!: Phaser.GameObjects.Graphics;
  private destination?: Passage;
  private inside?: Passage;
  entering = false;
  private crossing = false;
  private pending?: { room: Passage['room']; id?: string };
  enter(room: Passage['room'], id?: string) {
    this.stopFishing();
    this.pending = { room, id };
  }
  private visit(room: Passage['room'], id?: string) {
    const s = this.r.state;
    const fail = (message: string) => {
      this.r.notice = message;
      this.r.emit();
    };
    if (s.tasks.length || !this.r.writer || this.placing) {
      fail('Termine as tarefas e ative esta sessão para entrar.');
      return;
    }
    const barn =
      room === 'Celeiro'
        ? s.objects
            .filter(
              (o) => o.itemId.startsWith('decor-9-') && (!id || id === o.id),
            )
            .sort(
              (a, b) =>
                Math.hypot(a.x - s.position.x, a.y - s.position.y) -
                Math.hypot(b.x - s.position.x, b.y - s.position.y),
            )[0]
        : undefined;
    const n = 8 + s.house,
      scale = 0.04 * n,
      home = iso((n - 1) / 2, (n - 1) / 2),
      p = barn ? iso(barn.x + 3.5, barn.y + 3.5) : home;
    const side = barn?.rotation ? -1 : 1;
    const cells = barn
      ? barnFront(barn)
      : [
          { x: n - 1, y: n },
          { x: n - 2, y: n },
          { x: n, y: n - 1 },
          { x: 7, y: n },
        ];

    const barriers = blocked(s),
      roads = trails(s),
      next = this.route[0];
    for (const front of cells) {
      const path = findPath(
        next ?? s.position,
        front,
        s.size,
        s.size,
        barriers,
        roads,
      );
      if (!path.length) continue;
      const door: Passage = barn
        ? {
            barn: true,
            room,
            front,
            x: p.x - side * (barnSize * 0.2),
            y: p.y + barnBase - barnSize * 0.096,
            width: barnSize * 0.25,
            height: barnSize * 0.275,
            slope: 0.18 * side,
          }
        : {
            barn: false,
            room,
            front,
            x: -97 * scale,
            y: home.y + 30 + 122 * scale,
            width: 85 * scale,
            height: 188 * scale,
            slope: 0.5,
          };
      this.destination = door;
      this.r.notice = '';
      this.route = next ? path : path.slice(1);
      this.moving = !!this.route.length;

      return;
    }
    fail('A entrada está bloqueada. Libere um quadrado em frente à porta.');
  }
  leave() {
    this.pending = undefined;
    this.destination = undefined;
    if (!this.inside) return;
    const door = this.inside;
    this.inside = undefined;
    this.scene.setVisible(true);
    this.cross(door, true);
  }
  private cross(door: Passage, out: boolean) {
    this.destination = undefined;
    this.crossing = true;
    this.game.canvas.setAttribute('aria-busy', 'true');
    this.entering = !out;
    const cam = this.cameras.main,
      from = iso(door.front.x, door.front.y),
      leaf = this.add.graphics().setDepth(99989),
      actor = this.actor;
    const reduced = window.matchMedia(
      '(prefers-reduced-motion: reduce)',
    ).matches;
    const initial = { x: cam.midPoint.x, y: cam.midPoint.y };
    const rider = actor.list[0] as Phaser.GameObjects.Sprite;
    this.plots.add(leaf);
    actor.setDepth(99990);
    this.plots.sort('depth');
    this.pal.reset();
    this.petArt.clear();
    this.pet.setVisible(false);
    const paint = (v: number) => {
      const t = out ? 1 - v : v,
        f = Phaser.Math.Clamp((t - 0.19) / 0.68, 0, 1);
      const open = Math.sin((Math.min(1, t / 0.42) * Math.PI) / 2);
      hinge(leaf, door, open);
      const x = Phaser.Math.Linear(from.x, door.x, f),
        y = Phaser.Math.Linear(from.y, door.y, f);
      actor
        .setPosition(x, y)
        .setScale(1 - f * (door.barn ? 0.12 : 0.24))
        .setAlpha(1 - Phaser.Math.Clamp((f - 0.66) * 3, 0, 1));
      rider
        .setY(4)
        .setFlipX(door.x < from.x !== out)
        .setFrame(poseIndex(1, out ? 1 : 0, Math.floor(f * 22)));
      const a = out ? 1 : Phaser.Math.Easing.Sine.Out(Math.min(t * 2, 1));
      cam.centerOn(
        Phaser.Math.Linear(initial.x, from.x, a),
        Phaser.Math.Linear(initial.y, from.y - 58, a),
      );
    };
    paint(0);
    if (out) cam.fadeIn(reduced ? 1 : 270, 36, 24, 30);
    let fade = false;
    this.tweens.addCounter({
      from: 0,
      to: 1,
      duration: reduced ? 60 : out ? 820 : 1030,
      onUpdate: (tw) => {
        const v = tw.getValue() ?? 0;
        paint(v);
        if (!out && !fade && v > 0.7) {
          fade = true;
          cam.fadeOut(reduced ? 1 : 275, 36, 24, 30);
        }
      },
      onComplete: () => {
        leaf.destroy();
        this.crossing = false;
        if (out) this.game.canvas.setAttribute('aria-busy', 'false');
        this.entering = false;
        actor.setScale(1).setAlpha(1).setPosition(from.x, from.y);
        this.face(out ? from.x - door.x : door.x - from.x, out ? 1 : -1);
        if (!out) {
          this.inside = door;
          // CSS hides the canvas, but Phaser would keep rendering the outdoor scene.
          this.scene.setVisible(false);
          this.controls.open(door.room);
        }
        cam.resetFX();
      },
    });
  }
  private face(dx: number, dy: number) {
    this.facing = dy < 0 ? 0 : 1;
    this.mirror = dx < 0;
  }
  private walkTo(cell: Point) {
    const s = this.r.state;
    if (s.tasks.length || this.settling || !this.r.writer) return;
    // Finish the current edge before turning, even when the player retargets.
    const next = this.route[0];
    const path = findPath(
      next ?? s.position,
      cell,
      s.size,
      s.size,
      blocked(s),
      trails(s),
    );
    if (!path.length) {
      this.r.notice = 'Não há passagem até esse espaço.';
      this.r.emit();
      return;
    }
    this.route = next ? path : path.slice(1);
    this.moving = this.route.length > 0;
  }
  last?: Point;
  seen = new Set<string>();
  moving = false;
  private pal = new FieldPet();
  private petArt!: Phaser.GameObjects.Graphics;
  private reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  playPet(action: 'ball' | 'greet' = 'ball') {
    const s = this.r.state;
    if (
      !s.pet ||
      s.riding ||
      this.controls.visiting ||
      this.crossing ||
      this.inside
    )
      return;
    if (
      this.route.length ||
      this.trip ||
      this.destination ||
      s.tasks.length ||
      this.controls.place
    ) {
      this.r.notice = 'Termine a atividade para brincar com seu pet.';
      this.r.emit();
      return;
    }
    if (this.pal.activity === 'ball' || this.pal.activity === 'greet') return;
    if (action === 'ball' && this.scale.width < 500)
      this.cameras.main.centerOn(this.actor.x, this.actor.y - 16);
    this.pal.request(action);
    animalCall(species(s.pet));
  }
  constructor(r: Runtime, c: Controls) {
    super('Valley');
    this.r = r;
    this.controls = c;
    this.r.progress = () => {
      const task = this.r.state.tasks[0];
      if (!task || task.id !== this.active || !this.actor || this.moving)
        return;
      if (task.status === 'executing')
        return {
          id: task.id,
          remaining: Math.max(0, Math.ceil(actionMs - this.elapsed)),
        };
      const goal = this.route[0];
      if (!goal) return { id: task.id, remaining: 0 };
      const p = iso(goal.x, goal.y),
        distance =
          Math.hypot(p.x - this.actor.x, p.y - this.actor.y) +
          (this.route.length - 1) * stepDistance;
      return {
        id: task.id,
        remaining: Math.ceil(distance / walkSpeed(!!this.r.state.riding)),
      };
    };
  }
  preload() {
    const base = import.meta.env.BASE_URL + 'assets/';
    for (const id of ['meadow', 'snow', 'rail'])
      this.load.image(id, import.meta.env.BASE_URL + 'valley/' + id + '.png');
    this.load.image('lagoon', waterUrl);
    this.load.image('shoal', fishUrl);
    this.load.image('habitats', shelterUrl);
    this.load.image('stable', import.meta.env.BASE_URL + 'valley/stable.webp');
    this.load.image('cottage', import.meta.env.BASE_URL + 'valley/hearth.webp');
    for (const [sheet, [, , size]] of Object.entries(sheets))
      this.load.spritesheet(
        sheet,
        import.meta.env.BASE_URL + 'valley/' + sheet + '.webp',
        { frameWidth: size, frameHeight: size },
      );
    this.load.bitmapFont('font', base + 'font.png', base + 'font.xml');
  }
  tackKey = '';
  animalTexture(id: string, colors?: number[]) {
    const key = 'animal-' + species(id);
    if (id === 'horse' && this.tackKey !== JSON.stringify(colors ?? [])) {
      this.tackKey = JSON.stringify(colors ?? []);
      if (this.textures.exists(key)) this.textures.remove(key);
    }
    if (!this.textures.exists(key)) {
      const tex = this.textures.addCanvas(
        key,
        animalSheet(id, colors, false, id.startsWith('pet-') || id === 'horse'),
      );
      if (tex)
        this.textures.addSpriteSheet(key, tex, {
          frameWidth: frameSize,
          frameHeight: frameSize,
        });
    }
    return key;
  }
  create() {
    const complete = [
      'meadow',
      'snow',
      'rail',
      'cottage',
      'stable',
      'lagoon',
      'shoal',
      'habitats',
      ...Object.keys(sheets),
    ].every((k) => this.textures.exists(k));
    this.game.canvas.dataset.landscape = complete ? 'ready' : 'missing';
    if (!complete && this.controls.loadError) {
      this.controls.loadError();
      this.scene.stop();
      return;
    }
    this.tackle = new Tackle(this);
    this.fx = new AsciiFx(this);

    this.plots = this.add.container();
    this.resetAt = this.r.state.respawnRevision ?? 0;
    this.visitors = new Visitors(this, this.plots);
    this.marker = this.add.graphics();
    this.actor = this.add.container();
    this.pet = this.add
      .sprite(0, 0, this.animalTexture('pet-0'))
      .setOrigin(0.5, 1)
      .setVisible(false);
    this.petArt = this.add.graphics().setDepth(99970);
    this.events.on('postupdate', () => {
      if (
        this.r.state.riding &&
        this.r.state.pet === 'horse' &&
        !this.destination &&
        !this.trip &&
        this.pet.visible
      ) {
        this.pet.setPosition(this.actor.x, this.actor.y);
        if (
          this.actor.depth !== this.actor.y + 0.1 ||
          this.pet.depth !== this.actor.y
        ) {
          this.pet.setDepth(this.actor.y);
          this.actor.setDepth(this.actor.y + 0.1);
          this.plots.sort('depth');
        }
      }
    });
    const p = this.r.state.position;
    this.actor.setPosition(iso(p.x, p.y).x, iso(p.x, p.y).y);
    const cam = this.cameras.main;
    const initialZoom = (width: number, height: number) =>
      width >= 700 && height >= 590 ? 2 : width >= 490 ? 1.5 : 1.25;
    cam.setZoom(initialZoom(cam.width, cam.height));
    // Phaser resizes the canvas from the top left. Keep the same world point in view.
    const resize = (
      _: unknown,
      _base: unknown,
      _display: unknown,
      previousWidth: number,
      previousHeight: number,
    ) => {
      if (!previousWidth || !previousHeight) return;
      cam.scrollX += (previousWidth - cam.width) / 2;
      cam.scrollY += (previousHeight - cam.height) / 2;
      if (cam.zoom === initialZoom(previousWidth, previousHeight))
        cam.setZoom(initialZoom(cam.width, cam.height));
    };
    this.scale.on(Phaser.Scale.Events.RESIZE, resize);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () =>
      this.scale.off(Phaser.Scale.Events.RESIZE, resize),
    );
    if (
      (this.r.state.pet && this.scale.width < 500) ||
      Math.abs(this.actor.x - 10) > (cam.width / cam.zoom) * 0.42 ||
      Math.abs(this.actor.y - 255) > (cam.height / cam.zoom) * 0.36
    )
      cam.centerOn(this.actor.x, this.actor.y - 16);
    else cam.centerOn(10, 255);
    this.input.addPointer(1);
    this.input.on(
      'wheel',
      (_: unknown, __: unknown, _dx: number, dy: number) => {
        cam.setZoom(Phaser.Math.Clamp(cam.zoom - Math.sign(dy), 1, 4));
      },
    );
    let stepTimer: Phaser.Time.TimerEvent | undefined;
    const deferStep = (cell: Point) => {
      stepTimer = this.time.delayedCall(405, () => {
        if (
          !this.controls.place &&
          this.controls.tool === 'walk' &&
          !this.inside &&
          !this.entering &&
          !this.trip &&
          !this.approach
        )
          this.walkTo(cell);
      });
    };
    const act = (pointer: Point, first: boolean, double = false) => {
      if (this.crossing || this.inside || this.pending) return;
      if (first) {
        if (this.approach) this.closePen();
        this.stopFishing();
        this.destination = undefined;
      }
      const pos = cam.getWorldPoint(pointer.x, pointer.y),
        g = worldToGrid(pos.x, pos.y),
        to = { x: g.x + 0.5, y: g.y + 0.5 },
        s = this.r.state;
      if (this.controls.visiting) {
        if (first) {
          const cell = { x: Math.round(g.x), y: Math.round(g.y) };
          const t = s.tiles.find((t) => t.x === cell.x && t.y === cell.y);
          if (t && t.cropId) this.controls.focus(t.id);
          else this.walkTo(cell);
        }
        return;
      }
      if (first && this.controls.tool === 'walk' && !this.controls.place) {
        const person = this.visitors.hit(pos, this.controls.people ?? []);
        if (person && this.controls.meet) {
          this.controls.meet(person);
          return;
        }
        if (
          s.pet &&
          !s.riding &&
          this.pet.visible &&
          pos.y < this.pet.y - 3 &&
          Math.abs(pos.x - this.pet.x) < (s.pet === 'horse' ? 22 : 12) &&
          this.pet.y - pos.y < (s.pet === 'horse' ? 46 : 25)
        ) {
          this.playPet('greet');
          return;
        }
        let target: (typeof this.animals)[number] | undefined;
        for (const animal of this.animals) {
          if (
            !animal.pen ||
            (target && target.sprite.depth > animal.sprite.depth)
          )
            continue;
          const { sprite } = animal,
            radius = sprite.displayWidth * 0.275;
          if (
            Math.hypot(pos.x - sprite.x, pos.y - sprite.y + radius * 0.8) <
            radius
          )
            target = animal;
        }
        const roof = this.shelters.find(({ o, x, y, size }) => {
          const u = ((pos.x - x) * (o.rotation ? -1 : 1)) / size + 0.5,
            v = (pos.y - y) / size + 1;
          if (u < 0 || u >= 1 || v < 0 || v >= 1) return false;
          const slot = shelter(o).slot;
          return (
            (this.textures.getPixelAlpha(
              Math.floor(((slot % 3) + u) * tileSize),
              Math.floor((Math.floor(slot / 3) + v) * tileSize),
              'habitats',
            ) ?? 0) > 100
          );
        });
        if (target?.pen && (!roof || target.sprite.depth > roof.depth)) {
          this.controls.focus(target.pen.id, target.index);
          return;
        }
        const canopy = this.garden?.canopyAt(pos);
        if (canopy && double) {
          this.controls.focus(canopy);
          return;
        }
        if (roof && double) {
          this.controls.focus(roof.o.id);
          return;
        }
        const barn = s.objects.find((o) => {
          if (!o.itemId.startsWith('decor-9-')) return false;
          const p = iso(o.x + 3.5, o.y + 3.5);
          return (
            Math.abs(pos.x - p.x) < barnSize / 2 &&
            pos.y >= p.y + barnBase - barnSize &&
            pos.y < p.y + barnBase &&
            (this.textures.getPixelAlpha(
              Math.floor(
                384 + ((pos.x - p.x) * (o.rotation ? -1 : 1) * 768) / barnSize,
              ),
              Math.floor(
                ((pos.y - p.y + barnSize - barnBase) * 768) / barnSize,
              ),
              'stable',
            ) ?? 0) > 85
          );
        });
        if (barn) {
          this.enter('Celeiro', barn.id);
          return;
        }
        const n = s.house + 8;
        if (
          this.textures.getPixelAlpha(
            Math.floor(512 + pos.x / (0.04 * n)),
            Math.floor(707 + (pos.y - 16 * (n - 1) - 30) / (0.04 * n)),
            'cottage',
          )! > 100
        ) {
          this.enter('Quarto');
          return;
        }
      }
      for (const cell of paintSegment(this.last ?? to, to)) {
        const { x, y } = cell,
          key = x + ',' + y;
        if (this.seen.has(key) || x < 0 || y < 0 || x >= s.size || y >= s.size)
          continue;
        this.seen.add(key);
        const tile = s.tiles.find((t) => t.x === x && t.y === y),
          c = this.controls;
        if (c.place && first) {
          if (this.placing) return;
          if (this.route.length) {
            this.r.notice = 'Espere o fazendeiro parar.';
            this.r.emit();
            return;
          }
          const place = c.place;
          const moving =
            s.objects.some((o) => o.id === place.id) ||
            s.tiles.some((t) => t.id === place.id);
          this.placing = true;
          this.r.notice = '';
          void this.r
            .dispatch(
              c.place.itemId === 'plot'
                ? {
                    type: 'manage',
                    action: moving ? 'movePlot' : 'dig',
                    id: c.place.id,
                    x,
                    y,
                  }
                : { type: 'place', ...c.place, x, y },
            )
            .then(() => {
              chime('place');
              this.fx.burst(pos.x, pos.y, '+.', 0xffefb0, 6);
              if (c.place !== place) return;
              if (!moving && this.r.state.inventory[place.itemId]) {
                c.place = { ...place, id: crypto.randomUUID() };
                this.r.emit();
              } else c.placed();
            })
            .catch(() => {})
            .finally(() => {
              this.placing = false;
            });
          break;
        }
        if (first) {
          if (x < 8 + s.house && y < 8 + s.house) {
            if (
              c.tool === 'walk' &&
              pos.y < (7 + s.house) * 16 + 30 + (8 + s.house) * 6
            )
              this.enter('Quarto');
            else if (double) c.focus('home');
            break;
          }
          const picked = s.objects.find((o) => {
            const [w, h] = footprint(o.itemId, o.tier, o.rotation);
            return x >= o.x && x < o.x + w && y >= o.y && y < o.y + h;
          });
          if (tile && c.tool === 'walk' && double) {
            c.focus(tile.id);
            break;
          }
          if (picked) {
            if (c.tool === 'walk' && picked.itemId.startsWith('decor-9-'))
              this.enter('Celeiro', picked.id);
            else if (double) c.focus(picked.id);
            else if (c.tool === 'walk' && !blocked(s).has(key)) deferStep(cell);
            break;
          }
        }
        if (c.tool === 'walk' && first) {
          if (tile || this.garden?.canopyAt(pos)) deferStep(cell);
          else this.walkTo(cell);
          break;
        }
        if (tile && c.tool !== 'walk')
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
    // A press is tentative until release. Paint only when a farm tool starts on a bed.
    let press:
      | {
          id: number;
          start: Point;
          last: Point;
          paint: boolean;
          drag: boolean;
          middle: boolean;
        }
      | undefined;
    let tap: { at: number; point: Point } | undefined;
    this.input.on('pointerdown', (p: Phaser.Input.Pointer) => {
      stepTimer?.remove(false);
      stepTimer = undefined;
      if (press) {
        press = undefined;
        tap = undefined;
        return;
      }
      const start = { x: p.x, y: p.y };
      const pos = cam.getWorldPoint(p.x, p.y),
        cell = worldToGrid(pos.x, pos.y);
      const paint =
        !this.controls.place &&
        this.controls.tool !== 'walk' &&
        !p.middleButtonDown() &&
        this.r.state.tiles.some(
          (t) => t.x === Math.round(cell.x) && t.y === Math.round(cell.y),
        );
      press = {
        id: p.id,
        start,
        last: start,
        paint,
        drag: false,
        middle: p.middleButtonDown(),
      };
      this.seen.clear();
      this.last = undefined;
    });
    const drag = (p: Phaser.Input.Pointer) => {
      if (!press || press.id !== p.id) return;
      if (!press.drag) {
        if (
          Math.hypot(p.x - press.start.x, p.y - press.start.y) <
          (p.wasTouch ? 10 : 6)
        )
          return;
        press.drag = true;
        tap = undefined;
        if (press.paint) act(press.start, true);
      }
      if (press.paint) act(p, false);
      else {
        cam.scrollX -= (p.x - press.last.x) / cam.zoom;
        cam.scrollY -= (p.y - press.last.y) / cam.zoom;
      }
      press.last = { x: p.x, y: p.y };
    };
    this.input.on('pointermove', (p: Phaser.Input.Pointer) => {
      const world = cam.getWorldPoint(p.x, p.y),
        cell = worldToGrid(world.x, world.y);
      this.hover = !p.wasTouch;
      this.pointerCell = { x: Math.round(cell.x), y: Math.round(cell.y) };
      if (p.isDown) drag(p);
    });
    this.input.on('pointerup', (p: Phaser.Input.Pointer) => {
      if (!press || press.id !== p.id) return;
      drag(p);
      const end = press;
      press = undefined;
      if (end.drag || end.middle || p.wasCanceled) return;
      const at = performance.now();
      const double =
        !!tap &&
        at - tap.at < 390 &&
        Math.hypot(p.x - tap.point.x, p.y - tap.point.y) <
          (p.wasTouch ? 23 : 12);
      tap =
        double || this.controls.place || this.controls.tool !== 'walk'
          ? undefined
          : { at, point: end.start };
      act(p, true, double);
    });
    this.input.on('pointerupoutside', () => {
      press = undefined;
      tap = undefined;
    });
    this.input.on('gameout', () => {
      this.hover = false;
      press = undefined;
      tap = undefined;
    });
    this.input.keyboard?.on('keydown-HOME', () => cam.centerOn(10, 255));
    this.draw();
    // Wait for the first frame so the camera's world transform is valid.
    this.game.events.once(Phaser.Core.Events.POST_RENDER, () => {
      if (this.sys.isActive() && !this.crossing && !this.inside)
        this.game.canvas.setAttribute('aria-busy', 'false');
    });
  }

  floor!: Phaser.GameObjects.TileSprite;
  grid!: Phaser.GameObjects.Graphics;
  entrance!: Phaser.GameObjects.Container;
  master!: Phaser.GameObjects.Container;
  drops: Phaser.GameObjects.BitmapText[] = [];
  weatherLayer!: Phaser.GameObjects.Graphics;
  seasons!: Seasons;
  placing = false;
  pointerCell = { x: 0, y: 0 };
  borderKey = '';

  private lanterns: Phaser.GameObjects.Graphics[] = [];
  greeting?: Greeting;
  private shelters: {
    o: Enclosure;
    x: number;
    y: number;
    size: number;
    depth: number;
  }[] = [];
  private bowls: { sprite: Phaser.GameObjects.Graphics; until: number }[] = [];

  animals: {
    sprite: Phaser.GameObjects.Sprite;
    kind: string;
    scale: number;
    x: number;
    y: number;
    wake?: Phaser.GameObjects.Graphics;
    pen?: Enclosure;
    index?: number;
    seed: number;
  }[] = [];
  draw() {
    this.floor = this.add
      .tileSprite(0, 0, 2048, 2048, 'meadow')
      .setScale(0.5)
      .setDepth(-10);
    this.master = this.add.container().setDepth(-3);
    // The front edge and portal must occlude props even after depth sorting.
    this.entrance = this.add.container().setDepth(2);
    this.grid = this.add.graphics().setDepth(3);
    this.weatherLayer = this.add.graphics().setDepth(5);
    this.seasons = new Seasons(this);
  }
  surroundings(s: State, time: number) {
    const cam = this.cameras.main,
      z = cam.zoom;
    const now = this.r.now(),
      snowy = snowSeason(now);
    const ground = snowy ? 'snow' : 'meadow';
    if (this.floor.name !== ground) {
      this.floor.setTexture(ground).setName(ground);
      this.game.canvas.dataset.ground = ground;
    }
    const mid = cam.midPoint;
    const w = Math.ceil(cam.width / z) + 128,
      h = Math.ceil(cam.height / z) + 128;
    if (this.floor.width !== w * 2 || this.floor.height !== h * 2)
      this.floor.setSize(w * 2, h * 2);
    this.floor.setPosition(Math.round(mid.x), Math.round(mid.y));
    this.floor.tilePositionX = 2 * Math.round(mid.x) - w;
    this.floor.tilePositionY = 2 * Math.round(mid.y) - h;
    const radius = Math.ceil(w / 64 + h / 32) + 18;
    const center = worldToGrid(mid.x, mid.y);
    const cx = Math.round(center.x / 8) * 8,
      cy = Math.round(center.y / 8) * 8;
    const key = [cx, cy, radius, s.size].join(':');
    if (key !== this.borderKey) {
      this.borderKey = key;
      this.master.removeAll(true);
      this.entrance.removeAll(true);
      for (const side of [0, 1, 2, 3]) {
        const along = side % 2 ? cy : cx;
        for (
          let i = Math.max(0, along - radius);
          i < Math.min(s.size, along + radius);
          i++
        ) {
          const edge = side < 2 ? -0.5 : s.size - 0.5;
          const p = side % 2 ? iso(edge, i) : iso(i, edge);
          if (Math.abs(p.x - mid.x) > w || Math.abs(p.y - mid.y) > h) continue;
          (side < 2 ? this.master : this.entrance).add(
            this.add
              .image(p.x, p.y, 'rail')
              .setOrigin(0.5, 0.55)
              .setScale(0.5)
              .setFlipX(side % 2 === 1),
          );
        }
      }
      const g = iso(s.size - 0.5, s.size - 0.5);
      const gate = this.add.graphics();
      for (const d of [-1, 1])
        gate
          .fillStyle(0x5c3430)
          .fillRect(d * 31 - 4, g.y - 52, 8, 40)
          .fillStyle(0xf4af54)
          .fillRect(d * 31 - 2, g.y - 50, 4, 36);
      gate
        .fillStyle(0x663b31)
        .fillRoundedRect(-42, g.y - 65, 84, 22, 4)
        .fillStyle(0x316452)
        .fillRoundedRect(-39, g.y - 62, 78, 16, 3);
      gate
        .fillStyle(0xe5a253)
        .fillRect(-38, g.y - 64, 76, 2)
        .fillStyle(0x204434)
        .fillRect(-37, g.y - 48, 74, 2);
      for (const d of [-1, 1]) {
        gate
          .fillStyle(0xfdd87a)
          .fillRect(35 * d - 1, g.y - 55, 2, 2)
          .fillStyle(0x653934)
          .fillRect(d * 31 - 6, g.y - 22, 12, 11)
          .fillStyle(0xc57b44)
          .fillRect(d * 31 - 4, g.y - 20, 8, 7)
          .fillStyle(0x60332b)
          .fillRect(d * 31 - 5, g.y - 43, 10, 4)
          .fillStyle(0xf2be65)
          .fillRect(d * 31 - 4, g.y - 42, 8, 2)
          .fillStyle(0x794631)
          .fillRect(d * 31, g.y - 37, 1, 12);
      }
      this.entrance.add([
        gate,
        this.add
          .text(0, g.y - 54, 'DEVS FARM', {
            font: 'bold 12px monospace',
            color: '#fff4bf',
          })
          .setOrigin(0.5),
      ]);
    }
    this.marker.clear();
    const end = this.route.at(-1);
    if (
      end ||
      (this.hover && this.controls.tool === 'walk' && !this.controls.place)
    ) {
      const cell = end ?? this.pointerCell;
      if (cell.x >= 0 && cell.y >= 0 && cell.x < s.size && cell.y < s.size) {
        const p = iso(cell.x, cell.y);
        const pts = [
          { x: p.x - 28, y: p.y },
          { x: p.x, y: p.y - 14 },
          { x: p.x + 28, y: p.y },
          { x: p.x, y: p.y + 14 },
        ];
        const color = snowy
          ? end
            ? 0xe57a27
            : 0x35789b
          : end
            ? 0xffe588
            : 0xffffde;
        this.marker
          .fillStyle(color, end ? 0.35 : 0.18)
          .fillPoints(pts, true)
          .lineStyle(1.5, color, 0.93)
          .strokePoints(pts, true);
        if (end) {
          this.marker.fillStyle(0x32564b, 0.78);
          for (const q of this.route.slice(0, 32)) {
            const dot = iso(q.x, q.y);
            this.marker.fillCircle(dot.x, dot.y, 2);
          }
          const y = p.y - 11 + 2 * Math.sin(time / 125);
          this.marker
            .fillStyle(0x60412b)
            .fillTriangle(p.x - 6, y - 6, p.x + 6, y - 6, p.x, y + 1)
            .fillStyle(color)
            .fillTriangle(p.x - 4, y - 5, p.x + 4, y - 5, p.x, y - 1);
        }
      }
    }
    this.grid.clear();
    const place = this.controls.place;
    if (place) {
      const o =
        s.objects.find((o) => o.id === place.id) ??
        s.stored.find((o) => o.itemId === place.itemId);
      const [a, b] =
        place.itemId === 'plot'
          ? [1, 1]
          : footprint(place.itemId, o?.tier, place.rotation);
      const busy = occupied({
        ...s,
        objects: s.objects.filter((o) => o.id !== place.id),
      });
      for (
        let x = Math.max(0, cx - radius);
        x < Math.min(s.size, cx + radius);
        x++
      )
        for (
          let y = Math.max(0, cy - radius);
          y < Math.min(s.size, cy + radius);
          y++
        ) {
          const p = iso(x, y);
          if (Math.abs(p.x - mid.x) > w / 2 || Math.abs(p.y - mid.y) > h / 2)
            continue;
          const pts = [
            { x: p.x - 32, y: p.y },
            { x: p.x, y: p.y - 16 },
            { x: p.x + 32, y: p.y },
            { x: p.x, y: p.y + 16 },
          ];
          this.grid
            .lineStyle(1, snowy ? 0x5586a2 : 0xffffff, 0.45)
            .strokePoints(pts, true);
          if (
            x >= this.pointerCell.x &&
            x < this.pointerCell.x + a &&
            y >= this.pointerCell.y &&
            y < this.pointerCell.y + b
          )
            this.grid
              .fillStyle(
                busy.has(x + ',' + y) ||
                  (x === s.position.x && y === s.position.y)
                  ? 0xe84833
                  : 0x1a985b,
                0.58,
              )
              .fillPoints(pts, true);
        }
    }
    for (const light of this.lanterns)
      light.alpha =
        0.69 +
        0.14 * Math.sin(time * 0.004 + light.x) +
        0.07 * Math.sin(time * 0.013);
    for (const bowl of this.bowls)
      bowl.sprite.setVisible(this.r.now() < bowl.until);
    const animTime = performance.now(),
      clock = this.r.now();
    for (const a of this.animals) {
      if (a.kind === 'bee') {
        const angle = time * 0.002 + a.seed;
        const x = Math.sin(angle) * 42;
        a.sprite
          .setPosition(
            a.x + x,
            a.y - 22 + Math.sin(angle * 2) * 13 + Math.cos(3 * angle) * 4,
          )
          .setScale(0.19)
          .setDepth(a.y + 10)
          .setFlipX(Math.cos(angle) < 0)
          .setFrame(12 + (Math.floor(time / 32 + a.seed) % 12));
        continue;
      }
      const o = a.pen!,
        phase = habitatPose(o, a.index!, animTime, clock, this.greeting);
      const x = a.x + phase.x * a.scale * (o.rotation ? -1 : 1),
        y = a.y + phase.y * a.scale;
      // Keep the back row in front of the shelter as the pen grows.
      const depth = a.y + Math.max(phase.y * a.scale, -6 + phase.y * 0.04);
      a.sprite
        .setPosition(x, y - phase.jump * a.scale)
        .setDepth(depth)
        .setScale(a.scale * phase.size)
        .setFlipX(phase.flip !== !!o.rotation)
        .setFrame(phase.frame);
      if (a.wake) {
        a.sprite.setCrop(0, 0, 144, phase.swim ? 121 : 144);
        a.wake
          .setVisible(phase.swim)
          .setPosition(x, y)
          .setDepth(depth + 0.01)
          .setScale(
            phase.size * a.scale * (1 + 0.11 * Math.sin(time * 0.005 + a.seed)),
          );
      }
    }
    if (this.animals.length) this.plots.sort('depth');
    const left = mid.x - w / 2,
      top = mid.y - h / 2;
    this.seasons.render(s, time, this.actor.x, this.actor.y);
    this.weatherLayer.clear();
    const raining = !snowy && s.rain > now;
    if (snowy) this.seasons.snow(this.weatherLayer, time, s.rain > now);
    if (!raining && this.drops.length)
      for (const d of this.drops) d.setVisible(false);
    if (raining) {
      this.weatherLayer.fillStyle(0x315575, 0.17).fillRect(left, top, w, h);
      this.weatherLayer.lineStyle(1, 0xd1faff, 0.8);
      for (let i = 0; i < 170; i++) {
        const x = left + ((i * 97 + time * 0.04) % w),
          y = top + ((i * 151 + time * 0.22) % h);
        const d =
          this.drops[i] ??
          (this.drops[i] = this.add
            .bitmapText(0, 0, 'font', i % 3 === 0 ? '|' : '/', 11)
            .setDepth(6)
            .setTint(0xbfefff));
        d.setVisible(true).setPosition(x, y);
      }
    }
  }
  shake(o: State['objects'][number]) {
    const p = iso(o.x + 0.5 + (o.tier ?? 0) / 2, o.y + 0.5 + (o.tier ?? 0) / 2);
    this.refresh(this.r.state);
    this.dirty = String(this.r.state.revision);
    const tree = this.plots.getByName(o.id);
    if (tree)
      this.tweens.add({
        targets: tree,
        angle: 6,
        duration: 70,
        yoyo: true,
        repeat: 3,
      });
    for (let j = 0; j < 3 + (o.tier ?? 0); j++) {
      const fruit = this.add
        .image(
          p.x + Math.sin(j * 4) * (26 + (o.tier ?? 0) * 6),
          p.y - 54 - (o.tier ?? 0) * 13,
          'grove',
          18 + trees.indexOf(o.itemId),
        )
        .setDisplaySize(15, 15)
        .setDepth(4);
      this.tweens.add({
        targets: fruit,
        y: p.y + 6,
        delay: j * 75,
        duration: 510,
        ease: 'Bounce.Out',
        onComplete: () => {
          this.fx.burst(fruit.x, fruit.y, '*+', 0xffeb87, 4);
          fruit.destroy();
        },
      });
    }
  }

  reply(person: Walker, words: string, play: boolean) {
    this.visitors.speak(person.code, words, play);
    this.fx.burst(
      this.actor.x,
      this.actor.y - 45,
      play ? '*+' : '♥',
      0xff8193,
      5,
    );
  }
  private approach?: { g: Greeting; outside: Point; origin: string };
  private closePen() {
    const g = this.approach?.g;
    if (g?.gate)
      (
        this.plots.getByName(g.gate.span) as
          Phaser.GameObjects.Image | undefined
      )?.setAlpha(1);
    this.approach = undefined;
    this.greeting = undefined;
    const s = this.r.state;
    if (!this.moving) {
      const p = iso(s.position.x, s.position.y);
      this.actor.setPosition(p.x, p.y);
    }
  }
  private approachTick() {
    const job = this.approach;
    if (!job) return;
    const { g, outside } = job,
      s = this.r.state;
    const o = s.objects.find((o) => o.id === g.id);
    const elapsed = performance.now() - g.at;
    if (
      !o ||
      count(o) <= g.index ||
      job.origin !== [o.x, o.y, o.tier, o.rotation].join(',') ||
      s.tasks.length ||
      !this.r.writer ||
      this.destination ||
      this.trip
    ) {
      g.failed = 'Passeio interrompido.';
      this.closePen();
      return;
    }
    if (this.moving || this.settling) return;
    if (outside.x !== s.position.x || outside.y !== s.position.y) {
      g.failed = 'O fazendeiro mudou de caminho.';
      this.closePen();
      return;
    }
    if (!Number.isFinite(g.at)) {
      g.at = performance.now() + 850;
      this.greeting = g;
    } else if (elapsed > 2650) {
      this.closePen();
    } else if (g.gate)
      (
        this.plots.getByName(g.gate.span) as
          Phaser.GameObjects.Image | undefined
      )?.setAlpha(
        Math.min(
          1,
          Math.max(0, 1 - (elapsed + 850) / 120, (elapsed - 2500) / 150),
        ),
      );
  }
  greet(g: Greeting) {
    if (this.approach) this.closePen();
    if (!g.call) {
      const s = this.r.state,
        o = s.objects.find((o) => o.id === g.id);
      if (
        !o ||
        !this.r.writer ||
        this.settling ||
        s.tasks.length ||
        this.trip ||
        this.destination ||
        this.entering
      ) {
        g.failed = 'Termine a tarefa antes de fazer carinho.';
        return;
      }
      const [width] = footprint(o.itemId, o.tier, o.rotation);
      const walls = blocked(s),
        roads = trails(s),
        start = this.route[0] ?? s.position;
      const candidates = [true, false]
        .flatMap((front) =>
          railSpans(o, width, front).map((span) => ({ ...span, front })),
        )
        .map((span) => {
          const [x, y] = span.neighbour.split(',').map(Number);
          const outside = { x: x!, y: y! };
          return {
            span,
            outside,
            d: Math.abs(start.x - outside.x) + Math.abs(start.y - outside.y),
          };
        })
        .sort((a, b) => a.d - b.d);
      for (const { outside, span } of candidates) {
        if (
          outside.x < 0 ||
          outside.y < 0 ||
          outside.x >= s.size ||
          outside.y >= s.size ||
          walls.has(span.neighbour)
        )
          continue;
        const path = findPath(start, outside, s.size, s.size, walls, roads);
        if (!path.length) continue;
        const door = iso(outside.x, outside.y),
          mid = iso(o.x + (width - 1) / 2, o.y + (width - 1) / 2);
        g.gate = {
          x: (((door.x - mid.x) * 3) / width) * (o.rotation ? -1 : 1),
          y: ((door.y - mid.y) * 3) / width,
          front: span.front,
          span: 'opening-' + o.id + '-' + span.neighbour,
        };
        g.at = Infinity;
        this.approach = {
          g,
          outside,
          origin: [o.x, o.y, o.tier, o.rotation].join(','),
        };
        this.route = this.route.length ? path : path.slice(1);
        this.moving = !!this.route.length;
        return;
      }
      g.failed = 'Deixe uma passagem livre junto ao cercado.';
      return;
    }
    this.greeting = g;
    for (const a of this.animals) {
      if (a.pen?.id === g.id && (g.call || a.index === g.index))
        this.fx.burst(
          a.sprite.x,
          a.sprite.y - a.sprite.displayHeight * 0.4,
          g.call ? '*!' : '*+',
          g.call ? 0xffea87 : 0xff717b,
          3,
        );
    }
  }
  private drawHabitat(
    o: Enclosure,
    p: Point,
    w: number,
    occupied: Set<string>,
  ) {
    const scale = w / 3,
      sign = o.rotation ? -1 : 1;
    const { size, left, top, lampX, lampY } = shelter(o);
    const { width, cx, height, cy } = normalized;
    const source = this.textures
      .get('habitats')
      .getSourceImage() as HTMLImageElement;
    const depth = p.y + shelterDepth(w);
    for (const layer of ['ground', 'house', 'rear', 'front'] as const) {
      const key =
        'pen-' +
        layer +
        '-' +
        o.itemId +
        '-' +
        (layer === 'ground' ? 0 : (o.tier ?? 0));
      const front = layer === 'front';
      const rails = layer === 'rear' || front;
      if (!this.textures.exists(key)) {
        this.textures.addCanvas(
          key,
          landscape(o, front, source, rails ? 'rails' : layer),
        );
      }
      if (!rails) {
        this.plots.add(
          this.add
            .image(p.x, p.y, key)
            .setOrigin(cx / width, cy / height)
            .setScale(scale / 3)
            .setFlipX(!!o.rotation)
            .setDepth(layer === 'house' ? depth : -2),
        );
        continue;
      }
      const texture = this.textures.get(key);
      for (const { side, j, neighbour, depth: offset } of railSpans(
        o,
        w,
        front,
      )) {
        if (!front && occupied.has(neighbour)) continue;
        const name = side + '-' + j;
        // Cut between posts. All spans share the original cached rail texture.
        const start = Math.round((3 * j * 94) / w);
        const end = j === w - 1 ? 3 * cx : Math.round((3 * (j + 1) * 94) / w);
        if (!texture.has(name)) {
          texture.add(
            name,
            0,
            3 * cx + (side > 0 ? start : -end),
            0,
            end - start,
            height * 3,
          );
        }
        this.plots.add(
          this.add
            .image(p.x + (sign * side * start * scale) / 3, p.y, key, name)
            .setOrigin(sign * side > 0 ? 0 : 1, cy / height)
            .setScale(scale / 3)
            .setFlipX(!!o.rotation)
            .setName('opening-' + o.id + '-' + neighbour)
            .setDepth(p.y + offset),
        );
      }
    }
    this.shelters.push({
      o,
      x: p.x + (left + size / 2) * scale * sign,
      y: p.y + (top + size) * scale,
      size: size * scale,
      depth,
    });
    const glow = this.add
      .graphics()
      .setPosition(p.x + lampX * scale * sign, p.y + lampY * scale)
      .setDepth(depth + 0.01);
    for (const radius of [10, 6, 3])
      glow.fillStyle(0xffcf54, 0.96 / radius).fillCircle(0, 0, radius * scale);
    this.plots.add(glow);
    this.lanterns.push(glow);
    if (o.fed && this.r.now() - o.fed < 7000) {
      const bowl = this.add
        .graphics()
        .setPosition(p.x, p.y + 16 * scale)
        .setScale(scale);
      bowl
        .fillStyle(0x5e3219)
        .fillEllipse(0, 1, 25, 9)
        .fillStyle(0xc48347)
        .fillEllipse(0, -1, 24, 9)
        .fillStyle(0xfeda70)
        .fillEllipse(0, -1, 21, 6);
      this.plots.add(bowl.setDepth(p.y + scale));
      this.bowls.push({ sprite: bowl, until: o.fed + 7000 });
    }
    for (let index = 0; index < count(o); index++) {
      const kind = residentKind(o, index);
      const sprite = this.add
        .sprite(p.x, p.y, this.animalTexture(kind))
        .setOrigin(0.5, 0.92);
      this.plots.add(sprite);
      const wake =
        kind === 'duck'
          ? this.add
              .graphics()
              .lineStyle(2.7, 0xf4ffff, 0.85)
              .strokeEllipse(0, 0, 56, 10)
          : undefined;
      if (wake) this.plots.add(wake);
      this.animals.push({
        sprite,
        wake,
        pen: o,
        index,
        kind,
        x: p.x,
        y: p.y,
        scale,
        seed: 0,
      });
    }
  }
  refresh(s: State) {
    this.visitors.detach();
    this.plots.remove([this.actor, this.pet, this.marker], false);
    this.plots.removeAll(true);
    this.visitors.attach();
    this.plots.add([this.marker.setDepth(-1), this.actor, this.pet]);

    this.animals = [];
    this.bowls = [];
    this.shelters = [];
    this.lanterns = [];
    this.pal.updateMap(s);
    const n = 8 + s.house,
      home = iso((n - 1) / 2, (n - 1) / 2);
    this.plots.add(
      this.add
        .image(home.x, home.y + 30, 'cottage')
        .setOrigin(0.5, 0.69)
        .setScale(0.04 * n),
    );

    this.garden = new FieldGarden(this, this.plots);
    const now = this.r.now();
    const orders = new Map<string, number>();
    s.tasks.forEach((q, i) => {
      if (!orders.has(q.target)) orders.set(q.target, i);
    });
    for (const tile of s.tiles)
      this.garden.plant(tile, orders.get(tile.id) ?? -1, now);
    const yards = new Set<string>();
    for (const o of s.objects) {
      if (!pens.includes(o.itemId)) continue;
      const [w, h] = footprint(o.itemId, o.tier, o.rotation);
      for (let x = o.x; x < o.x + w; x++)
        for (let y = o.y; y < o.y + h; y++) yards.add(x + ',' + y);
    }
    for (const o of s.objects) {
      const [w, h] = footprint(o.itemId, o.tier, o.rotation);
      const p = iso(o.x + (w - 1) / 2, o.y + (h - 1) / 2);
      if (pens.includes(o.itemId)) {
        this.drawHabitat(o, p, w, yards);
        continue;
      }
      if (o.itemId.startsWith('decor-9-')) {
        const light = this.add
          .graphics()
          .setPosition(p.x, p.y)
          .setDepth(p.y + 0.05);
        for (const [x, y] of [
          [-0.366, -0.313],
          [-0.035, -0.274],
          [0.067, -0.8],
        ] as const) {
          for (const radius of [10, 7, 4, 2])
            light
              .fillStyle(0xffd254, 1 / radius)
              .fillCircle(
                x * barnSize * (o.rotation ? -1 : 1),
                barnBase + y * barnSize,
                radius,
              );
        }
        this.plots.add(light);
        this.lanterns.push(light);
        if (!this.textures.exists(o.itemId))
          this.textures.addCanvas(
            o.itemId,
            barnArt(
              this.textures.get('stable').getSourceImage() as HTMLImageElement,
              Number(o.itemId.split('-')[2]),
            ),
          );
        this.plots.add(
          this.add
            .image(p.x, p.y + barnBase, o.itemId)
            .setDisplaySize(barnSize, barnSize)
            .setOrigin(0.5, 1)
            .setDepth(p.y)
            .setFlipX(!!o.rotation)
            .setName(o.id),
        );
        continue;
      }
      if (o.itemId === 'apiary') {
        for (let j = 0; j < 3; j++) {
          const sprite = this.add
            .sprite(p.x, p.y, this.animalTexture('bee'))
            .setOrigin(0.5, 0.92);
          this.plots.add(sprite);
          this.animals.push({
            sprite,
            kind: 'bee',
            x: p.x,
            y: p.y,

            scale: 0.19,
            seed: j * 2.1 + Math.abs(o.x),
          });
        }
      }
      this.garden.object(o, p, now);
    }
    this.shelters.sort((a, b) => b.depth - a.depth);
    this.plots.sort('depth');
  }
  private updatePet(
    s: State,
    mounted: boolean,
    delta: number,
    time: number,
    busy: boolean,
  ) {
    this.pet.setVisible(!!s.pet);
    const data = this.game.canvas.dataset;
    if (mounted || !s.pet) {
      if (this.pal.cell) this.pal.reset();
      this.petArt.clear();
      if (data.companion) delete data.companion;
      return false;
    }
    const player = worldToGrid(this.actor.x, this.actor.y);
    const reduced = this.reducedMotion.matches;
    this.pal.tick(
      species(s.pet),
      { x: Math.round(player.x), y: Math.round(player.y) },
      delta,
      busy,
      reduced,
    );
    const pet = this.pal,
      cell = pet.position,
      spot = iso(cell.x, cell.y);
    const mode = pet.activity;
    if (data.companion !== mode) data.companion = mode;
    this.pet
      .setTexture(
        this.animalTexture(s.pet, s.tack),
        reduced ? 0 : fieldFrame(pet, time),
      )
      .setScale(s.pet === 'horse' ? horseScale : 0.49)
      .setOrigin(0.5, 0.92)
      .setFlipX(pet.left)
      .setPosition(spot.x, spot.y);
    if (!reduced || mode === 'greet' || mode === 'ball')
      fieldEffects(this.petArt, pet, this.actor, spot.x, spot.y, reduced);
    else this.petArt.clear();
    if (!busy && (mode === 'ball' || mode === 'greet')) {
      this.face(spot.x - this.actor.x, spot.y - this.actor.y);
      return !reduced;
    }
    return false;
  }
  update(time: number, delta: number) {
    if (!this.actor || document.hidden || this.r.resuming) return;
    const resume = this.r.resumed;
    if (resume) {
      this.r.resumed = undefined;
      const task = this.r.state.tasks[0];
      if (!this.moving && this.active && task?.id !== this.active) {
        this.active = '';
        this.route = [];
        this.dirty = '';
      }
      if (this.route.length && (this.moving || task?.status !== 'executing')) {
        // Consume hidden time along the existing orthogonal route without
        // skipping obstacle checks or replaying every missed animation frame.
        let distance =
          Math.max(0, resume.at - resume.from) *
          walkSpeed(!!this.r.state.riding && !this.destination);
        const barriers = blocked(this.r.state);
        while (this.route.length && distance > 0) {
          const next = this.route[0]!;
          if (barriers.has(next.x + ',' + next.y)) break;
          const p = iso(next.x, next.y),
            dx = p.x - this.actor.x,
            dy = p.y - this.actor.y,
            d = Math.hypot(dx, dy);
          const ratio = d ? Math.min(1, distance / d) : 1;
          this.actor.setPosition(
            this.actor.x + ratio * dx,
            this.actor.y + ratio * dy,
          );
          distance -= d;
          if (ratio < 1 || this.route.length === 1) break;
          this.route.shift();
        }
        this.cameras.main.centerOn(this.actor.x, this.actor.y - 16);
      }
      if (task?.status === 'executing') {
        const { x, y } = this.r.state.position;
        const location = iso(x, y);
        this.actor.setPosition(location.x, location.y);
        this.cameras.main.centerOn(location.x, location.y - 16);
        this.route = [];
        this.active = task.id;
        this.elapsed =
          resume.progress?.id === task.id
            ? actionMs - resume.progress.remaining + resume.at - resume.from
            : resume.at - (task.startedAt ?? resume.at);
        this.dirty = '';
      }
    }
    if (this.crossing || this.inside) return;
    const reset = this.r.state.respawnRevision ?? 0;
    if (reset !== this.resetAt) {
      this.resetAt = reset;
      this.pending = this.destination = undefined;
      this.stopFishing();
      this.route = [];
      this.active = '';
      this.moving = false;
      this.elapsed = this.retryAfter = 0;
      this.dirty = '';
      this.controls.gesture = undefined;
      if (!this.controls.visiting) {
        const at = this.r.state.position;
        const p = iso(at.x, at.y);
        this.actor.setPosition(p.x, p.y);
        this.cameras.main.centerOn(p.x, p.y - 16);
        this.r.notice =
          this.r.state.ownRespawn === reset
            ? 'De volta à casa! Fila liberada e plantação preservada.'
            : 'Respawn da administração concluído. A fila foi liberada.';
        this.r.emit();
      }
    }
    if (this.pending && !this.settling) {
      const { room, id } = this.pending;
      this.pending = undefined;
      this.visit(room, id);
    }
    if (this.destination && !this.r.writer) this.destination = undefined;
    this.fx.update(delta);
    const s = this.r.state,
      t = s.tasks[0],
      key = [s.revision, s.shared, s.workTime].join(':');
    if (
      !this.route.length &&
      !this.settling &&
      !this.moving &&
      !this.active &&
      this.dirty !== key
    ) {
      const restored = iso(s.position.x, s.position.y);
      this.actor.setPosition(restored.x, restored.y);
    }
    if (this.dirty !== key) {
      this.refresh(s);
      this.dirty = key;
    }
    this.visitors.update(
      s,
      this.controls.people ?? [],
      time,
      delta,
      this.r.now(),
    );
    this.approachTick();
    this.garden.update(time, this.r.now());
    this.surroundings(s, time);
    if (
      this.actor.depth !== this.actor.y + 0.1 ||
      this.pet.depth !== this.pet.y
    ) {
      this.actor.setDepth(this.actor.y + 0.1);
      this.pet.setDepth(this.pet.y);
      this.plots.sort('depth');
    }
    if (this.route.length) {
      const a = this.actor;
      const view = this.cameras.main;
      const ease = 1 - Math.exp(-delta / 85);
      const overflow = (v: number, limit: number) =>
        v - Phaser.Math.Clamp(v, -limit, limit);
      view.scrollX +=
        overflow(a.x - view.midPoint.x, (view.width / view.zoom) * 0.24) * ease;
      view.scrollY +=
        overflow(a.y - 18 - view.midPoint.y, (view.height / view.zoom) * 0.21) *
        ease;
    }
    const fishingFrame = this.fishing(s);
    const mounted =
      s.pet === 'horse' &&
      !!s.riding &&
      !this.destination &&
      !this.approach &&
      fishingFrame === undefined;
    // Only a farmer with an active companion needs the extra play gesture.
    const withPet = !!s.pet && !mounted && !this.controls.visiting;
    const look = JSON.stringify([
      s.appearance,
      mounted,
      withPet || !!this.approach,
    ]);
    if (look !== this.look) {
      this.actor.removeAll(true);

      if (this.textures.exists('farmer')) this.textures.remove('farmer');
      this.look = look;
      const tex = this.textures.addCanvas(
        'farmer',
        farmer(
          s.appearance,
          false,
          false,
          mounted,
          withPet || this.approach ? 15 : 9,
        ),
      );
      if (tex)
        this.textures.addSpriteSheet('farmer', tex, {
          frameWidth: 64,
          frameHeight: 96,
        });
      this.actor.add(
        this.add.sprite(0, 4, 'farmer').setScale(0.68).setOrigin(0.5, 1),
      );
    }
    if (this.destination && !this.moving && !this.settling) {
      this.cross(this.destination, false);
      return;
    }
    if (t?.status === 'executing') {
      const target = targetPoint(s, t);
      if (target) {
        const p = iso(target.x, target.y);
        this.face(p.x - this.actor.x, p.y - this.actor.y);
      }
    }

    const playing = this.updatePet(
      s,
      mounted,
      delta,
      time,
      !!(
        this.route.length ||
        t ||
        this.trip ||
        this.destination ||
        this.controls.place ||
        this.controls.visiting
      ),
    );
    const row = playing
      ? 14
      : this.controls.gesture && this.controls.gesture.until > this.r.now()
        ? this.controls.gesture.row
        : fishingFrame !== undefined
          ? 8
          : this.route.length && !mounted
            ? 1
            : !s.paused &&
                time >= this.retryAfter &&
                t?.status === 'executing' &&
                this.elapsed < actionMs
              ? 2 +
                [
                  'plow',
                  'plant',
                  'water',
                  'harvest',
                  'produce',
                  'collect',
                ].indexOf(t.action)
              : 0;
    if (this.route.length) this.horseRest = time;
    const gait = this.route.length
      ? 12 + (Math.floor(this.stride / 4) % 12)
      : restingHorse(time - this.horseRest, true);
    for (const layer of this.actor.list as Phaser.GameObjects.Sprite[])
      layer
        .setY(mounted ? -27 - seatLift(gait) * horseScale : 4 + this.pierOffset)
        .setFlipX(this.mirror)
        .setFrame(
          poseIndex(
            row,
            mounted && this.facing === 2 ? 1 : this.facing,
            row === 1
              ? Math.floor(this.stride / 5)
              : playing
                ? Math.floor(this.pal.age / 75)
                : row === 8
                  ? fishingFrame!
                  : row
                    ? Math.floor(
                        ((this.controls.visiting ? time : this.elapsed) * 24) /
                          actionMs,
                      )
                    : mounted
                      ? gait % 12
                      : Math.floor(time / 160),
          ),
        );
    const care = this.approach?.g;
    if (care?.gate && Number.isFinite(care.at)) {
      const a = this.animals.find(
        (a) => a.pen?.id === care.id && a.index === care.index,
      );
      if (a?.pen) {
        const sign = a.pen.rotation ? -1 : 1;
        const phase = handlerPose(care, performance.now(), {
          x: ((a.sprite.x - a.x) * sign) / a.scale,
          y: (a.sprite.y - a.y) / a.scale,
        });
        if (phase) {
          const body = this.actor.list[0] as Phaser.GameObjects.Sprite;
          this.actor
            .setPosition(
              a.x + phase.x * sign * a.scale,
              a.y + phase.y * a.scale,
            )
            .setDepth(Math.max(a.y - 5, this.actor.y + 0.1));
          body
            .setFrame(poseIndex(phase.walk ? 1 : 14, phase.dir, phase.frame))
            .setFlipX(phase.flip !== !!a.pen.rotation);
          if (!phase.walk && this.greeting === care) {
            this.fx.burst(a.sprite.x, a.sprite.y - 26, '♥', 0xff617c, 4);
            animalCall(a.kind);
            this.greeting = { ...care };
          }
          this.plots.sort('depth');
        }
      }
    }
    if (mounted) {
      this.pet
        .setTexture(this.animalTexture('horse', s.tack), gait)
        .setScale(horseScale)
        .setOrigin(0.5, 0.92)
        .setFlipX(this.mirror)
        .setPosition(this.actor.x, this.actor.y);
    }

    if (
      this.busy ||
      this.settling ||
      (s.paused && !this.moving) ||
      time < this.retryAfter ||
      !this.r.writer
    )
      return;
    if (t && !this.moving && orphanWater(s, t, this.r.now())) {
      this.busy = true;
      void this.r
        .dispatch({ type: 'cancel', id: t.id })
        .then(() => {
          this.r.notice = 'A rega inválida foi retirada da fila.';
          this.r.emit();
        })
        .catch(() => {
          this.retryAfter = this.time.now + 3000;
        })
        .finally(() => {
          this.busy = false;
        });
      return;
    }
    if (!this.moving && (t?.id ?? '') !== this.active) {
      if (this.route.length) {
        const back = iso(s.position.x, s.position.y);
        this.actor.setPosition(back.x, back.y);
      }
      this.active = t?.id ?? '';
      this.elapsed = 0;
      this.route =
        t && t.status !== 'executing' ? interactionPath(s, t).slice(1) : [];
      this.moving = false;
    }
    const goal = this.route[0];
    if (goal && blocked(s).has(goal.x + ',' + goal.y)) {
      this.stopFishing();
      this.route = [];
      this.destination = undefined;
      this.active = '';
      this.moving = false;
      const back = iso(s.position.x, s.position.y);
      this.actor.setPosition(back.x, back.y);
      return;
    }
    if (goal) {
      const p = iso(goal.x, goal.y),
        dx = p.x - this.actor.x,
        dy = p.y - this.actor.y,
        d = Math.hypot(dx, dy),
        step = Math.min(60, delta) * walkSpeed(mounted);
      this.face(dx, dy);
      this.stride += Math.min(d, step);

      if (d <= step) {
        this.actor.setPosition(p.x, p.y);
        this.route.shift();
        if (!this.route.length && this.moving) {
          this.moving = false;
          this.settling = true;
          void this.r
            .dispatch({ type: 'position', position: goal })

            .catch(() => {
              this.destination = undefined;
              this.stopFishing();
              const saved = this.r.state.position,
                p = iso(saved.x, saved.y);
              this.actor.setPosition(p.x, p.y);
            })
            .finally(() => {
              this.settling = false;
            });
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
      if (this.elapsed < actionMs) return;
    }
    const pos =
      t.status === 'executing' ? s.position : interactionPath(s, t).at(-1);
    if (!pos) {
      this.retryAfter = time + 1500;
      void this.r.dispatch({ type: 'cancel', id: t.id }).catch(() => {});
      return;
    }

    this.busy = true;
    const done = t.status === 'executing';
    const harvest =
      done && t.action === 'harvest'
        ? s.tiles.find((tile) => tile.id === t.target)?.cropId
        : undefined;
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
          if (harvest) {
            const pic = cropPicture(harvest);
            const bundle = this.add
              .image(a.x, a.y - 13, pic.sheet, pic.slot)
              .setDisplaySize(34, 34)
              .setDepth(5);
            this.tweens.add({
              targets: bundle,
              y: a.y - 62,
              x: a.x + 23,
              angle: 12,
              duration: 520,
              ease: 'Cubic.Out',
              onComplete: () => {
                this.tweens.add({
                  targets: bundle,
                  alpha: 0,
                  y: a.y - 74,
                  duration: 290,
                  onComplete: () => bundle.destroy(),
                });
              },
            });
          }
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
        this.retryAfter = this.time.now + 1000;
        if (!done && !this.r.state.paused)
          void this.r.dispatch({ type: 'cancel', id: t.id }).catch(() => {});
      })
      .finally(() => {
        this.busy = false;
      });
  }
}
