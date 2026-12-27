import { speech, readyGift } from '../content/friendship';
import { actionMs } from '../domain/background';
import type Phaser from 'phaser';
import type { State } from '../domain/state';
import { blocked, trails } from '../domain/engine';
import { findPath } from '../core/pathfinding';
import { defaultAppearance } from '../core/game';
import { farmer, poses } from './farmer';
import { gridToWorld as iso } from './rendering/isometric';

type Point = State['position'];
export type Walker = {
  code: string;
  appearance: State['appearance'] & { poncho?: boolean };
  name: string;
  position?: Point;
  pose?: string;
  owner?: boolean;
  until?: number;
  job?: string;
  shift?: number;
  affection?: number;
  parcels?: number;
};
export const jobs = {
  grow: {
    name: 'Flora',
    title: 'Cultivadora',
    base: 'Protege as plantas acessíveis e rega a cada 5 min.',
    upgrade:
      'A cada 2 min e 30 s, também colhe e replanta com suas sementes, mesmo offline.',
  },
  fish: {
    name: 'Davi',
    title: 'Pescador',
    base: 'Pesca a cada 5 min enquanto houver peixes. Registra a espécie e entrega as moedas.',
    upgrade: 'Uma pescaria a cada 2 min e 30 s.',
  },
  feed: {
    name: 'Lia',
    title: 'Tratadora',
    base: 'Confere um viveiro com fome por hora. Usa uma ração após 24 h sem comer.',
    upgrade: 'Confere um viveiro a cada 30 min.',
  },
  keep: {
    name: 'Bento',
    title: 'Caseiro',
    base: 'Uma tarefa a cada 30 min. Arruma a casa e o celeiro por 24 h. Cada local cuidado reduz a espera entre descansos em 5 min. Cozinha com seus ingredientes.',
    upgrade: 'Uma tarefa a cada 15 min.',
  },
};
export type Job = keyof typeof jobs;
export const roles = Object.keys(jobs) as Job[];
const names = [
  'Nina',
  'Theo',
  'Iara',
  'Caio',
  'Jade',
  'Chico',
  'Clara',
  'Tom',
  'Ana',
  'Léo',
  'Cora',
  'Raul',
  'Sol',
  'Gui',
  'Bia',
  'Yuri',
];
const family = [
  'do Vale',
  'dos Ipês',
  'do Moinho',
  'do Lago',
  'da Colina',
  'da Serra',
  'das Flores',
  'da Mata',
  'da Vila',
  'do Pomar',
  'das Pedras',
  'da Ponte',
];
export function neighbor(id: number, job?: Job): Walker {
  const a = (id * 48271 + 52511) % 2147483647;
  return {
    code: job ?? 'npc-' + id,
    name: job
      ? jobs[job].name
      : names[id % 16] + ' ' + family[Math.floor(id / 16) % family.length],
    appearance: {
      ...defaultAppearance,
      body: id % 2,
      skin: a % 9,
      hair: Math.floor(a / 7) % 13,
      hairColor: a % 8,
      hat: job ? { grow: 1, fish: 4, keep: 2, feed: 6 }[job] : a % 8,
      accessory: a % 5,
      top: a % 7,
      primary: Math.floor(a / 11) % 15,
      secondary: a % 12,
      shoes: a % 4,
    },
    job,
  };
}
export const giovanni: Walker = {
  name: 'Giovanni',
  code: 'giovanni',
  job: 'giovanni',
  appearance: {
    ...defaultAppearance,
    skin: 0,
    hair: 0,
    hairColor: 0,
    hat: 0,
    accessory: 0,
    top: 1,
    dress: 0,
    poncho: true,
  },
};
export const localId = (person: Walker) => person.job ?? person.code;
export function residents(
  guests: Record<string, { until: number }>,
  crew: State['crew'],
  now: number,
) {
  const group: Walker[] = Object.entries(guests)
    .filter(([, t]) => t.until > now)
    .map(([id, t]) => ({ ...neighbor(+id), until: t.until }));
  for (const [i, k] of roles.entries()) {
    const w = crew?.[k];
    if (!w?.active) continue;
    group.push({
      ...neighbor(27 + i, k),
      code: w.id,
      position: w.point,
      shift: w.next,
      pose: w.point
        ? { fish: 'fish', grow: 'water', feed: 'produce', keep: 'collect' }[k]
        : undefined,
    });
  }
  group.push(giovanni);
  return group;
}
type Actor = {
  sprite: Phaser.GameObjects.Sprite;
  label: Phaser.GameObjects.Text;
  cell: Point;
  path: Point[];
  wait: number;
  last: string;
  finished?: string;
  dir: number;
  arrived: number;
  texture: string;
  row: number;
  hello: number;
};
const action: Record<string, number> = {
  plow: 2,
  plant: 3,
  water: 4,
  heal: 4,
  harvest: 5,
  produce: 6,
  collect: 7,
  fish: 8,
};
// A work point is retained for the whole shift, even after the animation finishes.
export function assignment(
  person: Walker,
  a: Pick<Actor, 'last' | 'arrived' | 'finished' | 'path'>,
  time: number,
) {
  const point = person.position;
  const signature = point ? [point.x, point.y, person.shift].join(',') : '';
  if (
    person.job &&
    signature &&
    a.last === signature &&
    !a.path.length &&
    time - a.arrived >= actionMs
  )
    a.finished = signature;
  return {
    signature,
    goal: person.job && a.finished === signature ? undefined : point,
  };
}
export class Visitors {
  private actors = new Map<string, Actor>();
  private revision = -1;
  private resetAt = 0;
  private version = '';
  private walls = new Set<string>();
  private roads = new Set<string>();
  private cursor = 0;
  private nextHello = 11000;
  private message?: {
    code: string;
    text: string;
    until: number;
    play: boolean;
  };
  hit(p: Point, people: Walker[]) {
    return people.find((person) => {
      if (!person.job && !person.code.startsWith('npc-')) return false;
      const a = this.actors.get(person.code);
      if (!a) return false;
      return (
        (Math.abs(p.x - a.sprite.x) < 16 &&
          p.y < a.sprite.y &&
          p.y > a.sprite.y - 51) ||
        a.label.getBounds().contains(p.x, p.y)
      );
    });
  }
  speak(code: string, text: string, play = false) {
    this.message = { code, text, until: this.scene.time.now + 4200, play };
    this.nextHello = this.scene.time.now + 38000;
  }

  constructor(
    private scene: Phaser.Scene,
    private layer: Phaser.GameObjects.Container,
  ) {}
  detach() {
    for (const a of this.actors.values())
      this.layer.remove([a.sprite, a.label], false);
  }
  attach() {
    for (const a of this.actors.values()) this.layer.add([a.sprite, a.label]);
  }
  private skin(person: Walker, row: number) {
    const key = 'neighbour-' + person.code + '-' + row;
    if (!this.scene.textures.exists(key)) {
      const tex = this.scene.textures.addCanvas(
        key,
        farmer(person.appearance, false, false, false, 1, row),
      );
      if (tex)
        this.scene.textures.addSpriteSheet(key, tex, {
          frameWidth: 64,
          frameHeight: 96,
        });
    }
    return key;
  }
  update(
    s: State,
    group: Walker[],
    time: number,
    delta: number,
    clock: number,
  ) {
    if (!group.length && !this.actors.size) return;
    if ((s.respawnRevision ?? 0) !== this.resetAt) {
      this.resetAt = s.respawnRevision ?? 0;
      this.message = undefined;
      for (const a of this.actors.values()) {
        a.sprite.destroy();
        a.label.destroy();
      }
      this.actors.clear();
    }
    if (this.revision !== s.revision) {
      this.revision = s.revision;
      const version = [
        s.size,
        s.house,
        ...s.objects.map((o) => [o.id, o.x, o.y, o.rotation, o.tier].join(',')),
      ].join('|');
      if (version !== this.version) {
        this.version = version;
        this.walls = blocked(s);
        this.roads = trails(s);
        for (const a of this.actors.values()) {
          a.path = [];
          a.last = '';
          const p = iso(a.cell.x, a.cell.y);
          a.sprite.setPosition(p.x, p.y);
        }
      }
    }
    const valid = (p: Point) =>
      p.x >= 0 &&
      p.y >= 0 &&
      p.x < s.size &&
      p.y < s.size &&
      !this.walls.has(p.x + ',' + p.y);
    const visible = group.filter((p) => !p.until || p.until > clock);
    const keys = new Set(visible.map((p) => p.code));
    for (const [id, a] of this.actors)
      if (!keys.has(id) || !valid(a.cell)) {
        a.sprite.destroy();
        a.label.destroy();
        this.actors.delete(id);
        for (const row of [0, 1, ...Object.values(action)]) {
          const k = 'neighbour-' + id + '-' + row;
          if (this.scene.textures.exists(k)) this.scene.textures.remove(k);
        }
      }
    if (!visible.length) return;
    // At most one new path and one new resident per frame, with fair rotation.
    this.cursor = (this.cursor + 1) % visible.length;
    let sort = false;
    for (const [i, person] of visible.entries()) {
      let a = this.actors.get(person.code);
      if (!a) {
        if (i !== this.cursor) continue;
        const gate = { x: s.size - 1, y: s.size - 1 };
        const door =
          person.code.startsWith('npc-') &&
          valid(gate) &&
          findPath(s.position, gate, s.size, s.size, this.walls, this.roads)
            .length
            ? gate
            : undefined;
        const start = [
          { x: s.position.x + 1, y: s.position.y },
          { x: s.position.x, y: s.position.y + 1 },
          { x: s.position.x - 1, y: s.position.y },
          { x: s.position.x, y: s.position.y - 1 },
        ].find(
          (p) =>
            valid(p) &&
            ![...this.actors.values()].some(
              (a) => a.cell.x === p.x && a.cell.y === p.y,
            ),
        );
        const cell =
          person.position && !person.job && valid(person.position)
            ? person.position
            : (door ?? start ?? s.position);
        const p = iso(cell.x, cell.y),
          texture = this.skin(person, 0);
        const sprite = this.scene.add
          .sprite(p.x, p.y, texture)
          .setScale(0.68)
          .setOrigin(0.5, 0.94);
        const label = this.scene.add
          .text(p.x, p.y - 61, person.name, {
            font: 'bold 9px sans-serif',
            color: '#fff5d4',
            backgroundColor: person.job
              ? '#884823'
              : person.owner
                ? '#285c77'
                : '#285345',
            resolution: 2,
            padding: { x: 3, y: 1 },
          })
          .setOrigin(0.5);
        this.layer.add([sprite, label]);
        a = {
          sprite,
          label,
          cell,
          path: [],
          wait: time + 300,
          last: '',
          dir: 2,
          arrived: 0,
          texture,
          row: 0,
          hello: 0,
        };
        this.actors.set(person.code, a);
        sort = true;
      }
      const friend = person.job || person.code.startsWith('npc-');
      if (
        friend &&
        !this.message &&
        time > this.nextHello &&
        this.scene.cameras.main.worldView.contains(a.sprite.x, a.sprite.y)
      ) {
        const distance =
          Math.abs(a.cell.x - s.position.x) + Math.abs(a.cell.y - s.position.y);
        if (distance > 3 && distance < 12 && !a.path.length) {
          const spot = [
            { x: s.position.x + 1, y: s.position.y },
            { x: s.position.x - 1, y: s.position.y },
            { x: s.position.x, y: s.position.y + 1 },
            { x: s.position.x, y: s.position.y - 1 },
          ].find(valid);
          if (spot && i === this.cursor) {
            a.path = findPath(
              a.cell,
              spot,
              s.size,
              s.size,
              this.walls,
              this.roads,
            ).slice(1);
            this.nextHello = time + 4200;
          }
        } else if (distance <= 3)
          this.speak(
            person.code,
            readyGift(person.affection ?? 0, person.parcels ?? 0)
              ? 'Trouxe algo pra você!'
              : speech(
                  localId(person),
                  'hello',
                  person.affection ?? 0,
                  a.hello++,
                ),
          );
      }
      if (this.message && time >= this.message.until) this.message = undefined;
      const speaking =
        this.message?.code === person.code ? this.message : undefined;
      const line = speaking
        ? person.name + ' ♥\n' + speaking.text
        : person.name;
      if (a.label.text !== line)
        a.label
          .setText(line)
          .setAlign('center')
          .setBackgroundColor(
            speaking ? '#fff0c8' : person.job ? '#884823' : '#285345',
          )
          .setColor(speaking ? '#58321f' : '#fff5d4')
          .setPadding(4, 2);
      const { goal, signature } = assignment(person, a, time);
      if (!speaking && i === this.cursor && !a.path.length && time > a.wait) {
        let dest = goal;
        if (!goal) {
          dest = {
            x: a.cell.x + Math.floor(Math.random() * 11) - 5,
            y: a.cell.y + Math.floor(Math.random() * 11) - 5,
          };
          a.last = '';
        } else if (a.last === signature) dest = undefined;
        if (dest && valid(dest)) {
          a.path = findPath(
            a.cell,
            dest,
            s.size,
            s.size,
            this.walls,
            this.roads,
          ).slice(1);
          if (dest === goal) {
            a.last = signature;
            if (!a.path.length) a.arrived = time;
          }
        }
        a.wait = time + (goal ? 450 : 800 + Math.random() * 2700);
      }
      const next = a.path[0],
        actor = a.sprite;
      if (next) {
        const p = iso(next.x, next.y),
          dx = p.x - actor.x,
          dy = p.y - actor.y,
          d = Math.hypot(dx, dy);
        const ratio = Math.min(
          1,
          (Math.min(80, delta) * (person.job ? 0.092 : goal ? 0.17 : 0.074)) /
            Math.max(d, 0.01),
        );
        actor
          .setPosition(actor.x + dx * ratio, actor.y + dy * ratio)
          .setFlipX(dx < 0);
        a.dir = dy < 0 ? 0 : 1;
        if (ratio === 1) {
          a.cell = next;
          a.path.shift();
          if (!a.path.length) {
            a.arrived = time;
            a.wait = time + (goal ? 150 : 1000 + Math.random() * 3100);
          }
        }
        sort = true;
      }
      const row = next
        ? 1
        : goal && goal.x === a.cell.x && goal.y === a.cell.y
          ? (action[person.pose ?? ''] ?? 0)
          : 0;
      if (row !== a.row) {
        a.row = row;
        actor.setTexture(this.skin(person, row));
      }
      const frame =
        a.dir * poses + (Math.floor(time / (row ? 87 : 165)) % poses);
      if (actor.frame.name !== String(frame)) actor.setFrame(frame);
      actor.setAngle(speaking?.play ? 7 * Math.sin(time * 0.018) : 0);
      actor.setDepth(actor.y + 0.04);
      a.label
        .setPosition(
          actor.x,
          actor.y - (speaking ? 70 + Math.sin(time * 0.006) * 2 : 62),
        )
        .setDepth(speaking ? 100000 : actor.y + 0.05);
    }
    if (sort) this.layer.sort('depth');
  }
}
