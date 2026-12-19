import type { Position } from '../core/types';
import type { Layout } from './haven';
import { petSpots } from './barnPets';
import { directions, occupiedBy } from './interior';

export type Mood =
  'idle' | 'walk' | 'sleep' | 'play' | 'greet' | 'explore' | 'awake';
export type ResidentPet = {
  id: string;
  kind: string;
  spot: Position;
  from?: Position;
  left: boolean;
  mood: Mood;
  since: number;
  until: number;
  nap: number;
  playAt: number;
  steps: number;
  partner?: string;
  leader?: boolean;
};

// Travel time per tile, time awake between naps, and the idle gesture row.
const habits: Record<string, [number, number, number]> = {
  dog: [440, 33000, 3],
  cat: [640, 18000, 4],
  chick: [390, 24000, 2],
  frog: [700, 29000, 3],
  rabbit: [520, 27000, 3],
  pig: [740, 23000, 2],
  duck: [580, 26000, 4],
  goat: [490, 34000, 4],
  horse: [790, 38000, 2],
};
export const habit = (kind: string) =>
  habits[kind] ?? ([600, 28000, 3] as const);
const distance = (a: Position, b: Position) =>
  Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
const facesLeft = (a: Position, b: Position) => b.x - a.x < b.y - a.y;
function start(a: ResidentPet, mood: Mood, time: number, ms: number) {
  a.since = time;
  a.until = time + ms;
  a.mood = mood;
  a.partner = undefined;
  a.leader = false;
  a.from = undefined;
}

// A room-local clock only. Visits never spend resources or mutate the save.
export class BarnLife {
  readonly pets: ResidentPet[];
  private nextGreeting = 2400;
  private nextGame = 1500;
  constructor(
    private items: Layout,
    from: Position,
    roster: { id: string; kind: string }[],
    private random = Math.random,
  ) {
    this.pets = petSpots(items, from, roster.length).map((spot, i) => {
      const { id, kind } = roster[i]!;
      return {
        id,
        kind,
        spot,
        left: spot.x > spot.y,
        mood: 'idle',
        since: 0,
        until: 1150 + ((i * 7) % 10) * 310,
        nap: habit(kind)[1] * (0.28 + 0.65 * this.random()),
        steps: 0,
        playAt: 0,
      };
    });
  }
  private game(a: ResidentPet, b: ResidentPet, time: number) {
    for (const [pet, friend] of [
      [a, b],
      [b, a],
    ] as const) {
      start(pet, 'play', time, 3600);
      pet.partner = friend.id;
      pet.leader = pet === a;
      pet.left = facesLeft(pet.spot, friend.spot);
      pet.playAt = time + 11000;
      pet.steps = 0;
    }
    this.nextGame = time + 5200;
  }
  // Only advance at a decision boundary. Reserve both ends of a moving
  // animal's step so no other pet can cross it or swap cells with it.
  tick(
    time: number,
    farmer: Position,
    held: string,
    following: string,
    walking: boolean,
  ) {
    let changed = false;
    const delay = (min: number, range: number) =>
      min + Math.floor(this.random() * range);
    const available = (p: ResidentPet) =>
      p.id !== held &&
      (p.mood === 'idle' || p.mood === 'explore') &&
      p.playAt <= time &&
      p.nap > time;
    for (const a of this.pets) {
      if (a.id === held || (a.partner === held && !!held)) {
        if (a.mood === 'walk' && time < a.until) continue;
        const left = facesLeft(a.spot, farmer);
        if (a.mood !== 'idle' || a.left !== left) {
          start(a, 'idle', time, 900);
          a.left = left;
          a.steps = 0;
          changed = true;
        }
        a.until = time + 900;
        a.nap = Math.max(a.nap, time + 5000);
        continue;
      }
      const crowded = distance(a.spot, farmer) === 0;
      if (
        time < a.until &&
        (!crowded || a.mood === 'walk' || a.mood === 'play')
      )
        continue;
      changed = true;
      const [speed, awake] = habit(a.kind);
      if (a.mood === 'sleep') {
        start(a, 'awake', time, 1250);
        a.nap = time + delay(awake * 0.8, awake * 0.45);
        continue;
      }
      if (!crowded && time >= a.nap) {
        start(a, 'sleep', time, delay(6800, a.kind === 'cat' ? 9500 : 4900));
        a.steps = 0;
        continue;
      }
      if (!crowded && a.mood === 'walk' && !a.steps) {
        start(a, 'explore', time, delay(1350, 1600));
        continue;
      }
      if (!crowded && a.mood === 'play') {
        start(a, 'idle', time, delay(650, 1150));
        continue;
      }
      const dist = distance(a.spot, farmer);
      const curious =
        !walking &&
        time >= this.nextGreeting &&
        !held &&
        (a.id === following || this.random() < 0.35);
      if (curious && dist === 1) {
        start(a, 'greet', time, 2100);
        a.left = facesLeft(a.spot, farmer);
        this.nextGreeting = time + 6500;
        a.steps = 0;
        continue;
      }
      const others = this.pets.filter((b) => b !== a);
      const friends = others.filter(
        (p) => available(p) && distance(p.spot, farmer) > 0,
      );
      const playful = !crowded && time >= this.nextGame && a.playAt <= time;
      const friend = playful
        ? friends.sort(
            (b, c) => distance(a.spot, b.spot) - distance(a.spot, c.spot),
          )[0]
        : undefined;
      if (friend && distance(a.spot, friend.spot) === 1) {
        this.game(a, friend, time);
        continue;
      }
      const options = Object.values(directions)
        .map(([dx, dy]) => ({ x: a.spot.x + dx, y: a.spot.y + dy }))
        .filter(
          (p) =>
            p.x >= 0 &&
            p.y >= 0 &&
            p.x < 6 &&
            p.y < 5 &&
            !occupiedBy(this.items, p) &&
            distance(p, farmer) > 0 &&
            !others.some(
              (b) => !distance(p, b.spot) || (b.from && !distance(p, b.from)),
            ),
        );
      if (!options.length) {
        start(a, 'idle', time, delay(900, 950));
        a.steps = 0;
        continue;
      }
      const target = curious ? farmer : friend?.spot;
      const score = (p: Position) =>
        (target ? distance(p, target) : 0) +
        (a.from && !distance(p, a.from) ? 1.5 : 0) +
        this.random() * 0.85;
      const dest = options
        .map((p) => ({ p, score: score(p) }))
        .sort((x, y) => x.score - y.score)[0]!.p;
      start(a, 'walk', time, speed);
      a.from = a.spot;
      a.left = facesLeft(a.spot, dest);
      a.spot = dest;
      if (!a.steps) a.steps = delay(1, 3);
      a.steps--;
    }
    return changed;
  }
}
