import type { Position } from '../core/types';
import { findPath } from '../core/pathfinding';
import { trees, pens } from '../content/catalog';
import { footprint, occupied } from './landscape';
import type { State } from './state';
import { habit } from './barnLife';

type Interest = 'pond' | 'tree' | 'crop' | 'pen' | 'butterfly';
type Activity =
  Interest | 'follow' | 'walk' | 'idle' | 'sleep' | 'awake' | 'greet' | 'ball';
type Goal = { spot: Position; look: Position; action: Interest };
const dirs = [
  [0, 1],
  [1, 0],
  [-1, 0],
  [0, -1],
] as const;
const key = (p: Position) => p.x + ',' + p.y;
const dist = (p: Position, q: Position) =>
  Math.abs(p.x - q.x) + Math.abs(p.y - q.y);
const turn = (a: Position, b: Position) => b.x - a.x < b.y - a.y;
const favourite: Record<string, Interest> = {
  dog: 'pen',
  cat: 'butterfly',
  chick: 'crop',
  rabbit: 'crop',
  frog: 'pond',
  duck: 'pond',
  pig: 'tree',
  goat: 'pen',
  horse: 'tree',
};

// All coordinates are grid cells. The scene interpolates a single edge at a time.
// Nothing here writes to the player's save, touches stock or queues farm jobs.
export class FieldPet {
  private walls = new Set<string>();
  private sights = new Map<string, Goal[]>();
  private size = 0;
  private route: Position[] = [];
  private goal?: Goal;
  private call?: 'greet' | 'ball';
  private nextNap = 0;
  private visits = 0;
  private previous = '';
  private lastFarmer?: Position;
  private elapsed = 0;
  private duration = 0;
  private step = 0;
  private returning = false;

  cell?: Position;
  kind = '';
  activity: Activity = 'idle';
  left = false;
  get progress() {
    return Math.min(1, this.elapsed / Math.max(1, this.duration));
  }
  get age() {
    return this.elapsed;
  }
  get next() {
    return this.step ? this.route[0] : undefined;
  }
  get target() {
    return this.goal?.look;
  }
  get position() {
    const a = this.cell!,
      b = this.next;
    if (!b) return a;
    const t = Math.min(1, this.elapsed / this.step);
    return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t };
  }
  constructor(private random = Math.random) {}
  private legal(p: Position) {
    return (
      p.x >= 0 &&
      p.y >= 0 &&
      p.x < this.size &&
      p.y < this.size &&
      !this.walls.has(key(p))
    );
  }
  reset() {
    this.cell = undefined;
    this.route = [];
    this.step = 0;
    this.call = undefined;
    this.goal = undefined;
    this.lastFarmer = undefined;
    this.returning = false;
    this.previous = '';
    this.visits = 0;
  }
  updateMap(s: State) {
    this.size = s.size;
    this.walls = occupied(s, true);
    this.sights.clear();
    const add = (look: Position, action: Interest) => {
      for (const [dx, dy] of dirs) {
        const spot = { x: look.x + dx, y: look.y + dy };
        if (!this.legal(spot)) continue;
        const k = key(spot);
        const list = this.sights.get(k) ?? [];
        list.push({ spot, look, action });
        this.sights.set(k, list);
      }
    };
    for (const o of s.objects) {
      const action =
        o.itemId === 'lake'
          ? 'pond'
          : trees.includes(o.itemId)
            ? 'tree'
            : pens.includes(o.itemId)
              ? 'pen'
              : null;
      if (!action) continue;
      const [w, h] = footprint(o.itemId, o.tier, o.rotation);
      for (let x = 0; x < w; x++)
        for (let y = 0; y < h; y++)
          if (!x || !y || x === w - 1 || y === h - 1)
            add({ x: o.x + x, y: o.y + y }, action);
    }
    for (const t of s.tiles) if (t.cropId) add({ x: t.x, y: t.y }, 'crop');
    if (this.cell && !this.legal(this.cell)) this.reset();
    if (
      this.route.some((p) => !this.legal(p)) ||
      (this.goal &&
        this.goal.action !== 'butterfly' &&
        !this.sights
          .get(key(this.goal.spot))
          ?.some(
            (g) =>
              g.action === this.goal!.action &&
              dist(g.look, this.goal!.look) === 0,
          ))
    ) {
      this.stop('idle', 350);
    }
  }
  request(action: 'greet' | 'ball') {
    this.call = action;
    this.returning = true;
    if (!this.next) this.stop('idle', 0);
  }
  private stop(action: Activity, ms: number) {
    this.activity = action;
    this.elapsed = 0;
    this.duration = ms;
    this.route = [];
    this.step = 0;
    if (action !== this.goal?.action) this.goal = undefined;
  }
  private go(path: Position[], fast: boolean) {
    this.route = path;
    this.activity = fast ? 'follow' : 'walk';
    this.elapsed = 0;
    this.step = this.duration = fast ? 155 : habit(this.kind)[0];
    this.left = turn(this.cell!, path[0]!);
  }
  private explore(player: Position) {
    // Bounded flood fill, only when a new outing begins. Never scan the whole farm per frame.
    const paths: Position[][] = [[this.cell!]];
    const seen = new Set([key(player), key(this.cell!)]);
    let best = -1,
      chosen: Position[] | undefined,
      goal: Goal | undefined;
    for (const path of paths) {
      const p = path[path.length - 1]!;
      if (path.length > 1) {
        const options = this.sights.get(key(p)) ?? [];
        const interest =
          options.find((g) => g.action === favourite[this.kind]) ?? options[0];
        const butterfly = this.visits % 3 === 1;
        const score =
          this.random() * 3 +
          (interest && !butterfly
            ? 4 + (interest.action === favourite[this.kind] ? 2 : 0)
            : 0) -
          (this.previous === key(p) ? 6 : 0) -
          Math.abs(3 - path.length) * 0.28;
        if (score > best) {
          best = score;
          chosen = path.slice(1);
          goal = (!butterfly && interest) || {
            spot: p,
            action: 'butterfly',
            look: path[path.length - 2]!,
          };
        }
      }
      if (path.length >= 6) continue;
      for (const [dx, dy] of dirs) {
        const q = { x: p.x + dx, y: p.y + dy };
        if (!this.legal(q) || seen.has(key(q)) || dist(q, player) > 4) continue;
        seen.add(key(q));
        paths.push([...path, q]);
      }
    }
    if (!chosen || !goal) {
      this.stop('idle', 1700);
      return;
    }
    this.visits++;
    this.previous = key(goal.spot);
    this.goal = goal;
    this.go(chosen, false);
  }
  tick(
    kind: string,
    player: Position,
    delta: number,
    busy: boolean,
    reduced = false,
  ) {
    if (!this.cell || kind !== this.kind) {
      this.reset();
      this.kind = kind;
      this.cell =
        dirs
          .map(([x, y]) => ({ x: player.x + x, y: player.y + y }))
          .find((p) => this.legal(p)) ?? player;
      this.left = turn(this.cell, player);
      this.stop('idle', 1250);
      this.nextNap = habit(kind)[1];
    }
    const dt = Math.min(80, Math.max(0, delta));
    const moved = this.lastFarmer && dist(player, this.lastFarmer) > 0;
    this.lastFarmer = player;
    this.elapsed += dt;
    if (
      moved ||
      busy ||
      (reduced &&
        !this.call &&
        this.activity !== 'greet' &&
        this.activity !== 'ball')
    ) {
      this.returning = true;
      this.goal = undefined;
      if (moved || busy) this.call = undefined;
      this.nextNap = habit(kind)[1];
    } else this.nextNap -= dt;
    if (this.next) {
      if (this.elapsed < this.step) return;
      this.cell = this.route.shift()!;
      this.step = 0;
      if (!this.returning && this.route.length) {
        this.go(this.route, false);
        return;
      }
      if (!this.returning && this.goal) {
        this.left = turn(this.cell, this.goal.look);
        this.stop(this.goal.action, 2600);
        return;
      }
    }
    const distance = dist(this.cell, player);
    if (distance > 4 || this.returning || distance === 0) {
      if (distance > 1) {
        const path = findPath(
          this.cell,
          player,
          this.size,
          this.size,
          this.walls,
        );
        if (path.length > 2) {
          this.go([path[1]!], true);
          return;
        }
        // Construction may have closed every exit around a previously valid cell.
        if (!path.length && this.legal(player)) {
          this.reset();
          this.tick(kind, player, 0, busy, reduced);
          return;
        }
      }
      if (distance === 0 && !busy) {
        const free = dirs
          .map(([x, y]) => ({ x: player.x + x, y: player.y + y }))
          .find((q) => this.legal(q));
        if (free) {
          this.go([free], true);
          return;
        }
      }
      this.returning = false;
      this.left = turn(this.cell, player);
      if (this.call) {
        this.stop(this.call, this.call === 'ball' ? 3600 : 1850);
        this.call = undefined;
        return;
      }
      this.stop('idle', 1100);
      return;
    }
    if (this.elapsed < this.duration) return;
    if (this.activity === 'sleep') {
      this.stop('awake', 1200);
      return;
    }
    if (this.activity !== 'idle' && this.activity !== 'walk') {
      this.left = turn(this.cell, player);
      this.stop('idle', 850 + this.random() * 1400);
      return;
    }
    if (this.nextNap <= 0) {
      this.nextNap = habit(kind)[1] + 6500;
      this.stop('sleep', kind === 'cat' ? 9100 : 6200);
      return;
    }
    if (this.visits % 3 === 2) {
      this.visits++;
      this.request('greet');
      return;
    }
    this.explore(player);
  }
}
