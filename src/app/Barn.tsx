import { useEffect, useRef, useState, useMemo } from 'react';
import type { State } from '../domain/state';
import type { Runtime } from '../sync/runtime';
import { pens } from '../content/catalog';
import { hour } from '../domain/landscape';
import { barnPets } from '../domain/barnPets';
import { BarnLife, habit, type ResidentPet } from '../domain/barnLife';
import { floorPoint } from './RoomWalk';
import { approach } from '../domain/interior';
import { Art } from './Art';
import type { Position } from '../core/types';
import { defaultTack, type Layout } from '../domain/haven';
import { species, frameSize } from '../game/animals';
import { animalFrame, drawAnimal } from '../game/companion';
import { drawHorse, restingHorse } from '../game/horse';
import { animalCall } from '../game/barnSounds';

type Guest = {
  id: string;
  kind: string;
  name: string;
  pet?: string;
  spot?: Position;
  life?: ResidentPet;
  pen?: State['objects'][number];
};
const names: Record<string, string> = {
  horse: 'Cavalo',
  cattle: 'Vaca',
  ox: 'Boi',
  donkey: 'Burrinho',
  coop: 'Galinha',
  aviary: 'Pássaro',
  goat: 'Cabra',
  pen: 'Ovelha',
  duck: 'Pato',
  rabbit: 'Coelho',
  cat: 'Gato',
  dog: 'Cão',
  pig: 'Porquinho',
  chick: 'Pintinho',
  frog: 'Sapinho',
};
const visitor: Guest = {
  id: 'window-bird',
  kind: 'aviary',
  name: 'Visitante da janela',
};
function guests(s: State, now: number) {
  const list: Guest[] = [];
  // Each stall represents one species in one enclosure. Feeding applies to the whole enclosure.
  for (const pen of s.objects) {
    if (!pens.includes(pen.itemId) || (pen.fed && now >= pen.fed + 72 * hour))
      continue;
    const kind = species(pen.itemId);
    const add = (k: string) =>
      list.push({
        id: 'pen:' + pen.id + ':' + k,
        kind: k,
        name: names[k]!,
        pen,
      });
    if (pen.female || (pen.male && kind !== 'cattle')) add(kind);
    if (pen.male && kind === 'cattle') add('ox');
  }
  return list;
}
type Gesture = 'play' | 'brush' | 'feed' | 'pet' | 'whistle';
type Response = { guest: Guest; action: Gesture; time: number };
type Approach = (x: number, y: number, key: string) => void;
export function useBarn(
  r: Runtime,
  barn: boolean,
  id: string,
  choose: Approach,
  pick: (key: string) => void,
  note: (message: string) => void,
  items: Layout,
  here: Position,
  edit: boolean,
  target?: string,
) {
  const [page, setPage] = useState(0);
  const [reaction, react] = useState<Response>();
  const [busy, wait] = useState(false);
  const now = r.now(),
    stock = r.state.inventory.feed ?? 0;
  const pets: Guest[] = barn
    ? barnPets(r.state).map(({ id, name }) => ({
        id,
        pet: id,
        kind: species(id),
        name: id === 'horse' ? 'Cavalo' : name,
      }))
    : [];
  const mount = pets.find((a) => a.kind === 'horse');
  const list = barn ? guests(r.state, now) : [];
  if (mount) list.unshift(mount);
  const pages = Math.max(1, Math.ceil(list.length / 2)),
    start = 2 * (page % pages);
  const pair = list.slice(start, start + 2);
  // Keep the horse's stall as its call point. There is only one horse,
  // on the floor, even while the player flips through the livestock.
  const floor = pets;
  const key = JSON.stringify([
    edit ? [] : floor.map(({ id, kind }) => ({ id, kind })),
    items,
  ]);
  const life = useMemo(() => {
    const [roster, layout] = JSON.parse(key) as [
      { id: string; kind: string }[],
      Layout,
    ];
    return { room: new BarnLife(layout, here, roster), time: 0 };
  }, [key]);
  const [, refresh] = useState(0);
  const following = r.state.pet;
  const held = target ?? id;
  useEffect(() => {
    if (!life.room.pets.length) return;
    const reduce = matchMedia('(prefers-reduced-motion: reduce)');
    let last = performance.now();
    const timer = setInterval(() => {
      const now = performance.now();
      const delta = Math.min(120, now - last);
      last = now;
      if (document.hidden || reduce.matches) return;
      life.time += delta;
      if (
        life.room.tick(life.time, here, held, following, target !== undefined)
      )
        refresh((n) => n + 1);
    }, 80);
    return () => clearInterval(timer);
  }, [life, here, held, following, target]);
  const positions: Layout = {};
  let overflow = 0;
  for (const [i, a] of floor.entries()) {
    a.life = life.room.pets[i];
    const cell = a.life?.spot;
    if (cell) {
      a.spot = cell;
      positions[a.id] = [cell.x, cell.y, 0];
    } else {
      // A furnished room can have less free floor than pets. Use the front porch.
      positions[a.id] =
        overflow < 5 ? [overflow + 0.4, 4.96, 0] : [5.94, 9 - overflow, 0];
      overflow++;
    }
  }
  const selected = [...pair, ...floor, visitor].find((a) => a.id === id);

  const lock = useRef(false);
  async function follow() {
    if (!selected?.pet || busy || lock.current) return;
    const next = selected.pet === following ? '' : selected.pet;
    lock.current = true;
    wait(true);
    try {
      await r.dispatch({ type: 'pet', id: next, name: r.state.petName });
      animalCall(selected.kind);
      react({ guest: selected, action: 'pet', time: performance.now() });
      note(
        next
          ? selected.name + ' vai acompanhar você no campo!'
          : selected.name + ' ficou no celeiro.',
      );
    } catch (e) {
      note(e instanceof Error ? e.message : r.notice);
    } finally {
      lock.current = false;
      wait(false);
    }
  }
  useEffect(() => {
    if (!reaction) return;
    if (reaction.guest.id !== id) {
      react(undefined);
      return;
    }
    const timer = setTimeout(
      () => react(undefined),
      reaction.action === 'play' ? 3600 : 2000,
    );
    return () => clearTimeout(timer);
  }, [reaction, id]);
  function visit(a: Guest) {
    if (floor.includes(a)) {
      const path = a.spot ? approach(items, here, a.spot) : [];
      const dest = path.at(-2) ?? here;
      choose(dest.x, dest.y, a.id);
    } else if (a === visitor) choose(0, 2, a.id);
    else choose(pair[0] === a ? 2 : 4, 0, a.id);
  }
  function next() {
    pick('');
    note('');
    setPage((page + 1) % pages);
  }
  async function interact(action: Gesture) {
    if (!selected || busy || reaction) return;
    note('');
    if (action === 'feed') {
      if (!selected.pen || !stock) return;
      wait(true);
      try {
        await r.dispatch({
          type: 'manage',
          action: 'feed',
          id: selected.pen.id,
        });
        note('Viveiro alimentado com uma porção de ração.');
      } catch {
        note(r.notice);
        return;
      } finally {
        wait(false);
      }
    }
    animalCall(selected.kind);
    react({ guest: selected, action, time: performance.now() });
  }
  return {
    pets,
    floor,
    positions,
    following,
    follow,
    facing: selected?.spot
      ? { x: selected.spot.x - here.x, y: selected.spot.y - here.y }
      : selected === visitor
        ? { x: -1, y: 0 }
        : selected
          ? { x: 0, y: -1 }
          : undefined,
    selected,
    pair,
    reaction,
    busy,
    stock,
    now,
    next,
    visit,
    interact,
    pages,
    page: start / 2 + 1,
    here,
    colors: r.state.tack ?? defaultTack,
  };
}
type Yard = ReturnType<typeof useBarn>;

function Animal({
  guest,
  colors,
  reaction,
  offset,
  onFloor = false,
}: {
  guest: Guest;
  colors: number[];
  reaction?: Response;
  offset: number;
  onFloor?: boolean;
}) {
  const ref = useRef<SVGImageElement>(null);
  const kind = guest.kind;
  const horse = kind === 'horse',
    bird = guest === visitor;
  const life = guest.life;
  const mood = life?.mood;
  const since = life?.since;
  const frames = useRef(new Map<number, string>());
  useEffect(() => {
    frames.current.clear();
  }, [kind, colors]);
  useEffect(() => {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = frameSize;
    const c = canvas.getContext('2d')!;
    c.translate(frameSize / 2, Math.round(frameSize * 0.92));
    const began = performance.now();
    function paint() {
      if (!ref.current || document.hidden) return;
      const now = performance.now(),
        t = now + offset * 1860;
      const phase = reaction
        ? Math.min(11, Math.floor((now - reaction.time) / 140))
        : 0;
      const frame =
        reaction?.action === 'play'
          ? playFrame(kind, now - reaction.time, false)
          : reaction
            ? { feed: 24, pet: 36, brush: 48, whistle: 12 }[reaction.action] +
              phase
            : life && mood !== 'idle'
              ? petFrame(life, now - began)
              : horse
                ? restingHorse(t, false)
                : animalFrame(kind, t, false);
      let image = frames.current.get(frame);
      if (!image) {
        c.clearRect(-72, -132, 144, 144);
        c.save();
        if (horse) drawHorse(c, frame, colors);
        else drawAnimal(c, kind, frame);
        c.restore();
        image = canvas.toDataURL();
        frames.current.set(frame, image);
      }
      if (ref.current.getAttribute('href') !== image)
        ref.current.setAttribute('href', image);
    }
    paint();
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const timer = setInterval(
      paint,
      mood === 'walk' ? 40 : mood === 'play' || reaction ? 65 : 110,
    );
    return () => clearInterval(timer);
  }, [kind, colors, horse, offset, reaction, life, mood, since]);
  const large = ['ox', 'cattle', 'donkey', 'goat'].includes(kind);
  const size = bird ? 77 : horse ? 111 : large ? 114 : 124;
  const y = bird ? -70 : horse ? -86 : large ? -91 : -106;
  return (
    <image
      ref={ref}
      pointerEvents="none"
      x={
        onFloor
          ? -size / 2
          : -size / 2 - (bird ? 0 : horse ? 15 : large ? 10 : 5)
      }
      y={onFloor ? -size * 0.92 : y}
      width={size}
      height={size}
      style={{ imageRendering: 'pixelated' }}
    />
  );
}

function Stall({
  yard,
  guest,
  slot,
  edit,
}: {
  yard: Yard;
  guest: Guest;
  slot: number;
  edit: boolean;
}) {
  const bird = guest === visitor;
  const active = yard.selected === guest;
  const reaction = yard.reaction;
  const response =
    reaction &&
    (reaction.guest.id === guest.id ||
      (guest.pen &&
        reaction.guest.pen?.id === guest.pen.id &&
        reaction.action === 'feed'))
      ? reaction
      : undefined;
  const clip = 'gate-' + slot;
  const outline = bird
    ? 'M-24 -38H24V8H-24Z'
    : slot === 0
      ? 'M-32 -11V-64H32V10Z'
      : 'M-36 -12V-65H36V12Z';
  return (
    <g
      transform={
        bird
          ? 'translate(138 95)'
          : slot === 0
            ? 'translate(317 93)'
            : 'translate(405 124)'
      }
      className="stall"
      role={edit ? undefined : 'button'}
      tabIndex={edit ? undefined : 0}
      aria-label={bird ? 'Pássaro na janela' : 'Baia de ' + guest.name}
      aria-pressed={edit ? undefined : active}
      pointerEvents={edit ? 'none' : 'auto'}
      onClick={() => {
        if (!edit) yard.visit(guest);
      }}
      onKeyDown={(e) => {
        if (!edit && (e.key === 'Enter' || e.key === ' ')) {
          e.preventDefault();
          yard.visit(guest);
        }
      }}
    >
      <clipPath id={clip}>
        <path d={outline} />
      </clipPath>
      {guest.pet ? (
        <g pointerEvents="none" transform="translate(0 -23)">
          <path
            fill="#965334"
            stroke="#4d261a"
            strokeWidth="2"
            d="M-19 -15H19V13H-19Z"
          />
          <path fill="#d99551" d="M-17 -13H17V-9H-17Z" />
          <path
            fill="none"
            stroke="#ffdb81"
            strokeWidth="4"
            d="M-8 -8V2L-4 7H4L8 2V-8"
          />
          <path
            fill="none"
            stroke="#fff2b3"
            strokeWidth="3"
            d="M-11 -8H-5M5 -8H11"
          />
        </g>
      ) : (
        <g clipPath={'url(#' + clip + ')'}>
          <g transform={bird ? '' : 'scale(-1 1)'}>
            <Animal
              guest={guest}
              colors={yard.colors}
              reaction={response}
              offset={slot}
            />
          </g>
        </g>
      )}
      <path className="stallHit" d={outline} fill="transparent" />
      {!bird && <path fill="transparent" d="M-32 -10L32 11V55L-32 32Z" />}

      {active && !guest.pet && (
        <path
          d={bird ? 'M-6 -44H6L0 -38Z' : 'M-6 -70H6L0 -64Z'}
          fill="#ffe276"
          stroke="#633529"
          strokeWidth="1.4"
        />
      )}
      {!guest.pet && response?.action === 'brush' && (
        <g transform="translate(3 -26)" pointerEvents="none">
          <g
            className="groom"
            stroke="#4c2517"
            strokeWidth="1.3"
            strokeLinejoin="round"
          >
            <path
              fill="#efbf79"
              d="M-9 -2H9V6H6L5 3L4 6H0L-1 4L-2 6H-6L-7 4L-8 6H-9Z"
            />
            <rect x="-10" y="-6" width="20" height="6" rx="2" fill="#b9582e" />
            <path d="M-6 -6V-9H6V-6" fill="#f1b956" />
            <path d="M-8 -4H6" stroke="#f79453" />
          </g>
        </g>
      )}
      {response?.action === 'feed' && (
        <g transform="translate(-13 -19)" pointerEvents="none">
          {Array.from({ length: 9 }, (_, i) => (
            <g key={i} transform={'translate(' + (((i * 7) % 19) - 9) + ' 0)'}>
              <ellipse
                className="grainDrop"
                style={{ animationDelay: i * 0.113 + 's' }}
                rx="2.1"
                ry="1.4"
                fill={i % 2 ? '#ffe99e' : '#f4b542'}
                stroke="#a24924"
                strokeWidth=".75"
              />
            </g>
          ))}
        </g>
      )}
      {!guest.pet && response && (
        <g
          transform={bird ? 'translate(12 -24)' : 'translate(12 -42)'}
          pointerEvents="none"
        >
          <g className="affection">
            {response.action === 'brush' ? (
              <path
                d="M0 -10L3 -3L10 0L3 3L0 10L-3 3L-10 0L-3 -3Z"
                fill="#ffe060"
                stroke="#fff9ca"
                strokeWidth="2"
              />
            ) : (
              <path
                d="M0 7L-9 -2V-7H-3L0 -4L3 -7H9V-2Z"
                fill="#e9484a"
                stroke="#fff7cf"
                strokeWidth="1.5"
              />
            )}
          </g>
        </g>
      )}
    </g>
  );
}
export function BarnScene({
  yard,
  edit,
  lit,
}: {
  yard: Yard;
  edit: boolean;
  lit: boolean;
}) {
  return (
    <g>
      <image
        href={import.meta.env.BASE_URL + 'valley/hayloft.webp'}
        x="-16"
        y="-148"
        width="516"
        height="516"
        pointerEvents="none"
      />
      {lit && (
        <g pointerEvents="none">
          <circle className="glow" cx="105" cy="8" r="35" fill="url(#light)" />
          <circle
            className="glow"
            style={{ animationDelay: '-1.6s' }}
            cx="322"
            cy="-18"
            r="34"
            fill="url(#light)"
          />
        </g>
      )}
      <Stall guest={visitor} yard={yard} slot={2} edit={edit} />
      {yard.pair.map((a, i) => (
        <Stall key={a.id} guest={a} yard={yard} slot={i} edit={edit} />
      ))}
    </g>
  );
}
export function StallButtons({
  yard,
  walking,
}: {
  yard: Yard;
  walking: boolean;
}) {
  return (
    <>
      {yard.pair.map((a) => (
        <button
          key={a.id}
          aria-pressed={yard.selected === a}
          onClick={() => yard.visit(a)}
        >
          {a.name}
        </button>
      ))}
      {yard.pages > 1 && (
        <button disabled={walking || yard.busy} onClick={yard.next}>
          Baias {yard.page}/{yard.pages} →
        </button>
      )}
      <button
        aria-pressed={yard.selected === visitor}
        onClick={() => yard.visit(visitor)}
      >
        Janela
      </button>
    </>
  );
}
export function Care({
  yard,
  open,
}: {
  yard: Yard;
  open: (s: string) => void;
}) {
  const { selected: a, stock, now } = yard;
  if (!a) return null;
  const pen = a.pen;
  const disabled = yard.busy || !!yard.reaction;
  return (
    <>
      <strong>{a.name}</strong>
      {a.pet && (
        <button
          className="followPet"
          disabled={yard.busy}
          onClick={() => void yard.follow()}
        >
          <Art id="heart" />{' '}
          {a.pet === yard.following ? 'Descansar no celeiro' : 'Acompanhar'}
        </button>
      )}
      {a.spot && (
        <button disabled={disabled} onClick={() => void yard.interact('play')}>
          Brincar de bola
        </button>
      )}
      {pen && (
        <small>
          Viveiro ({pen.x + 1}, {pen.y + 1}) ·{' '}
          {(pen.male ?? 0) + (pen.female ?? 0)} no total ·{' '}
          {pen.fed
            ? Math.ceil(72 - (now - pen.fed) / hour) + ' h de alimento'
            : 'Com fome'}
        </small>
      )}
      {a === visitor ? (
        <button
          disabled={disabled}
          onClick={() => void yard.interact('whistle')}
        >
          Assobiar
        </button>
      ) : (
        <button disabled={disabled} onClick={() => void yard.interact('pet')}>
          Fazer carinho
        </button>
      )}
      {a.kind === 'horse' && (
        <>
          <button
            disabled={disabled}
            onClick={() => void yard.interact('brush')}
          >
            Escovar
          </button>
          <button onClick={() => open('Montaria')}>Montaria</button>
        </>
      )}
      {pen &&
        (stock ? (
          <button
            disabled={disabled}
            onClick={() => void yard.interact('feed')}
          >
            Alimentar viveiro · 1 ração ({stock})
          </button>
        ) : (
          <button onClick={() => open('Loja')}>Comprar ração</button>
        ))}
    </>
  );
}

function Heart({ x, y }: { x: number; y: number }) {
  return (
    <path
      pointerEvents="none"
      transform={'translate(' + x + ' ' + y + ')'}
      d="M-7 -4H-5V-6H-2L0 -4L2 -6H5V-4H7V0L0 7L-7 0Z"
      stroke="#63342a"
      strokeWidth="1.5"
      fill="#ff6660"
    />
  );
}

export function FloorPet({
  yard,
  pet,
  pos,
  sharing,
}: {
  yard: Yard;
  pet: string;
  pos: string;
  sharing: boolean;
}) {
  const i = yard.floor.findIndex((a) => a.id === pet);
  const a = yard.floor[i]!;
  const selected = yard.selected === a;
  const reaction = yard.reaction?.guest.id === pet ? yard.reaction : undefined;
  const life = a.life;
  const left = life?.left ?? false;
  const [x, y] = pos.split(',');
  const scale =
    a.kind === 'horse'
      ? 0.66
      : ['chick', 'frog'].includes(a.kind)
        ? 0.82
        : 0.63;
  return (
    <g
      className="floorPet"
      data-mood={reaction?.action ?? life?.mood ?? 'idle'}
      data-cell={a.spot && a.spot.x + ',' + a.spot.y}
      data-partner={life?.partner}
      style={{
        transform: 'translate(' + x + 'px,' + y + 'px)',
        transitionDuration: habit(a.kind)[0] + 'ms',
      }}
      role="button"
      tabIndex={0}
      aria-label={'Pet ' + a.name}
      aria-pressed={selected}
      data-pet={a.id}
      onPointerDown={(e) => e.currentTarget.setPointerCapture(e.pointerId)}
      onClick={() => yard.visit(a)}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          yard.visit(a);
        }
      }}
    >
      {!a.spot && (
        <path
          d="M-31 0L0 -17L31 0V6L0 23L-31 6Z M-31 0L0 17L31 0"
          fill="#b57540"
          stroke="#562c1b"
          strokeWidth="2"
        />
      )}
      <g
        className="petPose"
        style={{
          transform: sharing
            ? 'translate(' + (left ? 22 : -22) + 'px, 9px)'
            : 'none',
        }}
      >
        <ellipse
          rx="20"
          ry="8"
          fill={selected ? '#ffe99688' : '#53361a37'}
          stroke={selected ? '#fff9b2' : 'none'}
          strokeWidth="1.6"
        />
        <g transform={'scale(' + (left ? -scale : scale) + ' ' + scale + ')'}>
          <Animal
            guest={a}
            offset={i + 3}
            colors={yard.colors}
            onFloor
            reaction={reaction}
          />
        </g>
        <rect
          className="stallHit"
          x="-21"
          y="-33"
          width="42"
          height="42"
          rx="10"
          fill="transparent"
        />
        {selected && (
          <path
            d="M-6 -46H6L0 -39Z"
            fill="#ffd556"
            stroke="#65331e"
            strokeWidth="1.5"
          />
        )}
        {yard.following === a.id && <Heart x={15} y={-37} />}
        {life?.mood === 'sleep' && !selected && <SleepMarks />}
        {(reaction || life?.mood === 'greet') && (
          <g transform="translate(-9 -33)">
            <g className="affection">
              <Heart x={0} y={0} />
            </g>
          </g>
        )}
      </g>
    </g>
  );
}

export function PetRow({ yard }: { yard: Yard }) {
  const row = useRef<HTMLDivElement>(null);
  const focus = yard.selected?.pet ?? yard.following;
  useEffect(() => {
    const shelf = row.current;
    const item = Array.from(shelf?.querySelectorAll('button') ?? []).find(
      (b) => b.dataset.id === focus,
    );
    if (shelf && item) {
      const shift =
        item.getBoundingClientRect().left - shelf.getBoundingClientRect().left;
      if (shift < 0 || shift + item.offsetWidth > shelf.clientWidth)
        shelf.scrollLeft += shift + (item.offsetWidth - shelf.clientWidth) / 2;
    }
  }, [focus]);
  if (!yard.pets.length) return null;
  return (
    <div ref={row} className="petRow" role="group" aria-label="Meus pets">
      {yard.pets.map((a) => {
        const active = yard.following === a.id;
        return (
          <button
            key={a.id}
            aria-label={a.name + (active ? ' · Acompanhando' : '')}
            title={a.name}
            aria-pressed={yard.selected === a}
            onClick={() => yard.visit(a)}
            data-id={a.id}
            data-following={active}
          >
            <Art id={a.id} />
            <span>{a.name.split(' ').at(-1)}</span>
            {a.life?.mood === 'sleep' && (
              <b className="napBadge" aria-label="Dormindo">
                Zz
              </b>
            )}
            {active && (
              <i>
                <Art id="heart" />
              </i>
            )}
          </button>
        );
      })}
    </div>
  );
}

function playFrame(kind: string, elapsed: number, leader: boolean) {
  // Contact alternates between the two animals on each bounce.
  const phase = ((elapsed + (leader ? 450 : 0)) % 900) / 900;
  const row = kind === 'horse' ? 3 : 4;
  return row * 12 + Math.floor(phase * 12);
}
function petFrame(p: ResidentPet, elapsed: number) {
  const [speed, , gesture] = habit(p.kind);
  switch (p.mood) {
    case 'walk':
      return 12 + Math.min(11, Math.floor((elapsed / speed) * 12));
    case 'sleep':
      return elapsed < 950
        ? 72 + Math.floor((elapsed / 950) * 12)
        : 60 + (Math.floor((elapsed - 950) / 235) % 12);
    case 'awake':
      return 84 + Math.min(11, Math.floor(elapsed / 100));
    case 'play':
      return playFrame(p.kind, elapsed, !!p.leader);
    case 'greet':
      return (p.kind === 'horse' ? 48 : 36) + (Math.floor(elapsed / 90) % 12);
    default:
      return gesture * 12 + (Math.floor(elapsed / 125) % 12);
  }
}
function SleepMarks() {
  return (
    <g
      className="napMarks"
      pointerEvents="none"
      stroke="#49304a"
      strokeWidth="2"
      fill="#fff8cf"
      paintOrder="stroke"
    >
      <path d="M-21 -34h7v2l-4 4h4v2h-7v-2l4-4h-4z" />
      <path d="M-14 -46h9v2l-6 6h6v2h-9v-2l6-6h-6z" />
    </g>
  );
}
// Keep the ball in front of both players, regardless of draw order.
export function BarnGames({ yard }: { yard: Yard }) {
  return (
    <g pointerEvents="none">
      {yard.floor.map((pet) => {
        const life = pet.life;
        const playing =
          yard.reaction?.guest.id === pet.id && yard.reaction.action === 'play';
        const to = playing
          ? yard.here
          : life?.leader
            ? yard.floor.find((b) => b.id === life.partner)?.spot
            : undefined;
        if (!to || !pet.spot) return null;
        return (
          <Ball
            key={pet.id + ':' + (playing ? yard.reaction?.time : life?.since)}
            from={pet.spot}
            to={to}
            player={playing}
          />
        );
      })}
    </g>
  );
}
function Ball({
  from,
  to,
  player,
}: {
  from: Position;
  to: Position;
  player: boolean;
}) {
  const ball = useRef<SVGGElement>(null);
  const [x, y] = floorPoint(from.x, from.y, true);
  const [u, v] = floorPoint(to.x, to.y, true);
  const dx = u! - x!,
    dy = v! - y!;
  useEffect(() => {
    if (!ball.current || matchMedia('(prefers-reduced-motion: reduce)').matches)
      return;
    const frames = Array.from({ length: 17 }, (_, i) => {
      const t = 1 - Math.abs(i - 8) / 8;
      const side = 0.22 + t * 0.56;
      const left = dx * side;
      const top = dy * side - 8 - (player ? 15 * t : 0) - 78 * t * (1 - t);
      return {
        transform:
          'translate(' + left + 'px,' + top + 'px) rotate(' + t * 270 + 'deg)',
      };
    });
    const arc = ball.current.animate(frames, {
      duration: 900,
      iterations: 4,
      easing: 'linear',
      fill: 'forwards',
    });
    return () => arc.cancel();
  }, [dx, dy, player]);
  return (
    <g transform={'translate(' + x + ',' + y + ')'}>
      <g
        ref={ball}
        className="petBall"
        data-player={player}
        shapeRendering="crispEdges"
      >
        <path
          d="M-3 -5H3V-3H5V3H3V5H-3V3H-5V-3H-3Z"
          fill="#ed583a"
          stroke="#663024"
          strokeWidth="1.25"
        />
        <path d="M-4 -2H4V1H-4Z" fill="#ffdc75" />
        <path d="M-2 -4H1V-2H-2Z" fill="#fff7dc" />
        <path d="M-3 2H3V4H-3Z" fill="#b2333b" />
      </g>
    </g>
  );
}
